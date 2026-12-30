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
import { createFarm, getFarms } from "./farmsService";
import type { Farm } from "./types";
import { createField, getFieldsByFarm, updateField, type Field } from "../fields/fieldsService";

type Context = {
  farmId?: string;
  orgId: string;
  orgName: string;
  uid: string;
  manage: boolean;
  es: boolean;
  theme: "light" | "dark";
};
type Row = Farm | Field;
type Icon = keyof typeof Ionicons.glyphMap;
type Filter = "all" | "active" | "inactive";
const empty = {
  name:"", country:"", region:"", municipality:"", code:"", area:"", soil:"", elevation:"", description:"",
};

function isField(row: Row): row is Field {
  return "farm_id" in row;
}
function numberValue(input: string) {
  if (!input.trim()) return null;
  const value = input.trim().replace(",", ".");
  return /^(?:\d+\.?\d*|\.\d+)$/.test(value) ? Number(value) : NaN;
}
function normalized(text: string) {
  return text.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
}
function matches(row: Row, query: string) {
  const extra = isField(row) ? [row.code, row.soil_type] : [row.country, row.region, row.municipality];
  return normalized([row.name,...extra].join(" ")).includes(normalized(query));
}

export function FarmDirectory({farmId}: {farmId?: string}) {
  const { user, organization, isAuthenticated, isLoading, hasActiveMembership, can } = useAuth();
  const { lang, themeName } = useLots();
  if (isLoading) return <View style={styles[themeName].center}><ActivityIndicator /></View>;
  if (!isAuthenticated || !user?.id) return <Redirect href="/login"/>;
  if (!hasActiveMembership || !organization?.id) return <Redirect href="/organization-setup"/>;
  const manage = can("farms.manage");
  // A new user, role, farm or organization gets an independent list and draft.
  return <Directory key={JSON.stringify([user.id,organization.id,farmId,manage])}
    farmId={farmId} orgId={organization.id} orgName={organization.name} uid={user.id}
    es={lang === "es"} theme={themeName} manage={manage}/>;
}

