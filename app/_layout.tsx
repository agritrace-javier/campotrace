import { Ionicons } from "@expo/vector-icons";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { AuthProvider } from "../src/features/auth";
import { colors } from "../src/theme/tokens";
import { LotsProvider, useLots } from "../src/features/lots/lots-store";

const screenTitles: Record<string, { en: string; es: string }> = {
  about: { en: "About CampoTrace", es: "Sobre CampoTrace" },
  catalog: { en: "Catalog", es: "Catálogo" },
  "create-lot": { en: "Create lot", es: "Crear lote" },
  crops: { en: "Crops", es: "Cultivos" },
  dashboard: { en: "Dashboard", es: "Panel" },
  "edit-lot/[id]": { en: "Edit lot", es: "Editar lote" },
  farms: { en: "Farms", es: "Fincas" },
  fields: { en: "Fields", es: "Parcelas" },
  harvests: { en: "Harvests", es: "Cosechas" },
  "legacy-home": { en: "Home", es: "Inicio" },
  login: { en: "Log in", es: "Iniciar sesión" },
  "lot/[id]": { en: "Lot details", es: "Detalles del lote" },
  "organization-setup": { en: "Organization setup", es: "Configurar organización" },
  profile: { en: "Profile", es: "Perfil" },
  "public/lot/[id]/index": { en: "Public lot", es: "Lote público" },
  scan: { en: "Scan QR", es: "Escanear QR" },
  signup: { en: "Sign up", es: "Crear cuenta" },
};

function AppStack() {
  const router = useRouter();
  const { lang, setLang, themeName, setThemeName } = useLots();
  const es = lang === "es";
  const isDark = themeName === "dark";
  const palette = colors[themeName];
  const nextLang = es ? "en" : "es";
  const nextTheme = isDark ? "light" : "dark";
  const languageLabel = es ? "Cambiar a inglés" : "Switch to Spanish";
  const themeLabel = isDark
    ? (es ? "Activar modo claro" : "Switch to light mode")
    : (es ? "Activar modo oscuro" : "Switch to dark mode");

  useEffect(() => {
    if (Platform.OS === "web") document.documentElement.lang = lang;
  }, [lang]);

  return (
    <Stack
      screenOptions={({ route }) => ({
        title: "CampoTrace",
        headerShown: route.name !== "index",
        headerTitleAlign: "left",
        headerTitle: () => (
          <View style={styles.pageHeading}>
            <Image
              source={require("../assets/images/android-icon-foreground.png")}
              resizeMode="contain"
              accessible={false}
              style={styles.brandSymbol}
            />
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={[styles.pageTitle, { color: palette.text }]}
            >
              {screenTitles[route.name]?.[lang] ?? "CampoTrace"}
            </Text>
          </View>
        ),
        headerLeft: () => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={es ? "Ir a Inicio" : "Go to Home"}
            onPress={() => router.dismissTo("/")}
            style={styles.preferenceButton}
          >
            <Ionicons name="home-outline" size={19} color={palette.accentText} />
          </Pressable>
        ),
        headerBackVisible: true,
        headerBackButtonDisplayMode: "minimal",
        headerStyle: { backgroundColor: palette.surface },
        headerTintColor: palette.accentText,
        contentStyle: { backgroundColor: palette.background },
        headerRight: () => (
          <View style={styles.preferences}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={languageLabel}
              onPress={() => setLang(nextLang)}
              style={styles.preferenceButton}
            >
              <Text style={[styles.languageText, { color: palette.accentText }]}>
                {nextLang.toUpperCase()}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={themeLabel}
              onPress={() => setThemeName(nextTheme)}
              style={styles.preferenceButton}
            >
              <Ionicons
                name={isDark ? "sunny-outline" : "moon-outline"}
                color={palette.accentText}
                size={22}
              />
            </Pressable>
          </View>
        ),
      })}
    />
  );
}

const styles = StyleSheet.create({
  pageHeading: { flexDirection: "row", alignItems: "center", minWidth: 0 },
  brandSymbol: { width: 36, height: 36, flexShrink: 0 },
  preferences: { flexDirection: "row", alignItems: "center" },
  preferenceButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  languageText: { fontSize: 14, fontWeight: "700" },
  pageTitle: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "700",
  },
});

export default function RootLayout() {
  return (
    <AuthProvider>
      <LotsProvider>
        <AppStack />
      </LotsProvider>
    </AuthProvider>
  );
}
