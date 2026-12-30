import { WhyCardano } from "../src/components/WhyCardano";
import { ContactEmail, emailDraft } from "../src/components/ContactEmail";
import { LegalModal } from "../src/CampoTraceLegal";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useRef, useEffect, useSyncExternalStore, useState, type ComponentRef } from "react";
import {
  Image,
  ImageBackground,
  Linking,
  Modal,
  Share,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useLots } from "../src/features/lots/lots-store";
import {
  colors,
  layout,
  radius,
  spacing,
  typography,
} from "../src/theme/tokens";

import { requireOptionalNativeModule } from "expo";

// This demonstration never reads or writes a customer record.
const sample = {
  id: "LOT-0001", product_en: "Coffee", product_es: "Café",
  origin: "Santa Ana, El Salvador", batch: "CT-01", harvestDate: "2026-10-12",
};

// Only the two fixed, fictional records used on this page are supported.
// Keep this sample independent from stored proofs and older app record formats.
async function sampleDigest(harvestDate: string) {
  const data = JSON.stringify({
    format: "campotrace-lot-v1", id: sample.id, organization_id: null, harvest_id: null,
    product_en: sample.product_en, product_es: sample.product_es, origin: sample.origin,
    harvestDate, batch: sample.batch, notes: "",
  });
  if (globalThis.crypto?.subtle) {
    const result = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
    return Array.from(new Uint8Array(result), byte => byte.toString(16).padStart(2, "0")).join("");
  }
  if (Platform.OS !== "web") {
    const native = requireOptionalNativeModule<{
      digestStringAsync(algorithm: string, value: string, options: {encoding: string}): Promise<string>;
    }>("ExpoCrypto");
    if (native?.digestStringAsync) return (await native.digestStringAsync("SHA-256", data, {encoding:"hex"})).toLowerCase();
  }
  throw new Error("Local SHA-256 unavailable");
}

// Known answers for this public example only, in the campotrace-lot-v1 format.
// A build with an incompatible hash routine must not display a positive match.
const expectedDemoHashes = [
  "f892c932afcd869b11accf0c9e424b51a81c9ca64b3f5f0de035f6e903a78d19",
  "26a318d85ae34a0f69f13c3e32b3e0dbf9530367c3c247ef8ed5f39fa2a30679",
] as const;

const copy = {
  en: {
    navHome: "Home",
    navAbout: "About",
    navHow: "How it works",
    navProducers: "For Producers",
    navBuyers: "For Buyers",

    login: "Log in",
    platform: "Open platform",

    badge: "AGRICULTURAL TRACEABILITY PLATFORM",

    title1: "Every product",
    title2: "has a story.",
    title3: "Share yours\nwith the world.",

    subtitle: "CampoTrace links each lot to the farm and harvest it came from. Choose which lots to publish so buyers can scan a QR code and see where their food was grown.",

    verify: "Look up a lot",
    explore: "Blockchain & Cardano",

    land: "FROM OUR LAND",
    world: "TO THE WORLD",

    record: "TRACEABILITY RECORD",
    product: sample.product_en,
    location: sample.origin,
    verified: "Example",

    harvest: "Harvest date",
    harvestDetail: "Oct 12, 2026",

    processing: "Lot ID",
    processingDetail: sample.id,

    quality: "Record integrity",
    qualityDetail: "Local SHA-256 check",

    packaging: "Blockchain",
    packagingDetail: "Cardano integration planned",

    transparency: "Transparency",
    trust: "Trust",
    stronger: "Stronger Agriculture",

    qrTitle: "QR traceability",
    qrText: "Public lot details",

    historyTitle: "Farm history",
    historyText: "From field to harvest",

    integrityTitle: "Blockchain verification",
    integrityText: "Planned on Cardano",

    agricultureTitle: "Central America",
    agricultureText: "Starting in El Salvador",

    lowerEyebrow: "A MORE TRANSPARENT AGRICULTURAL SUPPLY CHAIN",
    lowerTitle1: "Agriculture with",
    lowerTitle2: "greater trust.",

    lowerText: "We’re starting in El Salvador.\nOur goal is to bring CampoTrace to growers and buyers across Central America.",

    howEyebrow: "HOW CAMPOTRACE WORKS",
    howTitle: "From harvest to buyer.",
    howText: "Each lot has a digital identity that links it to its origin and production history.",

    step1: "Create",
    step1Text: "Record your farms, fields, crops and harvests in one place.",

    step2: "Trace",
    step2Text: "Link each lot to its harvest and trace its history back to the field where it grew.",

    step3: "Verify",
    step3Text: "Use SHA-256 to check for changes on your device. Integration with the Cardano blockchain is planned.",

    step4: "Connect",
    step4Text: "Share a QR code so buyers can view the public details of each lot without an account.",

    journey: ["Farm", "Field", "Crop", "Planting", "Harvest", "Lot", "QR code"],
    privacyTitle: "Your data, your choice.",
    privacyText: "You choose which lots to publish. Your notes, photos and farm history stay private.",

    blockchainEyebrow: "TRACEABILITY AND BLOCKCHAIN",
    blockchainTitle1: "Trust you can",
    blockchainTitle2: "verify.",
    blockchainText: "CampoTrace uses SHA-256 to turn lot data into a digital fingerprint. Change the harvest date by one day and the fingerprint changes. Today, you can compare it with a reference saved on your device.",

    recordNode: "Public record",
    hashNode: "SHA-256 hash",
    blockchainNode: "Cardano anchor",
    qrNode: "QR check",

    verificationRecord: "VERIFICATION EXAMPLE",
    cryptographicHash: "Current SHA-256 fingerprint",
    verificationLayer: "Harvest date",
    targetNetwork: "Target network",
    networkValue: "Cardano",
    integrityLabel: "Local comparison",
    integrityValue: "Match",
    statusLabel: "Cardano integration",
    statusValue: "Planned",

    producerEyebrow: "BUILT FOR THE FIELD",
    producerTitle: "Simple for producers.",
    producerText: "Find the field and planting behind each lot, save photos and notes for your team, and export an internal PDF. You decide which lots to publish.",

    buyerEyebrow: "BUILT FOR TRUST",
    buyerTitle: "Clear for buyers.",
    buyerText: "Scan the QR code or enter the lot ID to see the product, origin, harvest date and batch published by the producer. No account is required.",

    footer: "Agricultural traceability for Central America.",
  },

  es: {
    navHome: "Inicio",
    navAbout: "Nosotros",
    navHow: "Cómo funciona",
    navProducers: "Productores",
    navBuyers: "Compradores",

    login: "Iniciar sesión",
    platform: "Abrir plataforma",

    badge: "PLATAFORMA DE TRAZABILIDAD AGRÍCOLA",

    title1: "Cada producto",
    title2: "tiene una historia.",
    title3: "Haz que el mundo\nconozca la tuya.",

    subtitle: "CampoTrace vincula cada lote con su finca y su cosecha. Tú decides qué publicar. El comprador conoce el origen al escanear el QR.",

    verify: "Consultar lote",
    explore: "Blockchain y Cardano",

    land: "DE NUESTRA TIERRA",
    world: "AL MUNDO",

    record: "REGISTRO DE TRAZABILIDAD",
    product: sample.product_es,
    location: sample.origin,
    verified: "Ejemplo",

    harvest: "Fecha de cosecha",
    harvestDetail: "12 oct 2026",

    processing: "ID del lote",
    processingDetail: sample.id,

    quality: "Integridad del registro",
    qualityDetail: "Verificación local con SHA-256",

    packaging: "Blockchain",
    packagingDetail: "Integración prevista con Cardano",

    transparency: "Transparencia",
    trust: "Confianza",
    stronger: "Agricultura más fuerte",

    qrTitle: "Trazabilidad QR",
    qrText: "Ficha pública del lote",

    historyTitle: "Historial agrícola",
    historyText: "De la parcela a la cosecha",

    integrityTitle: "Verificación blockchain",
    integrityText: "Prevista en Cardano",

    agricultureTitle: "Centroamérica",
    agricultureText: "Empezamos en El Salvador",

    lowerEyebrow: "UNA CADENA AGRÍCOLA MÁS TRANSPARENTE",
    lowerTitle1: "Agricultura con",
    lowerTitle2: "mayor confianza.",

    lowerText: "Comenzamos en El Salvador.\nNuestra meta es llevar CampoTrace a productores y compradores de toda Centroamérica.",

    howEyebrow: "CÓMO FUNCIONA CAMPOTRACE",
    howTitle: "De la cosecha al comprador.",
    howText: "Cada lote tiene una identidad digital que lo vincula con su origen y su historial de producción.",

    step1: "Crear",
    step1Text: "Registra tus fincas, parcelas, cultivos y cosechas en un mismo lugar.",

    step2: "Rastrear",
    step2Text: "Vincula cada lote con su cosecha y sigue su historial hasta la parcela de origen.",

    step3: "Verificar",
    step3Text: "Usa la huella SHA-256 para detectar cambios en el registro desde tu dispositivo. La integración con la blockchain de Cardano está prevista.",

    step4: "Conectar",
    step4Text: "Comparte el código QR para que tus compradores consulten la ficha pública del lote sin crear una cuenta.",

    journey: ["Finca", "Parcela", "Cultivo", "Siembra", "Cosecha", "Lote", "QR"],
    privacyTitle: "Tus datos, bajo tu control.",
    privacyText: "Tú decides qué lotes publicar. Tus notas, fotos e historial agrícola se mantienen en privado.",

    blockchainEyebrow: "TRAZABILIDAD Y BLOCKCHAIN",
    blockchainTitle1: "Confianza que",
    blockchainTitle2: "puedes comprobar.",
    blockchainText: "CampoTrace usa SHA-256 para crear una huella digital con los datos del lote. Si cambias la fecha de cosecha un solo día, la huella cambia. Hoy puedes compararla con la referencia que guardaste en tu dispositivo.",

    recordNode: "Ficha pública",
    hashNode: "Huella SHA-256",
    blockchainNode: "Registro en Cardano",
    qrNode: "Verificación por QR",

    verificationRecord: "EJEMPLO DE VERIFICACIÓN",
    cryptographicHash: "Huella SHA-256 actual",
    verificationLayer: "Cosecha",
    targetNetwork: "Red prevista",
    networkValue: "Cardano",
    integrityLabel: "Comparación local",
    integrityValue: "Coincide",
    statusLabel: "Integración con Cardano",
    statusValue: "Prevista",

    producerEyebrow: "CREADO PARA EL CAMPO",
    producerTitle: "Simple para productores.",
    producerText: "Consulta la parcela y la siembra de cada lote, guarda fotos y notas para tu equipo y exporta la ficha interna en PDF. Tú decides qué lotes publicar.",

    buyerEyebrow: "CREADO PARA GENERAR CONFIANZA",
    buyerTitle: "Claro para compradores.",
    buyerText: "Escanea el QR o introduce el ID para consultar el producto, el origen, la fecha de cosecha y el código publicados por el productor. Puedes hacerlo sin crear una cuenta.",

    footer: "Trazabilidad agrícola para Centroamérica.",
  },
} as const;

