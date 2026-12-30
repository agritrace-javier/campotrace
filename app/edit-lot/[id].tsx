import { allocation, allocationError } from "../../src/features/lots/allocation";
import { getHarvestById, type Harvest } from "../../src/features/harvests/harvestsService";
import { LotForm } from "../../src/features/lots/LotForm";
import { LotPhoto } from "../../src/features/lots/LotPhoto";
import * as ImagePicker from "expo-image-picker";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useAuth } from "../../src/features/auth";
import { t as I18N } from "../../src/constants/i18n";
import { useLots } from "../../src/features/lots/lots-store";
import { colors } from "../../src/theme/tokens";

function normalizeId(id: string | string[] | undefined) {
  if (!id) return "";
  return Array.isArray(id) ? id[0] : id;
}

function safeExtFromUri(uri: string) {
  const clean = uri.split("?")[0].split("#")[0];
  const m = clean.match(/\.([a-zA-Z0-9]+)$/);
  const ext = (m?.[1] || "jpg").toLowerCase();
  if (["jpg", "jpeg", "png", "webp", "heic", "heif"].includes(ext)) return ext;
  return "jpg";
}

function mimeFromExt(ext: string) {
  switch (ext) {
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "heic":
      return "image/heic";
    case "heif":
      return "image/heif";
    case "jpeg":
      return "image/jpeg";
    case "jpg":
    default:
      return "image/jpeg";
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer) {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  // @ts-ignore
  return globalThis.btoa(binary);
}

/**
 * MVP persistence rule:
 * - WEB: store as data URL base64 (blob: URIs die on refresh)
 * - NATIVE: store the URI as-is (file:// or content://)
 */
async function persistPickedAsset(
  asset: ImagePicker.ImagePickerAsset
): Promise<string | null> {
  const uri = asset?.uri;
  if (!uri) return null;

  // ✅ WEB: convert to base64 data URL
  if (Platform.OS === "web") {
    try {
      const ext = safeExtFromUri(uri);
      const mime = (asset as any)?.mimeType || mimeFromExt(ext);

      const res = await fetch(uri);
      const buf = await res.arrayBuffer();
      const b64 = arrayBufferToBase64(buf);

      return `data:${mime};base64,${b64}`;
    } catch {
      // fallback: may not survive refresh, but prevents total failure
      return uri;
    }
  }

  // ✅ Native: keep URI
  return uri;
}

function isValidDateYYYYMMDD(s: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function s(v: any) {
  return String(v ?? "").trim();
}

export default function EditLotScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const lotId = normalizeId(params.id).trim().toUpperCase();

  const {
    user,
    organization,
    isLoading,
    isAuthenticated,
    hasActiveMembership,
    can,
  } = useAuth();
  const {
    getLotById,
    updateLot,
    isLoadingLots,
    lotsError,
    refreshLots,
    lang,
    themeName,
  } = useLots();
  const styles = themedStyles[themeName];

  const tt = I18N[lang];
  const es = lang === "es";
  const allowed = hasActiveMembership && can("lots.update");
  const found = getLotById(lotId);
  const lot =
    organization && found?.organization_id === organization.id &&
    found.id.trim().toUpperCase() === lotId ? found : undefined;

  const scope =
    isAuthenticated && !isLoading && user && organization && allowed
      ? `${user.id}:${organization.id}:${lotId}`
      : null;

  const [amount,setAmount] = useState("");
  const [previous,setPrevious] = useState<number|null>(null);
  const [balance,setBalance] = useState<{key:string; value:Harvest|null}|null>(null);
  const [reload,setReload] = useState(0);
  const hid = lot?.harvest_id, oid = organization?.id;
  const key = JSON.stringify([scope,hid,reload]);
  useEffect(()=>{
    if (!scope || !hid || !oid) return;
    let live=true;
    getHarvestById(oid,hid).then(value=>{
      if(live)setBalance({key,value:value?.organization_id===oid && value.id===hid?value:null});
    }).catch(()=>{if(live)setBalance({key,value:null});});
    return ()=>{live=false;};
  },[scope,key,hid,oid]);
  const harvest=balance?.key===key?balance.value??undefined:undefined;
  const check=allocation(harvest,amount,es,previous);
  const [productEn, setProductEn] = useState("");
  const [productEs, setProductEs] = useState("");
  const [origin, setOrigin] = useState("");
  const [harvestDate, setHarvestDate] = useState("");
  const [batch, setBatch] = useState("");
  const [notes, setNotes] = useState("");
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [initializedScope, setInitializedScope] = useState<string | null>(null);

  const initializedRef = useRef<string | null>(null);
  const operationRef = useRef(false);
  const aliveRef = useRef(false);
  const scopeRef = useRef(scope);
  scopeRef.current = scope;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!scope || !lot) {
      initializedRef.current = null;
      setInitializedScope(null);
      setProductEn(""); setProductEs(""); setOrigin(""); setBatch(""); setNotes("");
      setPhotoUris([]); setHarvestDate(""); setFormError(null);
      return;
    }
    if (initializedRef.current === scope) return;
    initializedRef.current = scope;
    setPrevious(lot.allocation_quantity ?? null);
    setAmount(lot.allocation_quantity == null ? "" : String(lot.allocation_quantity));
    setProductEn(lot.product_en);
    setProductEs(lot.product_es);
    setOrigin(lot.origin);
    setHarvestDate(lot.harvestDate);
    setBatch(lot.batch);
    setNotes(lot.notes ?? "");
    setPhotoUris(lot.photos ?? []);
    setFormError(null);
    setInitializedScope(scope);
  }, [scope, lot]);

  const onCancel = () => {
    if (operationRef.current) return;
    if (lotId) {
      router.replace({ pathname: "/lot/[id]", params: { id: lotId } });
    } else {
      router.replace("/catalog");
    }
  };

  const pickPhotos = async () => {
    if (operationRef.current || !scope || photoUris.length >= 12) return;
    const requestScope = scope;
    operationRef.current = true;
    setBusy(true);
    setFormError(null);

    try {
      if (Platform.OS !== "web") {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (permission.status !== "granted") {
          throw new Error(
            es ? "Activa el permiso de fotos." : "Enable photo access."
          );
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsEditing: false,
        allowsMultipleSelection: true,
        selectionLimit: 12 - photoUris.length,
      });
      if (result.canceled) return;

      const photos = (
        await Promise.all(result.assets.map(persistPickedAsset))
      ).filter((uri): uri is string => !!uri);

      if (aliveRef.current && scopeRef.current === requestScope) {
        setPhotoUris((previous) =>
          Array.from(new Set([...previous, ...photos])).slice(0, 12)
        );
      }
    } catch (error) {
      if (aliveRef.current && scopeRef.current === requestScope) {
        setFormError(
          error instanceof Error
            ? error.message
            : es ? "No se pudieron seleccionar fotos." : "Could not select photos."
        );
      }
    } finally {
      operationRef.current = false;
      if (aliveRef.current) setBusy(false);
    }
  };

  const onSave = async () => {
    if (
      operationRef.current ||
      !scope ||
      !lot ||
      initializedScope !== scope ||
      !allowed
    ) {
      return;
    }

    if (!harvest || !check.amount) {setFormError(check.message);return;}
    const pe = productEn.trim();
    const ps = productEs.trim();
    const o = origin.trim();
    const h = harvestDate.trim();
    const b = batch.trim();

    if ((!pe && !ps) || !o || !h || !b) {
      setFormError(es ? "Completa el producto, el origen, la fecha y el código de lote." : "Enter the product, origin, date and batch.");
      return;
    }

    const date = new Date(`${h}T00:00:00.000Z`);
    if (
      !isValidDateYYYYMMDD(h) ||
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== h ||
      h.startsWith("0000-")
    ) {
      setFormError(es ? "Usa una fecha válida con formato AAAA-MM-DD." : "Use a valid date in YYYY-MM-DD format.");
      return;
    }

    const requestScope = scope;
    operationRef.current = true;
    setBusy(true);
    setFormError(null);

    try {
      const changed = check.amount !== previous;
      const onlyAmount = changed && pe===lot.product_en && ps===lot.product_es &&
        o===lot.origin && h===lot.harvestDate && b===lot.batch && notes===(lot.notes??"") &&
        JSON.stringify(photoUris)===JSON.stringify(lot.photos??[]);
      const result = await updateLot(lot.id, onlyAmount ? {} : {
        product_en: pe || ps, product_es: ps || pe, origin: o, harvestDate: h,
        batch: b, notes: notes.trim() || undefined, photos: photoUris,
      }, changed ? { quantity:check.amount,unit:harvest.unit,previous } : undefined);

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
          `${es ? "Cambios guardados" : "Changes saved"}: ${result.lot.id}`
        );
      } else {
        Alert.alert(
          es ? "Cambios guardados" : "Changes saved",
          result.lot.id
        );
      }
      router.replace({
        pathname: "/lot/[id]",
        params: { id: result.lot.id },
      });
    } catch {
      if (aliveRef.current && scopeRef.current === requestScope) {
        setFormError(
          es ? "No se pudieron guardar los cambios." : "Could not save changes."
        );
      }
    } finally {
      operationRef.current = false;
      if (aliveRef.current) setBusy(false);
    }
  };

  if (isLoading) {
    return <View style={styles.page}><ActivityIndicator /></View>;
  }
  if (!isAuthenticated) return <Redirect href="/login" />;
  if (!hasActiveMembership || !organization) {
    return <Redirect href="/organization-setup" />;
  }

  const title = es ? "Editar lote" : "Edit lot";
  const unavailable =
    !allowed
      ? es ? "No tienes permiso para editar lotes." : "You cannot edit lots."
      : lotsError
        ? lotsError
        : !lot
          ? es ? "El lote no está disponible." : "This lot is unavailable."
          : null;

  if (isLoadingLots || unavailable || !scope || !lot || initializedScope !== scope) {
    return (
      <View style={styles.page}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/catalog")}
          style={styles.backBtn}
        >
          <Text style={styles.backBtnText}>{tt.back}</Text>
        </Pressable>
        <Text style={styles.title}>{title}</Text>
        {isLoadingLots && allowed ? (
          <ActivityIndicator />
        ) : unavailable ? (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {unavailable}
          </Text>
        ) : (
          <ActivityIndicator />
        )}
        {lotsError && allowed ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void refreshLots()}
            style={styles.backBtn}
          >
            <Text style={styles.backBtnText}>{es ? "Reintentar" : "Retry"}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }


  return (
    <LotForm key={scope} es={es} theme={themeName} organization={organization.name}
      source={{mode:"edit",id:lotId,published:!!lot.is_public && !!lot.is_active,
        date:harvestDate,setDate:setHarvestDate}}
      allocation={{harvest,check,value:amount,change:v=>{setAmount(v);setFormError(null);},
        refresh:()=>{setReload(v=>v+1);setFormError(null);},loading:balance?.key!==key}}
      back={onCancel} busy={busy}
      preview={uri=><LotPhoto org={lot.organization_id} id={lotId} value={uri}
        preview={!lot.photos?.includes(uri)} style={styles.photo}/>}
      enName={[productEn,setProductEn]} esName={[productEs,setProductEs]}
      origin={[origin,setOrigin]} batch={[batch,setBatch]} notes={[notes,setNotes]}
      photos={photoUris} add={()=>void pickPhotos()}
      remove={uri=>setPhotoUris(prev=>prev.filter(v=>v!==uri))}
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
