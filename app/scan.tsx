import { previousScheme } from "../src/utils/previousBrand";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useRouter, useFocusEffect } from "expo-router";
import { useRef, useState, useCallback, useEffect } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  colors,
  layout,
  radius,
  spacing,
  typography,
} from "../src/theme/tokens";
import { useLots } from "../src/features/lots/lots-store";

function validLotId(value: string): string | null {
  const id = value.trim().toUpperCase();
  return /^LOT-[A-Z0-9-]{1,123}$/.test(id) ? id : null;
}

function extractLotId(value: string): string | null {
  const raw = value.trim();
  const direct = validLotId(raw);
  if (direct) return direct;

  try {
    const url = new URL(raw);
    if (!["http:", "https:", "exp:", "exps:", previousScheme, "campotrace:"].includes(url.protocol)) {
      return null;
    }

    const path =
      [previousScheme, "campotrace:"].includes(url.protocol) && url.hostname
        ? `/${url.hostname}${url.pathname}`
        : url.pathname;

    const match = path.match(
      /^\/(?:--\/)?(?:public\/)?lot\/([^/]+)\/?$/i
    );

    return match ? validLotId(decodeURIComponent(match[1])) : null;
  } catch {
    return null;
  }
}

export default function ScanScreen() {
  const router = useRouter();
  const { lang, themeName } = useLots();
  const palette = colors[themeName];
  const styles = themedStyles[themeName];
  const es = lang === "es";
  const [permission, requestPermission] = useCameraPermissions({get:Platform.OS !== "web"});
  const [focused,setFocused] = useState(false);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  const [manual, setManual] = useState("");
  const [issue, setIssue] = useState<"invalid"|"open"|"access"|"camera"|null>(null);
  const messages = {
    invalid: es ? "Usa un ID de lote o un enlace válido de CampoTrace." : "Use a lot ID or a valid CampoTrace lot link.",
    open: es ? "No se pudo abrir el lote." : "Could not open the lot.",
    access: es ? "No se pudo solicitar acceso a la cámara." : "Could not request camera access.",
    camera: es ? "No se pudo abrir la cámara. Introduce el ID del lote." : "Could not open the camera. Enter the lot ID."
  };
  const error = issue ? messages[issue] : null;
  const [scanned, setScanned] = useState(false);
  const [requestingPermission, setRequestingPermission] = useState(false);
  const openingRef = useRef(false);
  const lastInvalidScanRef = useRef(0);

  const openLot = (raw: string, fromCamera: boolean) => {
    if (openingRef.current) return;
    const id = extractLotId(raw);

    if (!id) {
      if (fromCamera) {
        const now = Date.now();
        if (now - lastInvalidScanRef.current < 1500) return;
        lastInvalidScanRef.current = now;
      }
      setIssue("invalid");
      return;
    }

    openingRef.current = true;
    setScanned(true);
    setIssue(null);

    try {
      router.replace({
        pathname: "/public/lot/[id]",
        params: { id },
      });
    } catch {
      openingRef.current = false;
      setScanned(false);
      setIssue("open");
    }
  };

  const allowCamera = async () => {
    if (requestingPermission) return;
    setRequestingPermission(true);
    setIssue(null);
    try {
      await requestPermission();
    } catch {
      setIssue("access");
    } finally {
      setRequestingPermission(false);
    }
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace("/")}
            style={styles.button}
          >
            <Text style={styles.buttonText}>{es ? "Volver" : "Back"}</Text>
          </Pressable>

        </View>

        <Text style={styles.eyebrow}>
          {es ? "TRAZABILIDAD DEL PRODUCTO" : "PRODUCT TRACEABILITY"}
        </Text>
        <Text style={styles.title}>{es ? "Escanear QR" : "Scan QR"}</Text>
        <Text style={styles.body}>
          {es
            ? "Consulta la información pública de un lote sin iniciar sesión."
            : "View a lot's public information without signing in."}
        </Text>

        {error ? (
          <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        ) : null}

        {focused && !scanned && Platform.OS === "web" && <WebReader es={es} styles={styles} onValue={value=>openLot(value,true)}/>}
        {focused && Platform.OS !== "web" ? (
          <View style={styles.card}>
            <Text style={styles.heading}>{es ? "Cámara" : "Camera"}</Text>

            {!permission ? (
              <ActivityIndicator color={palette.accentText} />
            ) : !permission.granted ? (
              <>
                <Text style={styles.body}>
                  {permission.canAskAgain
                    ? es
                      ? "Permite el acceso a la cámara para escanear."
                      : "Allow camera access to scan."
                    : es
                      ? "Activa el permiso de cámara en los ajustes del dispositivo o utiliza la entrada manual."
                      : "Enable camera permission in device settings or use manual entry."}
                </Text>
                {permission.canAskAgain ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => void allowCamera()}
                    disabled={requestingPermission}
                    style={styles.primaryButton}
                  >
                    <Text style={styles.primaryText}>
                      {es ? "Permitir cámara" : "Allow camera"}
                    </Text>
                  </Pressable>
                ) : null}
              </>
            ) : scanned ? (
              <Text style={styles.body}>
                {es ? "Abriendo lote..." : "Opening lot..."}
              </Text>
            ) : (
              <>
                <View style={styles.cameraFrame}>
                  <CameraView
                    style={styles.camera}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                    onBarcodeScanned={({ data }) => openLot(data, true)}
                    onMountError={() =>
                      setIssue("camera")
                    }
                  />
                </View>
                <Text style={styles.body}>
                  {es ? "Apunta la cámara al QR del lote." : "Point the camera at the lot QR."}
                </Text>
              </>
            )}
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.heading}>
            {es ? "Abrir por enlace o ID" : "Open by link or ID"}
          </Text>
          <Text style={styles.body}>
            {es
              ? "Pega el enlace del QR o escribe el identificador del lote."
              : "Paste the QR link or enter the lot identifier."}
          </Text>
          <TextInput
            accessibilityLabel={es ? "Enlace o ID del lote" : "Lot link or ID"}
            value={manual}
            onChangeText={(value) => {
              setManual(value);
              setIssue(null);
            }}
            placeholder="LOT-0001"
            placeholderTextColor={palette.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={() => openLot(manual, false)}
            maxLength={1024} style={styles.input}
            editable={!scanned}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => openLot(manual, false)}
            disabled={scanned || !manual.trim()}
            style={[
              styles.primaryButton,
              scanned || !manual.trim() ? styles.disabled : null,
            ]}
          >
            <Text style={styles.primaryText}>
              {es ? "Abrir lote" : "Open lot"}
            </Text>
          </Pressable>
          <Text style={styles.note}>
            {es
              ? "Solo se muestran lotes publicados y activos."
              : "Only published active lots are shown."}
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