const contactChannels = ["business", "business", "business", "support", "privacy"] as const;

const info = {
  es: {
    demo: "Ver demostración", about: "Sobre nosotros", contact: "Contacto",
    privacy: "Política de privacidad", terms: "Términos y condiciones", close: "Cerrar",
    buyer: "Ficha pública del lote", sample: "Ejemplo",
    demoLead: "Así ve un comprador el lote al escanear su código QR, sin crear una cuenta.",
    batch: "Partida", more: "¿Qué queda en privado?",
    inside: "El productor conserva las notas, las fotos y el historial agrícola en el espacio de su equipo. Solo los lotes publicados se pueden consultar por QR.",
    try: "Probar la verificación local", caveat: "Datos de ejemplo. Esta ficha no certifica el origen del producto.",
    intro: "Creamos CampoTrace para que un productor pueda responder una pregunta sencilla de sus compradores.",
    question: "¿De dónde viene este lote?",
    founder: "Fundador de CampoTrace",
    story: "Durante 12 años dirigí operaciones de cultivo en Estados Unidos. Una de las lecciones más importantes que me dejó el campo fue que la historia de una cosecha debe poder consultarse mucho después de que el producto salga de la finca.",
    problem: "Un productor puede cosechar la misma variedad en dos parcelas el mismo día. Semanas después, un comprador pregunta de qué parcela salió su pedido. Si los datos de la cosecha están en un cuaderno y los códigos de lote en otro archivo, el equipo tiene que reconstruir esa relación a mano. La fecha por sí sola no basta.",
    purpose: "Fundé CampoTrace para que el productor pueda vincular cada lote con su cosecha desde el momento en que lo crea. Así, su equipo puede rastrearlo hasta la siembra y la parcela de origen. El comprador escanea un código QR y consulta los datos publicados del lote, mientras las notas, las fotos y el historial agrícola permanecen en privado.",
    region: "De El Salvador a Centroamérica",
    vision: "Comenzamos en El Salvador. Nuestra meta es que productores de distintos cultivos en toda Centroamérica puedan mostrar el origen de sus productos a quienes los compran.",
    contactLead: "Elige el motivo de tu consulta para preparar un mensaje.",
    topics: ["Productores", "Compradores", "Alianzas", "Soporte", "Privacidad"],
    drafts: [
      "Hola, equipo de CampoTrace. Me interesa utilizar la plataforma para registrar mis cosechas y compartir el origen de mis lotes. ¿Cómo puedo participar en el piloto?",
      "Hola, equipo de CampoTrace. Me interesa conocer cómo consultar los lotes de mis proveedores mediante códigos QR. ¿Podemos coordinar una demostración?",
      "Hola, equipo de CampoTrace. Me gustaría conversar sobre una posible colaboración y conocer sus planes de expansión en Centroamérica. ¿Podemos agendar una reunión?",
      "Hola, equipo de CampoTrace. Necesito ayuda con la aplicación. Esto es lo que ocurrió al intentar usarla…",
      "Hola, equipo de CampoTrace. Quisiera consultar cómo ejercer mis derechos sobre mis datos personales."
    ],
    safety: "Evita incluir contraseñas, códigos de acceso o documentos de identidad.",
    mail: "Abrir correo", copy: "Copiar mensaje", copied: "Mensaje copiado", share: "Compartir borrador",
    hint: "El mensaje se abrirá en tu aplicación de correo. Tú decides cuándo enviarlo.",
    failed: "Selecciona el texto para copiarlo y pegarlo en tu aplicación de correo.",
  },
  en: {
    demo: "View demo", about: "About us", contact: "Contact",
    privacy: "Privacy policy", terms: "Terms and conditions", close: "Close",
    buyer: "Public lot record", sample: "Example",
    demoLead: "This is what a buyer sees after scanning the QR code. No account is required.",
    batch: "Batch", more: "What stays private?",
    inside: "Notes, photos and farm history stay in the producer’s team workspace. Only published lots can be looked up by QR code.",
    try: "Try the local check", caveat: "Sample data. This record does not certify product origin.",
    intro: "We built CampoTrace to help growers answer a simple question from their buyers.",
    question: "Where did this lot come from?",
    founder: "Founder of CampoTrace",
    story: "For 12 years, I led cultivation operations in the United States. One of the most important lessons I learned in the field was that a farm team needs to be able to trace a harvest long after the produce leaves the farm.",
    problem: "A grower might harvest the same variety from two fields on the same day. Weeks later, a buyer asks which field their order came from. If the harvest details are in a notebook and the lot codes are in a separate file, the team has to piece the records together by hand. The date alone can’t tell the two harvests apart.",
    purpose: "I founded CampoTrace so growers can link each lot to its harvest as soon as they create it. Their team can then trace the lot back to the planting and the field it came from. Buyers scan a QR code to see the published lot details, while the farm’s notes, photos and production history stay private.",
    region: "From El Salvador to Central America",
    vision: "We’re starting in El Salvador. Our goal is to help growers of different crops across Central America show buyers where their products come from.",
    contactLead: "Choose a topic to prepare a message.",
    topics: ["Growers", "Buyers", "Partnerships", "Support", "Privacy"],
    drafts: [
      "Hello CampoTrace team, I’d like to use the platform to record my harvests and share the origin of my lots. How can I take part in the pilot?",
      "Hello CampoTrace team, I’d like to learn how to look up my suppliers’ lots using QR codes. Could we schedule a demo?",
      "Hello CampoTrace team, I’d like to discuss a potential partnership and learn more about your plans for Central America. Could we set up a meeting?",
      "Hello CampoTrace team, I need help with the app. Here’s what happened when I tried to use it…",
      "Hello CampoTrace team, I’d like to know how to exercise my rights regarding my personal data."
    ],
    safety: "Keep passwords, sign-in codes and identity documents out of your message.",
    mail: "Open email", copy: "Copy message", copied: "Message copied", share: "Share draft",
    hint: "Your email app will open the draft. You decide when to send it.",
    failed: "Select the text to copy it into your email app.",
  },
} as const;

type Panel = "about" | "contact" | "privacy" | "terms" | "demo";
const footerItems = ["about", "contact", "privacy", "terms"] as const;

type PageColors = {
  background: string;
  surface: string;
  surfaceSoft: string;
  statement: string;
  audience: string;
  text: string;
  textSecondary: string;
  border: string;
  greenSoft: string;
  cardShadow: string;
  icon: string;
};

type LandingSection = "blockchain" | "home" | "how" | "producers" | "buyers";

// Static HTML and the first web render must agree before reading the viewport.
const subscribeHydration = () => () => {};
const clientReady = () => true;
const staticReady = () => false;
function useLandingDimensions() {
  const size = useWindowDimensions();
  const ready = useSyncExternalStore(subscribeHydration, clientReady, staticReady);
  return ready ? size : {width: 390, height: 820, fontScale: 1, scale: 1};
}

