import { Link } from "expo-router";
import { Text, View, StyleSheet, type StyleProp, type TextStyle } from "react-native";

const copy = {
  es: {
    title: "¿Por qué elegimos Cardano?",
    example: "Un productor comparte la ficha de un lote de café. Semanas después, ¿cómo puede el comprador comprobar que sigue viendo los mismos datos?",
    now: "Hoy, CampoTrace compara la huella digital del registro (SHA-256) con una referencia guardada en el mismo dispositivo.",
    plan: "Integración prevista",
    future: "Queremos registrar en Cardano solo la huella de la ficha pública. Al escanear el QR, un comprador o exportador podría comprobar desde su teléfono si los datos coinciden con la versión publicada. Las fotos, las notas y las cantidades seguirían en privado.",
    reason: "Elegimos la blockchain de Cardano porque su red descentralizada ofrece una referencia independiente de CampoTrace. También valoramos la seguridad de su protocolo, su bajo consumo de energía y la posibilidad de calcular la comisión antes de enviar cada transacción.",
    limit: "Esta comparación ayudaría a detectar cambios en la ficha. Por sí sola, no certificaría el origen del café.",
    cases: "Experiencias en la agricultura",
    india: "En India, 5am.earth y sus socios han registrado más de 100 000 fincas en Cardano.",
    zambia: "En Zambia, Palmyra Pro ayuda a los apicultores a documentar el recorrido de la miel.",
  },
  en: {
    title: "Why we chose Cardano",
    example: "A grower shares a coffee lot record. Weeks later, how can the buyer check that the details are still the same?",
    now: "Today, CampoTrace compares the record’s digital fingerprint (SHA-256) with a reference saved on the same device.",
    plan: "Planned integration",
    future: "We plan to store only the fingerprint of the public lot record on Cardano. Buyers and exporters could scan the QR code on their phones to check whether the details match the published version. Photos, notes and quantities would stay private.",
    reason: "We chose the Cardano blockchain because its decentralized network offers a reference independent of CampoTrace. We also value its protocol security, low energy use and the ability to calculate the fee before submitting each transaction.",
    limit: "This check would help detect changes to the record. On its own, it would not certify the coffee’s origin.",
    cases: "Agricultural examples",
    india: "In India, 5am.earth and its partners have registered more than 100,000 farms on Cardano.",
    zambia: "In Zambia, Palmyra Pro helps beekeepers document the journey of their honey.",
  },
} as const;

type Props = {
  lang: keyof typeof copy;
  heading: StyleProp<TextStyle>;
  body: StyleProp<TextStyle>;
  accent: string;
};

export function WhyCardano({ lang, heading, body, accent }: Props) {
  const t = copy[lang];
  const label = [styles.label, { color: accent }];
  const link = [body, styles.link, { color: accent }];
  return (
    <View style={styles.stack}>
      <Text accessibilityRole="header" style={heading}>{t.title}</Text>
      <Text style={body}>{t.example}</Text>
      <Text style={body}>{t.now}</Text>
      <View style={[styles.plan, { borderLeftColor: accent }]}>
        <Text style={label}>{t.plan}</Text>
        <Text style={body}>{t.future}</Text>
      </View>
      <Text style={body}>{t.reason}</Text>
      <Text style={body}>{t.limit}</Text>
      <Text style={label}>{t.cases}</Text>
      <Link href="https://cardanofoundation.org/case-studies/syngenta-india"
        target="_blank" rel="noopener noreferrer" style={link}>{t.india}</Link>
      <Link href="https://cardanofoundation.org/case-studies/palmyra"
        target="_blank" rel="noopener noreferrer" style={link}>{t.zambia}</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  label: { fontSize: 15, lineHeight: 22, fontWeight: "700" },
  plan: { borderLeftWidth: 3, paddingLeft: 14, gap: 5 },
  link: { textDecorationLine: "underline" },
});
