import { Ionicons } from "@expo/vector-icons";
import { useIsFocused, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator, AppState, Platform, Pressable, ScrollView, StyleSheet,
  Text, View, useWindowDimensions,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useLots } from "../../../../src/features/lots/lots-store";
import { getPublicLot, type PublicLot } from "../../../../src/features/lots/publicLotsService";
import { colors, radius, spacing } from "../../../../src/theme/tokens";

type Result =
  | { id: string; state: "error" }
  | { id: string; state: "loaded"; lot: PublicLot | null };

function harvestDate(value: string, es: boolean) {
  if (!value) return "—";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value + "T00:00:00Z");
  if (isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return value;
  try {
    return new Intl.DateTimeFormat(es ? "es-SV" : "en-US", {
      day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
    }).format(date);
  } catch {
    return value;
  }
}

// Decorative field lines. Never use a producer's photo as public artwork.
function Fields({ dark }: { dark: boolean }) {
  const line = dark ? "#639878" : "#77A58A";
  const hill = dark ? "#284B37" : "#D5E9DB";
  return (
    <View aria-hidden={true} accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants" style={s.fields}>
      <Svg width="100%" height="100%" viewBox="0 0 320 166">
        <Circle cx="217" cy="62" r="28" fill={dark ? "#E5B94C" : "#DAA341"} />
        <Path d="M24 121 Q93 41 189 87 Q245 48 320 71 L320 166 L24 166Z" fill={hill} />
        <Path d="M135 90 Q220 138 320 82 L320 166 H0 Q52 79 135 90Z"
          fill={dark ? "#183B2A" : "#E8F3ED"} />
        <Path d="M10 151 Q83 57 193 107 M34 166 Q94 78 194 109 M66 166 Q116 94 194 109 M105 166 Q137 107 194 109 M138 166 Q169 107 207 109 M0 166 Q86 28 223 98 M168 82 Q256 50 320 71 M142 166 Q216 105 320 82 M186 166 Q252 113 320 102 M230 166 Q280 132 320 124 M276 166 L320 146"
          stroke={line} strokeWidth="1.7" fill="none" strokeLinecap="round" />
      </Svg>
    </View>
  );
}