export default function LandingPage() {
  const { width } = useLandingDimensions();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contentRef = useRef<ComponentRef<typeof View>>(null);
  const insets = useSafeAreaInsets();
  const sections = useRef<Partial<Record<LandingSection, ComponentRef<typeof View> | null>>>({});

  const {
    lang,
    setLang,
    themeName,
    setThemeName,
  } = useLots();

  const [changed, setChanged] = useState(false);
  const [demo, setDemo] = useState<{reference:string; alternate:string} | null | undefined>();
  useEffect(() => {
    let active = true;
    void Promise.all([sampleDigest(sample.harvestDate), sampleDigest("2026-10-13")])
      .then(([a,b]) => {
        if (!active) return;
        const valid = a === expectedDemoHashes[0] && b === expectedDemoHashes[1];
        setDemo(valid ? {reference:a, alternate:b} : null);
      }).catch(() => {if (active) setDemo(null);});
    return () => {active = false;};
  }, []);
  const digest = changed ? demo?.alternate : demo?.reference;
  const matches = !!demo && digest === demo.reference;
  const shortHash = (hash:string) => hash.slice(0,12) + "…" + hash.slice(-8);
  const es = lang === "es";
  const t = copy[lang];
  const isDark = themeName === "dark";
  const isMobile = width < 820;
  const isCompact = width < 1110;
  const [menuOpen, setMenuOpen] = useState(false);
  const compactFlow = width < 540 || (width >= 820 && width < 1030);
  const [panel,setPanel] = useState<Panel | null>(null);
  const w = info[lang];
  const showNav = !isMobile || menuOpen;

  const webShade = {
    backgroundColor: "transparent",
    backgroundImage: isMobile
      ? isDark
        ? "linear-gradient(180deg, rgba(2,25,27,.67) 0%, rgba(3,26,22,.63) 46%, rgba(3,26,22,.08) 68%)"
        : "linear-gradient(180deg, rgba(249,250,245,.94) 0%, rgba(249,250,245,.83) 46%, rgba(249,250,245,.05) 68%)"
      : isDark
        ? "linear-gradient(90deg, rgba(1,27,32,.76) 0%, rgba(3,33,33,.57) 34%, rgba(4,40,37,.27) 52%, rgba(4,34,24,.05) 68%, transparent 85%)"
        : "linear-gradient(90deg, rgba(250,252,249,.96), rgba(249,252,248,.84) 43%, rgba(249,252,248,.2) 64%, transparent 80%)",
  };
  const pageColors: PageColors = {
    background: isDark ? "#0B1510" : "#F7F5EE",
    surface: isDark ? "#122019" : "#FFFEFA",
    surfaceSoft: isDark ? "#101D16" : "#EEF2E8",
    statement: isDark ? "#101D16" : "#E3EBDD",
    audience: isDark ? "#101D16" : "#E8EDE2",
    text: isDark ? "#F5F8F6" : "#172019",
    textSecondary: isDark ? "#B8C5BD" : "#5A655C",
    border: isDark ? "#2B3D32" : "#D3DCCE",
    greenSoft: isDark ? "#193426" : "#E0EBDD",
    icon: isDark ? "#92D3AB" : colors.brand.primary,
    cardShadow: isDark ? "#000000" : "#435448",
  };

  const navLinks: { id: LandingSection | "about"; label: string }[] = [
    { id: "home", label: t.navHome },
    { id: "about", label: t.navAbout },
    { id: "how", label: t.navHow },
    { id: "producers", label: t.navProducers },
    { id: "buyers", label: t.navBuyers },
  ];

  const [destination, setDestination] = useState<LandingSection | null>(null);

  const scrollToSection = (id: LandingSection) => {
    setMenuOpen(false);
    setDestination(id);
  };

  // Measure after the mobile menu collapses. The page scrolls inside the ScrollView.
  useEffect(() => {
    if (destination === null) return;
    const frame = requestAnimationFrame(() => {
      setDestination(null);
      const viewport = scrollRef.current;
      const content = contentRef.current;
      if (!viewport || !content) return;
      const animated = Platform.OS !== "web";
      if (destination === "home") {
        viewport.scrollTo({ y: 0, animated });
        return;
      }
      const section = sections.current[destination];
      if (Platform.OS === "web") {
        const target = (section as unknown as HTMLElement | null) ?? document.getElementById(destination);
        const container = content as unknown as HTMLElement;
        if (!target || !container.contains(target)) return;
        const y = target.getBoundingClientRect().top - container.getBoundingClientRect().top;
        viewport.scrollTo({ y: Math.max(0, y), animated: false });
        return;
      }
      section?.measureLayout(content, (_, y) => {
        if (scrollRef.current === viewport) viewport.scrollTo({ y: Math.max(0, y), animated });
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [destination]);

  const demoButton = (
    <Pressable accessibilityRole="button" onPress={()=>setPanel("demo")}
      style={({pressed})=>[ui.action, isDark && {backgroundColor:"#B4ECCD"},pressed && {opacity:.8}]}>
      <Ionicons name="play-circle-outline" size={22} color={isDark?"#103B26":"#FFFFFF"}/>
      <Text style={[ui.actionLabel,isDark && {color:"#103B26"}]}>{w.demo}</Text>
    </Pressable>
  );
  return (
    <>
    <ScrollView
      ref={scrollRef}
      style={[styles.screen, { backgroundColor: pageColors.background }]}
      contentContainerStyle={[
        styles.content,
        Platform.OS !== "web" && {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
    <View ref={contentRef} collapsable={false} style={styles.content}>
      <View style={styles.container}>
        {/* HEADER */}
        <View
          style={[
            styles.nav,
            {
              borderBottomColor: pageColors.border,
              minHeight: isMobile ? 84 : 88,
              ...(isCompact && {gap:6,paddingBottom:14}),
            },
          ]}
        >
          <Pressable
            accessibilityRole="button" accessibilityLabel={t.navHome}
            style={styles.brand}
            onPress={() => scrollToSection("home")}
          >
            <View style={styles.logoWindow}>
              <Image
                source={require("../assets/logo-mark.png")}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>

            <Text
              style={[
                styles.brandName,
                {
                  color: pageColors.text,
                  fontSize: isMobile ? 24 : 26,
                },
              ]}
            >
              CampoTrace
            </Text>
          </Pressable>

          {isMobile && (
            <Pressable accessibilityRole="button" accessibilityLabel={es ? "Menú" : "Menu"}
              accessibilityState={{ expanded: menuOpen }}
              onPress={() => setMenuOpen(open => !open)}
              style={{width:44,height:44,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:pageColors.border,borderRadius:14}}>
              <Ionicons name={menuOpen ? "close-outline" : "menu-outline"} size={24} color={pageColors.text}/>
            </Pressable>
          )}
          {showNav && <View style={[styles.desktopNavigation, isCompact && styles.compactNavigation]}>
            {navLinks.map(({ id, label }) => id === "about" ? (
              <Pressable key={id} accessibilityRole="button" onPress={()=>{setMenuOpen(false);setPanel("about");}}
                style={styles.navButton}>
                <Text style={[styles.navLink, { color: pageColors.textSecondary }]}>{label}</Text>
              </Pressable>
            ) : (
              <Pressable
                key={id}
                accessibilityRole="button"
                style={styles.navButton}
                onPress={() => scrollToSection(id)}
              >
                <Text style={[styles.navLink, { color: pageColors.textSecondary }]}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>}

          <View style={[styles.navRight, isMobile && styles.mobileActions]}>
            <View
              style={[
                styles.selector,
                {
                  backgroundColor: pageColors.surface,
                  borderColor: pageColors.border,
                },
              ]}
            >
              <Ionicons
                name="globe-outline"
                size={17}
                color={pageColors.icon}
              />

              <Pressable
                style={[
                  styles.languageButton,
                  lang === "en" && styles.selectorButtonActive,
                ]}
                accessibilityRole="button" accessibilityLabel="English"
                accessibilityState={{selected: lang === "en"}}
                onPress={() => setLang("en")}
              >
                <Text
                  style={[
                    styles.selectorText,
                    { color: pageColors.text },
                    lang === "en" && styles.selectorTextActive,
                  ]}
                >
                  EN
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.languageButton,
                  lang === "es" && styles.selectorButtonActive,
                ]}
                accessibilityRole="button" accessibilityLabel="Español"
                accessibilityState={{selected: lang === "es"}}
                onPress={() => setLang("es")}
              >
                <Text
                  style={[
                    styles.selectorText,
                    { color: pageColors.text },
                    lang === "es" && styles.selectorTextActive,
                  ]}
                >
                  ES
                </Text>
              </Pressable>
            </View>

            <View
              style={[
                styles.themeSelector,
                {
                  backgroundColor: pageColors.surface,
                  borderColor: pageColors.border,
                },
              ]}
            >
              <Pressable
                style={[
                  styles.themeButton,
                  !isDark && styles.selectorButtonActive,
                ]}
                accessibilityRole="button" accessibilityLabel={lang === "es" ? "Modo claro" : "Light mode"}
                accessibilityState={{selected: themeName === "light"}}
                onPress={() => setThemeName("light")}
              >
                <Ionicons
                  name="sunny-outline"
                  size={17}
                  color={!isDark ? "#FFFFFF" : pageColors.text}
                />
              </Pressable>

              <Pressable
                style={[
                  styles.themeButton,
                  isDark && styles.selectorButtonActive,
                ]}
                accessibilityRole="button" accessibilityLabel={lang === "es" ? "Modo oscuro" : "Dark mode"}
                accessibilityState={{selected: themeName === "dark"}}
                onPress={() => setThemeName("dark")}
              >
                <Ionicons
                  name="moon-outline"
                  size={17}
                  color={isDark ? "#FFFFFF" : pageColors.text}
                />
              </Pressable>
            </View>

            {showNav && <Pressable
              accessibilityRole="button"
              style={[
                styles.loginButton,
                {
                  borderColor: pageColors.border,
                  backgroundColor: pageColors.surface,
                },
              ]}
              onPress={() => router.push("/login")}
            >
              <Text
                style={[
                  styles.loginText,
                  { color: pageColors.text },
                ]}
              >
                {t.login}
              </Text>
            </Pressable>}

            {(!isMobile || width >= 385 || menuOpen) && <Pressable
              accessibilityRole="button" style={[styles.platformButton, isMobile && {paddingHorizontal:10}]}
              onPress={() => router.push("/dashboard")}
            >
              <Text style={[styles.platformText, isMobile && {fontSize:12}]}>
                {t.platform}
              </Text>
            </Pressable>}
          </View>
        </View>

        {/* HERO */}
        <View
          nativeID="home"
          style={[
            styles.heroShell,
            {
              minHeight: isMobile ? 730 : 550,
              ...shade(pageColors.cardShadow, isDark ? 0.12 : 0.16, 30, 14),
            },
          ]}
        >
          <ImageBackground
            source={require("../assets/landing/coffee-hero.png")}
            resizeMode="cover"
            style={styles.heroBackground}
            imageStyle={[styles.heroBackgroundImage, !isMobile && {transform: [{scale:1.27}], transformOrigin: "center top"}]}
          >
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: isDark
                    ? "rgba(4, 12, 7, 0.06)"
                    : "rgba(245, 242, 231, 0.08)",
                },
              ]}
            />

            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                Platform.OS === "web" ? webShade : {
                  width: isMobile ? "100%" : "64%",
                  backgroundColor: isDark ? "rgba(3, 25, 22, 0.61)" : "rgba(249,247,239,0.84)",
                },
              ]}
            />

            <View
              style={[
                styles.hero,
                {
                  flexDirection: isMobile ? "column" : "row",
                  paddingHorizontal: isMobile ? (width < 360 ? 16 : 22) : 42,
                  paddingVertical: isMobile ? 31 : 42,
                },
              ]}
            >
              <View
                style={[
                  styles.heroCopy, isMobile && styles.mobileColumn,
                  {
                    minWidth: isMobile ? 0 : 300,
                    width: isMobile ? "100%" : undefined,
                  },
                ]}
              >
                <View style={styles.badge}>
                  <Ionicons
                    name="leaf-outline"
                    size={17}
                    color={isDark ? "#B0F4CE" : colors.brand.primary}
                  />

                  <Text
                    style={[
                      styles.badgeText,
                      width<435 && {letterSpacing:1,fontSize:10},
                      isDark && styles.badgeTextDark,
                    ]}
                  >
                    {t.badge}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.heroTitle,
                    {
                      color: pageColors.text,
                      fontSize: isMobile ? Math.min(46, width * 0.084) : Math.min(52, (width-160) * 0.048),
                      lineHeight: isMobile ? Math.min(51, width * 0.1) : Math.min(57, (width-160) * 0.054),
                    },
                  ]}
                >
                  {t.title1}
                  {"\n"}
                  {t.title2}
                  {"\n"}
                  <Text style={[styles.highlight, isDark && {color:"#91D9AE"}]}>
                    {t.title3}
                  </Text>
                </Text>

                <Text
                  style={[
                    styles.heroSubtitle,
                    !isMobile && {maxWidth:525},
                    isMobile && {fontSize:15,lineHeight:23},
                    {
                      color: isDark ? "#F4F7F3" : "#303D32",
                    },
                  ]}
                >
                  {t.subtitle}
                </Text>

                <View style={[styles.heroActions, isMobile && {marginTop:20}]}>
                  <Pressable
                    style={[styles.primaryButton, width < 540 && {width:"100%",justifyContent:"center"}]}
                    accessibilityRole="button"
                    onPress={() => router.push("/scan")}
                  >
                    <Ionicons
                      name="qr-code-outline"
                      size={22}
                      color="#FFFFFF"
                    />

                    <Text style={styles.primaryButtonText}>
                      {t.verify}
                    </Text>

                    <Ionicons
                      name="arrow-forward"
                      size={18}
                      color="#FFFFFF"
                    />
                  </Pressable>

                  <Pressable
                    style={[
                      styles.secondaryButton,
                      width < 540 && {width:"100%",justifyContent:"center"},
                      {
                        backgroundColor: isDark
                          ? "rgba(7,34,26,0.82)"
                          : "rgba(255,254,250,0.96)",
                        borderColor: isDark ? "#7CA991" : pageColors.border,
                      },
                    ]}
                    accessibilityRole="button"
                    onPress={() => scrollToSection("blockchain")}
                  >
                    <Text style={[styles.secondaryButtonText, isDark && styles.darkSecondaryButtonText]}>
                      {t.explore}
                    </Text>

                    <Ionicons
                      name="arrow-down"
                      size={18}
                      color={isDark ? "#A6D7B9" : colors.brand.primary}
                    />
                  </Pressable>
                </View>
                {isMobile && <View style={{marginTop:12}}>{demoButton}</View>}
                <View style={[styles.valuesRow, isMobile && {marginTop:16}]}>
                  {width >= 420 && <Ionicons name="leaf" size={17} color={isDark ? "#AAEBC5" : pageColors.icon} />}
                  <Text style={[styles.valueText, {color: isDark ? "#F3FAF6" : "#284232", fontSize:width<370 ? 10 : width<420 ? 11 : 12}]}>
                    {t.transparency}  •  {t.trust}  •  {t.stronger}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.heroRight, isMobile && styles.mobileColumn,
                  {
                    width: isMobile ? "100%" : undefined,
                    alignItems: isMobile ? "stretch" : "flex-end",
                  },
                ]}
              >

                <View style={styles.landMessage}>
                  <Text style={styles.landSmall}>{t.land}</Text>
                  <Text style={styles.landLarge}>{t.world}</Text>
                </View>
                <View
                  style={[
                    styles.traceCard,
                    {
                      maxWidth: isMobile ? undefined : 420,
                      backgroundColor: isDark
                        ? "rgba(8, 42, 31, 0.85)"
                        : "rgba(255,254,250,0.94)",
                      borderColor: isDark
                        ? "rgba(164, 207, 181, 0.25)"
                        : "rgba(207, 220, 208, 0.90)",
                      ...shade(pageColors.cardShadow, isDark ? 0.23 : 0.18, 28, 15),
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.traceHeader,
                      { borderBottomColor: pageColors.border },
                    ]}
                  >
                    <View style={styles.traceHeading}>
                      <Text style={[styles.traceLabel,{color:isDark?"#91D9AE":"#216444"}]}>
                        {t.record}
                      </Text>

                      <Text
                        style={[
                          styles.traceTitle,
                          { color: pageColors.text },
                        ]}
                      >
                        {t.product}
                      </Text>

                      <Text
                        style={[
                          styles.traceLocation,
                          { color: pageColors.textSecondary },
                        ]}
                      >
                        {t.location}
                      </Text>
                    </View>

                    <View style={styles.verified}>
                      <Ionicons
                        name="information-circle-outline"
                        size={16}
                        color={colors.light.success}
                      />

                      <Text style={styles.verifiedText}>
                        {t.verified}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.timeline}>
                    <TraceStep
                      icon="leaf-outline"
                      title={t.harvest}
                      detail={t.harvestDetail}
                      pageColors={pageColors}
                    />

                    <TraceStep
                      icon="cube-outline"
                      title={t.processing}
                      detail={t.processingDetail}
                      pageColors={pageColors}
                    />

                    <TraceStep
                      icon="finger-print-outline"
                      title={t.quality}
                      detail={t.qualityDetail}
                      pageColors={pageColors}
                    />

                    <TraceStep
                      icon="git-network-outline"
                      title={t.packaging}
                      detail={t.packagingDetail}
                      pageColors={pageColors}
                      last
                    />
                  </View>
                  {!isMobile && demoButton}
                </View>
              </View>
            </View>
          </ImageBackground>
        </View>

        {/* TRUST STRIP */}
        <View
          style={[
            styles.trustRow,
            {
              borderTopColor: pageColors.border,
              borderBottomColor: pageColors.border,
            },
          ]}
        >
          <TrustItem
            icon="qr-code-outline"
            title={t.qrTitle}
            text={t.qrText}
            pageColors={pageColors}
          />

          <TrustItem
            icon="document-text-outline"
            title={t.historyTitle}
            text={t.historyText}
            pageColors={pageColors}
          />

          <TrustItem
            icon="shield-checkmark-outline"
            title={t.integrityTitle}
            text={t.integrityText}
            pageColors={pageColors}
          />

          <TrustItem
            icon="people-outline"
            title={t.agricultureTitle}
            text={t.agricultureText}
            pageColors={pageColors}
          />
        </View>
      </View>

      {/* TRUST STATEMENT */}
      <View
        nativeID="about"
        collapsable={false}
        style={[
          styles.statementSection,
          {
            backgroundColor: pageColors.statement,
            borderTopColor: pageColors.border,
            borderBottomColor: pageColors.border,
          },
        ]}
      >
        <View style={styles.sectionInner}>
          <View
            style={[
              styles.sectionLeaf,
              {
                backgroundColor: isDark
                  ? "#E3F1E8"
                  : "#F8FAF4",
                borderColor: isDark
                  ? "transparent"
                  : pageColors.border,
              },
            ]}
          >
            <Ionicons
              name="leaf"
              size={27}
              color={colors.brand.primary}
            />
          </View>

          <Text style={[styles.sectionEyebrow, isDark && {color:"#91D9AE"}]}>
            {t.lowerEyebrow}
          </Text>

          <Text
            style={[
              styles.statementTitle,
              {
                color: pageColors.text,
                fontSize: isMobile ? 35 : 46,
              },
            ]}
          >
            {t.lowerTitle1}{" "}
            <Text style={[styles.highlight, isDark && {color:"#91D9AE"}]}>
              {t.lowerTitle2}
            </Text>
          </Text>

          <Text
            style={[
              styles.statementText,
              { color: pageColors.textSecondary },
            ]}
          >
            {t.lowerText}
          </Text>
        </View>
      </View>

      {/* HOW IT WORKS */}
      <View
        nativeID="how"
        collapsable={false}
        ref={(view) => { sections.current.how = view; }}
        style={[
          styles.howSection,
          { backgroundColor: pageColors.background },
        ]}
      >
        <View style={styles.sectionInner}>
          <Text style={[styles.sectionEyebrow, isDark && {color:"#91D9AE"}]}>
            {t.howEyebrow}
          </Text>

          <Text
            style={[
              styles.howTitle,
              {
                color: pageColors.text,
                fontSize: isMobile ? 34 : 44,
              },
            ]}
          >
            {t.howTitle}
          </Text>

          <Text
            style={[
              styles.howIntro,
              { color: pageColors.textSecondary },
            ]}
          >
            {t.howText}
          </Text>

          <View style={styles.howGrid}>
            <ProcessCard
              number="01"
              icon="add-circle-outline"
              title={t.step1}
              text={t.step1Text}
              pageColors={pageColors}
              isDark={isDark}
            />

            <ProcessCard
              number="02"
              icon="git-branch-outline"
              title={t.step2}
              text={t.step2Text}
              pageColors={pageColors}
              isDark={isDark}
            />

            <ProcessCard
              number="03"
              icon="shield-checkmark-outline"
              title={t.step3}
              text={t.step3Text}
              pageColors={pageColors}
              isDark={isDark}
            />

            <ProcessCard
              number="04"
              icon="globe-outline"
              title={t.step4}
              text={t.step4Text}
              pageColors={pageColors}
              isDark={isDark}
            />
          </View>

          <LotJourney labels={t.journey} pageColors={pageColors} />
          <View style={[styles.privacy, {borderTopColor:pageColors.border}]}>
            <View style={styles.privacyHeading}>
              <Ionicons name="lock-closed-outline" size={18} color={pageColors.icon} />
              <Text style={[styles.privacyTitle, {color:pageColors.text}]}>{t.privacyTitle}</Text>
            </View>
            <Text style={[styles.privacyCopy, {color:pageColors.textSecondary}]}>{t.privacyText}</Text>
          </View>
        </View>
      </View>

      {/* BLOCKCHAIN VERIFICATION */}
      <View
        nativeID="blockchain"
        collapsable={false}
        ref={(view) => { sections.current.blockchain = view; }}
        style={[
          styles.blockchainSection,
          {
            backgroundColor: isDark ? "#08130D" : "#173425",
          },
        ]}
      >
        <View
          style={[
            styles.blockchainInner,
            {
              flexDirection: isMobile ? "column" : "row",
            },
          ]}
        >
          <View style={[styles.blockchainCopy, isMobile && styles.mobileColumn]}>
            <View style={styles.blockchainBadge}>
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color="#7FD3A1"
              />

              <Text style={styles.blockchainEyebrow}>
                {t.blockchainEyebrow}
              </Text>
            </View>

            <Text
              style={[
                styles.blockchainTitle,
                {
                  fontSize: isMobile ? Math.min(35,width*.078) : Math.min(46,width*0.039),
                  lineHeight: isMobile ? Math.min(42,width*.097) : 53,
                },
              ]}
            >
              {t.blockchainTitle1}{"\n"}
              <Text style={styles.blockchainHighlight}>
                {t.blockchainTitle2}
              </Text>
            </Text>

            <Text style={styles.blockchainText}>
              {t.blockchainText}
            </Text>

            <Text style={styles.chainHeading}>{es ? "¿Qué aportaría Cardano?" : "What would Cardano add?"}</Text>
            <Text style={[styles.blockchainText,{marginTop:6}]}>
              {es
                ? "Cardano es una blockchain, un registro que comparten muchas computadoras. Allí guardaríamos solo la huella de la ficha pública. Al escanear el QR, el comprador podría comparar la ficha con esa referencia independiente y detectar cambios. El historial de la finca seguiría siendo privado."
                : "Cardano is a blockchain, a ledger shared across many computers. We plan to store only the fingerprint of the public lot record there. Buyers could scan the QR code and use that independent reference to check for changes. Farm history would stay private."}
            </Text>
            <Text style={styles.flowLabel}>{es ? "Verificación prevista con Cardano" : "Planned verification on Cardano"}</Text>
            <View style={[styles.verificationFlow, compactFlow && {flexDirection:"column"}]}>
              <VerificationNode icon="document-text-outline" label={t.recordNode} compact={compactFlow}/>
              <FlowArrow compact={compactFlow}/>
              <VerificationNode icon="finger-print-outline" label={t.hashNode} compact={compactFlow}/>
              <FlowArrow compact={compactFlow}/>
              <VerificationNode icon="link-outline" label={t.blockchainNode} compact={compactFlow}/>
              <FlowArrow compact={compactFlow}/>
              <VerificationNode icon="qr-code-outline" label={t.qrNode} compact={compactFlow}/>
            </View>
          </View>

          <View style={[styles.blockchainRecordWrap, isMobile && styles.mobileColumn]}>
            <View style={[styles.blockchainRecord,width<380 && {padding:16}]}>
              <View style={styles.blockchainRecordHeader}>
                <View style={{flex:1}}>
                  <Text style={styles.blockchainRecordEyebrow}>
                    {t.verificationRecord}
                  </Text>

                  <Text style={styles.blockchainLot}>
                    {sample.id}
                  </Text>
                  <Text style={styles.hashReference}>{t.product} · {t.location}</Text>
                </View>

                <View style={styles.blockchainIconBadge}>
                  <Ionicons
                    name="cube-outline"
                    size={22}
                    color="#7FD3A1"
                  />
                </View>
              </View>

              <View style={styles.hashBox}>
                <Text style={styles.recordFieldLabel}>
                  {t.cryptographicHash}
                </Text>

                <Text selectable style={styles.hashValue}>
                  {digest ? shortHash(digest) : demo === null ? (es ? "Ejemplo no disponible" : "Example unavailable") : "…"}
                </Text>
                {!!demo && <Text style={styles.hashReference}>
                  {es ? "Referencia" : "Reference"} · {shortHash(demo.reference)}
                </Text>}
              </View>

              <RecordRow icon="calendar-outline" label={t.verificationLayer}
                value={changed ? (es ? "13 oct 2026" : "Oct 13, 2026") : t.harvestDetail} />
              <RecordRow icon="globe-outline" label={t.targetNetwork} value={t.networkValue} />
              <View accessibilityLiveRegion="polite">
                <RecordRow
                  icon={!demo ? "ellipse-outline" : matches ? "checkmark-circle-outline" : "alert-circle-outline"}
                  label={t.integrityLabel}
                  value={!demo ? "—" : matches ? t.integrityValue : (es ? "No coincide" : "Mismatch")}
                  success={matches}
                  warning={!!demo && !matches}
                />
              </View>
              {!!demo && <Pressable accessibilityRole="button"
                onPress={() => setChanged(previous => !previous)}
                style={({pressed}) => [styles.tryDemo,pressed && {opacity:0.75}]}>
                <Ionicons name={changed ? "refresh-outline" : "calendar-outline"} size={18} color="#B0E7C5" />
                <Text style={styles.tryLabel}>{changed
                  ? (es ? "Restaurar fecha" : "Restore date")
                  : (es ? "Cambiar fecha de ejemplo" : "Change sample date")}</Text>
              </Pressable>}

              <View style={styles.statusRow}>
                <View style={{flex:1}}>
                  <Text style={styles.recordFieldLabel}>
                    {t.statusLabel}
                  </Text>

                  <Text style={styles.statusValue}>
                    {t.statusValue}
                  </Text>
                </View>

                <View style={styles.readyBadge}>
                  <View style={styles.readyDot} />

                  <Text style={styles.readyText}>
                    DEMO
                  </Text>
                </View>
              </View>

              <View style={styles.blockchainNotice}>
                <Ionicons
                  name="information-circle-outline"
                  size={17}
                  color="#91B8A0"
                />

                <Text style={styles.blockchainNoticeText}>
                  {lang === "es"
                    ? "Esta prueba es local. Una coincidencia indica que los datos comparados siguen iguales. No certifica el origen del café ni genera una transacción en Cardano."
                    : "This test runs locally. A match means the data being compared is unchanged. It does not certify the origin of the coffee or send a transaction to Cardano."}
                </Text>
              </View>
            </View>
          </View>
        </View>
      </View>
      {/* PRODUCERS / BUYERS */}
      <View
        style={[
          styles.audienceSection,
          {
            backgroundColor: pageColors.audience,
            borderTopColor: pageColors.border,
          },
        ]}
      >
        <View style={styles.audienceInner}>
          <View
            nativeID="producers"
            collapsable={false}
            ref={(view) => { sections.current.producers = view; }}
            style={[
              styles.audienceCard,
              {
                backgroundColor: pageColors.surface,
                borderColor: pageColors.border,
                ...shade(pageColors.cardShadow, isDark ? 0 : 0.10, 20, 9),
              },
            ]}
          >
            <View
              style={[
                styles.audienceIcon,
                { backgroundColor: pageColors.greenSoft },
              ]}
            >
              <Ionicons
                name="leaf-outline"
                size={30}
                color={pageColors.icon}
              />
            </View>

            <Text style={[styles.audienceEyebrow, isDark && {color:"#91D9AE"}]}>
              {t.producerEyebrow}
            </Text>

            <Text
              style={[
                styles.audienceTitle,
                { color: pageColors.text },
              ]}
            >
              {t.producerTitle}
            </Text>

            <Text
              style={[
                styles.audienceText,
                { color: pageColors.textSecondary },
              ]}
            >
              {t.producerText}
            </Text>
          </View>

          <View
            nativeID="buyers"
            collapsable={false}
            ref={(view) => { sections.current.buyers = view; }}
            style={[
              styles.audienceCard,
              {
                backgroundColor: pageColors.surface,
                borderColor: pageColors.border,
                ...shade(pageColors.cardShadow, isDark ? 0 : 0.10, 20, 9),
              },
            ]}
          >
            <View
              style={[
                styles.audienceIcon,
                { backgroundColor: pageColors.greenSoft },
              ]}
            >
              <Ionicons
                name="scan-outline"
                size={30}
                color={pageColors.icon}
              />
            </View>

            <Text style={[styles.audienceEyebrow, isDark && {color:"#91D9AE"}]}>
              {t.buyerEyebrow}
            </Text>

            <Text
              style={[
                styles.audienceTitle,
                { color: pageColors.text },
              ]}
            >
              {t.buyerTitle}
            </Text>

            <Text
              style={[
                styles.audienceText,
                { color: pageColors.textSecondary },
              ]}
            >
              {t.buyerText}
            </Text>
          </View>
        </View>
      </View>

      {/* FOOTER */}
      <View
        style={[
          styles.footer,
          {
            backgroundColor: isDark ? "#07100B" : "#10271B",
          },
        ]}
      >
        <View style={styles.footerInner}>
          <View style={styles.footerBrand}>
            <Image
              source={require("../assets/logo-mark.png")}
              style={styles.footerLogo}
              resizeMode="contain"
            />

            <Text style={styles.footerBrandName}>
              CampoTrace
            </Text>
          </View>

          <Text style={styles.footerText}>
            {t.footer}
          </Text>

          <Text style={styles.footerCopyright}>
            © 2026 CampoTrace
          </Text>
        </View>
        <View style={ui.footerLinks}>
          {footerItems.map(id=>
            <Pressable key={id} accessibilityRole="button" onPress={()=>setPanel(id)}
              style={({pressed})=>[ui.footerItem, width<550 && {width:"48%"}, pressed && {opacity:.7}]}>
              <Text style={ui.footerLabel}>{w[id]}</Text>
            </Pressable>)}
        </View>
      </View>
    </View>
    </ScrollView>
    {panel==="privacy" || panel==="terms" ?
     <LegalModal key={panel} doc={panel} lang={lang} theme={themeName}
       close={()=>setPanel(null)} open={setPanel}/> :
     panel && <InfoPanel key={panel} panel={panel} palette={pageColors} es={es}
      open={setPanel} close={()=>setPanel(null)}
      check={()=>{
        setChanged(false);
        setPanel(null);
        requestAnimationFrame(()=>scrollToSection("blockchain"));
      }}/>}
    </>
  );
}

