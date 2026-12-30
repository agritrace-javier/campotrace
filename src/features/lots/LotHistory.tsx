import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../../theme/tokens";
import type { Lot } from "./lots";
import { readHistory, type History } from "./lotHistoryData";

type Props = { orgId:string; lot:Lot; es:boolean; theme:"light"|"dark" };
type Result = { status:"loading"|"missing"|"error" } | { status:"ready"; data:History };
type Icon = keyof typeof Ionicons.glyphMap;
type Stage = { icon:Icon; label:string; name:string; detail?:string; active:boolean };

export function LotHistory({orgId,lot,es,theme}:Props) {
  const [open,setOpen] = useState(false);
  const [revision,setRevision] = useState(0);
  const s=styles[theme], ink=colors[theme].accentText;
  const title=es?"Historial agrícola":"Farm history";
  if (!orgId || lot.organization_id!==orgId) return null;
  return (
    <View style={s.card}>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} accessibilityLabel={title}
        onPress={()=>setOpen(v=>!v)} style={({pressed})=>[s.trigger,pressed&&s.pressed]}>
        <Ionicons name="git-branch-outline" size={23} color={ink}/>
        <View style={s.body}>
          <Text style={s.title}>{title}</Text>
          <View style={s.lock}>
            <Ionicons name="lock-closed-outline" size={13} color={ink}/>
            <Text style={s.caption}>{es?"Uso interno · Fuera del QR":"Internal only · Excluded from QR"}</Text>
          </View>
        </View>
        <Ionicons name={open?"chevron-up-outline":"chevron-down-outline"} size={20} color={ink}/>
      </Pressable>
      {open && <View style={s.content}>
        {lot.harvest_id?.trim() ?
          <HistoryBody key={JSON.stringify([orgId,lot.id,lot.harvest_id,revision])} orgId={orgId}
            harvestId={lot.harvest_id} lotDate={lot.harvestDate} es={es} theme={theme}
            reload={()=>setRevision(v=>v+1)}/> :
          <Text style={s.help}>{es?"Este lote no tiene una cosecha vinculada.":"This lot has no linked harvest."}</Text>}
      </View>}
    </View>
  );
}

