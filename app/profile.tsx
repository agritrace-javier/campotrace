import { Ionicons } from "@expo/vector-icons";
import { useLots } from "../src/features/lots/lots-store";
import { colors } from "../src/theme/tokens";
// app/profile.tsx
import { useAuth } from "../src/features/auth";
import { Redirect, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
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
import { supabase } from "../src/services/supabase/client";

type ProfileRow = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  workplace: string | null;
  phone: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export default function ProfileScreen() {
  const {user,isAuthenticated,isLoading} = useAuth();
  const {lang,themeName} = useLots();
  if (isLoading && !user) return <View style={themedStyles[themeName].container}>
    <Text style={themedStyles[themeName].muted}>{lang === "es" ? "Cargando perfil…" : "Loading profile…"}</Text>
  </View>;
  if (!isAuthenticated || !user?.id) return <Redirect href="/login" />;
  return <AccountProfile key={user.id} userId={user.id} email={user.email} />;
}

function AccountProfile({userId,email}:{userId:string;email?:string}) {
  const { lang, themeName } = useLots();
  const es = lang === "es";
  const styles = themedStyles[themeName];
  const router = useRouter();
  const mountedRef = useRef(true);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const request = useRef(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Editable fields
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [workplace, setWorkplace] = useState("");
  const [phone, setPhone] = useState("");

  const notify = (title: string, message: string) => {
    if (Platform.OS === "web") {
      // @ts-ignore
      globalThis?.alert?.(`${title}\n\n${message}`);
      return;
    }
    Alert.alert(title, message, [{ text: "OK" }]);
  };

  const canSave = useMemo(() => {
    if (!userId) return false;
    if (busy) return false;

    const f = firstName.trim();
    const l = lastName.trim();
    const w = workplace.trim();
    const p = phone.trim();

    if (!profile) return !!(f || l || w || p);

    const same =
      (profile.first_name ?? "") === f &&
      (profile.last_name ?? "") === l &&
      (profile.workplace ?? "") === w &&
      (profile.phone ?? "") === p;

    return !same;
  }, [userId, profile, firstName, lastName, workplace, phone, busy]);

  async function loadProfileFlow() {
    const key = ++request.current;
    const live = () => mountedRef.current && request.current === key;
    setErrorMsg(null);
    setLoading(true);
    setLoadFailed(false);
    let prof: ProfileRow | null;
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, first_name, last_name, workplace, phone, created_at, updated_at")
        .eq("id", userId)
        .maybeSingle();
      if (!live()) return;
      if (error || (data && data.id !== userId)) throw Error("Profile unavailable");
      prof = (data ?? null) as ProfileRow | null;
    } catch {
      if (live()) {setLoadFailed(true); setLoading(false);}
      return;
    }
    setProfile(prof);
    if (prof) {
      setFirstName((prof.first_name ?? "").toString());
      setLastName((prof.last_name ?? "").toString());
      setWorkplace((prof.workplace ?? "").toString());
      setPhone((prof.phone ?? "").toString());
    } else {
      setFirstName(""); setLastName(""); setWorkplace(""); setPhone("");
    }
    setLoading(false);
  }

  useEffect(() => {
    mountedRef.current = true;
    void loadProfileFlow();
    return () => {mountedRef.current = false; request.current++;};
  }, [userId]);

  async function onSave() {
    if (!canSave || loadFailed || loading || !mountedRef.current) return;
    setErrorMsg(null);
    setBusy(true);

    try {
      const payload = {
        id: userId,
        first_name: firstName.trim() || null,
        last_name: lastName.trim() || null,
        workplace: workplace.trim() || null,
        phone: phone.trim() || null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("profiles")
        .upsert(payload, { onConflict: "id" });

      if (error) throw error;

      if (!mountedRef.current) return;
      notify(es ? "Guardado" : "Saved", es ? "Tu perfil se actualizó." : "Your profile was updated.");
      await loadProfileFlow();
    } catch {
      if (mountedRef.current) setErrorMsg(es ? "No se pudo guardar el perfil. Inténtalo de nuevo." : "Could not save your profile. Try again.");
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }

  async function onLogout() {
    if (busy) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      if (mountedRef.current) router.replace("/");
    } catch {
      if (mountedRef.current) setErrorMsg(es ? "No se pudo cerrar la sesión." : "Could not sign out.");
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  }

  if (loading || loadFailed) {
    return <View style={styles.container}>
      <Text style={styles.title}>{es ? "Perfil" : "Profile"}</Text>
      <Text style={styles.muted}>{loading ? (es ? "Cargando perfil…" : "Loading profile…") :
        (es ? "No se pudo cargar el perfil." : "Could not load your profile.")}</Text>
      {loadFailed && <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={loadProfileFlow}>
        <Text style={styles.primaryBtnText}>{es ? "Reintentar" : "Retry"}</Text>
      </Pressable>}
      <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={() => router.dismissTo("/dashboard")}>
        <Text style={styles.primaryBtnText}>{es ? "Volver al panel" : "Back to dashboard"}</Text>
      </Pressable>
    </View>;
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.profileHeading}>
          <Text style={styles.title}>{es ? "Perfil" : "Profile"}</Text>
          <Pressable accessibilityRole="button"
            disabled={busy}
            onPress={() => router.dismissTo("/dashboard")}
            style={({ pressed }) => [
              styles.panelButton,
              (busy || pressed) && styles.buttonPressed,
            ]}
          >
            <Ionicons name="arrow-back-outline" size={18} color={colors[themeName].accentText} />
            <Text style={styles.panelText}>{es ? "Volver al panel" : "Back to dashboard"}</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>{es ? "Sesión iniciada como" : "Signed in as"}</Text>
          <Text style={styles.value}>{email ?? (es ? "Sin correo" : "No email")}</Text>
        </View>

        {errorMsg ? (
          <View accessibilityRole="alert" style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{es ? "Información de usuario" : "User info"}</Text>

          <Text style={styles.label}>{es ? "Nombre" : "First name"}</Text>
          <TextInput
            accessibilityLabel={es ? "Nombre" : "First name"}
            value={firstName}
            onChangeText={setFirstName}
            placeholder={es ? "Nombre" : "First name"}
            placeholderTextColor={colors[themeName].textSecondary}
            style={styles.input}
            editable={!busy}
          />

          <Text style={styles.label}>{es ? "Apellido" : "Last name"}</Text>
          <TextInput
            accessibilityLabel={es ? "Apellido" : "Last name"}
            value={lastName}
            onChangeText={setLastName}
            placeholder={es ? "Apellido" : "Last name"}
            placeholderTextColor={colors[themeName].textSecondary}
            style={styles.input}
            editable={!busy}
          />

          <Text style={styles.label}>{es ? "Empresa o finca" : "Workplace"}</Text>
          <TextInput
            accessibilityLabel={es ? "Empresa o finca" : "Company or farm"}
            value={workplace}
            onChangeText={setWorkplace}
            placeholder={es ? "Empresa o finca" : "Workplace"}
            placeholderTextColor={colors[themeName].textSecondary}
            style={styles.input}
            editable={!busy}
          />

          <Text style={styles.label}>{es ? "Teléfono" : "Phone"}</Text>
          <TextInput
            accessibilityLabel={es ? "Teléfono" : "Phone"}
            value={phone}
            onChangeText={setPhone}
            placeholder={es ? "Teléfono" : "Phone"}
            placeholderTextColor={colors[themeName].textSecondary}
            style={styles.input}
            keyboardType="phone-pad"
            editable={!busy}
          />

          <Pressable accessibilityRole="button"
            onPress={onSave}
            disabled={!canSave}
            style={({ pressed }) => [
              styles.primaryBtn,
              (!canSave || pressed) && styles.buttonPressed,
            ]}
          >
            <Text style={styles.primaryBtnText}>{busy ? (es ? "Guardando..." : "Saving...") : (es ? "Guardar cambios" : "Save changes")}</Text>
          </Pressable>

          <Pressable accessibilityRole="button"
            onPress={loadProfileFlow}
            disabled={busy}
            style={({ pressed }) => [
              styles.secondaryBtn,
              (busy || pressed) && styles.buttonPressed,
            ]}
          >
            <Text style={styles.secondaryBtnText}>{es ? "Actualizar" : "Refresh"}</Text>
          </Pressable>
        </View>

        <View style={styles.row}>
          <Pressable style={styles.secondaryBtn} onPress={() => router.push("/")}>
            <Text style={styles.secondaryBtnText}>{es ? "Volver a Inicio" : "Back to Home"}</Text>
          </Pressable>

          <Pressable accessibilityRole="button"
            style={({ pressed }) => [styles.dangerBtn, pressed && styles.buttonPressed]}
            onPress={onLogout}
            disabled={busy}
          >
            <Text style={styles.dangerBtnText}>{busy ? "..." : (es ? "Cerrar sesión" : "Log out")}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (palette: (typeof colors)["light" | "dark"]) => StyleSheet.create({
  container: { flex: 1, backgroundColor: palette.background, padding: 16 },
  scroll: { paddingBottom: 24, gap: 12, width:"100%", maxWidth:720, alignSelf:"center" },
  profileHeading: {
    flexDirection: "row", flexWrap: "wrap", alignItems: "center",
    justifyContent: "space-between", gap: 8,
  },
  title: { fontSize: 22, fontWeight: "700", color: palette.text },
  panelButton: {
    flexDirection: "row", alignItems: "center", gap: 6,
    minHeight: 46, maxWidth: "100%", paddingHorizontal: 12, paddingVertical: 8,
    backgroundColor: palette.surface, borderRadius: 12,
    borderColor: palette.border, borderWidth: 1,
  },
  panelText: { flexShrink: 1, fontSize: 14, fontWeight: "600", color: palette.accentText },
  card: {
    borderRadius: 16,
    padding: 14,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    gap: 10,
  },
  sectionTitle: { color: palette.text, fontSize: 16, fontWeight: "800", marginBottom: 2 },
  label: { color: palette.textSecondary, fontSize: 12, letterSpacing: 0.2 },
  value: { color: palette.text, fontSize: 16, fontWeight: "600" },
  muted: { color: palette.textSecondary, fontSize: 14, lineHeight: 20 },
  input: {
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: palette.text,
    backgroundColor: palette.surfaceSecondary,
  },
  errorBox: {
    borderWidth: 1,
    borderColor: "rgba(255,0,0,0.25)",
    backgroundColor: "rgba(255,0,0,0.06)",
    padding: 10,
    borderRadius: 12,
    marginTop: 10,
  },
  errorText: { color: palette.error, fontWeight: "700" },
  primaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.brand.primary,
    alignItems: "center",
    marginTop: 8,
  },
  primaryBtnText: { color: "#FFFFFF", fontWeight: "800", fontSize: 14 },
  secondaryBtn: {
    minHeight:44,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: palette.surfaceSecondary,
    alignItems: "center",
    marginTop: 10,
    flex: 1,
  },
  secondaryBtnText: { color: palette.text, fontWeight: "800", fontSize: 14 },
  dangerBtn: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: "rgba(255, 0, 0, 0.18)",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255, 0, 0, 0.25)",
    flex: 1,
  },
  dangerBtnText: { color: palette.error, fontWeight: "800", fontSize: 14 },
  buttonPressed: { opacity: 0.6 },
  row: { flexDirection: "row", flexWrap:"wrap", gap: 10, alignItems: "center", marginTop: 10 },
});

const themedStyles = { light: makeStyles(colors.light), dark: makeStyles(colors.dark) };