function shade(color: string, opacity: number, radius: number, height: number) {
  if (Platform.OS === "web") {
    const rgb = color === "#435448" ? "67,84,72" : color === "#0B3B25" ? "11,59,37" : "0,0,0";
    return {boxShadow: `0px ${height}px ${radius}px rgba(${rgb},${opacity})`};
  }
  return {shadowColor:color, shadowOpacity:opacity, shadowRadius:radius, shadowOffset:{width:0,height}};
}

function TraceStep({
  icon,
  title,
  detail,
  pageColors,
  last = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  pageColors: PageColors;
  last?: boolean;
}) {
  return (
    <View style={styles.step}>
      <View style={styles.stepRail}>
        <View
          style={[
            styles.stepIcon,
            { backgroundColor: pageColors.greenSoft },
          ]}
        >
          <Ionicons
            name={icon}
            size={18}
            color={pageColors.icon}
          />
        </View>

        {!last ? (
          <View
            style={[
              styles.line,
              { backgroundColor: pageColors.border },
            ]}
          />
        ) : null}
      </View>

      <View style={styles.stepContent}>
        <Text
          style={[
            styles.stepTitle,
            { color: pageColors.text },
          ]}
        >
          {title}
        </Text>

        <Text
          style={[
            styles.stepDetail,
            { color: pageColors.textSecondary },
          ]}
        >
          {detail}
        </Text>
      </View>
    </View>
  );
}