type DetectorClass = {
  new(options: {formats:string[]}): {detect(source: HTMLVideoElement):Promise<{rawValue:string}[]>};
  getSupportedFormats?: () => Promise<string[]>;
};

function WebReader({es,styles,onValue}:{es:boolean;styles:typeof themedStyles.light;onValue:(raw:string)=>void}) {
  const [state,setState] = useState<"idle"|"asking"|"active"|"failed"|"unsupported">("idle");
  const video = useRef<HTMLVideoElement>(null);
  const request = useRef(0);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const onRead = useRef(onValue);
  onRead.current = onValue;
  const stop = useCallback(() => {
    request.current++;
    if (timer.current !== undefined) clearTimeout(timer.current);
    stream.current?.getTracks().forEach(track=>track.stop());
    stream.current = null;
    if (video.current) video.current.srcObject = null;
  }, []);
  useEffect(() => {
    const hide = () => {stop();setState("idle");};
    const onVisibility = () => {if (document.hidden) hide();};
    document.addEventListener("visibilitychange",onVisibility);
    window.addEventListener("pagehide", hide);
    return () => {
      document.removeEventListener("visibilitychange",onVisibility);
      window.removeEventListener("pagehide",hide);
      stop();
    };
  }, [stop]);
  async function start() {
    stop();
    const id = request.current;
    const Detector = (window as unknown as {BarcodeDetector?:DetectorClass}).BarcodeDetector;
    if (!window.isSecureContext || !Detector || !navigator.mediaDevices?.getUserMedia) {
      setState("unsupported");return;
    }
    setState("asking");
    const fail = () => {if(id === request.current){stop();setState("failed");}};
    try {
      const formats = await Detector.getSupportedFormats?.();
      if (id !== request.current) return;
      if (formats && !formats.includes("qr_code")) {setState("unsupported");return;}
      const detector = new Detector({formats:["qr_code"]});
      const media = await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});
      const el = video.current;
      if (id !== request.current || !el) {media.getTracks().forEach(t=>t.stop());return;}
      stream.current = media;
      media.getVideoTracks().forEach(t=>t.addEventListener("ended",fail,{once:true}));
      el.srcObject = media;
      await el.play();
      if (id !== request.current) return;
      setState("active");
      const scan = async () => {
        if (id !== request.current) return;
        try {
          const list = el.readyState >= 2 ? await detector.detect(el) : [];
          if (id !== request.current) return;
          if (list[0]?.rawValue) onRead.current(list[0].rawValue);
          if (id === request.current) timer.current = setTimeout(scan,300);
        } catch {fail();}
      };
      void scan();
    } catch {fail();}
  }
  const running = state==="asking" || state==="active";
  return <View style={styles.card}>
    <Text style={styles.heading}>{es ? "Cámara" : "Camera"}</Text>
    <Text style={styles.body}>{state==="unsupported"
      ? (es ? "Este navegador no puede escanear aquí. Usa la cámara del teléfono o introduce el ID abajo." : "Scanning is unavailable here. Use your phone camera or enter the ID below.")
      : state==="failed"
      ? (es ? "No se pudo usar la cámara. Revisa el permiso o introduce el ID abajo." : "Camera unavailable. Check the permission or enter the ID below.")
      : state==="active" ? (es ? "Apunta al QR del lote." : "Point at the lot QR code.")
      : state==="asking" ? (es ? "Esperando acceso a la cámara…" : "Waiting for camera access…")
      : (es ? "En navegadores compatibles, puedes leer el QR con la cámara de este dispositivo." : "On supported browsers, use this device’s camera to scan the QR code.")}</Text>
    <video ref={video} muted playsInline aria-label={es?"Cámara del lector QR":"QR camera"}
      style={{display:running?"block":"none",width:"100%",height:260,objectFit:"contain",background:"#08160f",borderRadius:12}} />
    {state!=="unsupported" && <Pressable accessibilityRole="button" style={running?styles.button:styles.primaryButton}
      onPress={() => {if (running) {stop();setState("idle");} else void start();}}>
      <Text style={running?styles.buttonText:styles.primaryText}>{running ?
        (es ? "Apagar cámara" : "Stop camera") : (es ? "Usar cámara" : "Use camera")}</Text>
    </Pressable>}
  </View>;
}