function Directory({farmId,orgId,orgName,uid,es,theme,manage}: Context) {
  const fields = farmId !== undefined;
  const {width,fontScale} = useWindowDimensions();
  const small = width / Math.max(fontScale,1) < 740;
  const s = styles[theme], c = colors[theme];
  const muted = theme === "light" ? "#506359" : c.textSecondary;
  const tr = (spanish:string,english:string) => es ? spanish : english;
  const [parent,setParent] = useState<Farm | null>(null);
  const [rows,setRows] = useState<Row[]>([]);
  const [state,setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [reload,setReload] = useState(0);
  const [filter,setFilter] = useState<Filter>("all");
  const [query,setQuery] = useState("");
  const [draft,setDraft] = useState<typeof empty | null>(null);
  const [editing,setEditing] = useState<Field | null>(null);
  const [focus,setFocus] = useState("");
  const [confirm,setConfirm] = useState<string | null>(null);
  const [error,setError] = useState("");
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  const lock = useRef(false);
  const alive = useRef(false);
  useEffect(()=>{
    let ignore = false;
    alive.current = true;
    setState("loading");
    setRows([]); setParent(null);
    void (async()=>{
      try {
        const farms = (await getFarms(orgId)).filter(f=>f.organization_id === orgId);
        if (ignore) return;
        if (farmId !== undefined) {
          const farm = farms.find(f=>f.id === farmId);
          if (!farm || !farmId) { setState("missing"); return; }
          const children = await getFieldsByFarm(orgId,farm.id);
          if (ignore) return;
          setParent(farm);
          setRows(children.filter(f=>f.organization_id === orgId && f.farm_id === farm.id));
        } else setRows(farms);
        setState("ready");
      } catch { if (!ignore) setState("error"); }
    })();
    return ()=>{ignore=true;alive.current=false;};
  },[orgId,farmId,reload]);

  const permitted = manage && state === "ready" && (!fields || !!parent);
  const active = rows.filter(r=>r.is_active).length;
  const visible = rows.filter(r=>(filter === "all" || r.is_active === (filter === "active")) && matches(r,query));
  const count = (n:number) => n.toLocaleString(es ? "es-SV" : "en-US",{maximumFractionDigits:6});
  const title = fields ? tr("Parcelas","Fields") : tr("Fincas","Farms");
  const add = fields ? tr("Nueva parcela","New field") : tr("Nueva finca","New farm");
  const action = editing ? tr("Guardar cambios","Save changes")
    : fields ? tr("Crear parcela","Create field") : tr("Crear finca","Create farm");
  const clear = ()=>{setQuery("");setFilter("all");};
  const reset = ()=>{setDraft(null);setFocus("");setEditing(null);setError("");setConfirm(null);};
  const back = ()=>{
    if (lock.current) return;
    if (draft) {reset();return;}
    if (router.canGoBack()) router.back();
    else router.replace(fields ? "/farms" : "/dashboard");
  };
  const refresh = ()=>{
    if (lock.current) return;
    setConfirm(null); setNotice(""); setError(""); setState("loading"); setReload(n=>n+1);
  };
  const belongs = (f: Field)=>!!parent && f.organization_id===orgId && f.farm_id===parent.id && rows.includes(f);
  const open = (f?:Field)=>{
    if (!permitted || lock.current || (f && !belongs(f))) return;
    reset();setNotice("");
    if(f) {
      setEditing(f);
      setDraft({...empty,name:f.name,code:f.code??"",area:f.area_hectares?.toString()??"",
        elevation:f.elevation_meters?.toString()??"",soil:f.soil_type??"",description:f.description??""});
    } else setDraft({...empty});
  };
  const commit = async (write:()=>Promise<Row>, expectedId?:string)=>{
    if (!permitted || lock.current) return;
    lock.current=true; setBusy(true); setNotice(""); setError("");
    try {
      const saved = await write();
      if (!alive.current) return;
      if (!saved?.id || saved.organization_id !== orgId || (expectedId && saved.id !== expectedId)
        || fields !== isField(saved) || (isField(saved) && saved.farm_id !== farmId)) {
        setError(tr("Revisa la lista antes de volver a guardar.","Check the list before saving again."));
        return;
      }
      setRows(list=>list.some(r=>r.id===saved.id)
        ? list.map(r=>r.id===saved.id?saved:r) : [saved,...list]);
      reset();clear();
      setNotice(tr("Se guardó ","Saved ")+saved.name+".");
    } catch {
      if (alive.current) setError(tr("No se pudo confirmar el guardado. Revisa los datos y la conexión.",
        "Could not confirm the save. Check the details and connection."));
    } finally {
      lock.current=false;
      if (alive.current) setBusy(false);
    }
  };
  const save = ()=>{
    if (!draft || !permitted || lock.current) return;
    const name = draft.name.trim(), country = draft.country.trim();
    const area = numberValue(draft.area), elevation=numberValue(draft.elevation);
    if (!name) return setError(tr("Escribe el nombre.","Enter a name."));
    if (!fields && !country) return setError(tr("Escribe el país.","Enter a country."));
    if (area!==null && !Number.isFinite(area)) return setError(tr("Usa una superficie igual o mayor que cero.","Enter an area of zero or more."));
    if (elevation!==null && !Number.isFinite(elevation)) return setError(tr("Usa una elevación igual o mayor que cero.","Enter an elevation of zero or more."));
    if (!fields) {
      void commit(()=>createFarm({organizationId:orgId,createdBy:uid,name,country,region:draft.region.trim(),
        municipality:draft.municipality.trim(),totalAreaHectares:area,description:draft.description.trim()}));
      return;
    }
    if (!parent) return;
    const input={name,code:draft.code.trim()||null,area_hectares:area,soil_type:draft.soil.trim()||null,
      elevation_meters:elevation,description:draft.description.trim()||null};
    if (editing) {
      if (belongs(editing)) void commit(()=>updateField(editing.id,input),editing.id);
    } else void commit(()=>createField({...input,organization_id:orgId,farm_id:parent.id}));
  };
  const toggle = (f:Field)=>{
    if (confirm!==f.id || !belongs(f) || draft) return;
    void commit(()=>updateField(f.id,{is_active:!f.is_active}),f.id);
  };
  const icon = (name:Icon, size=18, color:string=c.accentText)=><Ionicons name={name} size={size} color={color}/>;
  const button = (text:string,name:Icon,press:()=>void,kind:"primary"|"outline"|"plain"="outline",label?:string)=>(
    <Pressable accessibilityRole="button" accessibilityLabel={label || text} disabled={busy} onPress={press}
      style={({pressed})=>[s.button,s[kind],(busy||pressed)&&s.fade]}>
      {icon(name,18,kind==="primary"?"#FFFFFF":c.accentText)}
      <Text style={[s.link,kind==="primary"&&s.white]}>{text}</Text>
    </Pressable>
  );
  const fieldInput = (id:keyof typeof empty, label:string, hint="")=>(
    <View style={[s.inputGroup,!small && id!=="description" && id!=="soil" && s.half]}>
      <Text style={s.label}>{label}</Text>
      <TextInput value={draft?.[id] || ""} accessibilityLabel={label} placeholder={hint}
        placeholderTextColor={muted} autoCapitalize={id==="code"?"none":"sentences"}
        keyboardType={id==="area"||id==="elevation"?"decimal-pad":"default"}
        multiline={id==="description"} editable={!busy}
        onFocus={()=>setFocus(id)} onBlur={()=>setFocus("")}
        onChangeText={value=>{setError("");setDraft(old=>old?{...old,[id]:value}:old);}}
        style={[s.input,id==="description" && s.notes,focus===id && s.focus]}/>
    </View>
  );
  const rowStyle = [s.line,small&&s.stack];
  const message = error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null;
  const cancel = tr("Cancelar","Cancel");
  const status = (on:boolean)=>on?tr("Activa","Active"):tr("Inactiva","Inactive");
  const form = draft && (
    <View style={[s.card,small&&s.tight]}>
      <Text style={s.h2}>{fields?tr("Datos de la parcela","Field details"):tr("Datos de la finca","Farm details")}</Text>
      <Text style={s.sub}>{tr("Los campos con * son obligatorios.","Fields marked * are required.")}</Text>
      <View style={rowStyle}>
        {fieldInput("name",fields?tr("Nombre de la parcela *","Field name *"):tr("Nombre de la finca *","Farm name *"),fields?tr("Parcela Norte","North field"):"Finca El Mirador")}
        {fields?fieldInput("code",tr("Código","Code"),"P-01"):fieldInput("country",tr("País *","Country *"),"El Salvador")}
      </View>
      {!fields && <View style={rowStyle}>
        {fieldInput("region",tr("Región o departamento","Region or department"),"Santa Ana")}
        {fieldInput("municipality",tr("Municipio","Municipality"),"Chalchuapa")}
      </View>}
      <View style={rowStyle}>
        {fieldInput("area",tr("Superficie (ha)","Area (ha)"),es?"2,5":"2.5")}
        {fields && fieldInput("elevation",tr("Elevación (m)","Elevation (m)"),"850")}
      </View>
      {fields && fieldInput("soil",tr("Tipo de suelo","Soil type"),tr("Franco arcilloso","Clay loam"))}
      {fieldInput("description",tr("Descripción","Description"))}
      {message}
      <View style={[s.actions,small&&s.mobileActions]}>
        {button(cancel,"close-outline",back)}
        {button(busy?tr("Guardando…","Saving…"):action,"checkmark-outline",save,"primary")}
      </View>
    </View>
  );
  const card = (r:Row)=>{
    const field=isField(r);
    const area=field?r.area_hectares:r.total_area_hectares;
    const location=field?[r.code,r.soil_type,r.elevation_meters!=null?count(r.elevation_meters)+" m":null].filter(Boolean).join("  ·  ")
      :[r.municipality,r.region,r.country].filter(Boolean).join(", ");
    const next=field?tr("Ver cultivos","View crops"):tr("Ver parcelas","View fields");
    const change=r.is_active?tr("Desactivar","Deactivate"):tr("Activar","Activate");
    return (
      <View key={r.id} style={[s.card,small&&s.tight]}>
        <View style={[s.between,small&&s.stack]}>
          <View style={s.identity}>
            <View style={s.tile}>{icon(field?"grid-outline":"leaf-outline",24)}</View>
            <View style={s.details}>
              <Text style={s.h2}>{r.name}</Text>
              {!!location&&<View style={s.identity}>{icon(field?"layers-outline":"location-outline",16,muted)}<Text style={s.sub}>{location}</Text></View>}
            </View>
          </View>
          <View style={s.facts}>
            {area!=null&&<Text style={s.area}>{count(area)} ha</Text>}
            <View style={[s.badge,!r.is_active&&s.off]}>
              {icon(r.is_active?"checkmark-circle-outline":"pause-circle-outline",16,r.is_active?c.accentText:muted)}
              <Text style={r.is_active?s.good:s.sub}>{status(r.is_active)}</Text>
            </View>
          </View>
        </View>
        {!!r.description&&<Text style={s.sub}>{r.description}</Text>}
        <View style={s.rule}/>
        {field&&permitted&&confirm===r.id ? <>
          <Text style={s.label}>{es?"¿"+change+" la parcela «"+r.name+"»?":change+" “"+r.name+"”?"}</Text>
          <View style={s.actions}>
            {button(cancel,"close-outline",()=>setConfirm(null))}
            {button(tr("Confirmar","Confirm"),"checkmark-outline",()=>toggle(r),"primary")}
          </View>
        </> : (
          <View style={[s.between,small&&s.stack]}>
            {field&&permitted&&<View style={s.tools}>
              {button(tr("Editar","Edit"),"create-outline",()=>open(r),"outline",tr("Editar ","Edit ")+r.name)}
              {button(change,r.is_active?"pause-circle-outline":"play-circle-outline",()=>{
                setConfirm(r.id);setError("");setNotice("");
              },"plain",change+" "+r.name)}
            </View>}
            <View style={s.end}>
              {button(next,"arrow-forward-outline",()=>{
                if(field)router.push({pathname:"/crops",params:{fieldId:r.id}});
                else router.push({pathname:"/fields",params:{farmId:r.id}});
              },"plain",next+(es?" de ":" for ")+r.name)}
            </View>
          </View>
        )}
      </View>
    );
  };
  const chip=(key:Filter,text:string,n:number)=>(
    <Pressable accessibilityRole="button" accessibilityState={{selected:filter===key}} disabled={busy}
      onPress={()=>{setConfirm(null);setFilter(key);}} style={[s.chip,filter===key&&s.primary]}>
      <Text style={[s.label,filter===key&&s.white]}>{text}  {n}</Text>
    </Pressable>
  );
  const searchHint = fields ? tr("Buscar por nombre, código o suelo","Search by name, code or soil")
    : tr("Buscar por finca o ubicación","Search by farm or location");
  const list = state==="loading" ? <View style={s.empty}><ActivityIndicator color={c.accentText}/></View>
    :state!=="ready"?<View style={s.card}>
      <Text accessibilityRole="alert" style={s.label}>{state==="missing"?tr("La finca no está disponible.","Farm unavailable."):
        tr("No se pudo cargar la lista.","Could not load the list.")}</Text>
      {button(tr("Reintentar","Retry"),"refresh-outline",refresh)}
    </View>:<>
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
          {chip("all",tr("Todas","All"),rows.length)}
          {chip("active",tr("Activas","Active"),active)}
          {chip("inactive",tr("Inactivas","Inactive"),rows.length-active)}
        </View>
      </>}
      {notice?<Text accessibilityLiveRegion="polite" style={s.good}>{notice}</Text>:null}
      {message}
      {visible.map(card)}
      {!visible.length&&<View style={[s.card,s.empty]}>
        {icon(rows.length?"search-outline":fields?"grid-outline":"leaf-outline",33)}
        <Text style={s.h2}>{rows.length?tr("Sin resultados","No results"):fields?
          tr("Aún no hay parcelas","No fields yet"):tr("Aún no hay fincas","No farms yet")}</Text>
        {rows.length?button(tr("Limpiar filtros","Clear filters"),"close-outline",clear)
          :<Text style={s.sub}>{fields?tr("Aquí aparecerán las parcelas de esta finca.","This farm’s fields will appear here."):
            tr("Aquí aparecerán las fincas de tu organización.","Your organization’s farms will appear here.")}</Text>}
      </View>}
    </>;
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS==="ios"?"padding":undefined} keyboardVerticalOffset={60}>
      <ScrollView key={draft?"form":"list"} contentContainerStyle={[s.page,small&&s.mobile]} keyboardShouldPersistTaps="handled">
        <View style={s.between}>
          {button(draft?tr("Volver a la lista","Back to list"):fields?tr("Volver a fincas","Back to farms"):tr("Volver al panel","Back to dashboard"),
            "arrow-back-outline",back,"plain")}
          {!draft&&state==="ready"&&<Pressable accessibilityRole="button" accessibilityLabel={tr("Actualizar","Refresh")}
            style={s.square} disabled={busy} onPress={refresh}>{icon("refresh-outline",21)}</Pressable>}
        </View>
        <View style={[s.between,small&&s.stack]}>
          <View style={s.details}>
            <Text style={s.brand}>CampoTrace</Text>
            <Text accessibilityRole="header" style={[s.title,small&&s.smallTitle]}>
              {draft?editing?tr("Editar parcela","Edit field"):add:title}
            </Text>
            <View style={s.identity}>
              {icon("business-outline",17,muted)}
              <Text style={s.sub}>{orgName}{parent?"  /  "+parent.name:""}</Text>
            </View>
          </View>
          {!draft&&permitted&&button(add,"add-circle-outline",()=>open(),"primary")}
        </View>
        {form??list}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const make = (c:typeof colors.light|typeof colors.dark)=>{
  const muted=c===colors.light?"#506359":c.textSecondary;
  return StyleSheet.create({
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
