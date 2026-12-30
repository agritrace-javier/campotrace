import { LotHistory } from "../../src/features/lots/LotHistory";
import { Ionicons } from "@expo/vector-icons";
import { LotPhoto } from "../../src/features/lots/LotPhoto";
// app/lot/[id].tsx
import * as Clipboard from "expo-clipboard";
import Constants from "expo-constants";
import * as ImagePicker from "expo-image-picker";
import * as Linking from "expo-linking";
import { lotReport, openReport } from "../../src/features/lots/lotReport";
import * as Print from "expo-print";
import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    KeyboardAvoidingView, useWindowDimensions,
    Platform,
    Pressable,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";
import { useAuth } from "../../src/features/auth";
import { lotMass } from "../../src/features/lots/allocation";
import { computeLotHash } from "../../src/utils/hash";
import type { Lang } from "../../src/constants/i18n";
import { t as I18N } from "../../src/constants/i18n";
import { getProductLabel, type Lot } from "../../src/features/lots/lots";
import { useLots } from "../../src/features/lots/lots-store";
import { verifyOnCardanoSim, type CardanoSimResult } from "../../src/features/lots/cardano-sim";
import { storageGet, storageSet } from "../../src/utils/storage";
import { colors, spacing, radius, typography, layout } from "../../src/theme/tokens";