function displayDate(day:string|null,es:boolean) {
  if (!day) return "";
  const date=new Date(day+"T00:00:00Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==day) return day;
  try {
    return date.toLocaleDateString(es?"es-SV":"en-US",{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"});
  } catch { return day; }
}

type BodyProps = Omit<Props,"lot"> & { harvestId:string; lotDate:string; reload:()=>void };

function HistoryBody({orgId,harvestId,lotDate,es,theme,reload}:BodyProps) {
  const [result,setResult]=useState<Result>({status:"loading"});
  const s=styles[theme], ink=colors[theme].accentText;
  const tr=(a:string,b:string)=>es?a:b;
  useEffect(()=>{
    const req = new AbortController();
    void readHistory(orgId,harvestId,req.signal).then(data=>{
      if (!req.signal.aborted) setResult(data?{status:"ready",data}:{status:"missing"});
    }).catch(()=>{
      if (!req.signal.aborted) setResult({status:"error"});
    });
    return ()=>req.abort();
  },[orgId,harvestId]);

  const refresh=(
    <Pressable accessibilityRole="button" onPress={reload} style={({pressed})=>[s.action,pressed&&s.pressed]}>
      <Ionicons name="refresh-outline" size={17} color={ink}/>
      <Text style={s.link}>{result.status==="ready"?tr("Actualizar","Refresh"):tr("Reintentar","Retry")}</Text>
    </Pressable>
  );
  if (result.status==="loading") return (
    <View style={s.trigger}>
      <ActivityIndicator color={ink}/>
      <Text style={s.help} accessibilityLiveRegion="polite">{tr("Consultando el origen…","Loading origin…")}</Text>
    </View>
  );
  if (result.status!=="ready") return (
    <View style={s.body}>
      <Text style={s.help} accessibilityRole="alert">{result.status==="missing"?
        tr("No está disponible el recorrido completo de este lote.","The full history of this lot is unavailable."):
        tr("No se pudo cargar el historial. Revisa tu conexión.","Could not load history. Check your connection.")}</Text>
      {refresh}
    </View>
  );

  const {farm,field,crop,planting,harvest}=result.data;
  const start=displayDate(planting.established_on,es),end=displayDate(planting.ended_on,es);
  const day=displayDate(harvest.harvest_date,es);
  const total=Number(harvest.quantity);
  const amount=Number.isFinite(total)&&total>0?
    total.toLocaleString(es?"es-SV":"en-US",{maximumFractionDigits:3})+" "+harvest.unit:"";
  const stages:Stage[]=[
    {label:tr("Finca","Farm"),icon:"home-outline",name:farm.name,active:farm.is_active,
      detail:[farm.municipality,farm.region,farm.country].filter(Boolean).join(", ")},
    {label:tr("Parcela","Field"),icon:"grid-outline",name:field.name,active:field.is_active,
      detail:field.code?tr("Código · ","Code · ")+field.code:""},
    {label:tr("Cultivo","Crop"),icon:"leaf-outline",name:crop.name,active:crop.is_active,
      detail:[planting.variety,planting.growing_method==="perennial"?tr("Perenne","Perennial"):
        planting.growing_method==="cycle"?tr("Por ciclo","Growing cycle"):""].filter(Boolean).join(" · ")},
    {label:tr("Siembra","Planting"),icon:"calendar-outline",name:planting.name,active:planting.is_active,
      detail:[start&&tr("Inicio · ","Start · ")+start,end&&tr("Fin · ","End · ")+end].filter(Boolean).join("   ")},
    {label:tr("Cosecha","Harvest"),icon:"basket-outline",name:harvest.name,active:harvest.is_active,
      detail:[day,amount&&tr("Total cosechado · ","Total harvested · ")+amount].filter(Boolean).join("   ")},
  ];
  return (
    <View>
      {stages.map((row,i)=>(
        <View key={row.icon} style={s.row}>
          <View style={s.rail}>
            <View style={s.node}><Ionicons name={row.icon} color={ink} size={19}/></View>
            {i<stages.length-1&&<View style={s.connector}/>}
          </View>
          <View style={[s.body,s.info]}>
            <Text style={s.label}>{row.label}{row.active===false?tr(" · Registro inactivo"," · Inactive record"):""}</Text>
            <Text selectable style={s.value}>{row.name||"—"}</Text>
            {!!row.detail&&<Text selectable style={s.help}>{row.detail}</Text>}
          </View>
        </View>
      ))}
      {!!lotDate && !!harvest.harvest_date && lotDate!==harvest.harvest_date && (
        <View style={s.warning}>
          <Ionicons name="alert-circle-outline" color={ink} size={20}/>
          <Text style={s.help}>{tr("La fecha del lote (","The lot date (")+displayDate(lotDate,es)+
            tr(") difiere de la fecha de cosecha (",") differs from the harvest date (")+day+")."}</Text>
        </View>
      )}
      <View style={s.footer}>
        <Text style={s.caption}>{tr("Datos actuales de los registros vinculados.","Current details from linked records.")}</Text>
        {refresh}
      </View>
    </View>
  );
}

function make(c:typeof colors.light|typeof colors.dark) {
  const muted=c===colors.light?"#506359":c.textSecondary;
  return StyleSheet.create({
    card:{padding:16,borderRadius:18,borderColor:c.border,borderWidth:1,backgroundColor:c.surface},
    trigger:{minHeight:46,flexDirection:"row",alignItems:"center",gap:12},
    title:{fontSize:17,fontWeight:"800",color:c.text},
    lock:{alignItems:"center",gap:5,flexDirection:"row"},
    body:{flex:1,minWidth:0,gap:3},
    caption:{color:muted,fontSize:13,lineHeight:18,flexShrink:1},
    content:{borderTopWidth:1,borderColor:c.border,marginTop:12,paddingTop:16},
    row:{flexDirection:"row",gap:13},
    rail:{alignItems:"center",width:38},
    node:{width:38,height:38,borderRadius:19,backgroundColor:c.surfaceSecondary,alignItems:"center",justifyContent:"center"},
    connector:{width:2,flex:1,backgroundColor:c.border,marginVertical:4},
    info:{paddingBottom:16},
    label:{fontSize:13,fontWeight:"600",color:c.accentText},
    value:{fontSize:16,lineHeight:21,fontWeight:"700",color:c.text},
    help:{fontSize:14,lineHeight:20,flexShrink:1,color:muted},
    action:{minHeight:44,alignItems:"center",flexDirection:"row",gap:6,alignSelf:"flex-start"},
    pressed:{opacity:0.65},
    link:{fontSize:14,fontWeight:"600",color:c.accentText,flexShrink:1},
    warning:{padding:12,flexDirection:"row",gap:8,borderRadius:12,backgroundColor:c.surfaceSecondary,marginBottom:12},
    footer:{borderTopWidth:1,borderColor:c.border,paddingTop:8,flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",columnGap:12},
  });
}
const styles={light:make(colors.light),dark:make(colors.dark)};