export default function PublicLotScreen() {
  const { id: raw } = useLocalSearchParams<{ id?: string | string[] }>();
  const id = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  const { lang, themeName } = useLots();
  const es = lang === "es";
  const dark = themeName === "dark";
  const p = colors[themeName];
  const styles = themed[themeName];
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 760 && fontScale <= 1.25;
  const focused = useIsFocused();
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    setResult(null);
    if (!focused || !id) return;
    let version = 0;
    function refresh(active: boolean) {
      const request = ++version;
      setResult(null);
      if (!active) return;
      void getPublicLot(id).then(lot => {
        if (version !== request) return;
        if (lot && lot.id !== id) {
          setResult({ id, state: "error" });
          return;
        }
        setResult({ id, state: "loaded", lot });
      }).catch(() => {
        if (version === request) setResult({ id, state: "error" });
      });
    }
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const visibility = () => refresh(!document.hidden);
      const restore = (event: PageTransitionEvent) => { if (event.persisted) visibility(); };
      document.addEventListener("visibilitychange", visibility);
      window.addEventListener("pageshow", restore);
      visibility();
      return () => {
        version++;
        document.removeEventListener("visibilitychange", visibility);
        window.removeEventListener("pageshow", restore);
      };
    }
    const sub = AppState.addEventListener("change", state => refresh(state === "active"));
    refresh(AppState.currentState !== "background");
    return () => { version++; sub.remove(); };
  }, [id, reload, focused]);

  const current = focused && result?.id === id ? result : null;
  const loading = !!id && !current;
  const failed = current?.state === "error";
  const lot = current?.state === "loaded" ? current.lot : null;
  const retry = () => { setResult(null); setReload(n => n + 1); };
  const details = lot ? [
    { icon: "calendar-outline", label: es ? "Fecha de cosecha" : "Harvest date", value: harvestDate(lot.harvest_date, es) },
    { icon: "layers-outline", label: es ? "Partida" : "Batch", value: lot.batch },
    { icon: "barcode-outline", label: es ? "Código de lote" : "Lot ID", value: lot.id },
  ] as const : [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={s.content}>
      <View style={[s.wrap, wide && s.wrapWide]}>
        <View style={s.brandRow}>
          <Text style={[s.brand, styles.accent]}>CampoTrace</Text>
          <View style={[s.line, styles.rule]} />
          <Text style={[s.caption, styles.muted]}>{es ? "Trazabilidad" : "Traceability"}</Text>
        </View>
        {lot ? (
          <>
            <View style={[s.card, styles.surface]}>
              <View style={[s.hero, styles.tinted, wide && s.roomy]}>
                {wide && <Fields dark={dark} />}
                <View style={[s.block, wide && s.left]}>
                  <Text style={[s.kicker, styles.accent]}>{es ? "ORIGEN DEL PRODUCTO" : "PRODUCT ORIGIN"}</Text>
                  <Text selectable accessibilityRole="header" style={[s.title, wide && s.large, styles.ink]}>
                    {(es ? lot.product_es || lot.product_en : lot.product_en || lot.product_es) || "—"}
                  </Text>
                  <View style={s.row}>
                    <Ionicons name="location-outline" size={21} color={p.accentText} />
                    <Text selectable style={[s.place, styles.ink]}>{lot.origin || "—"}</Text>
                  </View>
                </View>
              </View>
              <View style={[s.grid, wide && s.columns, wide && s.roomy]}>
                {details.map(({ icon, label, value }, i) => (
                  <View key={icon} style={[
                    s.item, wide && { flex: i === 2 ? 1.4 : 1 },
                    i > 0 && (wide ? s.splitLeft : s.splitTop), styles.rule,
                  ]}>
                    <View style={s.row}>
                      <Ionicons name={icon} size={18} color={p.accentText} />
                      <Text style={[s.label, styles.muted]}>{label}</Text>
                    </View>
                    <Text selectable style={[s.value, i === 2 && s.code, styles.ink]}>{value || "—"}</Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={s.foot}>
              <Ionicons name="information-circle-outline" size={19} color={styles.muted.color} />
              <Text style={[s.disclaimer, styles.muted]}>
                {es ? "El responsable del lote publicó estos datos. Esta ficha no constituye una certificación independiente."
                  : "The lot manager published this information. This record is not an independent certification."}
              </Text>
            </View>
          </>
        ) : (
          <View style={[s.card, styles.surface, s.state, wide && s.stateWide]}>
            {loading ? (
              <>
                <ActivityIndicator color={p.accentText} />
                <Text accessibilityLiveRegion="polite" style={[s.message, styles.muted]}>
                  {es ? "Consultando el lote…" : "Loading lot…"}
                </Text>
              </>
            ) : (
              <>
                <View style={[s.medallion, styles.tinted]}>
                  <Ionicons name={failed ? "cloud-offline-outline" : "qr-code-outline"} size={32} color={p.accentText} />
                </View>
                <Text accessibilityRole={failed ? "alert" : "header"} style={[s.heading, styles.ink]}>
                  {failed ? (es ? "No se pudo cargar la ficha" : "Could not load this record")
                    : (es ? "Lote no disponible" : "Lot unavailable")}
                </Text>
                <Text style={[s.message, styles.muted]}>
                  {failed ? (es ? "Comprueba tu conexión y vuelve a intentarlo." : "Check your connection and try again.")
                    : (es ? "Este enlace no tiene un lote activo publicado. Comprueba el código de la etiqueta."
                      : "There is no active lot published at this link. Check the code on the label.")}
                </Text>
                {!!id && (
                  <Pressable onPress={retry} accessibilityRole="button" style={({ pressed }) =>
                    [s.button, pressed && { opacity: 0.82 }]}>
                    <Ionicons name="refresh-outline" size={18} color="#fff" />
                    <Text style={s.buttonText}>{failed ? (es ? "Reintentar" : "Retry")
                      : (es ? "Volver a consultar" : "Check again")}</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const theme = (p: (typeof colors)["light" | "dark"]) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: p.background },
  surface: { backgroundColor: p.surface, borderColor: p.border },
  tinted: { backgroundColor: p === colors.dark ? "#183B2A" : colors.brand.primaryLight },
  accent: { color: p.accentText },
  ink: { color: p.text },
  muted: { color: p === colors.dark ? p.textSecondary : "#506358" },
  rule: { borderColor: p.border, backgroundColor: "transparent" },
});
const themed = { light: theme(colors.light), dark: theme(colors.dark) };
const s = StyleSheet.create({
  content: { flexGrow: 1, paddingBottom: spacing.xxl },
  wrap: { width: "100%", maxWidth: 1000, alignSelf: "center", paddingHorizontal: spacing.md, paddingTop: 28, gap: 20 },
  wrapWide: { paddingTop: 56, paddingHorizontal: spacing.lg, gap: 24 },
  brandRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 14 },
  brand: { fontWeight: "800", fontSize: 21, letterSpacing: -0.6 },
  line: { flexGrow: 1, borderTopWidth: 1 },
  caption: { fontWeight: "500", fontSize: 14 },
  card: { borderRadius: radius.lg, overflow: "hidden", borderWidth: 1 },
  hero: { padding: 22, minHeight: 167, justifyContent: "center", overflow: "hidden" },
  fields: { pointerEvents: "none", position: "absolute", right: 0, bottom: 0, width: 320, height: 166 },
  block: { gap: 12 },
  left: { marginRight: 285 },
  kicker: { fontSize: 12, letterSpacing: 1.7, fontWeight: "700" },
  title: { fontSize: 30, fontWeight: "800", letterSpacing: -0.7 },
  large: { fontSize: 40 },
  row: { flexDirection: "row", gap: 7, alignItems: "center" },
  place: { flexShrink: 1, fontSize: 18, fontWeight: "500" },
  grid: { padding: 22, gap: 18 },
  columns: { flexDirection: "row", gap: 20 },
  roomy: { padding: 36 },
  item: { gap: 9, minWidth: 0 },
  splitLeft: { borderLeftWidth: 1, paddingLeft: 20 },
  splitTop: { borderTopWidth: 1, paddingTop: 18 },
  label: { flexShrink: 1, fontSize: 14, fontWeight: "500" },
  value: { fontSize: 17, fontWeight: "600" },
  code: { fontSize: 15, lineHeight: 22, letterSpacing: 0.25 },
  foot: { flexDirection: "row", paddingHorizontal: 3, gap: 9 },
  disclaimer: { flex: 1, fontSize: 14, lineHeight: 21 },
  state: { paddingHorizontal: 20, paddingVertical: 40, alignItems: "center", gap: 14 },
  stateWide: { paddingVertical: 58 },
  medallion: { width: 66, height: 66, borderRadius: 33, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  heading: { fontSize: 26, fontWeight: "800", textAlign: "center" },
  message: { fontSize: 16, lineHeight: 24, maxWidth: 410, textAlign: "center" },
  button: { alignItems: "center", flexDirection: "row", gap: 8, justifyContent: "center", minHeight: 48,
    backgroundColor: colors.brand.primary, borderRadius: radius.md, paddingHorizontal: 20, marginTop: 10 },
  buttonText: { fontSize: 15, color: "#fff", fontWeight: "700", flexShrink: 1 },
});
