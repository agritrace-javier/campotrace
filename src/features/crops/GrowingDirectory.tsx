import { balanceText } from "../lots/allocation";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View, useWindowDimensions,
} from "react-native";
import { colors, layout } from "../../theme/tokens";
import { useAuth } from "../auth";
import { useLots } from "../lots/lots-store";
import { getFieldById, type Field } from "../fields/fieldsService";
import { createCropType, getCropTypesByOrganization, type CropType } from "./cropTypesService";
import {
  getPlantingById, getPlantingsByField, createPlanting, updatePlanting, setPlantingActive,
  type GrowingMethod, type Planting,
} from "./plantingsService";
import { createHarvest, getHarvestsByPlanting, type Harvest, type HarvestUnit } from "../harvests/harvestsService";

type Route = { parentId: string; harvests: boolean };
type Context = Route & {
  orgId: string; orgName: string; manage: boolean; makeLot: boolean; es: boolean; theme: "light"|"dark";
};
type Row = Planting | Harvest | CropType;
type Section = "planting" | "crop" | "harvest";
type Filter = "all" | "active" | "inactive";
type Icon = keyof typeof Ionicons.glyphMap;
type Data = { field: Field; source: Planting | null; crops: CropType[]; plantings: Planting[]; harvests: Harvest[] };
const empty = {
  name:"", variety:"", start:"", end:"", notes:"", crop:"", method:"perennial" as GrowingMethod,
  day:"", amount:"", unit:"kg" as HarvestUnit,
};
function isPlanting(row: Row): row is Planting { return "field_id" in row; }
function isHarvest(row: Row): row is Harvest { return "planting_id" in row; }
function normalized(text: string) {
  return text.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return false;
  const d = new Date(value+"T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value;
}
function sortedHarvests(items:Harvest[]) {
  return [...items].sort((a,b)=>b.harvest_date.localeCompare(a.harvest_date) ||
    b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id));
}
function put<T extends {id:string}>(rows:T[],row:T) {
  return [...rows.filter(item=>item.id!==row.id),row];
}

export function GrowingDirectory(route:Route) {
  const { user, organization, isAuthenticated, isLoading, hasActiveMembership, can } = useAuth();
  const { lang, themeName } = useLots();
  if (isLoading) return <View style={styles[themeName].center}><ActivityIndicator /></View>;
  if (!isAuthenticated || !user?.id) return <Redirect href="/login"/>;
  if (!hasActiveMembership || !organization?.id) return <Redirect href="/organization-setup"/>;
  const manage = can("farms.manage"), makeLot = can("lots.create");
  return <Directory key={JSON.stringify([user.id,organization.id,route.harvests,route.parentId,manage,makeLot])}
    {...route} orgId={organization.id} orgName={organization.name}
    es={lang==="es"} theme={themeName} manage={manage} makeLot={makeLot}/>;
}

