import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import type { ImageProps } from "react-native";
import { useIsFocused } from "expo-router";
import { useAuth } from "../auth";
import { supabase, SUPABASE_URL } from "../../services/supabase/client";
import { PHOTO_BUCKET, PHOTO_TTL, photoPath, selectedPhoto, signPhoto } from "./photoAccess";
import { useLots } from "./lots-store";
import { colors } from "../../theme/tokens";

type Props = {
  org?: string;
  id: string;
  value: string;
  preview?: boolean;
  style: ImageProps["style"];
};

export function LotPhoto({ org, id, value, style, preview }: Props) {
  const { user, organization, hasActiveMembership } = useAuth();
  const { lang, themeName } = useLots();
  const focused = useIsFocused();
  const es = lang === "es";
  const color = colors[themeName].accentText;
  const allowed = focused && user?.id && hasActiveMembership && org && org === organization?.id;
  const path = allowed ? photoPath(org, id, value) : null;
  const scope = path ? user?.id + "/" + path : "";
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{scope: string; url: string} | null>(null);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setResult(null);
    if (!path) return;
    const load = async () => {
      try {
        const url = await signPhoto(path, SUPABASE_URL, (name, seconds) =>
          supabase.storage.from(PHOTO_BUCKET).createSignedUrl(name, seconds));
        if (!stopped) {
          setResult({scope, url});
          timer = setTimeout(load, (PHOTO_TTL - 60) * 1000);
        }
      } catch {
        if (!stopped) setResult({scope, url: ""});
      }
    };
    void load();
    return () => { stopped = true; clearTimeout(timer); };
  }, [scope, path, attempt]);

  const label = es ? "Foto privada del lote" : "Private lot photo";
  if (allowed && preview && selectedPhoto(value)) {
    return <Image source={{uri: value}} style={style} accessibilityLabel={label} />;
  }
  if (path && result?.scope === scope && result.url) {
    return <Image key={result.url} source={{uri: result.url, cache: "reload"}} style={style}
      accessibilityLabel={label} onError={() => setResult(old =>
        old?.url === result.url ? { scope, url: "" } : old)} />;
  }
  return (
    <View style={style}>
      <View style={{flex: 1, justifyContent: "center", alignItems: "center"}}>
        {!path ? <Text style={{color}}>{es ? "Sin vista" : "No preview"}</Text>
          : result?.scope !== scope ? <ActivityIndicator color={color} />
          : <Pressable accessibilityRole="button" onPress={() => retry(n => n+1)}
              style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{color}}>{es ? "Reintentar" : "Retry"}</Text>
            </Pressable>}
      </View>
    </View>
  );
}