const makeStyles = (palette: (typeof colors)["light" | "dark"]) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.background },
  content: { flexGrow: 1, paddingBottom: spacing.xxl },
  container: {
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xl,
    gap: spacing.md,
  },
  header: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  button: {
    minHeight: 48,
    minWidth: 48,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    backgroundColor: palette.surface,
  },
  buttonText: {
    color: palette.accentText,
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
  },
  eyebrow: {
    color: palette.accentText,
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    letterSpacing: 2,
  },
  title: {
    color: palette.text,
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.extraBold,
  },
  heading: {
    color: palette.text,
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
  },
  body: {
    color: palette.textSecondary,
    fontSize: typography.size.md,
    lineHeight: 25,
  },
  card: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  input: {
    minHeight: 52,
    color: palette.text,
    backgroundColor: palette.background,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: typography.size.md,
  },
  primaryButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primary,
  },
  primaryText: {
    color: "#FFFFFF",
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
  },
  error: {
    color: palette.error,
    fontSize: typography.size.md,
    lineHeight: 25,
  },
  note: {
    color: palette.textSecondary,
    fontSize: typography.size.sm,
    lineHeight: 22,
  },
  cameraFrame: {
    height: 320,
    width: "100%",
    borderRadius: radius.lg,
    overflow: "hidden",
    backgroundColor: colors.dark.background,
  },
  camera: { flex: 1 },
  disabled: { opacity: 0.5 },
});

const themedStyles = { light: makeStyles(colors.light), dark: makeStyles(colors.dark) };