function TrustItem({
  icon,
  title,
  text,
  pageColors,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  pageColors: PageColors;
}) {
  const {width} = useLandingDimensions();
  return (
    <View style={[styles.trustItem, {minWidth: width >= 980 ? "21%" : width >= 560 ? "44%" : "100%"}]}>
      <View
        style={[
          styles.trustIcon,
          { backgroundColor: pageColors.greenSoft },
        ]}
      >
        <Ionicons
          name={icon}
          size={24}
          color={pageColors.icon}
        />
      </View>

      <View style={styles.trustCopy}>
        <Text
          style={[
            styles.trustTitle,
            { color: pageColors.text },
          ]}
        >
          {title}
        </Text>

        <Text
          style={[
            styles.trustText,
            { color: pageColors.textSecondary },
          ]}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}

function FlowArrow({compact}: {compact: boolean}) {
  return (
    <View style={styles.flowArrow}>
      <Ionicons name={compact ? "arrow-down" : "arrow-forward"} size={16} color="#9CDBB8"/>
    </View>
  );
}

function VerificationNode({
  compact,
  icon,
  label,
}: {
  compact: boolean;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}) {
  return (
    <View style={[styles.verificationNode, compact && styles.nodeInline]}>
      <View style={[styles.verificationNodeIcon,compact && {width:32,height:32}]}>
        <Ionicons
          name={icon}
          size={22}
          color="#7FD3A1"
        />
      </View>

      <Text style={[styles.verificationNodeText,compact && {marginTop:0,fontSize:13,flexShrink:1}]}>
        {label}
      </Text>
    </View>
  );
}

function RecordRow({
  icon,
  label,
  value,
  success = false,
  warning = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  success?: boolean;
  warning?: boolean;
}) {
  return (
    <View style={styles.recordRow}>
      <View style={styles.recordRowLeft}>
        <View style={styles.recordRowIcon}>
          <Ionicons
            name={icon}
            size={18}
            color={warning ? "#F7C975" : success ? "#7FD3A1" : "#91B8A0"}
          />
        </View>

        <Text style={styles.recordFieldLabel}>
          {label}
        </Text>
      </View>

      <Text
        style={[
          styles.recordValue,
          success && styles.recordValueSuccess,
          warning && {color:"#F7C975"},
        ]}
      >
        {value}
      </Text>
    </View>
  );
}
const journeyIcons = [
  "home-outline", "grid-outline", "leaf-outline", "calendar-outline",
  "basket-outline", "cube-outline", "qr-code-outline",
] as const;

function LotJourney({labels, pageColors}: {labels: readonly string[]; pageColors: PageColors}) {
  const {width, fontScale} = useLandingDimensions();
  const vertical = Math.min(width - 40, layout.maxContentWidth) < 640 * Math.max(fontScale, 1);
  return (
    <View accessible accessibilityLabel={labels.join(", ")}
      style={[styles.journey, vertical && styles.verticalJourney]}>
      {labels.map((label, index) => (
        <View key={journeyIcons[index]}
          style={vertical ? styles.verticalStep : styles.journeyStep}>
          {index > 0 && (
            <View style={vertical ? styles.downArrow : styles.nextArrow}>
              <Ionicons name={vertical ? "arrow-down" : "arrow-forward"} size={vertical ? 14 : 18} color={pageColors.icon} />
            </View>
          )}
          <View style={vertical ? styles.verticalPoint : styles.journeyPoint}>
            <Ionicons name={journeyIcons[index]} size={vertical ? 20 : 24} color={pageColors.icon} />
            <Text style={[styles.journeyLabel, {color:pageColors.text}]}>{label}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function ProcessCard({
  number,
  icon,
  title,
  text,
  pageColors,
  isDark,
}: {
  number: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  text: string;
  pageColors: PageColors;
  isDark: boolean;
}) {
  const {width} = useLandingDimensions();
  return (
    <View
      style={[
        styles.processCard,
        {minWidth: width < 560 ? "100%" : width < 1040 ? "45%" : "21%"},
        width < 560 && {padding:18},
        {
          backgroundColor: pageColors.surface,
          borderColor: pageColors.border,
          ...shade(pageColors.cardShadow, isDark ? 0 : 0.09, 18, 8),
        },
      ]}
    >
      <View style={styles.processTop}>
        <View
          style={[
            styles.processIcon,
            { backgroundColor: pageColors.greenSoft },
          ]}
        >
          <Ionicons
            name={icon}
            size={25}
            color={pageColors.icon}
          />
        </View>

        <Text style={[styles.processNumber,{color:pageColors.textSecondary}]}>
          {number}
        </Text>
      </View>

      <Text
        style={[
          styles.processTitle,
          { color: pageColors.text },
        ]}
      >
        {title}
      </Text>

      <Text
        style={[
          styles.processText,
          { color: pageColors.textSecondary },
        ]}
      >
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },

  content: {
    flexGrow: 1,
  },

  container: {
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
    paddingHorizontal: layout.screenPadding,
  },

  nav: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
    borderBottomWidth: 1,
  },

  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  logoWindow: {
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },

  logo: {
    width: 92,
    height: 92,
  },

  brandName: {
    fontWeight: typography.weight.extraBold,
    letterSpacing: -0.8,
  },

  desktopNavigation: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginHorizontal: 0,
  },

  compactNavigation: {
    width: "100%",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 0,
    marginHorizontal: 0,
  },
  navButton: {
    minHeight: 44,
    paddingHorizontal: 4,
    justifyContent: "center",
  },
  mobileActions: {
    width: "100%",
    justifyContent: "space-between",
  },
  navLink: {
    fontSize: 12.5,
    fontWeight: typography.weight.semibold,
  },

  navRight: {
    maxWidth: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 7,
  },

  selector: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    padding: 4,
    paddingLeft: 9,
    borderWidth: 1,
    borderRadius: radius.full,
  },

  languageButton: {
    minWidth: 38,
    paddingHorizontal: 8,
    paddingVertical: 7,
    alignItems: "center",
    borderRadius: radius.full,
  },

  themeSelector: {
    flexDirection: "row",
    alignItems: "center",
    padding: 4,
    borderWidth: 1,
    borderRadius: radius.full,
  },

  themeButton: {
    width: 34,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
  },

  selectorButtonActive: {
    backgroundColor: colors.brand.primary,
  },

  selectorText: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
  },

  selectorTextActive: {
    color: "#FFFFFF",
  },

  loginButton: {
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderRadius: radius.md,
  },

  loginText: {
    fontSize: 13,
    fontWeight: typography.weight.semibold,
  },

  platformButton: {
    paddingHorizontal: 17,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primary,
  },

  platformText: {
    flexShrink: 1,
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: typography.weight.bold,
  },

  heroShell: {
    width: "100%",
    marginTop: 16,
    borderRadius: 28,
    overflow: "hidden",
    elevation: 6,
  },

  heroBackground: {
    flexGrow: 1,
    width: "100%",
    minHeight: 545,
  },

  heroBackgroundImage: {
    borderRadius: 28,
  },

  hero: {
    flexGrow: 1,
    alignItems: "center",
    gap: 32,
  },

  mobileColumn: { flex: 0, flexBasis: "auto", width: "100%" },
  heroCopy: {
    flex: 1.1,
    zIndex: 2,
  },

  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  badgeText: {
    flexShrink: 1,
    color: colors.brand.primaryDark,
    fontSize: 11,
    fontWeight: typography.weight.bold,
    letterSpacing: 1.7,
  },

  badgeTextDark: {
    color: "#C1F4D5",
  },

  heroTitle: {
    marginTop: 20,
    maxWidth: 690,
    fontWeight: typography.weight.extraBold,
    letterSpacing: -1.5,
  },

  highlight: {
    color: colors.brand.primary,
  },

  heroSubtitle: {
    marginTop: 20,
    maxWidth: 600,
    fontSize: 16,
    lineHeight: 25,
    fontWeight: typography.weight.medium,
  },

  heroActions: {
    marginTop: 27,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },

  primaryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderRadius: radius.md,
    backgroundColor: colors.brand.primary,
    ...shade("#0B3B25", 0.22, 16, 8),
  },

  primaryButtonText: {
    flexShrink: 1,
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: typography.weight.bold,
  },

  secondaryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderWidth: 1,
    borderRadius: radius.md,
  },

  darkSecondaryButtonText: {
    color: "#A6D7B9",
  },
  secondaryButtonText: {
    flexShrink: 1,
    color: colors.brand.primary,
    fontSize: 15,
    fontWeight: typography.weight.bold,
  },

  valuesRow: {
    marginTop: 23,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 7,
  },

  valueText: {
    fontSize: 12,
    fontWeight: typography.weight.semibold,
  },

  heroRight: {
    flex: 0.9,
    minWidth: 0,
    justifyContent: "center",
    zIndex: 2,
  },

  landMessage: {
    alignSelf: "flex-end",
    marginRight: 4,
    marginBottom: 15,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.md,
    backgroundColor: "rgba(8, 29, 18, 0.74)",
  },

  landSmall: {
    color: "#D5E8DB",
    fontSize: 10,
    fontWeight: typography.weight.bold,
    letterSpacing: 2.3,
    textAlign: "right",
  },

  landLarge: {
    marginTop: 2,
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: typography.weight.extraBold,
    letterSpacing: 1,
    textAlign: "right",
  },

  traceCard: {
    width: "100%",
    padding: 23,
    borderRadius: 22,
    borderWidth: 1,
    elevation: 10,
  },

  traceHeader: {
    flexWrap: "wrap",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.md,
    paddingBottom: 19,
    borderBottomWidth: 1,
  },

  traceHeading: {
    flexGrow: 1, flexBasis: 145, flexShrink: 1,
  },

  traceLabel: {
    color: "#39B879",
    fontSize: 10,
    fontWeight: typography.weight.bold,
    letterSpacing: 1.5,
  },

  traceTitle: {
    marginTop: 7,
    fontSize: 25,
    fontWeight: typography.weight.extraBold,
  },

  traceLocation: {
    marginTop: 3,
    fontSize: 13,
  },

  verified: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: radius.full,
    backgroundColor: "#EAF7EE",
  },

  verifiedText: {
    color: colors.brand.primaryDark,
    fontSize: 10,
    fontWeight: typography.weight.bold,
  },

  timeline: {
    paddingTop: 20,
  },

  step: {
    flexDirection: "row",
    minHeight: 58,
  },

  stepRail: {
    width: 42,
    alignItems: "center",
  },

  stepIcon: {
    width: 35,
    height: 35,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },

  line: {
    width: 2,
    flex: 1,
  },

  stepContent: {
    flex: 1,
    paddingLeft: 7,
    paddingTop: 3,
  },

  stepTitle: {
    fontSize: 13,
    fontWeight: typography.weight.bold,
  },

  stepDetail: {
    marginTop: 3,
    fontSize: 12,
  },

  trustRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingVertical: 30,
    marginTop: 20,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },

  trustItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 13,
  },

  trustIcon: {
    width: 53,
    height: 53,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
  },

  trustCopy: {
    flex: 1,
  },

  trustTitle: {
    fontSize: 13,
    fontWeight: typography.weight.bold,
  },

  trustText: {
    marginTop: 3,
    fontSize: 11,
    lineHeight: 17,
  },

  statementSection: {
    width: "100%",
    marginTop: 34,
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 82,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },

  sectionInner: {
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
    alignItems: "center",
  },

  sectionLeaf: {
    width: 58,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
    borderWidth: 1,
  },

  sectionEyebrow: {
    marginTop: 17,
    color: colors.brand.primary,
    fontSize: 11,
    fontWeight: typography.weight.bold,
    letterSpacing: 2,
    textAlign: "center",
  },

  statementTitle: {
    marginTop: 11,
    maxWidth: 850,
    lineHeight: 54,
    fontWeight: typography.weight.extraBold,
    letterSpacing: -1.2,
    textAlign: "center",
  },

  statementText: {
    marginTop: 14,
    maxWidth: 720,
    fontSize: 16,
    lineHeight: 25,
    textAlign: "center",
  },

  howSection: {
    width: "100%",
    paddingHorizontal: layout.screenPadding,
    paddingTop: 48,
    paddingBottom: 54,
  },

  howTitle: {
    marginTop: 10,
    fontWeight: typography.weight.extraBold,
    letterSpacing: -1,
    textAlign: "center",
  },

  howIntro: {
    marginTop: 13,
    maxWidth: 690,
    fontSize: 16,
    lineHeight: 25,
    textAlign: "center",
  },

  howGrid: {
    width: "100%",
    marginTop: 34,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },

  journey: {
    width:"100%", maxWidth:990, marginVertical:34, flexDirection:"row",
  },
  journeyStep: {flex:1, minWidth:0},
  journeyPoint: {alignItems:"center", gap:9},
  nextArrow: {position:"absolute", left:-9, top:4},
  journeyLabel: {fontSize:13, fontWeight:"600", textAlign:"center", flexShrink:1},
  verticalJourney: {flexDirection:"column", maxWidth:160, marginVertical:24},
  verticalStep: {paddingLeft:12},
  verticalPoint: {flexDirection:"row", alignItems:"center", gap:18, minHeight:27},
  downArrow: {width:20, alignItems:"center", marginVertical:2},
  privacy: {alignItems:"center", width:"100%", maxWidth:990, borderTopWidth:1, paddingTop:24},
  privacyHeading: {alignItems:"center", flexDirection:"row", gap:8},
  privacyTitle: {fontWeight:"700", fontSize:17, flexShrink:1, textAlign:"center"},
  privacyCopy: {fontSize:14, lineHeight:22, marginTop:8, textAlign:"center"},

  processCard: {
    flex: 1,
    padding: 24,
    borderWidth: 1,
    borderRadius: 20,
    elevation: 3,
  },

  processTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  processIcon: {
    width: 49,
    height: 49,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },

  processNumber: {
    color: "#8FA294",
    fontSize: 13,
    fontWeight: typography.weight.bold,
    letterSpacing: 1,
  },

  processTitle: {
    marginTop: 23,
    fontSize: 20,
    fontWeight: typography.weight.extraBold,
  },

  processText: {
    marginTop: 9,
    fontSize: 13,
    lineHeight: 21,
  },

  blockchainSection: {
    width: "100%",
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 48,
    borderTopWidth: 1,
    borderTopColor: "rgba(150, 195, 168, 0.14)",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(150, 195, 168, 0.14)",
  },

  blockchainInner: {
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
    alignItems: "center",
    gap: 60,
  },

  blockchainCopy: {
    flex: 1.1,
    minWidth: 0,
  },

  blockchainBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },

  blockchainEyebrow: {
    flexShrink: 1,
    color: "#7FD3A1",
    fontSize: 11,
    fontWeight: typography.weight.bold,
    letterSpacing: 1.8,
  },

  blockchainTitle: {
    marginTop: 18,
    maxWidth: 620,
    color: "#F4F8F5",
    fontWeight: typography.weight.extraBold,
    letterSpacing: -1.3,
  },

  blockchainHighlight: {
    color: "#62C98B",
  },

  blockchainText: {
    marginTop: 18,
    maxWidth: 620,
    color: "#B9CCC0",
    fontSize: 15,
    lineHeight: 25,
  },

  chainHeading: {
    marginTop:18, color:"#F4F8F5", fontSize:18, lineHeight:24, fontWeight:"700",
  },
  flowLabel: {
    marginTop:26, color:"#9AD8B0", fontSize:13, fontWeight:"700",
  },
  verificationFlow: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "stretch",
    gap: 4,
  },
  verificationNode: {
    flex: 1,
    minWidth: 0,
    alignItems: "center",
    paddingHorizontal: 5,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: "rgba(127, 211, 161, 0.25)",
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.045)",
  },
  nodeInline: {
    flex:0, flexBasis:"auto", flexDirection:"row", gap:12,
    paddingVertical:7, paddingHorizontal:16,
  },

  verificationNodeIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(65, 160, 103, 0.14)",
  },

  verificationNodeText: {
    marginTop: 10,
    color: "#E2ECE5",
    fontSize: 11,
    lineHeight: 16,
    fontWeight: typography.weight.bold,
    textAlign: "center",
  },

  flowArrow: {
    alignItems: "center",
    justifyContent: "center",
  },

  blockchainRecordWrap: {
    flex: 0.9,
    width: "100%",
    minWidth: 0,
    maxWidth: 440,
  },

  blockchainRecord: {
    width: "100%",
    padding: 25,
    borderWidth: 1,
    borderColor: "rgba(127, 211, 161, 0.28)",
    borderRadius: 24,
    backgroundColor: "rgba(20, 49, 35, 0.92)",
    ...shade("#000000", 0.24, 30, 16),
    elevation: 9,
  },

  blockchainRecordHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 16,
    paddingBottom: 20,
  },

  blockchainRecordEyebrow: {
    flexShrink: 1,
    color: "#7FD3A1",
    fontSize: 10,
    fontWeight: typography.weight.bold,
    letterSpacing: 1.7,
  },

  blockchainLot: {
    marginTop: 7,
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: typography.weight.extraBold,
  },

  blockchainIconBadge: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
    backgroundColor: "rgba(127, 211, 161, 0.12)",
  },

  hashReference: {color:"#B2CDBB", fontSize:11, marginTop:6, lineHeight:17},
  tryDemo: {flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8,
    minHeight:44,marginTop:14,paddingHorizontal:10,paddingVertical:10,
    borderRadius:12,borderWidth:1,borderColor:"#558B6A",backgroundColor:"#1B4831"},
  tryLabel: {color:"#DBF6E3",fontWeight:"700",fontSize:13,flexShrink:1,textAlign:"center"},
  hashBox: {
    marginBottom: 7,
    padding: 15,
    borderWidth: 1,
    borderColor: "rgba(127, 211, 161, 0.16)",
    borderRadius: 14,
    backgroundColor: "rgba(5, 18, 11, 0.38)",
  },

  recordFieldLabel: {
    flexShrink: 1,
    color: "#B7CFBE",
    fontSize: 11,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.7,
  },

  hashValue: {
    marginTop: 7,
    color: "#DFF5E7",
    fontSize: 14,
    fontWeight: typography.weight.semibold,
  },

  recordRow: {
    minHeight: 57,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(154, 190, 168, 0.12)",
  },

  recordRowLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },

  recordRowIcon: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.full,
    backgroundColor: "rgba(127, 211, 161, 0.08)",
  },

  recordValue: {
    color: "#F1F6F3",
    fontSize: 12,
    fontWeight: typography.weight.bold,
    textAlign: "right",
  },

  recordValueSuccess: {
    color: "#7FD3A1",
  },

  statusRow: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 15,
  },

  statusValue: {
    flexShrink: 1,
    marginTop: 5,
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: typography.weight.bold,
  },

  readyBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.full,
    backgroundColor: "rgba(127, 211, 161, 0.10)",
  },

  readyDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: "#7FD3A1",
  },

  readyText: {
    flexShrink: 1,
    color: "#8BD8A9",
    fontSize: 9,
    fontWeight: typography.weight.extraBold,
    letterSpacing: 1.1,
  },

  blockchainNotice: {
    marginTop: 7,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "rgba(154, 190, 168, 0.12)",
  },

  blockchainNoticeText: {
    flex: 1,
    color: "#B7CFBE",
    fontSize: 11,
    lineHeight: 16,
  },
  audienceSection: {
    width: "100%",
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 78,
    borderTopWidth: 1,
  },

  audienceInner: {
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 20,
  },

  audienceCard: {
    flexGrow: 1, flexBasis: 290, flexShrink: 1,
    minWidth: 0,
    padding: 32,
    borderWidth: 1,
    borderRadius: 24,
    elevation: 3,
  },

  audienceIcon: {
    width: 58,
    height: 58,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },

  audienceEyebrow: {
    marginTop: 23,
    color: colors.brand.primary,
    fontSize: 10,
    fontWeight: typography.weight.bold,
    letterSpacing: 1.7,
  },

  audienceTitle: {
    marginTop: 9,
    fontSize: 27,
    fontWeight: typography.weight.extraBold,
  },

  audienceText: {
    marginTop: 11,
    maxWidth: 500,
    fontSize: 14,
    lineHeight: 23,
  },

  footer: {
    width: "100%",
    paddingHorizontal: layout.screenPadding,
    paddingVertical: 38,
  },

  footerInner: {
    width: "100%",
    maxWidth: layout.maxContentWidth,
    alignSelf: "center",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.lg,
  },

  footerBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  footerLogo: {
    width: 52,
    height: 52,
  },

  footerBrandName: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: typography.weight.extraBold,
  },

  footerText: {
    color: "#BFD0C5",
    fontSize: 12,
    textAlign: "center",
  },

  footerCopyright: {
    color: "#8EA397",
    fontSize: 11,
  },
});

