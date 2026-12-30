import { LegalCheck, LegalModal, legal, type LegalDoc } from "../src/CampoTraceLegal";
import { useLots } from "../src/features/lots/lots-store";
import { colors } from "../src/theme/tokens";
import { useRouter } from "expo-router";
import { useState } from "react";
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

import { supabase } from "../src/services/supabase";

export default function SignupScreen() {
  const { lang, themeName } = useLots();
  const es = lang === "es";
  const styles = themedStyles[themeName];
  const router = useRouter();
  const [doc,setDoc] = useState<LegalDoc|null>(null);
  const [termsOK,setTermsOK] = useState(false);
  const [noticeRead,setNoticeRead] = useState(false);
  const ready = termsOK && noticeRead;
  const w = legal[lang];

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [workplace, setWorkplace] = useState("");
  const [phone, setPhone] = useState("");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [errorMsg, setErrorMsg] =
    useState<string | null>(null);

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

  async function onSignup() {
    if (busy || !ready || doc) return;

    const normalizedEmail =
      email.trim().toLowerCase();

    const normalizedFirstName =
      firstName.trim();

    const normalizedLastName =
      lastName.trim();

    const normalizedWorkplace =
      workplace.trim();

    const normalizedPhone =
      phone.trim();

    setErrorMsg(null);
    setStatus("");

    if (
      !normalizedFirstName ||
      !normalizedLastName ||
      !normalizedWorkplace ||
      !normalizedPhone ||
      !normalizedEmail ||
      !password ||
      !confirmPassword
    ) {
      const message =
        (es ? "Completa todos los campos." : "Please complete all fields.");

      setErrorMsg(message);

      notify(
        (es ? "Faltan datos" : "Missing information"),
        message
      );

      return;
    }

    if (password.length < 8) {
      const message =
        (es ? "La contraseña debe tener al menos 8 caracteres." : "Your password must contain at least 8 characters.");

      setErrorMsg(message);

      notify(
        (es ? "Contraseña demasiado corta" : "Password too short"),
        message
      );

      return;
    }

    if (password !== confirmPassword) {
      const message =
        (es ? "Las contraseñas no coinciden." : "The passwords do not match.");

      setErrorMsg(message);

      notify(
        (es ? "Revisa tu contraseña" : "Password mismatch"),
        message
      );

      return;
    }

    setBusy(true);
    setStatus((es ? "Creando tu cuenta…" : "Creating your account..."));

    try {
      const {
        data,
        error,
      } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: {
            first_name:
              normalizedFirstName,
            last_name:
              normalizedLastName,
            workplace:
              normalizedWorkplace,
            phone:
              normalizedPhone,
          },
        },
      });

      if (error) {
        throw error;
      }

      if (!data.user) {
        throw new Error(
          "Supabase did not return a user after signup."
        );
      }

      if (!data.session) {
        setBusy(false);
        setStatus("");

        notify(
          (es ? "Revisa tu correo" : "Check your email"),
          (es ? "Si recibes un correo de confirmación, abre el enlace y luego inicia sesión." : "If you receive a confirmation email, follow its link and then log in.")
        );

        router.replace("/login");
        return;
      }

      setStatus(
        (es ? "Cuenta creada." : "Account created successfully...")
      );

      /*
       * The authenticated user intentionally has no
       * organization yet.
       *
       * The next V2 onboarding step will create:
       *
       * Organization
       *      +
       * Active Owner Membership
       *
       * using the secure create_organization RPC.
       */

      setBusy(false);
      setStatus("");

      router.replace("/dashboard");
    } catch (error) {
      const message = es
        ? "No pudimos crear la cuenta. Revisa los datos y la conexión. Si ya tienes cuenta, inicia sesión."
        : "Could not create the account. Check your details and connection. If you already have an account, log in.";

      setBusy(false);
      setStatus("");
      setErrorMsg(message);

      notify(
        (es ? "Error de registro" : "Signup error"),
        message
      );
    }
  }

  function goLogin() {
    if (busy) return;

    router.replace("/login");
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
      <ScrollView
        contentContainerStyle={
          styles.scrollContent
        }
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Pressable accessibilityRole="button"
            onPress={goHome}
            disabled={busy}
          >
            <Text style={styles.brand}>
              CampoTrace
            </Text>
          </Pressable>

          <View style={styles.heading}>
            <Text style={styles.title}>
              {es ? "Crea tu cuenta" : "Create your account"}
            </Text>

            <Text style={styles.subtitle}>
              {es ? "Crea registros agrícolas confiables desde la finca hasta el comprador." : "Start building trusted agricultural records from farm to buyer."}
            </Text>
          </View>

          <View style={{gap:6}}>
            <Text style={[styles.label,{color:colors[themeName].accentText}]}>{w.revision}</Text>
            <Text style={styles.subtitle}>{w.notice}</Text>
            <View style={{flexDirection:"row",flexWrap:"wrap",columnGap:18}}>
              {(["privacy","terms"] as const).map(id=>
                <Pressable key={id} disabled={busy} accessibilityRole="button"
                  style={{minHeight:44,justifyContent:"center"}} onPress={()=>setDoc(id)}>
                  <Text style={[styles.link,{textDecorationLine:"underline"}]}>{w[id]}</Text>
                </Pressable>
              )}
            </View>
          </View>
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

          <View style={styles.nameRow}>
            <View style={styles.nameField}>
              <Text style={styles.label}>
                {es ? "Nombre" : "First name"}
              </Text>

              <TextInput
                accessibilityLabel={es ? "Nombre" : "First name"}
                value={firstName}
                onChangeText={setFirstName}
                placeholder="John"
                autoComplete="given-name"
                placeholderTextColor={colors[themeName].textSecondary}
                style={styles.input}
                editable={!busy}
              />
            </View>

            <View style={styles.nameField}>
              <Text style={styles.label}>
                {es ? "Apellido" : "Last name"}
              </Text>

              <TextInput
                accessibilityLabel={es ? "Apellido" : "Last name"}
                value={lastName}
                onChangeText={setLastName}
                placeholder="Doe"
                autoComplete="family-name"
                placeholderTextColor={colors[themeName].textSecondary}
                style={styles.input}
                editable={!busy}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              {es ? "Empresa o finca" : "Company / Farm"}
            </Text>

            <TextInput
              accessibilityLabel={es ? "Empresa o finca" : "Company or farm"}
              value={workplace}
              onChangeText={setWorkplace}
              placeholder={es ? "Finca Santa Ana" : "Santa Ana Coffee Farm"}
              placeholderTextColor={colors[themeName].textSecondary}
              style={styles.input}
              editable={!busy}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              {es ? "Teléfono" : "Phone"}
            </Text>

            <TextInput
              accessibilityLabel={es ? "Teléfono" : "Phone"}
              value={phone}
              onChangeText={setPhone}
              placeholder="+1 555 000 0000"
              keyboardType="phone-pad"
              autoComplete="tel"
              placeholderTextColor={colors[themeName].textSecondary}
              style={styles.input}
              editable={!busy}
            />
          </View>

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
              autoComplete="new-password"
              placeholder={es ? "Mínimo de 8 caracteres" : "Minimum 8 characters"}
              placeholderTextColor={colors[themeName].textSecondary}
              style={styles.input}
              editable={!busy}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              {es ? "Confirma la contraseña" : "Confirm password"}
            </Text>

            <TextInput
              accessibilityLabel={es ? "Confirmar contraseña" : "Confirm password"}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="new-password"
              placeholder={es ? "Escribe la contraseña de nuevo" : "Enter your password again"}
              placeholderTextColor={colors[themeName].textSecondary}
              style={styles.input}
              editable={!busy}
              onSubmitEditing={() => {
                void onSignup();
              }}
            />
          </View>

          <View style={{gap:4,borderTopWidth:1,borderColor:colors[themeName].border,paddingTop:10}}>
            <LegalCheck theme={themeName} checked={termsOK} label={w.accepted}
              disabled={busy} toggle={()=>setTermsOK(v=>!v)}/>
            <LegalCheck theme={themeName} checked={noticeRead} label={w.seen}
              disabled={busy} toggle={()=>setNoticeRead(v=>!v)}/>
            {!ready && <Text accessibilityLiveRegion="polite" style={styles.subtitle}>{es ?
              "Marca ambas casillas para habilitar el registro." :
              "Check both boxes to enable signup."}</Text>}
          </View>

          <Pressable accessibilityRole="button"
            onPress={() => {
              void onSignup();
            }}
            disabled={busy || !ready}
            accessibilityState={{disabled:busy || !ready}}
            style={({ pressed }) => [
              styles.button,
              (busy || !ready || pressed) &&
                styles.buttonPressed,
            ]}
          >
            {busy ? (
              <ActivityIndicator />
            ) : (
              <Text
                style={styles.buttonText}
              >
                {es ? "Crear cuenta" : "Create account"}
              </Text>
            )}
          </Pressable>

          <View style={styles.footerRow}>
            <Text
              style={styles.footerText}
            >
              {es ? "¿Ya tienes cuenta?" : "Already have an account?"}
            </Text>

            <Pressable accessibilityRole="button"
              onPress={goLogin}
              disabled={busy}
            >
              <Text style={styles.link}>
                {es ? "Iniciar sesión" : "Log in"}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
      {doc && <LegalModal key={doc} doc={doc} lang={lang} theme={themeName}
        close={()=>setDoc(null)} open={setDoc}/>}
    </KeyboardAvoidingView>
  );
}

const makeStyles = (isDark: boolean) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: (isDark ? colors.dark.background : "#F7F8F4"),
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },

  card: {
    width: "100%",
    maxWidth: 620,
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

  heading: {
    gap: 7,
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

  nameRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },

  nameField: {
    flexGrow: 1,
    flexBasis: 220, flexShrink: 1, minWidth: 0,
    gap: 8,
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
