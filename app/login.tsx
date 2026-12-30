import { ContactEmail } from "../src/components/ContactEmail";
import { useLots } from "../src/features/lots/lots-store";
import { colors } from "../src/theme/tokens";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "../src/features/auth";
import { supabase } from "../src/services/supabase";

export default function LoginScreen() {
  const { lang, themeName } = useLots();
  const es = lang === "es";
  const styles = themedStyles[themeName];
  const router = useRouter();

    const {
    isAuthenticated,
    isLoading,
  } = useAuth();

  const mountedRef = useRef(true);
  const navigationStartedRef = useRef(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [errorMsg, setErrorMsg] =
    useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (
      isLoading ||
      !isAuthenticated ||
      busy ||
      navigationStartedRef.current
    ) {
      return;
    }

    navigationStartedRef.current = true;
    router.replace("/dashboard");
  }, [
    isAuthenticated,
    isLoading,
    busy,
    router,
  ]);

  const notify = (
    title: string,
    message: string
  ) => {
    if (Platform.OS === "web") {
      globalThis?.alert?.(
        `${title}\n\n${message}`
      );
      return;
    }

    Alert.alert(
      title,
      message,
      [{ text: "OK" }]
    );
  };

  async function onLogin() {
    if (busy) return;

    const normalizedEmail =
      email.trim().toLowerCase();

    setErrorMsg(null);
    setStatus("");

    if (
      !normalizedEmail ||
      !password
    ) {
      const message =
        (es ? "Escribe tu correo electrónico y tu contraseña." : "Enter your email and password.");

      setErrorMsg(message);

      notify(
        (es ? "Faltan datos" : "Missing information"),
        message
      );

      return;
    }

    navigationStartedRef.current = false;

    setBusy(true);
    setStatus((es ? "Iniciando sesión…" : "Signing in securely..."));
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      const loginPromise =
        supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

      const timeoutPromise =
        new Promise<never>(
          (_, reject) => {
            timer = setTimeout(
              () => {
                reject(
                  new Error(
                    "Login timed out. Check your internet connection and try again."
                  )
                );
              },
              15000
            );
          }
        );

      const {
        data,
        error,
      } = await Promise.race([
        loginPromise,
        timeoutPromise,
      ]);

      if (error) {
        throw error;
      }

      if (!data.user) {
        throw new Error(
          "Authentication did not return a user."
        );
      }

      if (!data.session) {
        throw new Error(
          "Authentication succeeded but no active session was returned."
        );
      }

      setStatus(
        (es ? "Abriendo tu espacio de CampoTrace…" : "Loading your CampoTrace workspace...")
      );

      

            if (!mountedRef.current) {
        return;
      }

      setStatus("");
      setBusy(false);
    } catch (error) {
      if (!mountedRef.current) {
        return;
      }

      const reason = error instanceof Error ? error.message : "";
      const message = reason.startsWith("Login timed out") || /network|fetch/i.test(reason)
        ? (es ? "Revisa tu conexión e inténtalo de nuevo." : "Check your connection and try again.")
        : /email not confirmed/i.test(reason)
        ? (es ? "Confirma tu correo antes de iniciar sesión." : "Confirm your email before signing in.")
        : (es ? "No pudimos iniciar sesión. Revisa el correo y la contraseña." : "Unable to log in. Check your email and password.");

      setBusy(false);
      setStatus("");
      setErrorMsg(message);

      notify(
        (es ? "Error al iniciar sesión" : "Login error"),
        message
      );
    } finally {
      if (timer !== undefined) clearTimeout(timer);
    }
  }

  function goSignup() {
    if (busy) return;

    router.push("/signup");
  }

  function goHome() {
    if (busy) return;

    router.replace("/");
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({
        ios: "padding",
        android: undefined,
      })}
      style={styles.screen}
    >
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Pressable accessibilityRole="button"
          onPress={goHome}
          disabled={busy}
        >
          <Text style={styles.brand}>
            CampoTrace
          </Text>
        </Pressable>

        <Text style={styles.title}>
          {es ? "Bienvenido de nuevo" : "Welcome back"}
        </Text>

        <Text style={styles.subtitle}>
          {es ? "Inicia sesión para gestionar tu espacio de trazabilidad agrícola." : "Sign in to manage your agricultural traceability workspace."}
        </Text>

        {status ? (
          <View style={styles.statusRow}>
            <ActivityIndicator
              size="small"
            />

            <Text style={styles.status}>
              {status}
            </Text>
          </View>
        ) : null}

        {errorMsg ? (
          <View accessibilityRole="alert" style={styles.errorBox}>
            <Text
              style={styles.errorText}
            >
              {errorMsg}
            </Text>
          </View>
        ) : null}

        <View style={styles.field}>
          <Text style={styles.label}>
            {es ? "Correo electrónico" : "Email"}
          </Text>

          <TextInput
            accessibilityLabel={es ? "Correo electrónico" : "Email"}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            placeholder="you@email.com"
            placeholderTextColor={colors[themeName].textSecondary}
            style={styles.input}
            editable={!busy}
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>
            {es ? "Contraseña" : "Password"}
          </Text>

          <TextInput
            accessibilityLabel={es ? "Contraseña" : "Password"}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="password"
            placeholder="••••••••"
            placeholderTextColor={colors[themeName].textSecondary}
            style={styles.input}
            editable={!busy}
            onSubmitEditing={() => {
              void onLogin();
            }}
          />
        </View>

        <Pressable accessibilityRole="button"
          onPress={() => {
            void onLogin();
          }}
          disabled={busy}
          style={({ pressed }) => [
            styles.button,
            (busy || pressed) &&
              styles.buttonPressed,
          ]}
        >
          {busy ? (
            <ActivityIndicator />
          ) : (
            <Text
              style={styles.buttonText}
            >
              {es ? "Iniciar sesión" : "Log in"}
            </Text>
          )}
        </Pressable>

        <View style={styles.footerRow}>
          <Text
            style={styles.footerText}
          >
            {es ? "¿No tienes cuenta?" : "Don't have an account?"}
          </Text>

          <Pressable accessibilityRole="button"
            onPress={goSignup}
            disabled={busy}
          >
            <Text style={styles.link}>
              {es ? "Crea una cuenta" : "Create one"}
            </Text>
          </Pressable>
        </View>
        <ContactEmail channel="support" lang={lang} color={colors[themeName].accentText}
          label={es ? "¿Necesitas ayuda para entrar?" : "Need help signing in?"} />
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (isDark: boolean) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: (isDark ? colors.dark.background : "#F7F8F4"),
  },
  content: {
    flexGrow: 1, justifyContent:"center", alignItems:"center", padding: 16,
  },

  card: {
    width: "100%",
    maxWidth: 520,
    borderWidth: 1,
    borderColor: (isDark ? colors.dark.border : "#DDE3DA"),
    borderRadius: 22,
    padding: 20,
    gap: 18,
    backgroundColor: (isDark ? colors.dark.surface : "#FFFFFF"),
  },

  brand: {
    fontSize: 20,
    fontWeight: "900",
    color: (isDark ? colors.dark.accentText : "#173B2B"),
  },

  title: {
    fontSize: 28,
    fontWeight: "900",
    color: (isDark ? colors.dark.text : "#132A20"),
  },

  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: (isDark ? colors.dark.textSecondary : "#65736B"),
  },

  field: {
    gap: 8,
  },

  label: {
    fontSize: 13,
    fontWeight: "700",
    color: (isDark ? colors.dark.textSecondary : "#36483E"),
  },

  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: (isDark ? colors.dark.border : "#D7DDD8"),
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: (isDark ? colors.dark.text : "#15251D"),
    backgroundColor: (isDark ? colors.dark.surface : "#FFFFFF"),
  },

  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: (isDark ? colors.dark.surfaceSecondary : "#F1F5F2"),
  },

  status: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: (isDark ? colors.dark.textSecondary : "#52645A"),
  },

  errorBox: {
    borderWidth: 1,
    borderColor: (isDark ? colors.dark.error : "#E4B8B8"),
    backgroundColor: (isDark ? colors.dark.surfaceSecondary : "#FFF4F4"),
    padding: 12,
    borderRadius: 12,
  },

  errorText: {
    color: (isDark ? colors.dark.error : "#9F2727"),
    fontWeight: "700",
    lineHeight: 19,
  },

  button: {
    minHeight: 52,
    marginTop: 4,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#173B2B",
  },

  buttonPressed: {
    opacity: 0.72,
  },

  buttonText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  footerRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    alignItems: "center",
  },

  footerText: {
    color: (isDark ? colors.dark.textSecondary : "#68756E"),
  },

  link: {
    color: (isDark ? colors.dark.accentText : "#173B2B"),
    fontWeight: "800",
  },
});

const themedStyles = { light: makeStyles(false), dark: makeStyles(true) };