function InfoPanel({panel, open, close, check, es, palette}: {
  panel: Panel; open: (id: Panel) => void; close: () => void; check: () => void;
  es: boolean; palette: PageColors;
}) {
  const w = info[es ? "es" : "en"];
  const t = copy[es ? "es" : "en"];
  const [expanded,setExpanded] = useState(false);
  const [topic,setTopic] = useState(0);
  const [feedback,setFeedback] = useState("");
  const {width,height} = useLandingDimensions();
  const safe = useSafeAreaInsets();
  const ink = {color:palette.text};
  const accent = {color:palette.icon};
  const line = {borderColor:palette.border};
  const inset = [ui.inset,line,{backgroundColor:palette.surfaceSoft}];
  const draft = w.drafts[topic];
  const channel = contactChannels[topic];
  const {address, uri: mailto} = emailDraft(es ? "es" : "en", channel, w.topics[topic], draft);
  const para = (value:string) => <Text style={[ui.para,{color:palette.textSecondary}]}>{value}</Text>;
  const title = (value:string) => <Text accessibilityRole="header" style={[ui.sub,ink]}>{value}</Text>;
  const action = (label:string, icon:keyof typeof Ionicons.glyphMap, fn:()=>void, plain=false) => (
    <Pressable accessibilityRole="button" onPress={fn}
      style={({pressed})=>[ui.action,plain && {backgroundColor:palette.greenSoft}, pressed && {opacity:.75}]}>
      <Ionicons name={icon} size={19} color={plain ? palette.icon : "#FFFFFF"} />
      <Text style={[ui.actionLabel,plain && accent]}>{label}</Text>
    </Pressable>
  );
  async function saveDraft() {
    try {
      if (Platform.OS === "web") {
        await navigator.clipboard.writeText(draft);
        setFeedback(w.copied);
      } else await Share.share({message:draft});
    } catch {setFeedback(w.failed);}
  }
  async function writeMail() {
    setFeedback("");
    try {await Linking.openURL(mailto);} catch {setFeedback(w.failed);}
  }
  return (
    <Modal visible transparent animationType="none" onRequestClose={close}>
      <View style={[ui.overlay, {paddingHorizontal:width<450?10:24, paddingTop:safe.top+12,paddingBottom:safe.bottom+12}]}>
        <Pressable accessible={false} focusable={false} onPress={close} style={StyleSheet.absoluteFill}/>
        <View accessibilityViewIsModal style={[ui.sheet,line,{backgroundColor:palette.surface,
          maxHeight:Math.max(120,height-safe.top-safe.bottom-26),maxWidth:panel==="demo"?520:620}]}>
          <View style={[ui.bar,{borderBottomColor:palette.border}]}>
            <View style={{flex:1,gap:4}}>
              <Text style={[ui.kicker,accent]}>CAMPOTRACE</Text>
              <Text accessibilityRole="header" style={[ui.header,ink,{fontSize:width<400?20:24}]}>{panel==="demo"?w.buyer:w[panel]}</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={w.close} onPress={close}
              style={[ui.close,{backgroundColor:palette.greenSoft}]}>
              <Ionicons name="close-outline" color={palette.icon} size={25}/>
            </Pressable>
          </View>
          <ScrollView style={{flexShrink:1}} contentContainerStyle={[ui.inside,width<400 && {padding:16}]}>
            {panel==="demo" && <>
              {para(w.demoLead)}
              <View style={inset}>
                <View style={ui.between}>
                  <Text style={[ui.product,ink]}>{t.product}</Text>
                  <Text style={[ui.chip,accent,{backgroundColor:palette.greenSoft}]}>{w.sample}</Text>
                </View>
                <View style={ui.inline}>
                  <Ionicons name="location-outline" size={17} color={palette.icon}/>
                  <Text style={[ui.para,ink,{flexShrink:1}]}>{sample.origin}</Text>
                </View>
                {[[t.harvest,t.harvestDetail],[w.batch,sample.batch],[t.processing,sample.id]].map(([name,value])=>
                  <View key={name} style={[ui.between,ui.detail,{borderTopColor:palette.border}]}>
                    <Text style={{color:palette.textSecondary,fontSize:14}}>{name}</Text>
                    <Text selectable style={[ui.strong,ink]}>{value}</Text>
                  </View>)}
              </View>
              <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)}
                style={[ui.inline,{minHeight:44}]}>
                <Ionicons name="lock-closed-outline" color={palette.icon} size={17}/>
                <Text style={[ui.strong,accent,{flex:1}]}>{w.more}</Text>
                <Ionicons name={expanded?"chevron-up":"chevron-down"} size={17} color={palette.icon}/>
              </Pressable>
              {expanded && para(w.inside)}
              <Text style={[ui.small,{color:palette.textSecondary}]}>{w.caveat}</Text>
              {action(w.try,"finger-print-outline",check)}
            </>}
            {panel==="about" && <>
              {para(w.intro)}
              <Text style={[ui.question,accent]}>{w.question}</Text>
              <View style={inset}>
                {title("Javier González Aponte")}
                <Text style={[ui.strong,accent]}>{w.founder}</Text>
                <ContactEmail channel="founder" lang={es ? "es" : "en"} color={palette.icon} />
                {para(w.story)}
                {para(w.problem)}
                {para(w.purpose)}
              </View>
              <WhyCardano lang={es ? "es" : "en"} heading={[ui.sub, ink]}
                body={[ui.para, { color: palette.textSecondary }]} accent={palette.icon} />
              {title(w.region)}
              {para(w.vision)}
              {action(w.demo,"play-circle-outline",()=>open("demo"))}
              {action(w.contact,"mail-outline",()=>open("contact"),true)}
            </>}
            {panel==="contact" && <>
              {para(w.contactLead)}
              <View style={ui.choices}>
                {w.topics.map((name,i)=><Pressable key={i} accessibilityRole="button" accessibilityState={{selected:topic===i}}
                  onPress={()=>{setTopic(i);setFeedback("");}}
                  style={[ui.choice,line,topic===i && {backgroundColor:palette.greenSoft,borderColor:palette.icon}]}>
                  <Text style={[ui.strong,topic===i?accent:ink]}>{name}</Text>
                </Pressable>)}
              </View>
              <View style={inset}>
                <Text selectable style={[ui.strong,accent]}>{address}</Text>
                <Text selectable style={[ui.para,ink]}>{draft}</Text>
              </View>
              {para(w.hint)}
              {channel !== "business" && <Text style={[ui.small,ink]}>{w.safety}</Text>}
              {action(w.mail,"mail-outline",writeMail)}
              {action(Platform.OS==="web"?w.copy:w.share,Platform.OS==="web"?"copy-outline":"share-outline",saveDraft,true)}
              {!!feedback && <Text accessibilityLiveRegion="polite" style={[ui.strong,accent]}>{feedback}</Text>}
            </>}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const ui = StyleSheet.create({
  overlay:{flex:1,backgroundColor:"rgba(2,14,9,.76)",alignItems:"center",justifyContent:"center"},
  sheet:{width:"100%",borderRadius:22,borderWidth:1,overflow:"hidden",flexShrink:1},
  bar:{flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:20,paddingVertical:16,borderBottomWidth:1},
  kicker:{fontWeight:"700",letterSpacing:2,fontSize:10},
  header:{fontWeight:"800",letterSpacing:-.55},
  close:{width:44,height:44,borderRadius:22,justifyContent:"center",alignItems:"center"},
  inside:{padding:23,gap:14},
  inset:{padding:17,borderWidth:1,borderRadius:16,gap:10},
  between:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:6,flexWrap:"wrap"},
  detail:{borderTopWidth:1,paddingVertical:8},
  inline:{flexDirection:"row",alignItems:"center",gap:7},
  product:{fontSize:27,fontWeight:"800"},
  chip:{paddingVertical:6,paddingHorizontal:12,fontSize:12,fontWeight:"700",borderRadius:18},
  para:{fontSize:15,lineHeight:23},
  small:{fontSize:13,lineHeight:19},
  sub:{fontSize:18,lineHeight:23,fontWeight:"700"},
  question:{fontSize:25,fontWeight:"800",letterSpacing:-.6},
  strong:{fontSize:14,lineHeight:20,fontWeight:"700",flexShrink:1},
  action:{minHeight:46,flexDirection:"row",justifyContent:"center",alignItems:"center",gap:8,
    backgroundColor:"#1F6B45",borderRadius:12,paddingVertical:11,paddingHorizontal:14},
  actionLabel:{color:"#FFF",fontSize:15,fontWeight:"700",textAlign:"center",flexShrink:1},
  choices:{flexDirection:"row",gap:8,flexWrap:"wrap"},
  choice:{minHeight:44,borderRadius:12,justifyContent:"center",borderWidth:1,paddingHorizontal:12},
  footerLinks:{flexDirection:"row",gap:4,flexWrap:"wrap",justifyContent:"center",alignItems:"center",
    width:"100%",maxWidth:1200,alignSelf:"center",borderTopWidth:1,borderTopColor:"#385544",marginTop:19,paddingTop:12},
  footerItem:{minHeight:44,justifyContent:"center",paddingHorizontal:12},
  footerLabel:{color:"#D5E9DD",fontSize:13,fontWeight:"600",textAlign:"center"},
});
