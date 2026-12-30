import { ContactEmail } from "../src/components/ContactEmail";
import { Link } from "expo-router";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";


import { useLots } from "../src/features/lots/lots-store";
import { colors, layout, radius, spacing, typography } from "../src/theme/tokens";

const t = {
  "es": {
    "aboutTitle": "Sobre CampoTrace",
    "aboutIntro": "Creamos CampoTrace para que un productor pueda responder una pregunta sencilla de sus compradores.",
    "aboutHowTitle": "¿De dónde viene este lote?",
    "aboutHowBody": "Cada lote conecta la cosecha con la parcela de origen. El QR permite consultar el producto, el origen, la fecha de cosecha, la partida y el ID. El historial agrícola, las fotos y las notas quedan en privado.",
    "aboutRegionTitle": "De El Salvador a Centroamérica",
    "aboutRegionBody": "Comenzamos en El Salvador. Nuestra meta es que productores de distintos cultivos en toda Centroamérica puedan mostrar el origen de sus productos a quienes los compran.",
    "aboutFounderTitle": "Fundador de CampoTrace",
    "aboutFounderBody": "Durante 12 años dirigí operaciones de cultivo en Estados Unidos. Una de las lecciones más importantes que me dejó el campo fue que la historia de una cosecha debe poder consultarse mucho después de que el producto salga de la finca.\n\nUn productor puede cosechar la misma variedad en dos parcelas el mismo día. Semanas después, un comprador pregunta de qué parcela salió su pedido. Si los datos de la cosecha están en un cuaderno y los códigos de lote en otro archivo, el equipo tiene que reconstruir esa relación a mano. La fecha por sí sola no basta.\n\nFundé CampoTrace para que el productor pueda vincular cada lote con su cosecha desde el momento en que lo crea. Así, su equipo puede rastrearlo hasta la siembra y la parcela de origen. El comprador escanea un código QR y consulta los datos publicados del lote, mientras las notas, las fotos y el historial agrícola permanecen en privado.",
    "aboutIntegrityTitle": "Integridad del registro y Cardano",
    "aboutIntegrityBody": "La huella SHA-256 permite detectar cambios frente a una referencia guardada en el dispositivo. La integración con la blockchain de Cardano está prevista.",
    "aboutGoCatalog": "Abrir catálogo"
  },
  "en": {
    "aboutTitle": "About CampoTrace",
    "aboutIntro": "We built CampoTrace to help growers answer a simple question from their buyers.",
    "aboutHowTitle": "Where did this lot come from?",
    "aboutHowBody": "Each lot connects the harvest to its field. The QR code shows the product, origin, harvest date, batch and lot ID. Farm history, photos and notes stay private.",
    "aboutRegionTitle": "From El Salvador to Central America",
    "aboutRegionBody": "We’re starting in El Salvador. Our goal is to help growers of different crops across Central America show buyers where their products come from.",
    "aboutFounderTitle": "Founder of CampoTrace",
    "aboutFounderBody": "For 12 years, I led cultivation operations in the United States. One of the most important lessons I learned in the field was that a farm team needs to be able to trace a harvest long after the produce leaves the farm.\n\nA grower might harvest the same variety from two fields on the same day. Weeks later, a buyer asks which field their order came from. If the harvest details are in a notebook and the lot codes are in a separate file, the team has to piece the records together by hand. The date alone can’t tell the two harvests apart.\n\nI founded CampoTrace so growers can link each lot to its harvest as soon as they create it. Their team can then trace the lot back to the planting and the field it came from. Buyers scan a QR code to see the published lot details, while the farm’s notes, photos and production history stay private.",
    "aboutIntegrityTitle": "Record integrity and Cardano",
    "aboutIntegrityBody": "A SHA-256 fingerprint lets you check for changes against a reference saved on your device. Integration with the Cardano blockchain is planned.",
    "aboutGoCatalog": "Open catalog"
  }
} as const;

export default function AboutScreen() {
  const { lang, themeName } = useLots();
  const copy = t[lang];
  const palette = colors[themeName];
  const styles = useMemo(() => makeStyles(palette), [palette]);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.inner}>
        <View style={styles.intro}>
          <Text accessibilityRole="header" style={styles.title}>{copy.aboutTitle}</Text>
          <Text style={styles.lead}>{copy.aboutIntro}</Text>
        </View>

        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>{copy.aboutHowTitle}</Text>
          <Text style={styles.body}>{copy.aboutHowBody}</Text>
        </View>

        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>{copy.aboutRegionTitle}</Text>
          <Text style={styles.body}>{copy.aboutRegionBody}</Text>
        </View>

        <View style={[styles.card, styles.founderCard]}>
          <Text accessibilityRole="header" style={styles.heading}>{copy.aboutFounderTitle}</Text>
          <Text style={styles.founderName}>Javier González Aponte</Text>
          <ContactEmail channel="founder" lang={lang} color={palette.accentText} />
          <Text style={styles.body}>{copy.aboutFounderBody}</Text>
        </View>

        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>{copy.aboutIntegrityTitle}</Text>
          <Text style={styles.body}>{copy.aboutIntegrityBody}</Text>
        </View>

        <Link href="/scan" asChild>
          <Pressable accessibilityRole="link" style={({ pressed }) => [styles.catalogButton, pressed && styles.pressed]}>
            <Text style={styles.catalogText}>{lang === "es" ? "Consultar lote por QR o ID" : "Look up a lot by QR or ID"}</Text>
          </Pressable>
        </Link>
        <Link href="/catalog" asChild>
          <Pressable accessibilityRole="link" style={({ pressed }) => [styles.catalogButton, {backgroundColor:palette.surface}, pressed && styles.pressed]}>
            <Text style={[styles.catalogText,{color:palette.accentText}]}>{copy.aboutGoCatalog}</Text>
          </Pressable>
        </Link>
      </View>
    </ScrollView>
  );
}

type AboutPalette = (typeof colors)["light" | "dark"];

function makeStyles(palette: AboutPalette) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: palette.background },
    content: { paddingHorizontal: layout.screenPadding, paddingVertical: spacing.xl },
    inner: { width: "100%", maxWidth: 840, alignSelf: "center", gap: spacing.md },
    intro: { gap: spacing.sm, marginBottom: spacing.sm },
    title: { color: palette.text, fontSize: typography.size.xxl, fontWeight: typography.weight.extraBold },
    lead: { color: palette.textSecondary, fontSize: typography.size.lg, lineHeight: 29 },
    card: {
      padding: spacing.lg,
      gap: spacing.sm,
      backgroundColor: palette.surface,
      borderColor: palette.border,
      borderWidth: 1,
      borderRadius: radius.lg,
    },
    founderCard: { backgroundColor: palette.surfaceSecondary },
    heading: { color: palette.text, fontSize: typography.size.lg, fontWeight: typography.weight.bold },
    founderName: { color: palette.accentText, fontSize: typography.size.xl, fontWeight: typography.weight.extraBold },
    body: { color: palette.textSecondary, fontSize: typography.size.md, lineHeight: 25 },
    catalogButton: {
      alignSelf: "flex-start",
      justifyContent: "center",
      minHeight: 44,
      paddingHorizontal: spacing.md,
      backgroundColor: colors.brand.primary,
      borderRadius: radius.md,
    },
    catalogText: { color: "#FFFFFF", fontSize: typography.size.md, fontWeight: typography.weight.bold },
    pressed: { opacity: 0.88 },
  });
}
