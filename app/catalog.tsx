import { LotPhoto } from "../src/features/lots/LotPhoto";
import { Redirect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { type ComponentRef, useMemo, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  StyleSheet, TextInput, useWindowDimensions,
} from "react-native";
import { useAuth } from "../src/features/auth";
import { computeLotHash } from "../src/utils/hash";
import { getProductLabel } from "../src/features/lots/lots";
import type { Lot } from "../src/features/lots/lots";
import { useLots } from "../src/features/lots/lots-store";
import { lotMass } from "../src/features/lots/allocation";
import { getLotThumbnail } from "../src/features/lots/product-photos";
import { colors, radius, layout } from "../src/theme/tokens";

type VerifyState = "not_verified" | "verified" | "tampered" | "checking";

type Filter = "all" | "public" | "hidden" | "active" | "inactive";
const PAGE = 12;
const isPublic = (lot: Lot) => lot.is_active === true && lot.is_public === true;
const searchable = (text: string) => text.toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").replace(/\s*,\s*/g, ", ").trim();

function dateLabel(value: string, es: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value || "—";
  const date = new Date(value + "T00:00:00Z");
  if (isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return value;
  try {
    return date.toLocaleDateString(es ? "es-SV" : "en-US", {
      day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
    });
  } catch { return value; }
}

export default function CatalogScreen() {
  const router = useRouter();
  const {
    isLoading,
    isAuthenticated,
    hasActiveMembership,
    organization,
    can,
  } = useAuth();
  const {
    lots: allLots,
    updateLot,
    isLoadingLots,
    lotsError,
    refreshLots,
    lang,
    themeName,
    proofs,
    clearProofForLot,
  } = useLots();
  const p = colors[themeName];
  const dark = themeName === "dark";
  const muted = dark ? p.textSecondary : "#506359";
  const edge = { borderColor: p.border };
  const surface = { ...edge, backgroundColor: p.surface };
  const { width, fontScale } = useWindowDimensions();
  const compact = width / Math.max(1, fontScale) < 800;
  const org = organization?.id;
  const lots = useMemo(() => org && hasActiveMembership && isAuthenticated && !isLoading
    ? allLots.filter(lot => lot.organization_id === org) : [],
    [allLots, org, hasActiveMembership, isAuthenticated, isLoading]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const [menu, setMenu] = useState<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const terms = searchable(query).split(/\s+/).filter(Boolean);
  const matching = terms.length ? lots.filter(lot => {
    const text = searchable([lot.id, lot.product_en, lot.product_es, lot.batch, lot.origin, lot.harvestDate].join(" "));
    return terms.every(term => text.includes(term));
  }) : lots;
  const selected = matching.filter(lot => {
    switch (filter) {
      case "active": return lot.is_active !== false;
      case "inactive": return lot.is_active === false;
      case "public": return isPublic(lot);
      case "hidden": return !isPublic(lot);
      default: return true;
    }
  });
  const last = Math.max(0, Math.ceil(selected.length / PAGE) - 1);
  const current = Math.min(page, last);
  const start = current * PAGE;
  const rows = selected.slice(start, start + PAGE);
  const changePage = (next: number) => {
    setPage(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const reset = () => { setQuery(""); setFilter("all"); setPage(0); };
  const es = lang === "es";
  const canCreate = hasActiveMembership && can("lots.create");
  const canUpdate = hasActiveMembership && can("lots.update");
  const canClearProof = hasActiveMembership && can("verification.perform");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [checks, setChecks] = useState<{
    lots: typeof lots; proofs: typeof proofs; states: Record<string, VerifyState>;
  } | null>(null);
  const verifyStates: Record<string, VerifyState> =
    checks && checks.lots === lots && checks.proofs === proofs ? checks.states : {};

  const busyRef = useRef(false);
  const aliveRef = useRef(false);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const next: Record<string, VerifyState> = {};

    for (const lot of lots) {
      next[lot.id] = proofs[lot.id] ? "checking" : "not_verified";
    }
    setChecks({ lots, proofs, states: next });

    void (async () => {
      const completed = { ...next };
      for (const lot of lots) {
        if (cancelled) return;
        const proof = proofs[lot.id];
        if (!proof) continue;
        try {
          const { hashHex } = await computeLotHash(lot);
          completed[lot.id] =
            proof.lotId !== lot.id || !/^[a-f0-9]{64}$/i.test(proof.hash)
              ? "not_verified" : hashHex === proof.hash ? "verified" : "tampered";
        } catch {
          completed[lot.id] = "not_verified";
        }
      }
      if (!cancelled) setChecks({ lots, proofs, states: completed });
    })();

    return () => {
      cancelled = true;
    };
  }, [lots, proofs]);

  const confirmAction = (
    title: string,
    body: string,
    label: string,
    action: () => void
  ) => {
    if (Platform.OS === "web") {
      const browser = globalThis as unknown as {
        confirm?: (message: string) => boolean;
      };
      if (browser.confirm?.(`${title}\n\n${body}`)) action();
      return;
    }
    Alert.alert(title, body, [
      { text: es ? "Cancelar" : "Cancel", style: "cancel" },
      { text: label, onPress: action },
    ]);
  };

  const changeStatus = async (lot: Lot) => {
    if (
      !aliveRef.current ||
      busyRef.current ||
      !canUpdate ||
      lot.organization_id !== organization?.id
    ) {
      return;
    }

    busyRef.current = true;
    setBusyId(lot.id);
    setActionError(null);

    try {
      const result = await updateLot(lot.id, {
        is_active: lot.is_active === false,
        is_public: false,
      });
      if (!aliveRef.current) return;
      if (!result.ok) setActionError(es ? "No se guardó el cambio. Actualiza la lista e inténtalo de nuevo." : "Change not saved. Refresh the list and try again.");
    } catch {
      if (aliveRef.current) {
        setActionError(
          es ? "No se pudo actualizar el lote." : "Could not update the lot."
        );
      }
    } finally {
      busyRef.current = false;
      if (aliveRef.current) setBusyId(null);
    }
  };

  const onChangeStatus = (lot: Lot) => {
    if (!canUpdate || busyRef.current) return;
    const activate = lot.is_active === false;
    const label = activate
      ? es ? "Activar" : "Activate"
      : es ? "Desactivar" : "Deactivate";

    confirmAction(
      `${label}: ${lot.id}`,
      es
        ? "Se conservará el registro. Para mostrarlo por QR tendrás que volver a publicarlo."
        : "The record will be kept. To show it by QR, publish it again.",
      label,
      () => {
        void changeStatus(lot);
      }
    );
  };

  const onClearProof = (lot: Lot) => {
    if (!canClearProof || !org || lot.organization_id !== org || busyRef.current) return;
    confirmAction(
      es ? "Quitar verificación local" : "Clear local verification",
      es
        ? `Se quitará la prueba local de ${lot.id}.`
        : `The local proof for ${lot.id} will be cleared.`,
      es ? "Quitar" : "Clear",
      () => {
        if (aliveRef.current) clearProofForLot(lot.id);
      }
    );
  };

  if (isLoading) {
    return (
      <View style={[s.center, { flex: 1, backgroundColor: p.background }]}>
        <ActivityIndicator />
        <Text style={{ color: p.text }}>
          {es ? "Cargando sesión..." : "Loading session..."}
        </Text>
      </View>
    );
  }
  if (!isAuthenticated) return <Redirect href="/login" />;
  if (!hasActiveMembership || !organization?.id) {
    return <Redirect href="/organization-setup" />;
  }

  const liveCount = matching.filter(isPublic).length;
  const inactiveCount = matching.filter(lot => lot.is_active === false).length;
  const filters: [Filter, string, number][] = [
    ["all", es ? "Todos" : "All", matching.length],
    ["public", es ? "Con QR público" : "Public QR", liveCount],
    ["hidden", es ? "Sin QR público" : "No public QR", matching.length - liveCount],
    ["active", es ? "Activos" : "Active", matching.length - inactiveCount],
    ["inactive", es ? "Inactivos" : "Inactive", inactiveCount],
  ];
  const busy = busyId !== null;
  const accent = { color: p.accentText };
  const main = { color: p.text };
  const secondary = { color: muted };
  const retry = () => { setActionError(null); void refreshLots(); };

  return (
    <ScrollView ref={scroll} style={{ flex: 1, backgroundColor: p.background }}
      contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
      <View style={[s.page, compact && s.mobile]}>
        <View style={s.bar}>
          <Pressable accessibilityRole="button" onPress={() => router.replace("/dashboard")}
            style={({ pressed }) => [s.link, pressed && s.dim]}>
            <Ionicons name="arrow-back-outline" size={19} color={p.accentText} />
            <Text style={[s.buttonText, accent]}>{es ? "Volver al panel" : "Back to dashboard"}</Text>
          </Pressable>
          {canCreate && (
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => {
              if (!busyRef.current) router.push("/create-lot");
            }} style={({ pressed }) => [s.button, s.primary, (pressed || busy) && s.dim]}>
              <Ionicons name="add-circle-outline" size={20} color="white" />
              <Text style={[s.buttonText, { color: "#FFFFFF" }]}>{es ? "Crear lote" : "Create lot"}</Text>
            </Pressable>
          )}
        </View>
        <View style={s.heading}>
          <Text style={[s.brand, accent]}>CampoTrace</Text>
          <Text accessibilityRole="header" style={[s.title, main, compact && s.smallTitle]}>
            {es ? "Catálogo de lotes" : "Lot catalog"}
          </Text>
          <View style={s.inline}>
            <Ionicons name="business-outline" size={16} color={muted} />
            <Text style={[s.org, secondary]}>{organization.name}</Text>
          </View>
        </View>

        {actionError && (
          <View style={[s.bar, surface, s.notice]}>
            <Text accessibilityRole="alert" style={[s.message, main]}>{actionError}</Text>
            <Pressable accessibilityRole="button" onPress={retry} style={s.link}>
              <Text style={[s.buttonText, accent]}>{es ? "Actualizar" : "Refresh"}</Text>
            </Pressable>
          </View>
        )}

        {isLoadingLots || lotsError !== null || !lots.length ? (
          <View style={[s.center, s.notice, surface]}>
            {isLoadingLots ? (
              <>
                <ActivityIndicator color={p.accentText} />
                <Text style={[s.message, secondary]}>{es ? "Cargando lotes…" : "Loading lots…"}</Text>
              </>
            ) : lotsError !== null ? (
              <>
                <Text accessibilityRole="alert" style={[s.message, main]}>
                  {es ? "No se pudieron cargar los lotes." : "Could not load lots."}
                </Text>
                <Pressable accessibilityRole="button" style={[s.button, edge]} onPress={retry}>
                  <Text style={[s.buttonText, accent]}>{es ? "Reintentar" : "Retry"}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Ionicons name="leaf-outline" size={32} color={p.accentText} />
                <Text style={[s.product, main]}>{es ? "Aún no hay lotes" : "No lots yet"}</Text>
                <Text style={[s.message, secondary]}>
                  {es ? "Los lotes de tu organización aparecerán aquí." : "Your organization’s lots will appear here."}
                </Text>
              </>
            )}
          </View>
        ) : (
          <>
            <View style={[s.search, surface]}>
              <Ionicons name="search-outline" size={21} color={muted} />
              <TextInput accessibilityLabel={es ? "Buscar lotes" : "Search lots"}
                placeholder={es ? "Producto, origen, código o ID" : "Product, origin, batch or ID"}
                placeholderTextColor={muted} value={query} autoCorrect={false} autoCapitalize="none"
                style={[s.input, main]} returnKeyType="search"
                onChangeText={text => { setQuery(text); setPage(0); setMenu(null); }} />
              {!!query && (
                <Pressable accessibilityRole="button" accessibilityLabel={es ? "Borrar búsqueda" : "Clear search"}
                  onPress={() => { setQuery(""); setPage(0); setMenu(null); }} style={s.square}>
                  <Ionicons name="close-circle-outline" size={21} color={muted} />
                </Pressable>
              )}
            </View>
            <View style={s.wrap}>
              {filters.map(([key, label, count]) => {
                const selectedFilter = key === filter;
                return (
                  <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: selectedFilter }}
                    onPress={() => { setFilter(key); setPage(0); setMenu(null); }}
                    style={({ pressed }) => [s.button, s.filter, selectedFilter ? s.primary : surface, pressed && s.dim]}>
                    <Text style={[s.buttonText, selectedFilter ? s.white : main]}>{label}</Text>
                    <Text style={[s.count, selectedFilter ? s.white : secondary]}>{count}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={s.bar}>
              <Text accessibilityLiveRegion="polite" style={[s.caption, secondary]}>
                {es ? "Resultados" : "Results"} {selected.length ? start + 1 : 0}–{start + rows.length}
                {es ? " de " : " of "}{selected.length}
              </Text>
              {(filter !== "all" || !!query) && (
                <Pressable accessibilityRole="button" style={s.link} onPress={() => { reset(); setMenu(null); }}>
                  <Ionicons name="close-outline" size={17} color={p.accentText} />
                  <Text style={[s.buttonText, accent]}>{es ? "Limpiar filtros" : "Reset filters"}</Text>
                </Pressable>
              )}
            </View>
            {!rows.length && (
              <View style={[s.center, s.notice, surface]}>
                <Ionicons name="search-outline" size={27} color={p.accentText} />
                <Text style={[s.product, main]}>{es ? "Sin coincidencias" : "No matches"}</Text>
                <Text style={[s.message, secondary]}>{es ? "Prueba otra búsqueda o cambia el filtro." : "Try another search or change the filter."}</Text>
              </View>
            )}
            {rows.map(lot => {
              const name = getProductLabel(lot, lang);
              const live = isPublic(lot);
              const active = lot.is_active !== false;
              const uploaded = lot.photos?.[0]?.trim();
              const sample = !uploaded && getLotThumbnail(lot);
              const state = verifyStates[lot.id] || "not_verified";
              const proofLabel = state === "verified" ? (es ? "Coincidencia local (simulación)" : "Local match (simulation)")
                : state === "tampered" ? (es ? "Registro modificado" : "Record changed")
                : state === "checking" ? (es ? "Comprobando…" : "Checking…")
                : (es ? "Sin verificar" : "Not verified");
              const showClear = canClearProof && !!proofs[lot.id];
              const open = menu === lot.id;
              const badgeColor = live ? p.accentText : muted;
              const view = () => router.push({ pathname: "/lot/[id]", params: { id: lot.id } });
              return (
                <View key={lot.id} style={[s.card, surface]}>
                  <View style={[s.body, compact && s.column]}>
                    <View style={[s.identity, !compact && { width: "40%" }]}>
                      <View style={[s.thumbWrap, { backgroundColor: p.surfaceSecondary }]}>
                        {uploaded ? (
                          <LotPhoto org={lot.organization_id} id={lot.id} value={uploaded} style={s.thumb} />
                        ) : sample ? (
                          <>
                            <Image source={sample} resizeMode="cover" style={s.thumb} />
                            <Text style={s.example}>{es ? "Ejemplo" : "Sample"}</Text>
                          </>
                        ) : <Ionicons name="leaf-outline" size={28} color={p.accentText} />}
                      </View>
                      <Pressable accessibilityRole="button" onPress={view} disabled={busy}
                        style={({ pressed }) => [s.description, s.flex, pressed && s.dim]}>
                        <Text style={[s.product, main]}>{name}</Text>
                        <Text style={[s.meta, secondary]}>{lot.origin?.trim().replace(/\s*,\s*/g, ", ") || "—"}</Text>
                        <Text style={[s.id, secondary]}>{lot.id}</Text>
                        <Text style={[s.meta, accent]}>{es?"Asignación · ":"Allocation · "}{lotMass(lot,es)}</Text>
                      </Pressable>
                    </View>
                    <View style={[s.dates, !compact && s.flex]}>
                      <View style={[s.description, s.flex]}>
                        <Text style={[s.caption, secondary]}>{es ? "Código de lote" : "Batch"}</Text>
                        <Text style={[s.data, main]}>{lot.batch || "—"}</Text>
                      </View>
                      <View style={[s.description, s.flex]}>
                        <Text style={[s.caption, secondary]}>{es ? "Cosecha" : "Harvest date"}</Text>
                        <Text style={[s.data, main]}>{dateLabel(lot.harvestDate, es)}</Text>
                      </View>
                    </View>
                    <View style={[s.status, compact && s.statusMobile]}>
                      <View style={[s.badge, { backgroundColor: live ? (dark ? "#193C2B" : "#E8F3ED") : p.surfaceSecondary }]}>
                        <Ionicons name={live ? "globe-outline" : "lock-closed-outline"} size={15} color={badgeColor} />
                        <Text style={[s.badgeText, { color: badgeColor }]}>{live ? (es ? "QR público" : "Public QR") : (es ? "Sin QR público" : "No public QR")}</Text>
                      </View>
                      <Text style={[s.caption, secondary]}>{active ? (es ? "Activo" : "Active") : (es ? "Inactivo" : "Inactive")}</Text>
                    </View>
                  </View>
                  <View style={[s.footer, edge]}>
                    <View style={s.inline}>
                      <Ionicons name="finger-print-outline" size={17} color={muted} />
                      <Text style={[s.caption, state === "tampered" ? { color: p.error } : secondary]}>{proofLabel}</Text>
                    </View>
                    <View style={s.inline}>
                      <Pressable accessibilityRole="button" disabled={busy} onPress={view}
                        accessibilityLabel={(es ? "Ver detalle de " : "View details for ") + name + " " + lot.id}
                        style={({ pressed }) => [s.link, pressed && s.dim]}>
                        <Text style={[s.buttonText, accent]}>{es ? "Ver detalle" : "View details"}</Text>
                        <Ionicons name="arrow-forward-outline" size={18} color={p.accentText} />
                      </Pressable>
                      {(canUpdate || showClear) && (
                        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }}
                          accessibilityLabel={(es ? "Opciones de " : "Options for ") + lot.id}
                          style={[s.square, open && { backgroundColor: p.surfaceSecondary }]}
                          disabled={busy} onPress={() => setMenu(open ? null : lot.id)}>
                          <Ionicons name="ellipsis-horizontal" size={21} color={muted} />
                        </Pressable>
                      )}
                    </View>
                  </View>
                  {open && (showClear || canUpdate) && (
                    <View style={[s.tools, edge]}>
                      {showClear && (
                        <Pressable accessibilityRole="button" disabled={busy} style={[s.button, edge]} onPress={() => onClearProof(lot)}>
                          <Text style={[s.buttonText, main]}>{es ? "Quitar prueba local" : "Clear local proof"}</Text>
                        </Pressable>
                      )}
                      {canUpdate && (
                        <Pressable accessibilityRole="button" disabled={busy} style={[s.button, edge]} onPress={() => onChangeStatus(lot)}>
                          <Text style={[s.buttonText, main]}>
                            {busyId === lot.id ? (es ? "Guardando…" : "Saving…")
                              : active ? (es ? "Desactivar" : "Deactivate") : (es ? "Activar" : "Activate")}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
            {last > 0 && (
              <View style={s.bar}>
                <Pressable accessibilityRole="button" disabled={!current} style={[s.button, surface, !current && s.dim]}
                  onPress={() => { setMenu(null); changePage(current - 1); }}>
                  <Text style={[s.buttonText, accent]}>{es ? "Anterior" : "Previous"}</Text>
                </Pressable>
                <Text style={[s.caption, secondary]}>{current + 1} / {last + 1}</Text>
                <Pressable accessibilityRole="button" disabled={current >= last} style={[s.button, surface, current >= last && s.dim]}
                  onPress={() => { setMenu(null); changePage(current + 1); }}>
                  <Text style={[s.buttonText, accent]}>{es ? "Siguiente" : "Next"}</Text>
                </Pressable>
              </View>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  scroll: { flexGrow: 1, paddingBottom: 48 },
  page: { width: "100%", maxWidth: layout.maxContentWidth, alignSelf: "center", paddingHorizontal: layout.screenPadding, paddingTop: 20, gap: 12 },
  mobile: { paddingHorizontal: 14, paddingTop: 12, gap: 10 },
  heading: { gap: 5, paddingVertical: 7 },
  brand: { fontSize: 13, fontWeight: "800", letterSpacing: 1.6 },
  title: { fontSize: 34, fontWeight: "800", letterSpacing: -0.7 },
  smallTitle: { fontSize: 26 },
  org: { fontSize: 15, flexShrink: 1 },
  bar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", minHeight: 30, gap: 6 },
  inline: { flexDirection: "row", alignItems: "center", gap: 7, maxWidth: "100%" },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  link: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, maxWidth: "100%" },
  button: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, maxWidth: "100%",
    borderRadius: radius.md, borderWidth: 1, paddingVertical: 8, paddingHorizontal: 13 },
  buttonText: { flexShrink: 1, fontSize: 14, fontWeight: "600" },
  primary: { backgroundColor: colors.brand.primary, borderColor: colors.brand.primary },
  white: { color: "white" },
  filter: { borderRadius: radius.full, paddingHorizontal: 12 },
  count: { fontWeight: "700", fontSize: 13 },
  flex: { flex: 1, minWidth: 0 },
  dim: { opacity: 0.56 },
  search: { flexDirection: "row", alignItems: "center", gap: 9, paddingLeft: 14, paddingRight: 4, borderWidth: 1, borderRadius: radius.md },
  input: { flex: 1, minWidth: 0, minHeight: 50, fontSize: 15, paddingVertical: 9 },
  square: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.md },
  caption: { fontSize: 13, flexShrink: 1, fontWeight: "500" },
  center: { alignItems: "center", justifyContent: "center", gap: 10, padding: 22 },
  notice: { borderWidth: 1, borderRadius: radius.lg, padding: 20 },
  message: { textAlign: "center", fontSize: 15, lineHeight: 22, flexShrink: 1 },
  card: { borderRadius: radius.lg, borderWidth: 1, paddingHorizontal: 16 },
  body: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 16 },
  column: { flexDirection: "column", alignItems: "stretch", gap: 14 },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumbWrap: { width: 78, height: 78, flexShrink: 0, justifyContent: "center", alignItems: "center", overflow: "hidden", borderRadius: radius.md },
  thumb: { width: "100%", height: "100%" },
  example: { position: "absolute", bottom: 0, width: "100%", backgroundColor: "rgba(0,0,0,0.7)", color: "white", textAlign: "center", fontSize: 11, paddingVertical: 2 },
  description: { gap: 4, justifyContent: "center", minHeight: 44 },
  product: { fontSize: 18, fontWeight: "700" },
  meta: { fontSize: 14, lineHeight: 19 },
  id: { fontSize: 12, lineHeight: 17 },
  dates: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  data: { fontSize: 15, fontWeight: "600" },
  status: { width: 148, alignItems: "flex-end", gap: 6 },
  statusMobile: { width: "100%", flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" },
  badge: { flexDirection: "row", gap: 5, alignItems: "center", maxWidth: "100%", borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 6 },
  badgeText: { fontSize: 13, fontWeight: "600", flexShrink: 1 },
  footer: { borderTopWidth: 1, flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "space-between", gap: 4, paddingVertical: 3 },
  tools: { borderTopWidth: 1, flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8, paddingVertical: 10 },
});
