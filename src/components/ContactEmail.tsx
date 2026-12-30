import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";

type Lang = "es" | "en";
const addresses = {
  es: { business: "contacto@campotrace.com", support: "soporte@campotrace.com", privacy: "privacidad@campotrace.com", founder: "javier@campotrace.com" },
  en: { business: "contact@campotrace.com", support: "support@campotrace.com", privacy: "privacy@campotrace.com", founder: "javier@campotrace.com" },
} as const;
type Channel = keyof typeof addresses.es;
const subjects = {
  es: { business: "Consulta comercial", support: "Soporte", privacy: "Privacidad", founder: "Mensaje para Javier" },
  en: { business: "Business inquiry", support: "Support", privacy: "Privacy", founder: "Message for Javier" },
} as const;

export function emailDraft(lang: Lang, channel: Channel, topic: string = subjects[lang][channel], body = "") {
  const address = addresses[lang][channel];
  const subject = encodeURIComponent("CampoTrace · " + topic);
  const uri = "mailto:" + address + "?subject=" + subject + (body ? "&body=" + encodeURIComponent(body) : "");
  return { address, uri };
}

export function ContactEmail({lang, channel, color, label}: {
  lang: Lang; channel: Channel; color: string; label?: string;
}) {
  const [failed, setFailed] = useState(false);
  const { address, uri } = emailDraft(lang, channel);
  const open = async () => {
    setFailed(false);
    try { await Linking.openURL(uri); } catch { setFailed(true); }
  };
  return (
    <View style={{gap: 2}}>
      <Pressable accessibilityRole="link" accessibilityLabel={(label ? label + ", " : "") + address}
        onPress={open} style={({pressed})=>({paddingVertical: 6, minHeight: 44, justifyContent: "center", opacity: pressed ? 0.72 : 1})}>
        {!!label && <Text style={{fontSize: 13, lineHeight: 19, color}}>{label}</Text>}
        <Text selectable style={{color, fontSize: 14, lineHeight: 21, fontWeight: "600", textDecorationLine: "underline"}}>{address}</Text>
      </Pressable>
      {failed && <Text accessibilityLiveRegion="polite" selectable style={{color, fontSize: 14, lineHeight: 21}}>
        {lang === "es" ? "Copia esta dirección en tu aplicación de correo." : "Copy this address into your email app."} {address}
      </Text>}
    </View>
  );
}
