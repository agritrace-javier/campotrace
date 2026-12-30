import { Redirect } from "expo-router";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "../src/features/auth";
import { FarmsScreen } from "../src/features/farms/FarmsScreen";
import { useLots } from "../src/features/lots/lots-store";
import { colors } from "../src/theme/tokens";

export default function FarmsRoute() {
  const { lang, themeName } = useLots();
  const palette = colors[themeName];
  const {
    isAuthenticated,
    isLoading,
    hasActiveMembership,
  } = useAuth();

  if (isLoading) {
    return (
      <View style={[styles.loadingScreen, { backgroundColor: palette.background }]}>
        <ActivityIndicator size="large" color={palette.accentText} />

        <Text style={[styles.loadingText, { color: palette.textSecondary }]}>
          {lang === "es" ? "Cargando fincas…" : "Loading Farm Management..."}
        </Text>
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/login" />;
  }

  if (!hasActiveMembership) {
    return <Redirect href="/organization-setup" />;
  }

  return <FarmsScreen />;
}

const styles = StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },

  loadingText: {
    fontSize: 14,
    fontWeight: "700",
  },
});
