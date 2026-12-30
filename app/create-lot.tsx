import { allocation, allocationError } from "../src/features/lots/allocation";
import { useCreateLotDraft } from "../src/features/lots/createLotDraft";
import { LotForm } from "../src/features/lots/LotForm";
import * as ImagePicker from "expo-image-picker";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "../src/features/auth";
import {
  getActiveHarvestsByOrganization,
  getHarvestById,
} from "../src/features/harvests/harvestsService";
import type { Harvest } from "../src/features/harvests/harvestsService";
import { t as I18N } from "../src/constants/i18n";
import { useLots } from "../src/features/lots/lots-store";
import { colors } from "../src/theme/tokens";

async function webUriToDataUrl(uri: string): Promise<string> {
  if (uri.startsWith("data:")) return uri;
  const response = await fetch(uri);
  if (!response.ok) throw new Error("Could not read the selected photo.");
  const blob = await response.blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not process the photo."));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsDataURL(blob);
  });
}

function messageOf(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Could not complete the operation.";
}

export default function CreateLotScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ harvestId?: string | string[] }>();
  const requestedHarvestId =
    typeof params.harvestId === "string" ? params.harvestId : null;

  const {
    user, membership,
    organization,
    isLoading,
    isAuthenticated,
    hasActiveMembership,
    can,
  } = useAuth();
  const { saveLot, lang, themeName } = useLots();
  const styles = themedStyles[themeName];
  const tt = I18N[lang];
  const es = lang === "es";
  const allowed = hasActiveMembership && can("lots.create");
  const organizationId = organization?.id;
  const scope =
    isAuthenticated && user && organizationId && allowed &&
    membership?.userId === user.id && membership.organizationId === organizationId
      ? `${user.id}:${organizationId}`
      : null;

  const [harvestData, setHarvestData] = useState<{
    scope: string;
    items: Harvest[];
  } | null>(null);
  const [loadError, setLoadError] = useState<{
    scope: string;
    message: string;
  } | null>(null);
  const [reload, setReload] = useState(0);
  // A membership refresh can set isLoading without changing the owner.
  const draft = useCreateLotDraft(scope, requestedHarvestId);
  const { productEn, productEs, origin, batch, notes, photoUris } = draft.data;
  const [busyPhotos, setBusyPhotos] = useState(false);
  const [busySave, setBusySave] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const aliveRef = useRef(false);
  const scopeRef = useRef(scope);
  const operationRef = useRef(false);
  scopeRef.current = scope;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!scope || !organizationId) return;
    const requestScope = scope;
    const requestOrganizationId = organizationId;
    let cancelled = false;

    setHarvestData(null);
    setLoadError(null);

    void getActiveHarvestsByOrganization(requestOrganizationId)
      .then((data) => {
        if (cancelled) return;
        const items = data.filter(h => h.organization_id === requestOrganizationId && h.is_active);
        setHarvestData({ scope: requestScope, items });
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadError({ scope: requestScope, message: messageOf(error) });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [scope, organizationId, requestedHarvestId, reload]);

  useEffect(() => { setFormError(null); }, [scope, requestedHarvestId]);

  const currentData = harvestData?.scope === scope ? harvestData : null;
  const currentError = loadError?.scope === scope ? loadError.message : null;
  // Never silently relink a restored draft to a different harvest.
  const selectedId = draft.data.selectedId || requestedHarvestId ||
    (currentData?.items.length === 1 ? currentData.items[0].id : "");
  const selected = currentData?.items.find((item) => item.id === selectedId);

  const {amount,amountUnit} = draft.data;
  const check = allocation(selected, amount, es, undefined, amountUnit);
  const pickPhotos = async () => {
    if (operationRef.current || !scope || photoUris.length >= 5) return;
    const requestScope = scope;
    operationRef.current = true;
    setBusyPhotos(true);
    setFormError(null);

    try {
      if (Platform.OS !== "web") {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (permission.status !== "granted") {
          throw new Error(
            es ? "Activa el permiso de acceso a fotos." : "Enable photo access."
          );
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsEditing: false,
        allowsMultipleSelection: true,
        selectionLimit: 5 - photoUris.length,
      });
      if (result.canceled) return;

      const picked = result.assets.map((asset) => asset.uri).filter(Boolean);
      const photos =
        Platform.OS === "web"
          ? await Promise.all(picked.map(webUriToDataUrl))
          : picked;

      if (aliveRef.current && scopeRef.current === requestScope) {
        draft.change({ photoUris: Array.from(new Set([...photoUris, ...photos])).slice(0, 5), selectedId });
      }
    } catch (error) {
      if (aliveRef.current && scopeRef.current === requestScope) {
        setFormError(messageOf(error));
      }
    } finally {
      operationRef.current = false;
      if (aliveRef.current) setBusyPhotos(false);
    }
  };

  const onSave = async () => {
    if (
      operationRef.current ||
      !scope ||
      !organizationId ||
      !allowed ||
      !selected
    ) {
      return;
    }

    if (!check.amount) {setFormError(check.message); return;}
    const pe = productEn.trim();
    const ps = productEs.trim();
    const o = origin.trim();
    const b = batch.trim();
    if ((!pe && !ps) || !o || !b) {
      setFormError(
        es
          ? "Completa el producto, el origen y el código de lote."
          : "Complete product, origin and batch."
      );
      return;
    }

    const requestScope = scope;
    operationRef.current = true;
    setBusySave(true);
    setFormError(null);

    try {
      const harvest = await getHarvestById(organizationId, selected.id);
      if (
        !harvest ||
        !harvest.is_active ||
        harvest.organization_id !== organizationId
      ) {
        throw new Error(
          es
            ? "La cosecha ya no está disponible. Recarga la lista."
            : "The harvest is no longer available. Reload the list."
        );
      }
      if (!aliveRef.current || scopeRef.current !== requestScope) return;

      const fresh = allocation(harvest,amount,es,undefined,amountUnit);
      if (!fresh.amount || selected.unit!==harvest.unit) {
        setReload(v=>v+1);
        setFormError(fresh.message || allocationError("CT69_UNIT",es));
        return;
      }
      const id =
        draft.data.pendingId ||
        `LOT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
          .toUpperCase();
      draft.change({pendingId:id, selectedId});

      const result = await saveLot({
        id,
        organization_id: organizationId,
        harvest_id: harvest.id,
        allocation_quantity: fresh.amount,
        allocation_unit: harvest.unit,
        product_en: pe || ps,
        product_es: ps || pe,
        origin: o,
        harvestDate: harvest.harvest_date,
        batch: b,
        notes: notes.trim() || undefined,
        photos: photoUris,
      });

      if (result.ok) draft.clear();
      if (!aliveRef.current || scopeRef.current !== requestScope) return;
      if (!result.ok) {
        if (/CT69_/.test(result.error)) setReload(v=>v+1);
        setFormError(allocationError(result.error,es));
        return;
      }

      if (Platform.OS === "web") {
        const browser = globalThis as unknown as {
          alert?: (message: string) => void;
        };
        browser.alert?.(
          `${es ? "Lote creado" : "Lot created"}: ${result.lot.id}`
        );
      } else {
        Alert.alert(es ? "Lote creado" : "Lot created", result.lot.id);
      }
      router.replace("/catalog");
    } catch (error) {
      if (aliveRef.current && scopeRef.current === requestScope) {
        setFormError(messageOf(error));
      }
    } finally {
      operationRef.current = false;
      if (aliveRef.current) setBusySave(false);
    }
  };

  if (isLoading || !draft.ready) {
    return <View style={styles.page}><ActivityIndicator /></View>;
  }
  if (!isAuthenticated) return <Redirect href="/login" />;
  if (!hasActiveMembership || !organization) {
    return <Redirect href="/organization-setup" />;
  }
  if (!allowed || !scope) {
    return (
      <View style={styles.page}>
        <Text style={styles.sub}>
          {es ? "No tienes permiso para crear lotes." : "You cannot create lots."}
        </Text>
        <Pressable onPress={() => router.replace("/catalog")} style={styles.backBtn}>
          <Text style={styles.backBtnText}>{tt.back}</Text>
        </Pressable>
      </View>
    );
  }


  const cancel = () => {
    if (draft.dirty && Platform.OS === "web" && !window.confirm(es
      ? "¿Descartar este borrador y sus fotos? Para conservarlo, vuelve al catálogo con la flecha."
      : "Discard this draft and its photos? To keep it, use Back to catalog.")) return;
    draft.clear();
    router.replace("/catalog");
  };
  const warn = draft.status === "unavailable" || draft.status === "photos";
  const statusText = {
    idle: "",
    writing: es ? "Guardando fotos en esta pestaña…" : "Saving photos in this tab…",
    photos: es ? "No se pudieron guardar o recuperar las fotos del borrador. Revisa las fotos antes de crear el lote."
      : "Could not save or restore draft photos. Check the photos before creating the lot.",
    unavailable: es ? "No se pudo guardar el borrador en este navegador. Mantén la página abierta."
      : "Draft storage unavailable. Keep this page open.",
    stored: es ? "Borrador guardado en esta pestaña." : "Draft saved in this tab.",
    restored: es ? "Borrador recuperado en esta pestaña." : "Draft restored in this tab.",
  }[draft.status];
  return (
    <LotForm key={scope} es={es} theme={themeName} organization={organization.name}
      source={{mode:"create",items:currentData?.items,error:currentError,
        selectedId,select:id=>{
          if (id!==selectedId) {
            draft.change({selectedId:id,amount:"",amountUnit:""});
            setFormError(null);
          }
        },retry:()=>setReload(v=>v+1)}}
      allocation={{harvest:selected,check,value:amount,
        change:v=>{draft.change({amount:v,amountUnit:selected?.unit??"",selectedId});setFormError(null);},
        refresh:()=>{setReload(v=>v+1);setFormError(null);}}}
      cancel={cancel} draftStatus={statusText} draftWarning={warn}
      back={()=>router.replace("/catalog")} busy={busyPhotos || busySave}
      preview={uri=><Image source={{uri}} style={styles.photo}/>}
      enName={[productEn,productEn=>draft.change({productEn,selectedId})]} esName={[productEs,productEs=>draft.change({productEs,selectedId})]}
      origin={[origin,origin=>draft.change({origin,selectedId})]} batch={[batch,batch=>draft.change({batch,selectedId})]} notes={[notes,notes=>draft.change({notes,selectedId})]}
      photos={photoUris} add={()=>void pickPhotos()}
      remove={uri=>draft.change({photoUris:photoUris.filter(v=>v!==uri),selectedId})}
      error={formError} save={()=>void onSave()}
    />
  );
}

const make = (c: typeof colors.light | typeof colors.dark) => StyleSheet.create({
  page:{flex:1,backgroundColor:c.background,alignItems:"center",justifyContent:"center",padding:20,gap:16},
  sub:{color:c.text,fontSize:16},
  title:{color:c.text,fontSize:24,fontWeight:"800"},
  errorText:{color:c.error,fontSize:16},
  backBtn:{minHeight:44,padding:12,backgroundColor:c.surfaceSecondary,borderRadius:12,justifyContent:"center"},
  backBtnText:{color:c.accentText,fontWeight:"700",fontSize:16},
  photo:{width:100,height:92},
});
const themedStyles = {light:make(colors.light),dark:make(colors.dark)};
