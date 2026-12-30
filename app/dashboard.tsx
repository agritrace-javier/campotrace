import { useLots } from "../src/features/lots/lots-store";
import { colors } from "../src/theme/tokens";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "../src/features/auth";
import { Dashboard } from "../src/features/lots/Dashboard";

export default function DashboardScreen() {
  const { lang, themeName } = useLots();
  const es = lang === "es";
  const styles = themedStyles[themeName];
  const router = useRouter();

  const {
    isAuthenticated,
    isLoading,
    hasActiveMembership,
  } = useAuth();

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }

    if (!hasActiveMembership) {
      router.replace(
        "/organization-setup"
      );
    }
  }, [
    isLoading,
    isAuthenticated,
    hasActiveMembership,
    router,
  ]);

  if (
    isLoading ||
    !isAuthenticated ||
    !hasActiveMembership
  ) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" />

        <Text style={styles.loadingText}>
          {es ? "Preparando tu espacio de CampoTrace..." : "Preparing your CampoTrace workspace..."}
        </Text>
      </View>
    );
  }

  return <Dashboard />;
}

const makeStyles = (isDark: boolean) => StyleSheet.create({
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    backgroundColor: (isDark ? colors.dark.background : "#F4F6F1"),
  },

  loadingText: {
    color: (isDark ? colors.dark.textSecondary : "#58675F"),
    fontSize: 14,
    fontWeight: "700",
  },
});

const themedStyles = { light: makeStyles(false), dark: makeStyles(true) };
