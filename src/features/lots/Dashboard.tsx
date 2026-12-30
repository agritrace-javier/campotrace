import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useState, type ComponentProps } from "react";
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from "react-native";
import { colors, layout, radius, spacing } from "../../theme/tokens";
import { useAuth } from "../auth";
import { getProductLabel, type Lot } from "./lots";
import { useLots } from "./lots-store";

type Icon = ComponentProps<typeof Ionicons>["name"];
type Action = {
  route: "/create-lot" | "/scan" | "/catalog" | "/farms";
  icon: Icon;
  title: string;
};

const published = (lot: Lot) => lot.is_active === true && lot.is_public === true;
const pressedStyle = ({ pressed }: { pressed: boolean }) => pressed && s.pressed;

export function Dashboard() {
  const { lots, lang, themeName, isLoadingLots, lotsError, refreshLots } = useLots();
  const { organization, hasActiveMembership, can, signOut } = useAuth();
  const { width, fontScale } = useWindowDimensions();
  const room = width / Math.max(1, fontScale);
  const compact = room < 680;
  const es = lang === "es";
  const dark = themeName === "dark";
  const p = colors[themeName];
  const subtle = dark ? p.textSecondary : "#53665B";
  const edge = { borderColor: p.border };
  const surface = { ...edge, backgroundColor: p.surface };
  const [signingOut, setSigningOut] = useState(false);
  const [failedSignOut, setFailedSignOut] = useState(false);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setFailedSignOut(false);
    try {
      await signOut();
    } catch {
      setFailedSignOut(true);
    } finally {
      setSigningOut(false);
    }
  };

  const create = hasActiveMembership && can("lots.create");
  const actions: Action[] = [
    { route: "/scan", icon: "qr-code-outline", title: es ? "Escanear QR" : "Scan QR" },
    { route: "/catalog", icon: "layers-outline", title: es ? "Ver lotes" : "View lots" },
    { route: "/farms", icon: "business-outline", title: es ? "Fincas" : "Farms" },
  ];
  if (create) {
    actions.unshift({ route: "/create-lot", icon: "add-circle-outline", title: es ? "Crear lote" : "Create lot" });
  }
  const ready = !isLoadingLots && lotsError === null;
  const visible = ready && hasActiveMembership && organization?.id
    ? lots.filter(lot => lot.organization_id === organization.id)
    : [];
  const publicCount = visible.filter(published).length;
  const recent = [...visible].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)).slice(0, 4);
  const stats: { label: string; value: number; icon: Icon }[] = [
    { label: es ? "Lotes cargados" : "Loaded lots", value: visible.length, icon: "cube-outline" },
    { label: es ? "Con QR público" : "Public QR", value: publicCount, icon: "globe-outline" },
    { label: es ? "Sin QR público" : "No public QR", value: visible.length - publicCount, icon: "lock-closed-outline" },
  ];
  const stacked = room < 340;
  const actionBasis = room < 335 ? "100%" : room < 760 ? "46%" : "21%";

  return (
    <ScrollView style={{ flex: 1, backgroundColor: p.background }} contentContainerStyle={s.scroll}>
      <View style={[s.page, compact && s.mobile]}>
        <View style={[s.header, compact && s.headerSmall]}>
          <View style={s.heading}>
            <Text style={[s.brand, { color: p.accentText }]}>CampoTrace</Text>
            <Text accessibilityRole="header" style={[s.title, { color: p.text }, compact && s.smallTitle]}>
              {es ? "Trazabilidad agrícola" : "Agricultural traceability"}
            </Text>
            <View style={s.identity}>
              <Ionicons name="business-outline" size={16} color={subtle} />
              <Text style={[s.org, { color: subtle }]}>{organization?.name || (es ? "Mi organización" : "My organization")}</Text>
            </View>
          </View>
          <View style={[s.account, !compact && s.accountWide]}>
            <Pressable accessibilityRole="button" disabled={signingOut} onPress={() => router.push("/profile")}
              style={state => [s.button, surface, pressedStyle(state), signingOut && s.pressed]}>
              <Ionicons name="person-circle-outline" size={21} color={p.accentText} />
              <Text style={[s.buttonText, { color: p.accentText }]}>{es ? "Mi perfil" : "My profile"}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={signingOut} onPress={handleSignOut}
              style={state => [s.button, pressedStyle(state), signingOut && s.pressed]}>
              <Ionicons name="log-out-outline" size={19} color={subtle} />
              <Text style={[s.buttonText, { color: subtle }]}>
                {signingOut ? (es ? "Cerrando sesión…" : "Signing out…") : (es ? "Cerrar sesión" : "Sign Out")}
              </Text>
            </Pressable>
          </View>
        </View>
        {failedSignOut && (
          <Text accessibilityRole="alert" style={{ color: p.error }}>
            {es ? "No se pudo cerrar la sesión. Inténtalo de nuevo." : "Could not sign out. Try again."}
          </Text>
        )}

        {ready ? (
          <View style={[s.summary, surface, stacked && s.vertical]}>
            {stats.map(({ label, value, icon }, i) => (
              <View key={icon} style={[s.stat, compact && s.statSmall, !stacked && s.flex, edge,
                i > 0 && (stacked ? s.top : s.left), stacked && s.horizontal]}>
                <View style={[s.statHead, compact && !stacked && s.vertical]}>
                  <Ionicons name={icon} size={19} color={p.accentText} />
                  <Text style={[s.label, { color: subtle }]}>{label}</Text>
                </View>
                <Text style={[s.value, { color: i === 1 ? p.accentText : p.text }, compact && s.smallValue]}>{value}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={[s.notice, surface]}>
            {isLoadingLots ? (
              <View style={s.identity}>
                <ActivityIndicator color={p.accentText} />
                <Text accessibilityLiveRegion="polite" style={[s.org, { color: subtle }]}>
                  {es ? "Cargando lotes…" : "Loading lots…"}
                </Text>
              </View>
            ) : (
              <>
                <Text accessibilityRole="alert" style={[s.message, { color: p.text }]}>
                  {es ? "No se pudieron actualizar los lotes." : "Could not refresh lots."}
                </Text>
                <Pressable accessibilityRole="button" onPress={() => void refreshLots()}
                  style={state => [s.button, edge, pressedStyle(state)]}>
                  <Ionicons name="refresh-outline" color={p.accentText} size={19} />
                  <Text style={[s.buttonText, { color: p.accentText }]}>{es ? "Reintentar" : "Try again"}</Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        <View style={s.section}>
          <Text accessibilityRole="header" style={[s.sectionTitle, { color: p.text }]}>
            {es ? "Acciones rápidas" : "Quick actions"}
          </Text>
        </View>
        <View style={s.actions}>
          {actions.map(({ title, icon, route }, i) => (
            <Pressable key={route} accessibilityRole="button" onPress={() => router.push(route)}
              style={state => [s.action, { flexBasis: actionBasis }, i === 0 ? s.primary : surface, pressedStyle(state)]}>
              <Ionicons name={icon} size={23} color={i === 0 ? "#FFFFFF" : p.accentText} />
              <Text style={[s.actionText, { color: i === 0 ? "#FFFFFF" : p.text }]}>{title}</Text>
            </Pressable>
          ))}
        </View>

        {ready && (
          <>
            <View style={s.section}>
              <Text accessibilityRole="header" style={[s.sectionTitle, { color: p.text }]}>
                {es ? "Lotes recientes" : "Recent lots"}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => router.push("/catalog")} style={state => [s.all, pressedStyle(state)]}>
                <Text style={[s.buttonText, { color: p.accentText }]}>{es ? "Ver todos" : "View all"}</Text>
                <Ionicons name="arrow-forward-outline" size={17} color={p.accentText} />
              </Pressable>
            </View>

            <View style={[s.list, surface]}>
              {recent.map((lot, i) => {
                const live = published(lot);
                const inactive = lot.is_active === false;
                const badge = live ? (es ? "QR público" : "Public QR")
                  : inactive ? (es ? "Inactivo" : "Inactive") : (es ? "Sin QR público" : "No public QR");
                const ink = live ? p.accentText : subtle;
                return (
                  <Pressable key={lot.id} accessibilityRole="button"
                    onPress={() => router.push({ pathname: "/lot/[id]", params: { id: lot.id } })}
                    style={state => [s.row, edge, i > 0 && s.top, pressedStyle(state)]}>
                    {!compact && (
                      <View style={[s.leaf, { backgroundColor: p.surfaceSecondary }]}>
                        <Ionicons name="leaf-outline" size={21} color={p.accentText} />
                      </View>
                    )}
                    <View style={[s.details, compact && s.vertical]}>
                      <View style={[s.info, !compact && { width: "42%" }]}>
                        <Text style={[s.product, { color: p.text }]}>{getProductLabel(lot, lang)}</Text>
                        {!!lot.origin && <Text style={[s.meta, { color: subtle }]}>{lot.origin.trim().replace(/\s*,\s*/g, ", ")}</Text>}
                      </View>
                      <View style={[s.info, !compact && s.flex]}>
                        {!!lot.batch && <Text style={[s.batch, { color: p.text }]}>{lot.batch}</Text>}
                        <Text style={[s.meta, { color: subtle }]}>{lot.id}</Text>
                      </View>
                      <View style={[s.badge, { backgroundColor: live ? (dark ? "#193C2B" : colors.brand.primaryLight) : p.surfaceSecondary }]}>
                        <Ionicons name={live ? "globe-outline" : inactive ? "pause-circle-outline" : "lock-closed-outline"} size={15} color={ink} />
                        <Text style={[s.status, { color: ink }]}>{badge}</Text>
                      </View>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={subtle} />
                  </Pressable>
                );
              })}
              {!recent.length && (
                <View style={s.empty}>
                  <Ionicons name="leaf-outline" size={28} color={p.accentText} />
                  <Text style={[s.product, { color: p.text }]}>{es ? "Aún no hay lotes" : "No lots yet"}</Text>
                  <Text style={[s.message, { color: subtle }]}>
                    {create ? (es ? "Selecciona «Crear lote» para registrar el primero." : "Choose “Create lot” to register your first lot.")
                      : (es ? "Los lotes de tu organización aparecerán aquí." : "Your organization’s lots will appear here.")}
                  </Text>
                </View>
              )}
            </View>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 1, paddingBottom: spacing.xxl },
  page: { width: "100%", maxWidth: layout.maxContentWidth, alignSelf: "center", paddingHorizontal: layout.screenPadding, paddingTop: 30 },
  mobile: { paddingHorizontal: 16, paddingTop: 18 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 20 },
  headerSmall: { flexDirection: "column", alignItems: "stretch", marginBottom: 14 },
  heading: { flexShrink: 1, minWidth: 0, gap: 5 },
  brand: { fontSize: 13, fontWeight: "800", letterSpacing: 1.6 },
  title: { fontSize: 34, fontWeight: "800", letterSpacing: -0.7 },
  smallTitle: { fontSize: 26 },
  identity: { flexDirection: "row", alignItems: "center", gap: 7 },
  org: { fontSize: 15, flexShrink: 1 },
  account: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  accountWide: { justifyContent: "flex-end", maxWidth: "50%" },
  button: { maxWidth: "100%", minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6,
    paddingHorizontal: 11, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: "transparent" },
  buttonText: { fontSize: 14, flexShrink: 1, fontWeight: "600" },
  pressed: { opacity: 0.68 },
  summary: { flexDirection: "row", borderRadius: radius.lg, borderWidth: 1, paddingVertical: 15, paddingHorizontal: 4 },
  stat: { justifyContent: "space-between", gap: 6, paddingHorizontal: 20, paddingVertical: 2 },
  statSmall: { paddingHorizontal: 9, paddingVertical: 4 },
  horizontal: { flexDirection: "row", alignItems: "center" },
  vertical: { flexDirection: "column", alignItems: "flex-start" },
  flex: { flex: 1, minWidth: 0 },
  left: { borderLeftWidth: 1 },
  top: { borderTopWidth: 1 },
  statHead: { flexDirection: "row", gap: 7, alignItems: "center", flexShrink: 1, maxWidth: "100%" },
  label: { fontSize: 14, flexShrink: 1, fontWeight: "600", maxWidth: "100%" },
  value: { fontSize: 30, fontWeight: "800" },
  smallValue: { fontSize: 23 },
  notice: { alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: radius.lg, gap: 8, padding: 16, minHeight: 110 },
  section: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", marginTop: 16, minHeight: 45, gap: 4 },
  sectionTitle: { fontSize: 20, fontWeight: "700", maxWidth: "100%" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  action: { flexGrow: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 9, minHeight: 66, padding: 12, borderWidth: 1, borderRadius: radius.md },
  primary: { backgroundColor: colors.brand.primary, borderColor: colors.brand.primary },
  actionText: { flexShrink: 1, fontSize: 15, fontWeight: "700" },
  all: { flexDirection: "row", minHeight: 44, alignItems: "center", maxWidth: "100%", gap: 6 },
  list: { borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: 16 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 16, gap: 12 },
  leaf: { width: 42, height: 42, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  details: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 11 },
  info: { gap: 4, maxWidth: "100%" },
  product: { fontSize: 16, fontWeight: "700" },
  batch: { fontSize: 14, fontWeight: "600" },
  meta: { fontSize: 13 },
  badge: { flexDirection: "row", maxWidth: "100%", alignItems: "center", gap: 5, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 6 },
  status: { flexShrink: 1, fontSize: 13, fontWeight: "600" },
  empty: { paddingVertical: 26, alignItems: "center", gap: 9 },
  message: { textAlign: "center", fontSize: 14, lineHeight: 20 },
});
