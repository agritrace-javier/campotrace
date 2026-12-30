import { allocation, balanceText, mass } from "./allocation";
import { Ionicons } from "@expo/vector-icons";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from "react-native";
import { colors, layout } from "../../theme/tokens";
import type { Harvest } from "../harvests/harvestsService";

type Field = [string, (value: string) => void];
type Source = {
  mode: "create";
  items?: Harvest[];
  error: string | null;
  retry: () => void;
  selectedId: string;
  select: (id: string) => void;
} | {
  mode: "edit";
  id: string;
  published: boolean;
  date: string;
  setDate?: (value: string) => void;
};
type Props = {
  allocation: { harvest?:Harvest; check:ReturnType<typeof allocation>; value:string;
    change:(v:string)=>void; refresh:()=>void; loading?:boolean };
  es: boolean;
  theme: "light" | "dark";
  organization: string;
  source: Source;
  enName: Field; esName: Field; origin: Field; batch: Field; notes: Field;
  photos: string[];
  preview: (uri: string) => ReactNode;
  add: () => void; remove: (uri: string) => void;
  cancel?: () => void; draftStatus?: string; draftWarning?: boolean;
  busy: boolean; error: string | null;
  back: () => void; save: () => void;
};

export function LotForm(p: Props) {
  const { es, source, busy } = p;
  const { width, fontScale } = useWindowDimensions();
  const space = width / Math.max(fontScale, 1);
  const narrow = space < 890;
  const small = space < 610;
  const [focus, setFocus] = useState("");
  const [query, setQuery] = useState("");
  const c = colors[p.theme];
  const s = styles[p.theme];
  const accent = c.accentText;
  const muted = p.theme === "light" ? "#506359" : c.textSecondary;
  const creating = source.mode === "create";
  const chosen = creating ? source.items?.find(h => h.id === source.selectedId) : undefined;
  const max = creating ? 5 : 12;
  const full = p.photos.length >= max;
  const a=p.allocation;
  const h=a.harvest;
  const canSubmit = !busy && !!a.check.amount && (!creating || !!chosen);
  const title = creating ? (es ? "Crear lote" : "Create lot") : (es ? "Editar lote" : "Edit lot");
  const action = creating ? title : (es ? "Guardar cambios" : "Save changes");
  const published = !creating && source.published;
  const search = creating && (source.items?.length ?? 0) > 4;
  const term = search ? query.trim().toLowerCase() : "";
  const matches = creating ? source.items?.filter(h =>
    [h.name, h.harvest_date, h.id].some(v => v.toLowerCase().includes(term))
  ) : [];
  const input = (id: string, label: string, field: Field, hint: string) => (
    <View key={id} style={s.field}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={field[0]} onChangeText={field[1]} editable={!busy}
        accessibilityLabel={label} placeholder={hint} placeholderTextColor={muted}
        keyboardType={id==="amount"?"decimal-pad":"default"}
        multiline={id === "notes"} autoCapitalize={id === "batch" || id === "date" ? "none" : "sentences"}
        autoCorrect={id === "batch" || id === "date" ? false : undefined}
        onFocus={() => setFocus(id)} onBlur={() => setFocus("")}
        style={[s.input, id === "notes" && s.notes, focus === id && s.focus]}
      />
    </View>
  );
  const head = (name: keyof typeof Ionicons.glyphMap, label: string) => (
    <View style={s.row}>
      <Ionicons name={name} color={accent} size={21}/>
      <Text accessibilityRole="header" style={s.section}>{label}</Text>
    </View>
  );
  const retry = creating ? (
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => {setQuery(""); source.retry();}} style={s.outline}>
      <Ionicons name="refresh-outline" color={accent} size={18}/>
      <Text style={s.link}>{es ? "Recargar cosechas" : "Reload harvests"}</Text>
    </Pressable>
  ) : null;
  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page, small && s.mobile]}>
        <Pressable accessibilityRole="button" onPress={p.back} disabled={busy} style={s.back}>
          <Ionicons name="arrow-back-outline" size={19} color={accent}/>
          <Text style={s.link}>{creating ? (es ? "Volver al catálogo" : "Back to catalog") :
            (es ? "Volver al detalle" : "Back to lot")}</Text>
        </Pressable>
        <View style={s.heading}>
          <Text style={s.brand}>CampoTrace</Text>
          <Text accessibilityRole="header" style={[s.title, small && s.titleSmall]}>{title}</Text>
          <View style={s.row}>
            <Ionicons name="business-outline" color={muted} size={17}/>
            <Text style={s.help}>{p.organization}{!creating ? "   ·   " + source.id : ""}</Text>
          </View>
          {!!p.draftStatus && <Text style={p.draftWarning ? s.error : s.help}
            accessibilityLiveRegion="polite">{p.draftStatus}</Text>}
        </View>
        <View style={[s.grid, narrow && s.stack]}>
          <View style={[s.group, !narrow && s.main]}>
            {creating && (
              <View style={[s.card, small && s.tight]}>
                {head("leaf-outline", es ? "Cosecha de origen" : "Source harvest")}
                {source.error ? <>
                  <Text accessibilityRole="alert" style={s.error}>{es ? "No se pudieron cargar las cosechas." : "Could not load harvests."}</Text>
                  {retry}
                </> : !source.items ? <ActivityIndicator color={accent}/> : !source.items.length ? <>
                  <Text style={s.help}>{es ? "Registra una cosecha activa en esta organización para crear el lote." : "Register an active harvest in this organization to create a lot."}</Text>
                  {retry}
                </> : <>
                  {search && input("search",es ? "Buscar cosecha" : "Find harvest",[query,setQuery],es ? "Nombre, fecha o ID" : "Name, date or ID")}
                  <View style={s.options}>
                    {matches?.map(h => {
                      const on = chosen?.id === h.id;
                      return (
                        <Pressable accessibilityRole="radio" accessibilityState={{checked:on}} key={h.id}
                          onPress={() => {source.select(h.id); setQuery("");}} disabled={busy}
                          style={[s.option, on && s.chosen]}>
                          <Ionicons name={on ? "radio-button-on-outline" : "radio-button-off-outline"} size={21} color={on ? accent : muted}/>
                          <View style={s.optionText}>
                            <Text style={s.label}>{h.name}</Text>
                            <Text style={s.help}>{h.harvest_date}  ·  {h.quantity} {h.unit}</Text>
                            <Text style={s.code}>ID · {h.id}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                    {!matches?.length && <Text style={s.help}>{es ? "Sin resultados. Prueba otra búsqueda." : "No matches. Try a different search."}</Text>}
                  </View>
                  {!!term && chosen && <Text style={s.label}>{es ? "Selección actual" : "Current selection"} · {chosen.name} · {chosen.harvest_date}</Text>}
                </>}
              </View>
            )}
            <View style={[s.card, small && s.tight]}>
              <View style={s.split}>
                {head("scale-outline", es ? "Cantidad de la cosecha" : "Harvest allocation")}
                <Pressable accessibilityRole="button" disabled={busy} onPress={a.refresh}
                  style={s.refresh} accessibilityLabel={es ? "Actualizar saldo" : "Refresh balance"}>
                  <Ionicons name="refresh-outline" color={accent} size={18}/>
                  <Text style={s.link}>{es?"Actualizar saldo":"Refresh balance"}</Text>
                </Pressable>
              </View>
              {h ? <>
                <Text style={s.label}>{h.name} · {mass(h.quantity,h.unit,es)}</Text>
                <Text style={s.help}>{balanceText(h,es)}</Text>
                {creating && !!h.pending_count ? <Text style={s.help}>
                  {es?"Abre este lote en el catálogo":"Open this lot in the catalog"} · {h.pending_id}
                </Text> : <>
                  {input("amount",(es?"Cantidad para este lote":"Amount for this lot")+" ("+h.unit+")",
                    [a.value,a.change],"0.000")}
                  <Text style={s.help}>{es?"Peso antes de procesar · Solo uso interno. Escribe los miles sin separador."
                    :"Weight before processing · Internal only. Omit thousands separators."}</Text>
                </>}
                <Text accessibilityLiveRegion="polite" style={a.check.message ? (a.value || h.pending_count || h.available===0 ? s.error : s.help) : s.amount}>
                  {!!a.check.amount && (es?"Este lote · ":"This lot · ")+mass(a.check.amount,h.unit,es)+"\n"}
                  {a.check.message || (a.check.remaining===undefined
                    ? (es?"El saldo estará disponible al completar los demás lotes.":"Balance available after updating the other lots.")
                    : (es?"Saldo después de guardar · ":"Balance after saving · ")+mass(a.check.remaining,h.unit,es))}
                </Text>
              </> : a.loading ? <ActivityIndicator color={accent}/> :
                <Text style={s.help}>{creating ? (source.selectedId && source.items ? (es?"La cosecha del borrador no está activa o disponible. Elige otra o actualiza el saldo.":"This draft’s harvest is inactive or unavailable. Choose another or refresh the balance.") : (es?"Selecciona una cosecha.":"Select a harvest.")) :
                  (es?"No se pudo cargar la cosecha. Actualiza el saldo.":"Could not load this harvest. Refresh the balance.")}</Text>}
            </View>
            <View style={[s.card, small && s.tight]}>
              {head("cube-outline", es ? "Datos del lote" : "Lot details")}
              <Text style={s.help}>{es ? "Indica el producto en al menos un idioma. Si dejas un nombre vacío, se usará el otro." : "Enter the product in at least one language. A blank name will use the other language."}</Text>
              <View style={[s.pair, small && s.stack]}>
                {input("es",es ? "Producto en español" : "Product in Spanish",p.esName,"Granos de café")}
                {input("en",es ? "Producto en inglés" : "Product in English",p.enName,"Coffee beans")}
              </View>
              <View style={[s.pair, small && s.stack]}>
                {input("origin", es ? "Origen" : "Origin",p.origin,"Santa Ana, El Salvador")}
                {input("batch", es ? "Código de lote" : "Batch",p.batch,"Batch-A1")}
              </View>
              {!creating && (source.setDate
                ? input("date",es ? "Fecha de cosecha (AAAA-MM-DD)" : "Harvest date (YYYY-MM-DD)",[source.date,source.setDate],"2026-10-31")
                : <Text style={s.help}>{es ? "Fecha de la cosecha original" : "Source harvest date"} · {source.date}</Text>)}
              <View style={s.rule}/>
              <View style={s.row}>
                <Ionicons name={published ? "globe-outline" : "qr-code-outline"} size={19} color={accent}/>
                <Text style={s.help}>{published
                  ? (es ? "QR público activo. Los cambios en estos datos aparecerán en la ficha pública al guardar." : "Public QR enabled. Changes to these fields will appear on the public page when saved.")
                  : (es ? "La publicación por QR se gestiona desde el detalle del lote." : "Manage QR publication from the lot details.")}</Text>
              </View>
            </View>
          </View>
          <View style={[s.group, !narrow && s.side]}>
            <View style={[s.card, small && s.tight]}>
              {head("lock-closed-outline", es ? "Uso interno" : "Internal only")}
              <Text style={s.help}>{es ? "Las notas y las fotos quedan fuera de la ficha pública del QR." : "Notes and photos stay off the public QR page."}</Text>
              {input("notes", es ? "Notas del lote (opcional)" : "Lot notes (optional)", p.notes,
                es ? "Observaciones para tu equipo" : "Notes for your team")}
              <View style={s.rule}/>
              <View style={s.split}>
                <Text style={s.label}>{es ? "Fotos privadas" : "Private photos"}</Text>
                <Text style={s.counter}>{p.photos.length}/{max}</Text>
              </View>
              {!!p.photos.length && <View style={s.photos}>
                {p.photos.map((uri, i) => (
                  <View key={i} style={s.photo}>
                    {p.preview(uri)}
                    <Pressable accessibilityRole="button" accessibilityLabel={(es ? "Quitar foto " : "Remove photo ") + (i+1)}
                      disabled={busy} onPress={() => p.remove(uri)} style={s.remove}>
                      <Text style={s.link}>{es ? "Quitar" : "Remove"}</Text>
                    </Pressable>
                  </View>
                ))}
              </View>}
              {!full && <Pressable accessibilityRole="button" onPress={p.add} disabled={busy} style={s.outline}>
                <Ionicons name="images-outline" size={19} color={accent}/>
                <Text style={s.link}>{es ? "Agregar fotos" : "Add photos"}</Text>
              </Pressable>}
              {creating && <Text style={s.help}>{es ? "Puedes añadir hasta 5 fotos al crear el lote y llegar a 12 al editarlo." : "Add up to 5 photos here and up to 12 in total when editing."}</Text>}
            </View>
          </View>
        </View>
        <View style={s.footer}>
          {p.error ? <Text style={s.error} accessibilityRole="alert">{p.error}</Text>
            : creating && !chosen ? <Text style={s.help}>{es ? "Selecciona una cosecha para guardar." : "Select a harvest to save."}</Text> : a.check.message ? <Text style={s.help}>{a.check.message}</Text> : null}
          <View style={[s.actions, small && s.mobileActions]}>
            <Pressable accessibilityRole="button" disabled={busy} style={s.outline} onPress={p.cancel ?? p.back}>
              <Text style={s.link}>{es ? "Cancelar" : "Cancel"}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={!canSubmit} onPress={p.save}
              style={({pressed})=>[s.save, (!canSubmit || pressed) && s.dim]}>
              <Ionicons name={creating ? "add-circle-outline" : "checkmark-outline"} size={21} color="#FFFFFF"/>
              <Text style={s.saveText}>{busy ? (es ? "Procesando…" : "Processing…") : action}</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const make = (c: typeof colors.light | typeof colors.dark) => {
  const muted = c === colors.light ? "#506359" : c.textSecondary;
  return StyleSheet.create({
    screen:{flex:1,backgroundColor:c.background},
    page:{width:"100%",maxWidth:layout.maxContentWidth,alignSelf:"center",paddingHorizontal:20,paddingTop:8,paddingBottom:50,gap:18},
    mobile:{paddingHorizontal:12,gap:12},
    back:{flexDirection:"row",alignItems:"center",alignSelf:"flex-start",minHeight:44,gap:8},
    heading:{gap:6},
    title:{fontSize:34,fontWeight:"900",letterSpacing:-1,color:c.text},
    titleSmall:{fontSize:28},
    brand:{color:c.accentText,fontSize:13,letterSpacing:1.6,fontWeight:"800"},
    row:{flexDirection:"row",alignItems:"center",gap:9},
    grid:{flexDirection:"row",gap:18,alignItems:"flex-start"},
    main:{flex:1.6,minWidth:0},
    side:{flex:1,minWidth:0},
    group:{gap:16},
    stack:{flexDirection:"column",alignItems:"stretch"},
    pair:{flexDirection:"row",gap:14},
    field:{flexGrow:1,flexShrink:1,flexBasis:"auto",minWidth:0,gap:6},
    card:{padding:20,backgroundColor:c.surface,borderRadius:18,borderWidth:1,borderColor:c.border,gap:14},
    tight:{padding:14},
    section:{fontSize:19,color:c.text,fontWeight:"800",flexShrink:1},
    label:{fontWeight:"600",color:c.text,fontSize:15,lineHeight:21,flexShrink:1},
    help:{fontSize:14,color:muted,lineHeight:20,flexShrink:1},
    code:{fontSize:12,lineHeight:17,color:muted,flexShrink:1},
    options:{gap:8},
    option:{flexDirection:"row",alignItems:"center",gap:12,padding:12,borderWidth:1,borderRadius:12,borderColor:c.border},
    chosen:{borderColor:c.accentText,backgroundColor:c===colors.light ? colors.brand.primaryLight : "#193B2C"},
    optionText:{flex:1,gap:2,minWidth:0},
    input:{borderWidth:1,borderColor:c.border,minWidth:0,width:"100%",color:c.text,backgroundColor:c.surfaceSecondary,
      borderRadius:10,paddingVertical:11,paddingHorizontal:12,fontSize:16,minHeight:46},
    notes:{minHeight:105,textAlignVertical:"top"},
    focus:{borderColor:c.accentText},
    rule:{height:1,backgroundColor:c.border},
    photos:{flexDirection:"row",gap:10,flexWrap:"wrap"},
    photo:{width:100,borderRadius:10,overflow:"hidden",backgroundColor:c.surfaceSecondary},
    remove:{minHeight:44,justifyContent:"center",alignItems:"center"},
    counter:{color:c.accentText,backgroundColor:c.surfaceSecondary,paddingHorizontal:10,paddingVertical:4,borderRadius:14,fontSize:14,fontWeight:"700"},
    refresh:{flexDirection:"row",alignItems:"center",gap:6,minHeight:44},
    amount:{color:c.accentText,fontSize:15,fontWeight:"700",lineHeight:22},
    split:{flexDirection:"row",justifyContent:"space-between",gap:8,alignItems:"center",flexWrap:"wrap"},
    outline:{borderColor:c.border,borderRadius:12,borderWidth:1,paddingHorizontal:16,paddingVertical:10,minHeight:47,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:8,backgroundColor:c.surface},
    link:{color:c.accentText,fontWeight:"700",fontSize:15,flexShrink:1,textAlign:"center"},
    save:{backgroundColor:colors.brand.primary,borderRadius:12,minHeight:48,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,paddingVertical:11,paddingHorizontal:20},
    saveText:{fontSize:16,fontWeight:"700",color:"#fff",flexShrink:1,textAlign:"center"},
    dim:{opacity:0.6},
    footer:{borderTopWidth:1,borderColor:c.border,paddingTop:15,gap:12,alignItems:"flex-end",flexDirection:"column"},
    error:{color:c.error,fontWeight:"600",fontSize:15,lineHeight:22},
    actions:{flexDirection:"row",gap:12},
    mobileActions:{alignSelf:"stretch",flexDirection:"column-reverse",gap:8},
  });
};
const styles={light:make(colors.light),dark:make(colors.dark)};