function shortDate(value: string, es: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value || "—";
  const date = new Date(value + "T00:00:00Z");
  if (isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return value;
  try {
    return date.toLocaleDateString(es ? "es-SV" : "en-US", {
      day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
    });
  } catch { return value; }
}

function validDigest(value: string | undefined) {
  return !!value && /^[a-f0-9]{64}$/i.test(value);
}

type TT = (typeof I18N)[Lang];

function normalizeId(id: string | string[] | undefined) {
  if (!id) return "";
  return Array.isArray(id) ? id[0] : id;
}

/**
 * ✅ 1 foto por producto (DEMO)
 */
const PRODUCT_PHOTOS: Record<string, any[]> = {
  cacao: [require("../../assets/products/cacao-1.jpg")],
  coffee: [require("../../assets/products/coffee-1.jpg")],
  mango: [require("../../assets/products/mango-1.jpg")],
  hibiscus: [require("../../assets/products/hibiscus-1.jpg")],
};

function getProductPhotos(lot: Lot) {
  const key = `${lot.product_en} ${lot.product_es}`.toLowerCase();
  if (key.includes("cacao")) return PRODUCT_PHOTOS.cacao;
  if (key.includes("coffee")) return PRODUCT_PHOTOS.coffee;
  if (key.includes("mango")) return PRODUCT_PHOTOS.mango;
  if (key.includes("hibiscus")) return PRODUCT_PHOTOS.hibiscus;
  return [];
}

/** ---------------------------
 * ⭐ Reviews + Rating (persist web + mobile)
 * --------------------------*/
type ReviewItem = { id: string; text: string; ts: number };
type ReviewStore = Record<string, { rating: number; reviews: ReviewItem[] }>;
const STORAGE_KEY_REVIEWS = "campotrace_reviews_v1";

function safeParseReviewStore(raw: string | null): ReviewStore {
  if (!raw) return {};
  try {
    const obj = JSON.parse(raw);
    if (!obj || typeof obj !== "object") return {};
    return obj as ReviewStore;
  } catch {
    return {};
  }
}

function nowId() {
  return `R-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** ---------------------------
 * ✅ QR Code (web + mobile safe import)
 * --------------------------*/
let QRCodeCmp: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const m = require("react-native-qrcode-svg");
  QRCodeCmp = m?.default ?? m ?? null;
} catch {
  QRCodeCmp = null;
}

/** ---------------------------
 * ✅ Public base URL
 * --------------------------*/
function normalizeBaseUrl(u: string) {
  return u.replace(/\/+$/, "");
}

function getPublicBaseUrl(): string {
  const extra1 = (Constants.expoConfig as any)?.extra?.publicBaseUrl;
  const extra2 = (Constants.manifest as any)?.extra?.publicBaseUrl;
  const origin = process.env.EXPO_PUBLIC_BASE_URL?.trim();
  if (origin && /^https?:\/\/[^/\s?#]+\/*$/i.test(origin)) {
    return normalizeBaseUrl(origin);
  }

  const previousBaseUrl = extra1 ?? extra2;
  if (typeof previousBaseUrl === "string" && /^https?:\/\//i.test(previousBaseUrl)) {
    return normalizeBaseUrl(previousBaseUrl);
  }

  if (Platform.OS === "web") {
    // @ts-ignore
    const origin = globalThis?.location?.origin ?? "";
    if (origin) return normalizeBaseUrl(origin);
  }

  try {
    const base = Linking.createURL("/");
    return normalizeBaseUrl(base);
  } catch {
    return "";
  }
}

/** ---------------------------
 * ✅ Certificate helpers
 * --------------------------*/
function formatDate(ts?: number) {
  if (!ts) return "";
  try {
    return new Date(ts).toLocaleString();
  } catch {
    return "";
  }
}

/** ---------------------------
 * ✅ WEB ONLY: blob/object URL -> data URL (persists after refresh)
 * --------------------------*/
async function webUriToDataUrl(uri: string): Promise<string> {
  if (!uri) return "";
  if (uri.startsWith("data:")) return uri;

  const res = await fetch(uri);
  const blob = await res.blob();

  const dataUrl: string = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("FileReader failed"));
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.readAsDataURL(blob);
  });

  return dataUrl;
}

function cleanUriList(input: any): string[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((u: any) => String(u ?? "").trim())
    .filter(Boolean)
    .slice(0, 30);
}

export default function LotDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const lotId = normalizeId(params.id).trim().toUpperCase();

  const {
    user,
    isLoading,
    isAuthenticated,
    hasActiveMembership,
    organization,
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

    // ✅ proofs (persisted)
    proofsReady,
    getProofByLotId,
    setProofForLot,
    clearProofForLot,
  } = useLots();

  const { width, fontScale } = useWindowDimensions();
  const compact = width / Math.max(1, fontScale) < 870;
  const es = lang === "es";
  const [proofScope, setProofScope] = useState("");
  const [feedbackScope, setFeedbackScope] = useState("");
  const tt: TT = I18N[lang];

  const c = useMemo(() => getDetailColors(colors[themeName]), [themeName]);
  const styles = useMemo(() => makeStyles(c), [c]);

  const foundLot = lotId ? getLotById(lotId) : undefined;
  const lot =
    isAuthenticated && !isLoading && user?.id && hasActiveMembership &&
    organization?.id && foundLot?.organization_id === organization.id &&
    foundLot.id.trim().toUpperCase() === lotId
      ? foundLot
      : undefined;
  const demoPhotos = useMemo(() => (lot ? getProductPhotos(lot) : []), [lot]);

  // ✅ SINGLE SOURCE OF TRUTH
  const isOperator = !!lot && can("lots.update");
  const canVerify = !!lot && can("verification.perform");

  // ✅ Uploaded photos from lot (photos?: string[])
  const uploadedPhotos = useMemo(() => {
    const raw = (lot as any)?.photos;
    return cleanUriList(raw).slice(0, 12);
  }, [lot?.id, (lot as any)?.photos]);

  // Optional createdAt stored in lot
  const createdAt = useMemo(() => {
    const ts = (lot as any)?.createdAt;
    return typeof ts === "number" ? ts : undefined;
  }, [lot?.id, (lot as any)?.createdAt]);

  const ui = useMemo(() => {
    return {
      editLot: lang === "es" ? "Editar lote" : "Edit lot",

      // Photos controls (operator)
      managePhotosTitle: lang === "es" ? "Fotos del producto" : "Product photos",
      managePhotosSub:
        lang === "es"
          ? "Fotos para tu organización. Las fotos privadas no aparecen en el QR."
          : "Photos for your organization. Private photos do not appear on the QR page.",
      uploadPhotos: lang === "es" ? "Subir fotos" : "Upload photos",
      uploading: lang === "es" ? "Procesando…" : "Processing…",
      removePhoto: lang === "es" ? "Quitar" : "Remove",
      noUploadedPhotos:
        lang === "es"
          ? "Aún no hay fotos reales subidas para este lote."
          : "No real photos uploaded yet for this lot.",
      removePhotoQ: lang === "es" ? "Quitar foto" : "Remove photo",
      removePhotoBody:
        lang === "es"
          ? "¿Quieres quitar esta foto del lote?"
          : "Do you want to remove this photo from the lot?",
      removed: lang === "es" ? "Foto removida." : "Photo removed.",
      permDenied:
        lang === "es"
          ? "Permiso denegado. Activa acceso a Fotos en Settings y vuelve a intentar."
          : "Permission denied. Enable Photos access in Settings and try again.",
      pickFailed:
        lang === "es"
          ? "No se pudieron seleccionar fotos."
          : "Could not pick photos.",
      maxPhotos:
        lang === "es" ? "Máximo 12 fotos por lote." : "Max 12 photos per lot.",

      demoPhotosTitle: lang === "es" ? "Fotos (demo)" : "Photos (demo)",
      demoPhotosSub:
        lang === "es"
          ? "Fotos de ejemplo por producto (solo demo)."
          : "Example product photos (demo only).",

      statusTitle: lang === "es" ? "Estado de verificación" : "Verification status",
      statusNotVerified: lang === "es" ? "NO VERIFICADO" : "NOT VERIFIED",
      statusVerified: lang === "es" ? "COINCIDE (SIM)" : "MATCH (SIM)",
      statusTampered: lang === "es" ? "MODIFICADO" : "CHANGED",

      timelineTitle: lang === "es" ? "Historial local" : "Local history",
      stepCreated: lang === "es" ? "Creado" : "Created",
      stepHashed: lang === "es" ? "Hash calculado" : "Hashed",
      stepVerified: lang === "es" ? "Comparación local" : "Local comparison",

      tamperedHint:
        lang === "es"
          ? "Los datos difieren de la referencia local. Revisa las modificaciones."
          : "The data differs from the local reference. Review the changes.",
    };
  }, [lang]);

  // ✅ Existing proof from store (persisted)
  const existingProof = useMemo(() => {
    if (!lot) return undefined;
    return getProofByLotId(lot.id);
  }, [lot?.id, getProofByLotId]);

  // ✅ QR link for published lots
  const qrValue = useMemo(() => {
    if (!lot || !lot.is_public || !lot.is_active) return "";
    const id = encodeURIComponent(lot.id);

    const base = getPublicBaseUrl();
    if (!base) return "";

    return `${base}/public/lot/${id}`;
  }, [lot?.id, lot?.is_public, lot?.is_active]);

  const qrText = useMemo(() => {
    if (lang === "es") {
      return {
        qrTitle: "QR del lote",
        qrDesc:
          "Escanéalo con la cámara (o con la pantalla de Scan) para abrir este lote.",
        qrMissingLib:
          "QR no disponible: instala react-native-qrcode-svg para mostrar el QR.",
        qrCopy: "Copiar link QR",
        qrCopied: "Copiado",
        qrCopiedBody: "Link del QR copiado:",
      };
    }
    return {
      qrTitle: "Lot QR",
      qrDesc:
        "Scan it with your phone camera (or the Scan screen) to open this lot.",
      qrMissingLib:
        "QR unavailable: install react-native-qrcode-svg to render the QR.",
      qrCopy: "Copy QR link",
      qrCopied: "Copied",
      qrCopiedBody: "QR link copied:",
    };
  }, [lang]);

  const reviewScope = lot ? JSON.stringify([user?.id, organization?.id, lotId]) : "";
  type Feedback = { scope: string; rating: number; reviews: ReviewItem[]; draft: string; dirty: boolean };
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const currentFeedback = feedback?.scope === reviewScope ? feedback : null;
  const rating = currentFeedback?.rating ?? 0;
  const reviews = currentFeedback?.reviews ?? [];
  const reviewText = currentFeedback?.draft ?? "";
  const setReviewText = (draft: string) => setFeedback(prev =>
    prev?.scope === reviewScope ? { ...prev, draft } : prev
  );
  const setRating = (value: number) => setFeedback(prev =>
    prev?.scope === reviewScope ? { ...prev, rating: value, dirty: true } : prev
  );
  const setReviews = (change: (items: ReviewItem[]) => ReviewItem[]) =>
    setFeedback(prev => prev?.scope === reviewScope
      ? { ...prev, reviews: change(prev.reviews), dirty: true } : prev);

  const [computed, setComputed] = useState<{ source: Lot; payload: string; hashHex: string } | null>(null);
  const [hashFailed, setHashFailed] = useState(false);
  const ready = lot && computed?.source === lot ? computed : null;
  const hashHex = ready?.hashHex ?? "—";
  const hashPayload = ready?.payload ?? "—";
  const [verifying, setVerifying] = useState(false);
  const [simResult, setSimResult] = useState<CardanoSimResult | null>(null);

  // ✅ Photo upload busy (web conversion)
  const [busyPhotos, setBusyPhotos] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const photoBusyRef = useRef(false);
  const photoScope = `${user?.id ?? ""}:${organization?.id ?? ""}:${lotId}`;
  const showProof = proofScope === photoScope;
  const showFeedback = feedbackScope === photoScope;
  const photoContextRef = useRef<{
    scope: string;
    canEdit: boolean;
    alive: boolean;
    lot: Lot | undefined;
  }>({
    scope: photoScope,
    canEdit: isOperator,
    alive: false,
    lot,
  });

  photoContextRef.current.scope = photoScope;
  photoContextRef.current.canEdit = isOperator;
  photoContextRef.current.lot = lot;

  useEffect(() => {
    photoContextRef.current.alive = true;
    return () => {
      photoContextRef.current.alive = false;
    };
  }, []);

  useEffect(() => {
    setPhotoError(null);
  }, [photoScope]);

  useEffect(() => {
    let mounted = true;
    setFeedback(null);
    if (!reviewScope) return;
    void (async () => {
      const store = safeParseReviewStore(await storageGet(STORAGE_KEY_REVIEWS));
      const entry = store[lotId];
      if (mounted) setFeedback({
        scope: reviewScope, rating: entry?.rating ?? 0, reviews: entry?.reviews ?? [],
        draft: "", dirty: false,
      });
    })();
    return () => { mounted = false; };
  }, [reviewScope, lotId]);

  // Preserve the existing data format. Merely opening a URL must never save a review.
  useEffect(() => {
    if (!reviewScope || !currentFeedback?.dirty) return;
    void (async () => {
      const store = safeParseReviewStore(await storageGet(STORAGE_KEY_REVIEWS));
      store[lotId] = { rating, reviews };
      await storageSet(STORAGE_KEY_REVIEWS, JSON.stringify(store));
    })();
  }, [reviewScope, lotId, currentFeedback?.dirty, rating, reviews]);

  // ✅ COMPUTE HASH when lot changes
  useEffect(() => {
    let active = true;
    setComputed(null);
    setHashFailed(false);
    if (lot) {
      void computeLotHash(lot).then(result => {
        if (active) setComputed({ ...result, source: lot });
      }).catch(() => { if (active) setHashFailed(true); });
    }
    return () => { active = false; };
  }, [lot]);

  // ✅ Sync UI with stored proof (persisted)
  useEffect(() => {
    if (!lot) return;

    if (existingProof) {
      setSimResult({
        ok: true,
        network: "cardano-sim",
        txHash: existingProof.txHash,
        blockNumber: existingProof.blockNumber,
        timestamp: existingProof.ts ?? Date.now(),
        note:
          "Loaded from persisted proof (demo SIM). In production this will reflect an on-chain Cardano transaction.",
      });
    } else {
      setSimResult(null);
    }
  }, [lot?.id, existingProof?.txHash, existingProof?.blockNumber, existingProof?.ts]);

  const goBack = () => router.replace("/catalog");

  const onEditLot = () => {
    if (!lot) return;
    if (!isOperator) return;

    router.push(
      {
        pathname: "/edit-lot/[id]",
        params: { id: lot.id },
      } as any
    );
  };

  /** ✅ Photo picking (Operator only) — PERSISTENT on Web */
  const runPhotoOperation = async (
    buildPhotos: () => Promise<string[] | null>,
    successMessage?: string
  ) => {
    const context = photoContextRef.current;
    if (!context.alive || !context.canEdit || !context.lot || photoBusyRef.current) {
      return;
    }

    const requestScope = context.scope;
    const requestLotId = context.lot.id;
    const isCurrent = () => {
      const latest = photoContextRef.current;
      return latest.alive &&
        latest.scope === requestScope &&
        latest.canEdit &&
        latest.lot?.id === requestLotId;
    };

    photoBusyRef.current = true;
    setBusyPhotos(true);
    setPhotoError(null);

    try {
      const photos = await buildPhotos();
      if (photos === null || !isCurrent()) return;

      const result = await updateLot(requestLotId, { photos });
      if (!isCurrent()) return;
      if (!result.ok) throw new Error(result.error);

      if (successMessage) {
        if (Platform.OS === "web") {
          const browser = globalThis as unknown as {
            alert?: (message: string) => void;
          };
          browser.alert?.(successMessage);
        } else {
          Alert.alert(lang === "es" ? "Listo" : "Done", successMessage);
        }
      }
    } catch (error) {
      if (isCurrent()) {
        setPhotoError(
          error instanceof Error ? error.message :
            lang === "es"
              ? "No se pudieron guardar las fotos."
              : "Could not save the photos."
        );
      }
    } finally {
      photoBusyRef.current = false;
      if (photoContextRef.current.alive) setBusyPhotos(false);
    }
  };

  const onPickMorePhotos = async () => {
    const requestScope = photoContextRef.current.scope;

    await runPhotoOperation(async () => {
      const current = cleanUriList(photoContextRef.current.lot?.photos);
      const remaining = Math.max(0, 12 - current.length);
      if (remaining === 0) throw new Error(ui.maxPhotos);

      if (Platform.OS !== "web") {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (permission.status !== "granted") {
          throw new Error(ui.permDenied);
        }
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.85,
        allowsEditing: false,
        allowsMultipleSelection: true,
        selectionLimit: remaining,
      });
      if (result.canceled) return null;

      const picked = result.assets.map((asset) => asset.uri).filter(Boolean);
      if (!picked.length) return null;

      const photos =
        Platform.OS === "web"
          ? await Promise.all(picked.map(webUriToDataUrl))
          : picked;

      const latest = photoContextRef.current;
      if (latest.scope !== requestScope) return null;
      const existing = cleanUriList(latest.lot?.photos);
      const merged = Array.from(new Set([...existing, ...photos]));

      if (merged.length > 12) throw new Error(ui.maxPhotos);
      return merged;
    });
  };

  const onRemoveUploadedPhoto = (uri: string) => {
    const context = photoContextRef.current;
    if (!context.alive || !context.canEdit || !context.lot || photoBusyRef.current) {
      return;
    }

    const requestScope = context.scope;
    const remove = () => {
      const latest = photoContextRef.current;
      if (!latest.alive || latest.scope !== requestScope || !latest.canEdit) return;

      void runPhotoOperation(async () =>
        cleanUriList(photoContextRef.current.lot?.photos)
          .filter((item) => item !== uri),
        ui.removed
      );
    };

    if (Platform.OS === "web") {
      const browser = globalThis as unknown as {
        confirm?: (message: string) => boolean;
      };
      if (browser.confirm?.(ui.removePhotoBody)) remove();
      return;
    }

    Alert.alert(ui.removePhotoQ, ui.removePhotoBody, [
      { text: tt.cancel, style: "cancel" },
      { text: ui.removePhoto, style: "destructive", onPress: remove },
    ]);
  };

  const onCopyId = async () => {
    if (!lotId) return;
    await Clipboard.setStringAsync(lotId);

    if (Platform.OS === "web") {
      // @ts-ignore
      globalThis?.alert?.(`${tt.copied}: ${lotId}`);
    } else {
      Alert.alert(tt.copied, `${tt.lotIdCopied} ${lotId}`);
    }
  };

  const [publishing, setPublishing] = useState(false);
  const [publicationError, setPublicationError] = useState<string | null>(null);
  const publicationBusyRef = useRef(false);

  useEffect(() => {
    setPublicationError(null);
  }, [photoScope]);

  const changePublication = async (
    requestScope: string,
    requestLotId: string,
    publish: boolean
  ) => {
    const isCurrent = () => {
      const current = photoContextRef.current;
      return current.alive &&
        current.canEdit &&
        current.scope === requestScope &&
        current.lot?.id === requestLotId;
    };

    if (
      !isCurrent() ||
      publicationBusyRef.current ||
      photoBusyRef.current
    ) {
      return;
    }

    publicationBusyRef.current = true;
    setPublishing(true);
    setPublicationError(null);

    try {
      const result = await updateLot(requestLotId, { is_public: publish });
      if (!isCurrent()) return;
      if (!result.ok) setPublicationError(result.error);
    } catch {
      if (isCurrent()) {
        setPublicationError(
          lang === "es"
            ? "No se pudo cambiar la publicación."
            : "Could not change publication."
        );
      }
    } finally {
      publicationBusyRef.current = false;
      if (photoContextRef.current.alive) setPublishing(false);
    }
  };

  const onChangePublication = () => {
    const current = photoContextRef.current;
    if (
      !current.alive ||
      !current.canEdit ||
      !current.lot ||
      publicationBusyRef.current ||
      photoBusyRef.current
    ) {
      return;
    }

    const publish = !current.lot.is_public;
    if (publish && !current.lot.is_active) {
      setPublicationError(
        lang === "es"
          ? "Activa el lote antes de publicarlo."
          : "Activate the lot before publishing."
      );
      return;
    }

    const requestScope = current.scope;
    const requestLotId = current.lot.id;
    const title = publish
      ? lang === "es" ? "Publicar por QR" : "Publish for QR"
      : lang === "es" ? "Retirar publicación" : "Unpublish";
    const message = publish
      ? lang === "es"
        ? "El enlace mostrará el producto, el origen, la fecha de cosecha, el código de lote y el ID. Las fotos y notas quedan fuera del QR."
        : "The link will show the product, origin, harvest date, batch and ID. Photos and notes stay out of the QR."
      : lang === "es"
        ? "El enlace dejará de mostrar el lote al volver a consultarlo."
        : "The link will stop showing this lot when requested again.";

    const confirm = () => {
      void changePublication(requestScope, requestLotId, publish);
    };

    if (Platform.OS === "web") {
      const browser = globalThis as unknown as {
        confirm?: (message: string) => boolean;
      };
      if (browser.confirm?.(`${title}\n\n${message}`)) confirm();
    } else {
      Alert.alert(title, message, [
        { text: tt.cancel, style: "cancel" },
        { text: title, onPress: confirm },
      ]);
    }
  };

  const onCopyQrLink = async () => {
    if (!qrValue) return;
    try {
      const copied = await Clipboard.setStringAsync(qrValue);
      if (copied === false) throw new Error();
      setPublicationError(null);
    } catch {
      setPublicationError(es ? "No se pudo copiar. Selecciona el enlace para copiarlo manualmente." : "Could not copy. Select the link to copy it manually.");
      return;
    }

    if (Platform.OS === "web") {
      // @ts-ignore
      globalThis?.alert?.(`${qrText.qrCopied}: ${qrValue}`);
    } else {
      Alert.alert(qrText.qrCopied, `${qrText.qrCopiedBody} ${qrValue}`);
    }
  };

  const onCopyHash = async () => {
    if (!hashHex || hashHex === "—") return;
    await Clipboard.setStringAsync(hashHex);

    const msg = lang === "es" ? `Hash copiado: ${hashHex}` : `Hash copied: ${hashHex}`;
    if (Platform.OS === "web") {
      // @ts-ignore
      globalThis?.alert?.(msg);
    } else {
      Alert.alert(lang === "es" ? "Copiado" : "Copied", msg);
    }
  };

  const onCopyTx = async () => {
    const tx = existingProof?.txHash || simResult?.txHash;
    if (!tx) return;
    await Clipboard.setStringAsync(tx);
    const msg = lang === "es" ? `TX copiado: ${tx}` : `TX copied: ${tx}`;
    if (Platform.OS === "web") {
      // @ts-ignore
      globalThis?.alert?.(msg);
    } else {
      Alert.alert(lang === "es" ? "Copiado" : "Copied", msg);
    }
  };

  const onShare = async () => {
    if (!lot?.is_active || !lot.is_public || !qrValue || publishing) return;
    try {
      if (Platform.OS === "web") {
        const nav = (globalThis as any).navigator;
        if (typeof nav?.share === "function") await nav.share({ url: qrValue });
        else await onCopyQrLink();
      } else {
        await Share.share({ message: qrValue });
      }
    } catch (error) {
      if ((error as { name?: string })?.name !== "AbortError") {
        setPublicationError(es ? "No se pudo compartir. Prueba Copiar enlace." : "Could not share. Try Copy link.");
      }
    }
  };

  const onSetRating = (n: number) => {
    if (!isOperator) return;
    setRating(n);
  };

  // ✅ Client CAN post reviews
  const onSubmitReview = () => {
    const text = reviewText.trim();
    if (!text) {
      Alert.alert(tt.missingFields, tt.reviewEmpty);
      return;
    }

    const item: ReviewItem = { id: nowId(), text, ts: Date.now() };
    setReviews((prev) => [item, ...prev]);
    setReviewText("");

    if (Platform.OS !== "web") Alert.alert(tt.saved, tt.submitReview);
  };

  // ✅ Only operator can delete reviews
  const onDeleteReview = (reviewId: string) => {
    if (!isOperator) return;

    Alert.alert(tt.deleteReviewQ, tt.deleteReviewBody, [
      { text: tt.cancel, style: "cancel" },
      {
        text: tt.delete,
        style: "destructive",
        onPress: () => setReviews((prev) => prev.filter((r) => r.id !== reviewId)),
      },
    ]);
  };

  const verifyText = useMemo(() => {
    if (lang === "es") {
      return {
        title: "Verificación",
        desc:
          "Referencia local simulada. El hash cubre datos y notas del lote. Excluye cantidad, fotos y reseñas.",
        hashTitle: "Hash (SHA-256)",
        copyHash: "Copiar hash",
        verify: verifying ? "Verificando..." : "Guardar referencia (SIM)",
        payloadTitle: "Datos de la comparación",
        copied: "Copiado",
        simOk: "Simulación OK",
        tx: "TX",
        net: "Red",
        block: "Bloque",
        verified: "Coincide (SIM)",
        clearProof: "Quitar referencia local",
        verifiedOn: "Simulación del",
        copyTx: "Copiar TX",
      };
    }
    return {
      title: "Verification",
      desc:
        "Simulated local reference. The hash covers lot details and notes. Amount, photos and reviews are excluded.",
      hashTitle: "Hash (SHA-256)",
      copyHash: "Copy hash",
      verify: verifying ? "Verifying..." : "Save reference (SIM)",
      payloadTitle: "Comparison data",
      copied: "Copied",
      simOk: "Simulation OK",
      tx: "TX",
      net: "Network",
      block: "Block",
      verified: "Match (SIM)",
      clearProof: "Clear local reference",
      verifiedOn: "Simulated on",
      copyTx: "Copy TX",
    };
  }, [lang, verifying]);

  const onVerifySim = async () => {
    if (!proofsReady || !canVerify || verifying || busyPhotos) return;
    if (!lot || !validDigest(hashHex)) return;

    try {
      setVerifying(true);

      const res = await verifyOnCardanoSim({
        lotId: lot.id,
        hashHex,
        payload: hashPayload,
      });

      const latest = photoContextRef.current;
      if (!latest.alive || latest.scope !== photoScope || latest.lot !== lot ||
          !res.ok || res.network !== "cardano-sim") return;
      setSimResult(res);

      // ✅ persist proof in store
      setProofForLot({
        lotId: lot.id,
        hash: hashHex,
        txHash: res.txHash,
        blockNumber: res.blockNumber,
        ts: Date.now(),
      });

      const msg =
        `${verifyText.simOk}\n` +
        `${verifyText.net}: ${res.network}\n` +
        `${verifyText.tx}: ${res.txHash}\n` +
        `${verifyText.block}: ${res.blockNumber}`;

      if (Platform.OS === "web") {
        // @ts-ignore
        globalThis?.alert?.(msg);
      } else {
        Alert.alert(verifyText.simOk, msg);
      }
    } catch {
      const msg = lang === "es" ? "Falló la simulación." : "Simulation failed.";
      if (Platform.OS === "web") {
        // @ts-ignore
        globalThis?.alert?.(msg);
      } else {
        Alert.alert("Error", msg);
      }
    } finally {
      setVerifying(false);
    }
  };

  const onCopyPayload = async () => {
    if (!hashPayload || hashPayload === "—") return;
    await Clipboard.setStringAsync(hashPayload);

    const msg = lang === "es" ? "Payload copiado." : "Payload copied.";
    if (Platform.OS === "web") {
      // @ts-ignore
      globalThis?.alert?.(msg);
    } else {
      Alert.alert(verifyText.copied, msg);
    }
  };

  const onClearProof = () => {
    if (!lot) return;
    if (!canVerify || verifying) return;

    clearProofForLot(lot.id);
    setSimResult(null);

    const msg = lang === "es" ? "Referencia local eliminada." : "Local reference cleared.";
    if (Platform.OS === "web") {
      // @ts-ignore
      globalThis?.alert?.(msg);
    } else {
      Alert.alert(lang === "es" ? "Listo" : "Done", msg);
    }
  };

  const verifiedDate = useMemo(() => {
    if (!existingProof?.ts) return "";
    return formatDate(existingProof.ts);
  }, [existingProof?.ts]);

  /** ---------------------------
   * ✅ STATUS + TIMELINE
   * --------------------------*/
  const status = !lot || !existingProof || existingProof.lotId !== lot.id ||
    !validDigest(hashHex) || !validDigest(existingProof.hash) ||
    !/^0x[a-f0-9]{64}$/i.test(existingProof.txHash) ||
    !Number.isSafeInteger(existingProof.blockNumber) || existingProof.blockNumber < 0 ||
    !Number.isSafeInteger(existingProof.ts) || existingProof.ts <= 0 || existingProof.ts > 8640000000000000
    ? "not_verified" : existingProof.hash.toLowerCase() === hashHex.toLowerCase() ? "verified" : "tampered";

  const statusLabel = useMemo(() => {
    if (hashFailed) return lang === "es" ? "CÁLCULO NO DISPONIBLE" : "HASH UNAVAILABLE";
    if (!validDigest(hashHex) || !proofsReady) return lang === "es" ? "COMPROBANDO…" : "CHECKING…";
    if (status === "verified") return ui.statusVerified;
    if (status === "tampered") return ui.statusTampered;
    return ui.statusNotVerified;
  }, [hashFailed, hashHex, lang, proofsReady, status, ui.statusVerified, ui.statusTampered, ui.statusNotVerified]);

  const timeline = useMemo(() => {
    const hashedReady = hashHex !== "—";
    const verifiedTs = status === "verified" ? existingProof?.ts : undefined;

    return {
      created: createdAt ? formatDate(createdAt) : "",
      hashed: hashedReady ? (lang === "es" ? "Listo ✓" : "Ready ✓") : "",
      verified: verifiedTs ? formatDate(verifiedTs) : "",
    };
  }, [createdAt, hashHex, existingProof?.ts, lang, status]);

  /** ---------------------------
   * ✅ Certificate (PDF)
   * --------------------------*/
  const [reportIssue, setReportIssue] = useState<{scope:string; blocked:boolean} | null>(null);
  const [reportBusy, setReportBusy] = useState(false);
  const mayReport = !!lot && can("reports.view");
  const reportReady = mayReport && proofsReady && validDigest(hashHex) &&
    !hashFailed && !verifying && !busyPhotos && !publishing && !reportBusy;

  const onExportCertificate = async () => {
    const current = () => {
      const ref = photoContextRef.current;
      return ref.alive && ref.scope === photoScope && ref.lot === lot;
    };
    if (!lot || !reportReady || !current()) return;
    setReportIssue(null);
    try {
      const web = Platform.OS === "web";
      const html = lotReport({
        id: lot.id, product: getProductLabel(lot, lang), origin: lot.origin, batch: lot.batch,
        harvest: shortDate(lot.harvestDate, es), digest: hashHex, status,
        reference: status === "not_verified" ? undefined : existingProof?.ts,
        active: !!lot.is_active, published: !!lot.is_public, url: qrValue,
        issued: Date.now(), preview: web, es,
      });
      if (web) {
        if (!openReport(html)) setReportIssue({scope:photoScope, blocked:true});
        return;
      }
      setReportBusy(true);
      const available = await Sharing.isAvailableAsync();
      if (!current()) return;
      if (!available) {
        await Print.printAsync({html});
        return;
      }
      const file = await Print.printToFileAsync({html});
      if (!current()) return;
      if (!file.uri) throw Error("PDF unavailable");
      await Sharing.shareAsync(file.uri, {mimeType:"application/pdf", UTI:"com.adobe.pdf",
        dialogTitle: es ? "Compartir ficha interna" : "Share internal record"});
    } catch {
      if (current()) setReportIssue({scope:photoScope, blocked:false});
    } finally {
      if (photoContextRef.current.alive) setReportBusy(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.page}>
        <ActivityIndicator />
      </View>
    );
  }
  if (!isAuthenticated) return <Redirect href="/login" />;
  if (!hasActiveMembership || !organization) {
    return <Redirect href="/organization-setup" />;
  }
  if (isLoadingLots || lotsError) {
    return (
      <View style={styles.page}>
        <Pressable onPress={goBack} style={styles.backBtn}>
          <Text style={styles.backBtnText}>{tt.back}</Text>
        </Pressable>
        {isLoadingLots ? (
          <ActivityIndicator />
        ) : (
          <>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {es ? "No se pudo cargar el lote." : "Could not load the lot."}
            </Text>
            <Pressable
              onPress={() => void refreshLots()}
              style={styles.secondaryBtn}
            >
              <Text style={styles.secondaryBtnText}>
                {lang === "es" ? "Reintentar" : "Retry"}
              </Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  const live = lot?.is_public === true && lot.is_active === true;
  const visibility = live ? (es ? "QR público" : "Public QR") : (es ? "Sin QR público" : "No public QR");
  const shareable = !!qrValue && live;
  const ink = c.palette.accentText;
  const orgName = organization.name;
  const localOnly = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\//i.test(qrValue);

  const history = lot && user?.id && can("records.view") ? (
    <LotHistory key={JSON.stringify([user.id, organization.id, lot.id, lot.harvest_id])}
      orgId={organization.id} lot={lot} es={es} theme={themeName} />
  ) : null;

  const privateArea = lot ? (
    <View style={styles.tile}>
      <View style={styles.line}>
        <View style={styles.inline}>
          <Ionicons name="lock-closed-outline" size={20} color={ink} />
          <Text style={styles.sectionTitle}>{es ? "Uso interno" : "Internal only"}</Text>
        </View>
        <Text style={styles.caption}>{es ? "Fuera del QR" : "Excluded from QR"}</Text>
      </View>
      <View style={styles.note}>
        <Text style={styles.caption}>{es?"Cantidad asignada de la cosecha":"Allocated from harvest"}</Text>
        <Text style={styles.datum}>{lotMass(lot,es)}</Text>
        <Text style={styles.caption}>{es?"Peso de origen. La cantidad queda fuera del QR y del hash local.":"Source weight. This amount is excluded from the QR and the local digest."}</Text>
      </View>
      {lot.notes?.trim() ? (
        <View style={styles.note}>
          <Text style={styles.caption}>{es ? "Notas del lote" : "Lot notes"}</Text>
          <Text style={styles.datum}>{lot.notes}</Text>
        </View>
      ) : null}
      <View style={styles.line}>
        <Text style={styles.datum}>{es ? "Fotos privadas" : "Private photos"} · {uploadedPhotos.length}/12</Text>
        {isOperator && uploadedPhotos.length < 12 && (
          <Pressable accessibilityRole="button" disabled={busyPhotos || publishing} onPress={onPickMorePhotos}
            style={({pressed}) => [styles.outline, (pressed || publishing || busyPhotos) && styles.disabled]}>
            <Ionicons name="cloud-upload-outline" size={18} color={ink} />
            <Text style={styles.linkText}>{busyPhotos ? ui.uploading : ui.uploadPhotos}</Text>
          </Pressable>
        )}
      </View>
      {photoError && <Text accessibilityRole="alert" style={styles.errorText}>{photoError}</Text>}
      {uploadedPhotos.length ? (
        <View style={styles.wrap}>
          {uploadedPhotos.map(uri => (
            <View key={uri} style={styles.photoCard}>
              <LotPhoto org={lot.organization_id} id={lot.id} value={uri} style={styles.photo} />
              {isOperator && (
                <Pressable accessibilityRole="button" disabled={busyPhotos || publishing} onPress={() => onRemoveUploadedPhoto(uri)}
                  style={styles.outline}>
                  <Text style={styles.linkText}>{ui.removePhoto}</Text>
                </Pressable>
              )}
            </View>
          ))}
        </View>
      ) : <Text style={styles.help}>{es ? "Este lote aún no tiene fotos privadas." : "No private photos have been added."}</Text>}
      {!!demoPhotos.length && (
        <View style={styles.inline}>
          <Image source={demoPhotos[0]} style={styles.sample} resizeMode="cover"/>
          <Text style={styles.caption}>{es ? "Imagen de ejemplo del producto" : "Sample product image"}</Text>
        </View>
      )}
    </View>
  ) : null;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={Platform.OS === "ios" ? 60 : 0}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={[styles.sheet, compact && styles.mobile]}>
          <View style={styles.line}>
            <Pressable accessibilityRole="button" onPress={goBack} style={styles.link}>
              <Ionicons name="arrow-back-outline" size={19} color={ink} />
              <Text style={styles.linkText}>{es ? "Volver al catálogo" : "Back to catalog"}</Text>
            </Pressable>
            {isOperator && (
              <Pressable accessibilityRole="button" onPress={onEditLot} disabled={busyPhotos || publishing}
                style={({ pressed }) => [styles.solid, (pressed || busyPhotos || publishing) && styles.disabled]}>
                <Ionicons name="create-outline" size={19} color="#FFFFFF" />
                <Text style={styles.solidText}>{ui.editLot}</Text>
              </Pressable>
            )}
          </View>
          {!lot ? (
            <View style={styles.tile}>
              <Text accessibilityRole="alert" style={styles.sectionTitle}>
                {es ? "El lote no está disponible." : "This lot is unavailable."}
              </Text>
            </View>
          ) : (
            <>
              <View style={[styles.columns, compact && styles.stack]}>
                <View style={[styles.group, !compact && styles.grow]}>
                  <View style={styles.hero}>
                    <View style={styles.line}>
                      <Text style={styles.brandName}>CampoTrace</Text>
                      <View style={styles.tag}>
                        <Ionicons name="leaf-outline" size={16} color={ink} />
                        <Text style={styles.tagText}>{lot.is_active === false
                          ? (es ? "Inactivo" : "Inactive") : (es ? "Activo" : "Active")}</Text>
                      </View>
                    </View>
                    <Text accessibilityRole="header" style={[styles.productName, compact && styles.smallProduct]}>{getProductLabel(lot, lang)}</Text>
                    <View style={styles.inline}>
                      <Ionicons name="location-outline" size={19} color={ink} />
                      <Text style={styles.location}>{lot.origin?.trim().replace(/\s*,\s*/g, ", ") || "—"}</Text>
                    </View>
                    <View style={[styles.facts, compact && styles.wrap]}>
                      <View style={styles.fact}>
                        <Text style={styles.caption}>{es ? "Cosecha" : "Harvest date"}</Text>
                        <Text style={styles.datum}>{shortDate(lot.harvestDate, es)}</Text>
                      </View>
                      <View style={styles.fact}>
                        <Text style={styles.caption}>{es ? "Código de lote" : "Batch"}</Text>
                        <Text style={styles.datum}>{lot.batch || "—"}</Text>
                      </View>
                      <View style={styles.fact}>
                        <Text style={styles.caption}>{es ? "Organización" : "Organization"}</Text>
                        <Text style={styles.datum}>{orgName}</Text>
                      </View>
                    </View>
                    <View style={[styles.line, styles.idRow]}>
                      <Text selectable style={styles.code}>{lot.id}</Text>
                      <Pressable accessibilityRole="button" onPress={onCopyId} style={styles.link}>
                        <Ionicons name="copy-outline" size={16} color={ink} />
                        <Text style={styles.linkText}>{es ? "Copiar ID" : "Copy ID"}</Text>
                      </Pressable>
                    </View>
                  </View>
                  {!compact && history}
                  {!compact && privateArea}
                </View>
                <View style={[styles.tile, !compact && styles.qrSide]}>
                  <View style={styles.line}>
                    <Text style={styles.sectionTitle}>{es ? "Ficha pública" : "Public record"}</Text>
                    <View style={styles.tag}>
                      <Ionicons name={live ? "globe-outline" : "lock-closed-outline"} size={16} color={ink} />
                      <Text style={styles.tagText}>{visibility}</Text>
                    </View>
                  </View>
                  <Text style={styles.help}>{live
                    ? (es ? "El enlace muestra el producto, origen, cosecha, código e ID." : "The link shows the product, origin, harvest date, batch and ID.")
                    : (es ? "El público no puede consultar este lote por QR." : "This lot is unavailable through the public QR.")}</Text>
                  {shareable ? (
                    <>
                      {QRCodeCmp ? (
                        <View style={styles.white}>
                          <QRCodeCmp value={qrValue} size={Math.max(100, Math.min(178, width - 124))} />
                        </View>
                      ) : <Text style={styles.help}>{qrText.qrMissingLib}</Text>}
                      <Text selectable style={styles.url}>{qrValue}</Text>
                      {localOnly && <Text style={styles.help}>{es
                        ? "Este enlace local solo funciona en este equipo."
                        : "This local link only works on this device."}</Text>}
                      <View style={styles.wrap}>
                        <Pressable accessibilityRole="button" disabled={publishing} style={styles.solid} onPress={onCopyQrLink}>
                          <Ionicons name="copy-outline" size={17} color="white" />
                          <Text style={styles.solidText}>{es ? "Copiar enlace" : "Copy link"}</Text>
                        </Pressable>
                        <Pressable accessibilityRole="button" disabled={publishing} style={styles.outline} onPress={onShare}>
                          <Ionicons name="share-social-outline" size={17} color={ink} />
                          <Text style={styles.linkText}>{es ? "Compartir" : "Share"}</Text>
                        </Pressable>
                      </View>
                    </>
                  ) : live ? (
                    <Text style={styles.help}>{es ? "Falta configurar la dirección pública del QR." : "The public QR address is not configured."}</Text>
                  ) : (
                    <View style={styles.placeholder}>
                      <Ionicons name="qr-code-outline" size={36} color={ink} />
                      <Text style={styles.help}>{!lot.is_active
                        ? (es ? "Activa el lote antes de publicarlo." : "Activate the lot before publishing.")
                        : (es ? "El código aparecerá cuando se publique el lote." : "The code will appear when the lot is published.")}</Text>
                    </View>
                  )}
                  {publicationError && <Text accessibilityRole="alert" style={styles.errorText}>{publicationError}</Text>}
                  {isOperator && (
                    <Pressable accessibilityRole="button" onPress={onChangePublication}
                      disabled={publishing || busyPhotos || (!lot.is_public && !lot.is_active)}
                      style={({ pressed }) => [lot.is_public ? styles.outline : styles.solid,
                        (pressed || publishing || busyPhotos || (!lot.is_public && !lot.is_active)) && styles.disabled]}>
                      <Text style={lot.is_public ? styles.linkText : styles.solidText}>
                        {publishing ? (es ? "Guardando…" : "Saving…") : lot.is_public
                          ? (es ? "Retirar publicación" : "Unpublish") : (es ? "Publicar por QR" : "Publish for QR")}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
              {compact && history}
              {compact && privateArea}
              <View style={styles.tile}>
                <Pressable accessibilityRole="button" accessibilityState={{expanded: showProof}}
                  onPress={() => setProofScope(showProof ? "" : photoScope)} style={styles.fold}>
                  <View style={[styles.inline, styles.grow]}>
                    <Ionicons name="finger-print-outline" size={23} color={ink} />
                    <View style={styles.grow}>
                      <Text style={styles.sectionTitle}>{es ? "Integridad del registro" : "Record integrity"}</Text>
                      <Text style={styles.sectionSub}>{es ? "Simulación local · SHA-256" : "Local simulation · SHA-256"}</Text>
                    </View>
                  </View>
                  <Text style={[styles.caption, status === "tampered" && {color:c.red}]}>{statusLabel}</Text>
                  <Ionicons name={showProof ? "chevron-up" : "chevron-down"} size={20} color={ink} />
                </Pressable>
                {status === "tampered" && <Text style={styles.help}>{ui.tamperedHint}</Text>}
                {showProof && <>
                  <View style={styles.timelineBox}>
                    <Text style={styles.sectionTitle}>{ui.timelineTitle}</Text>

                    <View style={styles.timelineRow}>
                      <Text style={styles.timelineLabel}>{ui.stepCreated}</Text>
                      <Text style={styles.timelineValue}>{timeline.created || "—"}</Text>
                    </View>

                    <View style={styles.timelineRow}>
                      <Text style={styles.timelineLabel}>{ui.stepHashed}</Text>
                      <Text style={styles.timelineValue}>{timeline.hashed || "—"}</Text>
                    </View>

                    <View style={styles.timelineRow}>
                      <Text style={styles.timelineLabel}>{ui.stepVerified}</Text>
                      <Text style={[styles.timelineValue, status === "tampered" && { color: "#dc2626" }]}>
                        {timeline.verified || "—"}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.verifyBox}>
                    <Text style={styles.verifyText}>{verifyText.desc}</Text>

                    {existingProof ? (
                      <View style={styles.proofInfo}>
                        <Text style={styles.proofLine}>
                          {verifyText.tx}: {existingProof.txHash}
                        </Text>
                        <Text style={styles.proofLine}>
                          {verifyText.block}: {existingProof.blockNumber}
                        </Text>
                        {verifiedDate ? (
                          <Text style={styles.proofLine}>
                            {verifyText.verifiedOn}: {verifiedDate}
                          </Text>
                        ) : null}

                        <View style={styles.proofActions}>
                          <Pressable
                            onPress={onCopyTx}
                            style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
                          >
                            <Text style={styles.actionBtnText}>{verifyText.copyTx}</Text>
                          </Pressable>

                          {canVerify ? (
                            <Pressable
                              onPress={onClearProof}
                              style={({ pressed }) => [styles.clearBtn, pressed && styles.pressed]}
                            >
                              <Text style={styles.clearBtnText}>{verifyText.clearProof}</Text>
                            </Pressable>
                          ) : null}
                        </View>
                      </View>
                    ) : null}

                    <View style={styles.hashRow}>
                      <Text style={styles.hashLabel}>{verifyText.hashTitle}</Text>
                      <Text style={styles.hashValue} numberOfLines={2}>
                        {hashHex}
                      </Text>

                      <View style={styles.hashActions}>
                        <Pressable
                          onPress={onCopyHash}
                          style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
                        >
                          <Text style={styles.actionBtnText}>{verifyText.copyHash}</Text>
                        </Pressable>

                        <Pressable
                          onPress={onVerifySim}
                          disabled={!proofsReady || verifying || !canVerify || busyPhotos || !validDigest(hashHex)}
                          style={({ pressed }) => [
                            styles.verifyBtn,
                            pressed && !verifying && styles.pressed,
                            (!proofsReady || verifying || !canVerify || !validDigest(hashHex)) && styles.disabled,
                          ]}
                        >
                          <Text style={styles.verifyBtnText}>{verifyText.verify}</Text>
                        </Pressable>
                      </View>
                    </View>

                    <View style={styles.payloadBox}>
                      <Text style={styles.payloadTitle}>{verifyText.payloadTitle}</Text>
                      <Text style={styles.sectionSub}>{es ? "Estos datos pueden incluir notas privadas. Evita compartirlos." : "This data may include private notes. Avoid sharing it."}</Text>
                      <Text style={styles.payloadText} numberOfLines={6}>
                        {hashPayload}
                      </Text>
                      <Pressable
                        onPress={onCopyPayload}
                        style={({ pressed }) => [styles.payloadBtn, pressed && styles.pressed]}
                      >
                        <Text style={styles.payloadBtnText}>
                          {lang === "es" ? "Copiar datos" : "Copy data"}
                        </Text>
                      </Pressable>
                    </View>

                    {status === "verified" && simResult && simResult.txHash === existingProof?.txHash ? (
                      <View style={styles.simBox}>
                        <Text style={styles.simTitle}>
                          {lang === "es" ? "Resultado Simulado" : "Simulated Result"}
                        </Text>
                        <Text style={styles.simLine}>
                          {verifyText.net}: {simResult.network}
                        </Text>
                        <Text style={styles.simLine}>
                          {verifyText.tx}: {simResult.txHash}
                        </Text>
                        <Text style={styles.simLine}>
                          {verifyText.block}: {simResult.blockNumber}
                        </Text>
                      </View>
                    ) : null}

                    {mayReport && <>
                      <Text style={styles.sectionTitle}>{es ? "Ficha de trazabilidad" : "Traceability record"}</Text>
                      <Text style={styles.sectionSub}>{es
                        ? "PDF interno con la huella del lote y el resultado local. Omite notas, fotos, reseñas e historial agrícola."
                        : "Internal PDF with the lot digest and local result. Notes, photos, reviews and farm history are omitted."}</Text>
                      <View style={styles.actions}>
                        <Pressable accessibilityRole="button" disabled={!reportReady}
                          onPress={onExportCertificate}
                          style={({pressed}) => [styles.certificateBtn, pressed && styles.pressed, !reportReady && styles.disabled]}>
                          <Text style={styles.certificateBtnText}>{Platform.OS === "web"
                            ? (es ? "Vista previa PDF" : "PDF preview")
                            : (es ? "Compartir PDF" : "Share PDF")}</Text>
                        </Pressable>
                      </View>
                      {reportIssue?.scope === photoScope && <Text accessibilityRole="alert" style={[styles.help,{color:c.red}]}>
                        {reportIssue.blocked
                          ? (es ? "Permite las ventanas emergentes para este sitio y vuelve a intentarlo." : "Allow pop-ups for this site and try again.")
                          : (es ? "No se pudo abrir la ficha. Inténtalo de nuevo." : "Could not open the record. Try again.")}
                      </Text>}
                    </>}
                  </View>
                </>}
              </View>
              <View style={styles.tile}>
                <Pressable accessibilityRole="button" accessibilityState={{expanded: showFeedback}}
                  onPress={() => setFeedbackScope(showFeedback ? "" : photoScope)} style={styles.fold}>
                  <Ionicons name="chatbubbles-outline" size={22} color={ink} />
                  <View style={styles.grow}>
                    <Text style={styles.sectionTitle}>{es ? "Calificación y comentarios" : "Rating and reviews"}</Text>
                    <Text style={styles.sectionSub}>{es ? "Guardados en este dispositivo" : "Saved on this device"}</Text>
                  </View>
                  <Ionicons name={showFeedback ? "chevron-up" : "chevron-down"} size={20} color={ink} />
                </Pressable>
                {showFeedback && <>
                  <View style={styles.ratingBox}>
                    <Text style={styles.sectionTitle}>{tt.ratingTitle}</Text>
                    <Text style={styles.sectionSub}>{tt.ratingDesc}</Text>

                    <View style={styles.starsRow}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Pressable
                          key={n}
                          accessibilityRole="button"
                          accessibilityLabel={es ? n + " de 5 estrellas" : n + " out of 5 stars"}
                          disabled={!isOperator}
                          onPress={() => onSetRating(n)}
                          style={({ pressed }) => [
                            styles.starBtn,
                            pressed && isOperator && styles.pressed,
                            !isOperator && styles.disabled,
                          ]}
                        >
                          <Text style={[styles.star, n <= rating ? styles.starOn : styles.starOff]}>
                            ★
                          </Text>
                        </Pressable>
                      ))}

                      <Text style={styles.ratingValue}>
                        {tt.yourRating}: {rating}/5
                      </Text>
                    </View>
                  </View>
                  <View style={styles.reviewsBox}>
                    <Text style={styles.sectionTitle}>{tt.reviewsTitle}</Text>

                    <TextInput
                      accessibilityLabel={tt.reviewsTitle}
                      style={styles.reviewInput}
                      editable={!!currentFeedback}
                      value={reviewText}
                      onChangeText={setReviewText}
                      placeholder={tt.reviewPlaceholder}
                      placeholderTextColor={c.muted}
                      multiline
                    />

                    <View style={styles.reviewActions}>
                      <Pressable
                        onPress={onSubmitReview}
                        style={({ pressed }) => [styles.reviewBtn, pressed && styles.pressed]}
                      >
                        <Text style={styles.reviewBtnText}>{tt.submitReview}</Text>
                      </Pressable>
                    </View>

                    {reviews.length === 0 ? (
                      <Text style={styles.emptyReviews}>{tt.noReviewsYet}</Text>
                    ) : (
                      <View style={styles.reviewsList}>
                        {reviews.map((r) => (
                          <View key={r.id} style={styles.reviewCard}>
                            <Text style={styles.reviewText}>{r.text}</Text>

                            <View style={styles.reviewFooter}>
                              <Text style={styles.reviewDate}>
                                {new Date(r.ts).toLocaleDateString()}
                              </Text>

                              {isOperator ? (
                                <Pressable
                                  onPress={() => onDeleteReview(r.id)}
                                  style={({ pressed }) => [styles.reviewDeleteBtn, pressed && styles.pressed]}
                                >
                                  <Text style={styles.reviewDeleteText}>{tt.delete}</Text>
                                </Pressable>
                              ) : null}
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                </>}
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const getDetailColors = (palette: (typeof colors)["light" | "dark"]) => ({
  palette,
  bg: palette.background,
  card: palette.surface,
  segmentBg: palette.surfaceSecondary,
  text: palette.text,
  muted: palette.background === colors.light.background ? "#506359" : palette.textSecondary,
  border: palette.border,
  green: colors.brand.primary,
  red: palette.error,
});

type ThemeColors = ReturnType<typeof getDetailColors>;

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    sheet: { paddingHorizontal: layout.screenPadding, paddingTop: 18, gap: 16 },
    mobile: { paddingHorizontal: 14, paddingTop: 10, gap: 12 },
    columns: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
    stack: { flexDirection: "column", alignItems: "stretch", gap: 12 },
    grow: { flex: 1, minWidth: 0 },
    group: { gap: 16 },
    line: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 },
    inline: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: "100%" },
    wrap: { flexDirection: "row", flexWrap: "wrap", gap: 10, alignItems: "center" },
    link: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, maxWidth: "100%" },
    linkText: { color: c.palette.accentText, fontSize: 14, fontWeight: "600", flexShrink: 1 },
    solid: { flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 44, paddingHorizontal: 13, paddingVertical: 9,
      backgroundColor: colors.brand.primary, borderRadius: radius.md, gap: 7, maxWidth: "100%" },
    solidText: { fontSize: 14, color: "#fff", fontWeight: "700", flexShrink: 1 },
    outline: { flexDirection: "row", alignItems: "center", justifyContent: "center", minHeight: 44, paddingHorizontal: 12, paddingVertical: 8,
      borderRadius: radius.md, borderWidth: 1, borderColor: c.border, gap: 7, maxWidth: "100%" },
    tile: { borderColor: c.border, borderWidth: 1, backgroundColor: c.card, borderRadius: radius.lg, padding: 16, gap: 12 },
    qrSide: { width: "34%", minWidth: 322 },
    hero: { borderColor: c.border, borderWidth: 1, borderRadius: radius.lg, padding: 18, gap: 9,
      backgroundColor: c.bg === colors.dark.background ? "#183B2C" : "#E8F3ED" },
    brandName: { color: c.palette.accentText, fontSize: 13, letterSpacing: 1.6, fontWeight: "800" },
    tag: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.full, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: c.segmentBg, maxWidth:"100%" },
    tagText: { fontSize: 13, color: c.palette.accentText, fontWeight: "700", flexShrink: 1 },
    productName: { color: c.text, fontSize: 34, fontWeight: "800", letterSpacing: -0.6 },
    smallProduct: { fontSize: 27 },
    location: { color: c.text, fontSize: 16, fontWeight: "600", flexShrink: 1 },
    facts: { flexDirection: "row", gap: 12, marginVertical: 10, flexWrap: "wrap" },
    fact: { flexBasis: 126, flexGrow: 1, minWidth: 0, gap: 5 },
    caption: { color: c.muted, fontSize: 13, fontWeight: "500", flexShrink: 1 },
    datum: { color: c.text, fontSize: 15, fontWeight: "600", lineHeight: 21, flexShrink: 1 },
    idRow: { borderTopWidth: 1, borderTopColor: c.bg === colors.dark.background ? "#39604B" : "#C6DCCF", paddingTop: 6 },
    code: { color:c.text, fontSize: 14, fontWeight: "600", flexShrink: 1 },
    note: { backgroundColor: c.segmentBg, borderRadius: radius.md, gap: 4, padding: 12 },
    sample: { width: 48, height: 48, borderRadius: radius.sm },
    white: { backgroundColor: "#FFFFFF", padding: 22, alignSelf: "center", borderRadius: radius.md },
    url: { color: c.muted, fontSize: 13, lineHeight: 19, textAlign: "center" },
    placeholder: { alignItems: "center", borderRadius: radius.md, gap: 9, backgroundColor: c.segmentBg, padding: 18 },
    help: { color: c.muted, fontSize: 14, lineHeight: 20 },
    fold: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46, flexWrap: "wrap" },
    page: {
      flex: 1,
      backgroundColor: c.bg,
      paddingHorizontal: layout.screenPadding,
      paddingTop: spacing.xl,
    },
    scrollContent: {
      width: "100%",
      maxWidth: layout.maxContentWidth,
      alignSelf: "center",
      paddingBottom: spacing.xxl,
    },

    backBtn: { minHeight: 48, justifyContent: "center",
      backgroundColor: c.card,
      borderColor: c.border,
      borderWidth: 1,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: 999,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
    },
    backBtnText: { color: c.text, fontWeight: typography.weight.bold, letterSpacing: 0.6 },

    secondaryBtn: { minHeight: 48, justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 999,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
    },
    secondaryBtnText: {
      color: c.text,
      fontWeight: typography.weight.bold,
      letterSpacing: 0.6,
      fontSize: 12,
    },

    pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
    disabled: { opacity: 0.55 },

    timelineBox: {
      marginTop: 12,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.segmentBg,
      borderRadius: radius.lg,
      padding: 12,
      gap: 8,
    },
    timelineRow: { flexWrap: "wrap",
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 10,
    },
    timelineLabel: { color: c.text, fontWeight: typography.weight.bold, letterSpacing: 0.2 },
    timelineValue: { flexShrink: 1, color: c.muted, fontWeight: typography.weight.bold, letterSpacing: 0.2 },

    photoCard: {
      width: 150,
      borderRadius: radius.md,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
    },
    photo: { width: "100%", height: 150 },
    ratingBox: {
      marginTop: 14,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.segmentBg,
      borderRadius: radius.lg,
      padding: 12,
    },
    sectionTitle: {
      color: c.text,
      fontSize: 14,
      fontWeight: typography.weight.bold,
      letterSpacing: 0.6,
    },
    sectionSub: {
      marginTop: 6,
      color: c.muted,
      fontWeight: typography.weight.medium,
      letterSpacing: 0.2,
    },
    starsRow: {
      marginTop: 10,
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 6,
    },
    starBtn: { minWidth: 40, minHeight: 44, alignItems: "center", justifyContent:"center" },
    star: { fontSize: 22, fontWeight: typography.weight.bold },
    starOn: { color: c.palette.accentText },
    starOff: { color: c.muted },
    ratingValue: {
      marginLeft: 8,
      color: c.text,
      fontWeight: typography.weight.bold,
      letterSpacing: 0.2,
    },

    verifyBox: {
      marginTop: 14,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.segmentBg,
      borderRadius: radius.lg,
      padding: 12,
    },
    verifyText: {
      marginTop: 6,
      color: c.muted,
      fontWeight: typography.weight.medium,
      letterSpacing: 0.2,
    },

    proofInfo: {
      marginTop: 10,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      borderRadius: radius.md,
      padding: 10,
      gap: 6,
    },
    proofLine: { color: c.muted, fontWeight: typography.weight.semibold, letterSpacing: 0.2 },
    proofActions: {
      marginTop: 8,
      flexDirection: "row",
      gap: 10,
      flexWrap: "wrap",
    },

    hashRow: { marginTop: 12, gap: 8 },
    hashLabel: { color: c.text, fontWeight: typography.weight.bold, letterSpacing: 0.3 },
    hashValue: { color: c.muted, fontWeight: typography.weight.semibold, letterSpacing: 0.2 },

    hashActions: {
      flexDirection: "row",
      gap: 10,
      flexWrap: "wrap",
      marginTop: 6,
    },

    actionBtn: { minHeight: 48, justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radius.md,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
    },
    actionBtnText: {
      color: c.text,
      fontWeight: typography.weight.bold,
      letterSpacing: 0.6,
      fontSize: 12,
    },

    clearBtn: { minHeight: 48, justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.segmentBg,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radius.md,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
    },
    clearBtnText: {
      color: c.text,
      fontWeight: typography.weight.bold,
      letterSpacing: 0.6,
      fontSize: 12,
    },

    verifyBtn: { minHeight: 48, justifyContent: "center",
      backgroundColor: c.green,
      borderColor: c.green,
      borderWidth: 1,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radius.md,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
    },
    verifyBtnText: {
      color: "white",
      fontWeight: typography.weight.bold,
      letterSpacing: 0.6,
      fontSize: 12,
    },

    certificateBtn: { minHeight: 48, justifyContent: "center",
      backgroundColor: c.green,
      borderColor: c.green,
      borderWidth: 1,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radius.md,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
    },
    certificateBtnText: {
      color: "white",
      fontWeight: typography.weight.bold,
      letterSpacing: 0.6,
      fontSize: 12,
    },

    payloadBox: {
      marginTop: 12,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      borderRadius: radius.md,
      padding: 10,
      gap: 8,
    },
    payloadTitle: { color: c.text, fontWeight: typography.weight.bold, letterSpacing: 0.4 },
    payloadText: {
      color: c.muted,
      fontWeight: typography.weight.semibold,
      letterSpacing: 0.2,
      lineHeight: 18,
    },
    payloadBtn: { minHeight: 48, justifyContent: "center",
      alignSelf: "flex-end",
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.segmentBg,
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 999,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
    },
    payloadBtnText: {
      color: c.text,
      fontWeight: typography.weight.bold,
      letterSpacing: 0.4,
      fontSize: 12,
    },

    simBox: {
      marginTop: 12,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      borderRadius: radius.md,
      padding: 10,
      gap: 6,
    },
    simTitle: { color: c.text, fontWeight: typography.weight.bold, letterSpacing: 0.4 },
    simLine: { color: c.muted, fontWeight: typography.weight.semibold, letterSpacing: 0.2 },

    actions: {
      flexDirection: "row",
      gap: 10,
      marginTop: 14,
      flexWrap: "wrap",
    },

    errorText: {
      marginTop: 10,
      color: c.muted,
      fontWeight: typography.weight.semibold,
      letterSpacing: 0.3,
    },

    reviewsBox: {
      marginTop: 14,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.segmentBg,
      borderRadius: radius.lg,
      padding: 12,
    },
    reviewInput: {
      marginTop: 10,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      color: c.text,
      borderRadius: radius.md,
      paddingVertical: 10,
      paddingHorizontal: 12,
      minHeight: 54,
      fontWeight: typography.weight.semibold,
      letterSpacing: 0.2,
    },
    reviewActions: {
      marginTop: 10,
      flexDirection: "row",
      justifyContent: "flex-end",
    },
    reviewBtn: { minHeight: 48, justifyContent: "center",
      backgroundColor: c.green,
      borderColor: c.green,
      borderWidth: 1,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 999,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
    },
    reviewBtnText: {
      color: "white",
      fontWeight: typography.weight.bold,
      letterSpacing: 0.6,
      fontSize: 12,
    },
    emptyReviews: {
      marginTop: 10,
      color: c.muted,
      fontWeight: typography.weight.semibold,
      letterSpacing: 0.2,
    },
    reviewsList: { marginTop: 10, gap: 10 },
    reviewCard: {
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.card,
      borderRadius: radius.md,
      padding: 10,
    },
    reviewText: {
      color: c.text,
      fontWeight: typography.weight.semibold,
      letterSpacing: 0.2,
      lineHeight: 18,
    },
    reviewFooter: {
      marginTop: 8,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    reviewDate: {
      color: c.muted,
      fontWeight: typography.weight.semibold,
      letterSpacing: 0.2,
      fontSize: 12,
    },
    reviewDeleteBtn: { minHeight: 48, justifyContent: "center",
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.segmentBg,
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 999,
      ...(Platform.OS === "web" ? ({ cursor: "pointer" } as any) : null),
    },
    reviewDeleteText: {
      color: c.text,
      fontWeight: typography.weight.bold,
      letterSpacing: 0.4,
      fontSize: 12,
    },

  });