function Directory({parentId,harvests,orgId,orgName,es,theme,manage,makeLot}:Context) {
  const {width,fontScale} = useWindowDimensions();
  const small = width / Math.max(fontScale,1) < 740;
  const s=styles[theme], c=colors[theme];
  const muted=theme==="light"?"#506359":c.textSecondary;
  const tr=(spanish:string,english:string)=>es?spanish:english;
  const [data,setData]=useState<Data|null>(null);
  const [state,setState]=useState<"loading"|"ready"|"missing"|"error">("loading");
  const [reload,setReload]=useState(0);
  const [section,setSection]=useState<Section>(harvests?"harvest":"planting");
  const [filter,setFilter]=useState<Filter>("all");
  const [query,setQuery]=useState("");
  const [draft,setDraft]=useState<typeof empty|null>(null);
  const [editing,setEditing]=useState<Planting|null>(null);
  const [focus,setFocus]=useState("");
  const [confirm,setConfirm]=useState<string|null>(null);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  const lock=useRef(false), alive=useRef(false);
  useEffect(()=>{
    let ignore=false;
    alive.current=true;
    setState("loading");setData(null);
    void (async()=>{
      try {
        if(!parentId) {setState("missing");return;}
        const source=harvests?await getPlantingById(orgId,parentId):null;
        if(ignore)return;
        if(harvests && (!source || source.id!==parentId || source.organization_id!==orgId || !source.field_id)){
          setState("missing");return;
        }
        const fieldId=source?source.field_id:parentId;
        const field=await getFieldById(fieldId);
        if(ignore)return;
        if(!field || field.id!==fieldId || field.organization_id!==orgId){
          setState("missing");return;
        }
        if(source) {
          const rows=await getHarvestsByPlanting(orgId,source.id);
          if(ignore)return;
          setData({field,source,crops:[],plantings:[],
            harvests:sortedHarvests(rows.filter(r=>r.organization_id===orgId && r.planting_id===source.id))});
        } else {
          const [crops,plantings]=await Promise.all([getCropTypesByOrganization(orgId),getPlantingsByField(orgId,field.id)]);
          if(ignore)return;
          setData({field,source:null,harvests:[],crops:crops.filter(r=>r.organization_id===orgId),
            plantings:plantings.filter(r=>r.organization_id===orgId && r.field_id===field.id)});
        }
        setState("ready");
      } catch { if(!ignore)setState("error"); }
    })();
    return ()=>{ignore=true;alive.current=false;};
  },[orgId,parentId,harvests,reload]);

  const types=section==="crop";
  const crops=data?.crops??[], activeTypes=crops.filter(r=>r.is_active);
  const rows:Row[]=!data?[]:harvests?data.harvests:types?crops:data.plantings;
  const cropName=(id:string)=>crops.find(r=>r.id===id)?.name??tr("Cultivo no disponible","Crop unavailable");
  const method=(value:GrowingMethod)=>value==="cycle"?tr("Por ciclo","Growing cycle"):tr("Perenne","Perennial");
  const pretty=(v:string)=>validDate(v)?new Date(v+"T00:00:00Z").toLocaleDateString(es?"es-SV":"en-US",
    {day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}):v;
  const active=rows.filter(r=>r.is_active).length;
  const visible=rows.filter(r=>{
    if(filter!=="all" && r.is_active!==(filter==="active"))return false;
    const meta=isPlanting(r)?[cropName(r.crop_type_id),r.variety,method(r.growing_method),r.established_on,r.ended_on]:
      isHarvest(r)?[r.harvest_date,pretty(r.harvest_date),r.quantity,r.unit]:[];
    return normalized([r.name,...meta].join(" ")).includes(normalized(query));
  });
  const permitted=manage && state==="ready" && !!data && (harvests?!!data.source:!!data.field);
  const belongs=(r:Planting)=>!!data && !harvests && r.organization_id===orgId && r.field_id===parentId && data.plantings.includes(r);
  const title=harvests?tr("Cosechas","Harvests"):tr("Cultivos y siembras","Crops and plantings");
  const add=harvests?tr("Nueva cosecha","New harvest"):types?tr("Nuevo cultivo","New crop type"):tr("Nueva siembra","New planting");
  const action=editing?tr("Guardar cambios","Save changes"):harvests?tr("Registrar cosecha","Record harvest"):
    types?tr("Crear cultivo","Create crop type"):tr("Registrar siembra","Record planting");
  const clear=()=>{setFilter("all");setQuery("");setConfirm(null);};
  const reset=()=>{setDraft(null);setEditing(null);setConfirm(null);setError("");setFocus("");};
  const changeSection=(key:Section)=>{
    if(lock.current || harvests)return;
    clear();reset();setNotice("");setSection(key);
  };
  const back=()=>{
    if(lock.current)return;
    if(draft){reset();return;}
    if(router.canGoBack())router.back();
    else if(data?.source)router.replace({pathname:"/crops",params:{fieldId:data.field.id}});
    else if(data?.field.farm_id)router.replace({pathname:"/fields",params:{farmId:data.field.farm_id}});
    else router.replace("/farms");
  };
  const refresh=()=>{
    if(lock.current || draft)return;
    reset();setNotice("");setState("loading");setData(null);setReload(n=>n+1);
  };
  const open=(p?:Planting)=>{
    if(!permitted || lock.current || (p && (!belongs(p)||types)))return;
    reset();setNotice("");
    if(p){
      setEditing(p);
      setDraft({...empty,name:p.name,crop:p.crop_type_id,method:p.growing_method,variety:p.variety??"",
        start:p.established_on??"",end:p.ended_on??"",notes:p.notes??""});
    } else setDraft({...empty});
  };
  const commit=async(write:()=>Promise<Row>,expected?:string)=>{
    if(!permitted || !data || lock.current || !alive.current)return;
    lock.current=true;setBusy(true);setError("");setNotice("");
    try {
      const r=await write();
      if(!alive.current)return;
      if(!r?.id || r.organization_id!==orgId || (expected && expected!==r.id))throw Error();
      if(isPlanting(r)){
        if(section!=="planting" || r.field_id!==parentId)throw Error();
        setData({...data,plantings:expected?data.plantings.map(x=>x.id===r.id?r:x):put(data.plantings,r)});
      } else if(isHarvest(r)){
        if(!harvests || r.planting_id!==parentId)throw Error();
        setData({...data,harvests:sortedHarvests(put(data.harvests,r))});
      } else {
        if(!types)throw Error();
        setData({...data,crops:put(crops,r).sort((a,b)=>a.name.localeCompare(b.name))});
        setSection("planting");
      }
      clear();reset();setNotice(r.name);
    } catch(e) {
      if(alive.current)setError(typeof e==="object" && e && "code" in e && e.code==="23505"?
        tr("Ya existe un registro con esos datos.","A matching record already exists."):
        tr("No se pudo confirmar el guardado. Revisa la lista y la conexión.","Save could not be confirmed. Check the list and connection."));
    } finally {
      lock.current=false;if(alive.current)setBusy(false);
    }
  };
  const save=()=>{
    if(!permitted || !data || !draft || lock.current)return;
    const name=draft.name.trim(),notes=draft.notes.trim()||null;
    if(!name)return setError(tr("Escribe el nombre.","Enter a name."));
    if(types){
      void commit(()=>createCropType({organization_id:orgId,name}));return;
    }
    const badDate=tr("Usa una fecha válida en formato AAAA-MM-DD.","Enter a valid date in YYYY-MM-DD format.");
    if(harvests){
      const harvest_date=draft.day.trim();
      if(!validDate(harvest_date))return setError(badDate);
      const amount=draft.amount.trim().replace(",",".");
      const quantity=Number(amount);
      if(!/^\d+(\.\d{1,3})?$/.test(amount) || !(quantity>0 && quantity<=99999999999.999))
        return setError(tr("Escribe una cantidad mayor que cero con hasta tres decimales, sin separar los miles.",
          "Enter a positive quantity with up to three decimal places and no thousands separator."));
      void commit(()=>createHarvest({organization_id:orgId,planting_id:parentId,name,harvest_date,quantity,unit:draft.unit,notes}));
      return;
    }
    const established_on=draft.start.trim()||null, ended_on=draft.end.trim()||null;
    if((established_on && !validDate(established_on)) || (ended_on && !validDate(ended_on)))return setError(badDate);
    if(established_on && ended_on && ended_on<established_on)
      return setError(tr("La fecha final es anterior al inicio.","End date is before the start date."));
    const input={name,variety:draft.variety.trim()||null,notes,established_on,ended_on,growing_method:draft.method};
    if(editing) {
      if(belongs(editing))void commit(()=>updatePlanting(orgId,editing.id,input),editing.id);
    } else {
      if(!activeTypes.some(r=>r.id===draft.crop))return setError(tr("Selecciona un cultivo activo.","Select an active crop type."));
      void commit(()=>createPlanting({...input,organization_id:orgId,field_id:parentId,crop_type_id:draft.crop}));
    }
  };
  const toggle=(p:Planting)=>{
    if(draft || confirm!==p.id || !belongs(p))return;
    void commit(()=>setPlantingActive(orgId,p.id,!p.is_active),p.id);
  };
  const icon = (name:Icon, size=18, color:string=c.accentText)=><Ionicons name={name} size={size} color={color}/>;
  const button = (text:string,name:Icon,press:()=>void,kind:"primary"|"outline"|"plain"="outline",label?:string)=>(
    <Pressable accessibilityRole="button" accessibilityLabel={label || text} disabled={busy} onPress={press}
      style={({pressed})=>[s.button,s[kind],(busy||pressed)&&s.fade]}>
      {icon(name,18,kind==="primary"?"#FFFFFF":c.accentText)}
      <Text style={[s.link,kind==="primary"&&s.white]}>{text}</Text>
    </Pressable>
  );
  const input=(id:"name"|"start"|"end"|"day"|"amount"|"notes"|"variety",label:string,hint="",half=false)=>(
    <View style={[s.inputGroup,half&&!small&&s.half]}>
      <Text style={s.label}>{label}</Text>
      <TextInput value={draft?.[id]??""} accessibilityLabel={label} placeholder={hint} placeholderTextColor={muted}
        keyboardType={id==="amount"?"decimal-pad":"default"} multiline={id==="notes"} editable={!busy}
        onFocus={()=>setFocus(id)} onBlur={()=>setFocus("")}
        onChangeText={value=>{setError("");setDraft(old=>old?{...old,[id]:value}:old);}}
        style={[s.input,id==="notes"&&s.notes,focus===id&&s.focus]}/>
    </View>
  );
  const choice=(id:"method"|"unit"|"crop",key:string,text:string)=>(
    <Pressable key={key} accessibilityRole="radio" accessibilityState={{checked:draft?.[id]===key}}
      disabled={busy} onPress={()=>{setError("");setDraft(old=>old?{...old,[id]:key}:old);}}
      style={[s.chip,s.option,draft?.[id]===key&&s.selected]}>
      {icon(draft?.[id]===key?"radio-button-on-outline":"radio-button-off-outline")}
      <Text style={s.label}>{text}</Text>
    </Pressable>
  );
  const line=[s.line,small&&s.stack];
  const message=error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null;
  const cancel=tr("Cancelar","Cancel"),iso=tr("AAAA-MM-DD","YYYY-MM-DD");
  const form=draft && (
    <View style={[s.card,small&&s.tight]}>
      <Text style={s.h2}>{types?tr("Cultivo de la organización","Organization crop type"):
        harvests?tr("Datos de la cosecha","Harvest details"):tr("Datos de la siembra","Planting details")}</Text>
      <Text style={s.sub}>{tr("Los campos con * son obligatorios.","Fields marked * are required.")}</Text>
      {types?<>
        {input("name",tr("Nombre del cultivo *","Crop type name *"),tr("Café","Coffee"))}
        <Text style={s.sub}>{tr("Podrás elegir este cultivo en todas las parcelas de tu organización.",
          "This crop will be available in every field in your organization.")}</Text>
      </>:harvests?<>
        <View style={line}>
          {input("name",tr("Nombre de la cosecha *","Harvest name *"),tr("Primer corte","First picking"),true)}
          {input("day",tr("Fecha de cosecha *","Harvest date *"),iso,true)}
        </View>
        <View style={line}>
          {input("amount",tr("Cantidad *","Quantity *"),es?"250,5":"250.5",true)}
          <View style={[s.inputGroup,!small&&s.half]}>
            <Text style={s.label}>{tr("Unidad *","Unit *")}</Text>
            <View style={s.tools}>{["kg","g","lb"].map(u=>choice("unit",u,u))}</View>
          </View>
        </View>
        <Text style={s.sub}>{tr("Hasta tres decimales. Escribe los miles sin separadores.","Up to three decimals. Do not use thousands separators.")}</Text>
      </>:<>
        <View style={line}>
          {input("name",tr("Nombre de la siembra *","Planting name *"),tr("Cafetal norte","North coffee block"),true)}
          {input("variety",tr("Variedad","Variety"),"Bourbon",true)}
        </View>
        {editing?<Text style={s.label}>{tr("Cultivo","Crop")} · {cropName(editing.crop_type_id)}</Text>:<>
          <Text style={s.label}>{tr("Cultivo *","Crop type *")}</Text>
          <View style={s.tools}>{activeTypes.map(r=>choice("crop",r.id,r.name))}</View>
        </>}
        <Text style={s.label}>{tr("Método de cultivo *","Growing method *")}</Text>
        <View style={s.tools}>{(["perennial","cycle"] as const).map(m=>choice("method",m,method(m)))}</View>
        <View style={line}>
          {input("start",tr("Fecha de inicio","Start date"),iso,true)}
          {input("end",tr("Fecha de fin","End date"),iso,true)}
        </View>
      </>}
      {!types&&input("notes",tr("Notas","Notes"))}
      {message}
      <View style={[s.actions,small&&s.mobileActions]}>
        {button(cancel,"close-outline",back)}
        {button(busy?tr("Guardando…","Saving…"):action,"checkmark-outline",save,"primary")}
      </View>
    </View>
  );
  const status=(on:boolean)=>on?tr(types?"Activo":"Activa","Active"):tr(types?"Inactivo":"Inactiva","Inactive");
  const badge=(on:boolean)=>(
    <View style={[s.badge,!on&&s.off]}>
      {icon(on?"checkmark-circle-outline":"pause-circle-outline",16,on?c.accentText:muted)}
      <Text style={on?s.good:s.sub}>{status(on)}</Text>
    </View>
  );
  const card=(r:Row)=>{
    const p=isPlanting(r)?r:null, h=isHarvest(r)?r:null;
    const desc=p?[cropName(p.crop_type_id),p.variety,method(p.growing_method)].filter(Boolean).join("  ·  "):
      h?pretty(h.harvest_date):"";
    const change=r.is_active?tr("Desactivar","Deactivate"):tr("Activar","Activate");
    const notes=p?.notes||h?.notes;
    return <View key={r.id} style={[s.card,small&&s.tight]}>
      <View style={[s.between,small&&s.stack]}>
        <View style={s.identity}>
          <View style={s.tile}>{icon(h?"basket-outline":p?"leaf-outline":"layers-outline",24)}</View>
          <View style={s.details}>
            <Text style={s.h2}>{r.name}</Text>
            {!!desc&&<Text style={s.sub}>{desc}</Text>}
          </View>
        </View>
        <View style={s.facts}>
          {h&&<Text style={s.area}>{Number(h.quantity).toLocaleString(es?"es-SV":"en-US",{maximumFractionDigits:3})} {h.unit}</Text>}
          {badge(r.is_active)}
        </View>
      </View>
      {p&&!!(p.established_on||p.ended_on)&&<View style={s.identity}>
        {icon("calendar-outline",17,muted)}
        <Text style={s.sub}>{[p.established_on&&tr("Inicio · ","Start · ")+pretty(p.established_on),
          p.ended_on&&tr("Fin · ","End · ")+pretty(p.ended_on)].filter(Boolean).join("     ")}</Text>
      </View>}
      {!!notes&&<Text style={s.sub}>{notes}</Text>}
      {p&&<>
        <View style={s.rule}/>
        {permitted&&confirm===p.id?<>
          <Text style={s.label}>{es?"¿"+change+" la siembra «"+p.name+"»?":change+" “"+p.name+"”?"}</Text>
          <View style={s.actions}>
            {button(cancel,"close-outline",()=>setConfirm(null))}
            {button(tr("Confirmar","Confirm"),"checkmark-outline",()=>toggle(p),"primary")}
          </View>
        </>:<View style={[s.between,small&&s.stack]}>
          {permitted&&<View style={s.tools}>
            {button(tr("Editar","Edit"),"create-outline",()=>open(p),"outline",tr("Editar ","Edit ")+p.name)}
            {button(change,p.is_active?"pause-circle-outline":"play-circle-outline",()=>{
              setConfirm(p.id);setError("");setNotice("");
            },"plain",change+" "+p.name)}
          </View>}
          <View style={s.end}>{button(tr("Ver cosechas","View harvests"),"arrow-forward-outline",()=>{
            if(!lock.current && belongs(p))router.push({pathname:"/harvests",params:{plantingId:p.id}});
          },"plain",tr("Ver cosechas de ","View harvests for ")+p.name)}</View>
        </View>}
      </>}
      {h&&<>
        <View style={s.rule}/>
        <Text style={s.area}>{balanceText(h,es)}</Text>
        <Text style={s.sub}>{tr("Los lotes inactivos conservan su cantidad.","Inactive lots retain their quantity.")}</Text>
        {!!h.pending_id&&<Text style={s.sub}>{tr("Completa la cantidad en el catálogo","Complete the quantity in the catalog")} · {h.pending_id}</Text>}
      </>}
      {h&&h.is_active&&makeLot&&h.pending_id&&<View style={s.end}>
        {button(tr("Ver lote pendiente","View pending lot"),"arrow-forward-outline",()=>{
          if(!lock.current&&h.pending_id)router.push({pathname:"/lot/[id]",params:{id:h.pending_id}});
        },"plain")}
      </View>}
      {h&&h.is_active&&makeLot&&(h.available??0)>0&&<>
        <View style={s.rule}/>
        <View style={s.end}>{button(tr("Crear lote","Create lot"),"add-circle-outline",()=>{
          if(!lock.current && data?.harvests.includes(h) && h.organization_id===orgId && h.planting_id===parentId)
            router.push({pathname:"/create-lot",params:{harvestId:h.id}});
        },"plain",tr("Crear lote de ","Create lot from ")+h.name)}</View>
      </>}
    </View>;
  };
  const chip=(key:Filter,text:string,n:number)=>(
    <Pressable accessibilityRole="button" accessibilityState={{selected:filter===key}} disabled={busy}
      onPress={()=>{setConfirm(null);setFilter(key);}} style={[s.chip,filter===key&&s.primary]}>
      <Text style={[s.label,filter===key&&s.white]}>{text}  {n}</Text>
    </Pressable>
  );
  const tab=(key:"planting"|"crop",name:string,n:number)=>(
    <Pressable accessibilityRole="tab" accessibilityState={{selected:section===key}} disabled={busy}
      onPress={()=>changeSection(key)} style={[s.tab,section===key&&s.current]}>
      {icon(key==="planting"?"leaf-outline":"layers-outline",18,section===key?c.accentText:muted)}
      <Text style={[s.label,section===key?s.good:s.sub]}>{name}  {n}</Text>
    </Pressable>
  );
  const searchHint=harvests?tr("Buscar por cosecha o fecha","Search by harvest or date"):
    types?tr("Buscar cultivo","Search crop types"):tr("Buscar siembra, cultivo o variedad","Search planting, crop or variety");
  const needsType=section==="planting"&&!activeTypes.length;
  const list=state==="loading"?<View style={s.empty}><ActivityIndicator color={c.accentText}/></View>:
    state!=="ready"||!data?<View style={s.card}>
      <Text accessibilityRole="alert" style={s.label}>{state==="missing"?
        harvests?tr("La siembra no está disponible.","Planting unavailable."):tr("La parcela no está disponible.","Field unavailable."):
        tr("No se pudo cargar la lista.","Could not load the list.")}</Text>
      {button(tr("Reintentar","Retry"),"refresh-outline",refresh)}
    </View>:<>
      {!harvests&&<View accessibilityRole="tablist" style={s.tabs}>
        {tab("planting",tr("Siembras","Plantings"),data.plantings.length)}
        {tab("crop",tr("Tipos de cultivo","Crop types"),crops.length)}
      </View>}
      {types&&<Text style={s.sub}>{tr("Estos cultivos se comparten entre las parcelas de tu organización.",
        "These crop types are shared across your organization’s fields.")}</Text>}
      {needsType&&permitted&&<Text style={s.sub}>{tr("Para registrar una siembra, añade un cultivo activo.",
        "Add an active crop type to record a planting.")}</Text>}
      {rows.length>0 && <>
        <View style={[s.search,focus==="query"&&s.focus]}>
          {icon("search-outline",20,muted)}
          <TextInput accessibilityLabel={searchHint} value={query} editable={!busy} autoCapitalize="none" autoCorrect={false}
            onChangeText={v=>{setQuery(v);setConfirm(null);}} style={s.searchInput} placeholder={searchHint}
            placeholderTextColor={muted} onFocus={()=>setFocus("query")} onBlur={()=>setFocus("")}/>
          {!!query&&<Pressable disabled={busy} onPress={()=>setQuery("")} style={s.square}
            accessibilityRole="button" accessibilityLabel={tr("Borrar búsqueda","Clear search")}>{icon("close-circle-outline",20)}</Pressable>}
        </View>
        <View style={s.tools}>
          {chip("all",tr(types?"Todos":"Todas","All"),rows.length)}
          {chip("active",tr(types?"Activos":"Activas","Active"),active)}
          {chip("inactive",tr(types?"Inactivos":"Inactivas","Inactive"),rows.length-active)}
        </View>
      </>}
      {notice?<Text accessibilityLiveRegion="polite" style={s.good}>{tr("Se guardó ","Saved ")+notice+"."}</Text>:null}
      {message}
      {visible.map(card)}
      {!visible.length&&<View style={[s.card,s.empty]}>
        {icon(rows.length?"search-outline":harvests?"basket-outline":"leaf-outline",33)}
        <Text style={s.h2}>{rows.length?tr("Sin resultados","No results"):harvests?
          tr("Aún no hay cosechas","No harvests yet"):types?tr("Aún no hay cultivos","No crop types yet"):tr("Aún no hay siembras","No plantings yet")}</Text>
        {rows.length?button(tr("Limpiar filtros","Clear filters"),"close-outline",clear):
          <Text style={s.sub}>{harvests?tr("Aquí aparecerán las cosechas de esta siembra.","This planting’s harvests will appear here."):
            types?tr("Aquí aparecerán los cultivos de tu organización.","Your organization’s crop types will appear here."):
            tr("Aquí aparecerán las siembras de esta parcela.","This field’s plantings will appear here.")}</Text>}
      </View>}
    </>;
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS==="ios"?"padding":undefined} keyboardVerticalOffset={60}>
      <ScrollView key={draft?"form":"list"} contentContainerStyle={[s.page,small&&s.mobile]} keyboardShouldPersistTaps="handled">
        <View style={s.between}>
          {button(draft?tr("Volver a la lista","Back to list"):!data?tr("Volver","Back"):
            harvests?tr("Volver a cultivos","Back to crops"):tr("Volver a parcelas","Back to fields"),"arrow-back-outline",back,"plain")}
          {!draft&&state==="ready"&&<Pressable accessibilityRole="button" accessibilityLabel={tr("Actualizar","Refresh")}
            style={s.square} disabled={busy} onPress={refresh}>{icon("refresh-outline",21)}</Pressable>}
        </View>
        <View style={[s.between,small&&s.stack]}>
          <View style={s.details}>
            <Text style={s.brand}>CampoTrace</Text>
            <Text accessibilityRole="header" style={[s.title,small&&s.smallTitle]}>
              {draft?editing?tr("Editar siembra","Edit planting"):add:title}
            </Text>
            <View style={s.identity}>
              {icon("business-outline",17,muted)}
              <Text style={s.sub}>{[orgName,data?.field.name,data?.source?.name].filter(Boolean).join("  /  ")}</Text>
            </View>
            {data&&!(data.source??data.field).is_active&&<Text style={s.sub}>{harvests?
              tr("Siembra inactiva","Inactive planting"):tr("Parcela inactiva","Inactive field")}</Text>}
          </View>
          {!draft&&permitted&&button(needsType?tr("Nuevo cultivo","New crop type"):add,"add-circle-outline",()=>{
            if(needsType)setSection("crop");
            open();
          },"primary")}
        </View>
        {form??list}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const make = (c:typeof colors.light|typeof colors.dark)=>{
  const muted=c===colors.light?"#506359":c.textSecondary;
  return StyleSheet.create({
    tabs:{flexDirection:"row",flexWrap:"wrap",gap:12,borderBottomWidth:1,borderColor:c.border},
    tab:{flexDirection:"row",gap:7,minHeight:46,alignItems:"center",justifyContent:"center",paddingHorizontal:4,borderBottomWidth:3,borderBottomColor:"transparent",maxWidth:"100%"},
    current:{borderBottomColor:c.accentText},
    option:{flexDirection:"row",alignItems:"center",gap:6,maxWidth:"100%"},
    selected:{borderColor:c.accentText,backgroundColor:c.surfaceSecondary},
    screen:{flex:1,backgroundColor:c.background},
    center:{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:c.background},
    page:{width:"100%",maxWidth:layout.maxContentWidth,alignSelf:"center",paddingHorizontal:20,paddingTop:10,paddingBottom:52,gap:16},
    mobile:{paddingHorizontal:13,paddingTop:5,gap:12},
    title:{fontWeight:"900",fontSize:34,letterSpacing:-1,color:c.text},
    smallTitle:{fontSize:29},
    brand:{fontWeight:"800",fontSize:13,letterSpacing:1.6,color:c.accentText},
    h2:{fontSize:19,fontWeight:"800",color:c.text,flexShrink:1},
    label:{fontSize:15,fontWeight:"600",color:c.text,flexShrink:1},
    sub:{fontSize:15,lineHeight:21,color:muted,flexShrink:1},
    error:{color:c.error,fontWeight:"600",fontSize:15},
    actions:{flexDirection:"row",justifyContent:"flex-end",gap:10,flexWrap:"wrap"},
    mobileActions:{flexDirection:"column-reverse",alignItems:"stretch"},
    line:{flexDirection:"row",gap:16},
    between:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:14},
    stack:{flexDirection:"column",alignItems:"stretch"},
    identity:{flexDirection:"row",alignItems:"center",flexShrink:1,gap:10},
    details:{flexShrink:1,minWidth:0,gap:6},
    tile:{width:46,height:46,backgroundColor:c.surfaceSecondary,alignItems:"center",justifyContent:"center",borderRadius:13},
    card:{backgroundColor:c.surface,borderColor:c.border,borderWidth:1,borderRadius:18,padding:20,gap:14},
    tight:{padding:14,gap:12},
    rule:{height:1,backgroundColor:c.border},
    empty:{alignItems:"center",justifyContent:"center",minHeight:175},
    button:{minHeight:44,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8,borderRadius:11,paddingHorizontal:15,paddingVertical:10,maxWidth:"100%"},
    square:{alignItems:"center",justifyContent:"center",minHeight:44,minWidth:44},
    plain:{paddingHorizontal:0},
    outline:{borderWidth:1,borderColor:c.border,backgroundColor:c.surface},
    link:{color:c.accentText,fontSize:15,fontWeight:"700",flexShrink:1},
    fade:{opacity:0.58},
    facts:{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:14},
    badge:{flexDirection:"row",gap:6,alignItems:"center",backgroundColor:c===colors.light?colors.brand.primaryLight:"#193B2C",borderRadius:20,paddingHorizontal:12,paddingVertical:6},
    off:{backgroundColor:c.surfaceSecondary},
    area:{fontSize:16,fontWeight:"700",color:c.text},
    good:{fontSize:15,fontWeight:"600",color:c.accentText},
    end:{marginLeft:"auto"},
    tools:{flexDirection:"row",alignItems:"center",gap:10,flexWrap:"wrap"},
    chip:{minHeight:44,borderColor:c.border,borderWidth:1,borderRadius:24,backgroundColor:c.surface,justifyContent:"center",paddingHorizontal:14,paddingVertical:10},
    primary:{backgroundColor:colors.brand.primary,borderColor:colors.brand.primary},
    white:{color:"#FFFFFF"},
    search:{minHeight:52,minWidth:0,borderWidth:1,borderColor:c.border,borderRadius:13,paddingHorizontal:14,backgroundColor:c.surface,flexDirection:"row",gap:10,alignItems:"center"},
    searchInput:{flex:1,minWidth:0,minHeight:48,color:c.text,fontSize:16},
    input:{minHeight:46,minWidth:0,borderWidth:1,borderColor:c.border,borderRadius:10,backgroundColor:c.surfaceSecondary,padding:12,fontSize:16,color:c.text},
    focus:{borderColor:c.accentText},
    notes:{minHeight:90,textAlignVertical:"top"},
    inputGroup:{gap:7,minWidth:0},
    half:{flex:1},
  });
};
const styles={light:make(colors.light),dark:make(colors.dark)};
