import { useLots } from "../src/features/lots/lots-store";
import { colors } from "../src/theme/tokens";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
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

type CreateOrganizationResult = {
  id: string;
  name: string;
  slug: string | null;
};

function createSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export default function OrganizationSetupScreen() {
  const { themeName, lang } = useLots();
  const es = lang === "es";
  const styles = themedStyles[themeName];
  const router = useRouter();

  const {
    user,
    isAuthenticated,
    isLoading,
    hasActiveMembership,
    organization,
    role,
    refreshMembership,
    signOut,
  } = useAuth();

  const [organizationName, setOrganizationName] =
    useState("");

  const [slug, setSlug] = useState("");
  const [slugWasEdited, setSlugWasEdited] =
    useState(false);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [errorMsg, setErrorMsg] =
    useState<string | null>(null);

  const suggestedSlug = useMemo(
    () => createSlug(organizationName),
    [organizationName]
  );

  useEffect(() => {
    if (!slugWasEdited) {
      setSlug(suggestedSlug);
    }
  }, [suggestedSlug, slugWasEdited]);

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      router.replace("/login");
      return;
    }

    if (
      hasActiveMembership &&
      organization &&
      role
    ) {
      router.replace("/dashboard");
    }
  }, [
    isLoading,
    isAuthenticated,
    hasActiveMembership,
    organization,
    role,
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

  async function createOrganization() {
    if (busy) return;

    const normalizedName =
      organizationName.trim();

    const normalizedSlug =
      createSlug(slug);

    setErrorMsg(null);
    setStatus("");

    if (!normalizedName) {
      const message =
        (es ? "Escribe el nombre de la organización." : "Enter your organization name.");

      setErrorMsg(message);
      notify(
        (es ? "Falta el nombre" : "Organization name required"),
        message
      );
      return;
    }

    if (normalizedName.length < 2) {
      const message =
        (es ? "El nombre debe tener al menos 2 caracteres." : "Organization name must contain at least 2 characters.");

      setErrorMsg(message);
      notify(
        (es ? "Nombre demasiado corto" : "Organization name too short"),
        message
      );
      return;
    }

    if (!normalizedSlug) {
      const message =
        (es ? "Escribe un identificador válido." : "Enter a valid organization slug.");

      setErrorMsg(message);
      notify(
        (es ? "Falta el identificador" : "Organization slug required"),
        message
      );
      return;
    }

    if (normalizedSlug.length < 3) {
      const message =
        (es ? "El identificador debe tener al menos 3 caracteres." : "Organization slug must contain at least 3 characters.");

      setErrorMsg(message);
      notify(
        (es ? "Identificador demasiado corto" : "Organization slug too short"),
        message
      );
      return;
    }

    if (!user) {
      const message =
        (es ? "Vuelve a iniciar sesión para continuar." : "Your authenticated session is not available. Please log in again.");

      setErrorMsg(message);
      notify(
        (es ? "Sesión no disponible" : "Session unavailable"),
        message
      );
      return;
    }

    setBusy(true);
    setStatus(
      (es ? "Creando tu organización…" : "Creating your CampoTrace organization...")
    );

    try {
      const {
        data,
        error,
      } = await supabase.rpc(
        "create_organization",
        {
          organization_name:
            normalizedName,
          organization_slug:
            normalizedSlug,
        }
      );

      if (error) {
        throw error;
      }

      const createdOrganization =
        data as unknown as
          | CreateOrganizationResult
          | CreateOrganizationResult[]
          | null;

      if (!createdOrganization) {
        throw new Error(
          "The organization was created but Supabase did not return its record."
        );
      }

      setStatus(
        (es ? "Activando el acceso de propietario…" : "Activating Owner access...")
      );

      await refreshMembership();

      setStatus(
        (es ? "Organización creada." : "Organization ready.")
      );

      router.replace("/dashboard");
    } catch (error) {
      const conflict = error && typeof error === "object" && (
        ("code" in error && error.code === "23505") ||
        ("message" in error && /duplicate|unique|already exists/i.test(String(error.message)))
      );
      const message = conflict
        ? (es ? "Ese identificador ya está en uso. Elige otro." : "That organization ID is taken. Choose another.")
        : (es ? "No se pudo confirmar la creación. Revisa el panel antes de volver a intentarlo." : "Could not confirm creation. Check your dashboard before trying again.");

      setErrorMsg(message);

      notify(
        (es ? "Error de configuración" : "Organization setup error"),
        message
      );
    } finally {
      setBusy(false);
      setStatus("");
    }
  }

  async function logout() {
    if (busy) return;

    setBusy(true);

    try {
      await signOut();
      router.replace("/login");
    } catch {
      setErrorMsg(es ? "No se pudo cerrar la sesión." : "Unable to sign out.");
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" />

        <Text style={styles.loadingText}>
          {es ? "Cargando tu espacio de CampoTrace…" : "Loading your CampoTrace workspace..."}
        </Text>
      </View>
    );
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
          <View style={styles.topRow}>
            <Pressable accessibilityRole="button"
              onPress={() =>
                router.replace("/")
              }
              disabled={busy}
            >
              <Text style={styles.brand}>
                CampoTrace
              </Text>
            </Pressable>

            <View style={styles.secureBadge}>
              <Text
                style={styles.secureBadgeText}
              >
                {es ? "ESPACIO PRIVADO" : "SECURE WORKSPACE"}
              </Text>
            </View>
          </View>

          <View style={styles.heading}>
            <Text style={styles.eyebrow}>
              {es ? "CONFIGURAR ORGANIZACIÓN" : "ORGANIZATION SETUP"}
            </Text>

            <Text style={styles.title}>
              {es ? "Crea tu espacio" : "Create your workspace"}
            </Text>

            <Text style={styles.subtitle}>
              {es ? "En este espacio tu equipo podrá gestionar fincas, parcelas, cultivos, cosechas y lotes." : "Your organization is the secure foundation for farms, team members, lots, traceability records and verification activity in CampoTrace."}
            </Text>
          </View>

          <View style={styles.ownerBox}>
            <View style={styles.ownerNumber}>
              <Text
                style={styles.ownerNumberText}
              >
                01
              </Text>
            </View>

            <View style={styles.ownerContent}>
              <Text style={styles.ownerTitle}>
                {es ? "Serás el propietario" : "You will become the Owner"}
              </Text>

              <Text
                style={styles.ownerDescription}
              >
                {es ? "Tu cuenta tendrá el rol de propietario de la nueva organización." : "This account will receive the first active Owner membership for the new organization."}
              </Text>
            </View>
          </View>

          {status ? (
            <View style={styles.statusRow}>
              <ActivityIndicator
                size="small"
              />

              <Text style={styles.statusText}>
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
              {es ? "Nombre de la organización" : "Organization name"}
            </Text>

            <TextInput
              accessibilityLabel={es ? "Nombre de la organización" : "Organization name"}
              value={organizationName}
              onChangeText={
                setOrganizationName
              }
              placeholder={es ? "Cooperativa Santa Ana" : "Santa Ana Coffee Cooperative"}
              style={styles.input}
              placeholderTextColor={colors[themeName].textSecondary}
              editable={!busy}
              maxLength={120}
            />

            <Text style={styles.helper}>
              {es ? "Tu equipo verá este nombre en CampoTrace." : "This is the name your team will recognize inside CampoTrace."}
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>
              {es ? "Identificador de la organización" : "Organization slug"}
            </Text>

            <View style={styles.slugRow}>
              <TextInput
                accessibilityLabel={es ? "Identificador de la organización" : "Organization ID"}
                value={slug}
                onChangeText={(value) => {
                  setSlugWasEdited(true);
                  setSlug(
                    createSlug(value)
                  );
                }}
                placeholder={es ? "cafe-santa-ana" : "santa-ana-coffee"}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.slugInput}
                placeholderTextColor={colors[themeName].textSecondary}
              editable={!busy}
                maxLength={60}
              />
            </View>

            <Text style={styles.helper}>
              {es ? "El identificador debe ser único. Puedes usar letras, números y guiones." : "A unique identifier for your organization. You can use letters, numbers and hyphens."}
            </Text>
          </View>

          <View style={styles.architectureBox}>
            <Text
              style={styles.architectureTitle}
            >
              {es ? "Tu recorrido en CampoTrace" : "Your CampoTrace structure"}
            </Text>

            <Text
              style={styles.architectureText}
            >
              {es ? "Organización → Fincas → Parcelas → Cultivos → Siembras → Cosechas → Lotes" : "Organization → Farms → Fields → Crops → Plantings → Harvests → Lots"}
            </Text>
          </View>

          <Pressable accessibilityRole="button"
            onPress={() => {
              void createOrganization();
            }}
            disabled={busy}
            style={({ pressed }) => [
              styles.primaryButton,
              (busy || pressed) &&
                styles.buttonPressed,
            ]}
          >
            {busy ? (
              <ActivityIndicator />
            ) : (
              <Text
                style={
                  styles.primaryButtonText
                }
              >
                {es ? "Crear organización" : "Create organization"}
              </Text>
            )}
          </Pressable>

          <View style={styles.footer}>
            <Text style={styles.footerText}>
              {es ? "Sesión iniciada como" : "Signed in as"}
            </Text>

            <Text style={styles.emailText}>
              {user?.email ??
                (es ? "Usuario con sesión activa" : "Authenticated user")}
            </Text>

            <Pressable accessibilityRole="button"
              onPress={() => {
                void logout();
              }}
              disabled={busy}
            >
              <Text style={styles.logoutText}>
                {es ? "Cerrar sesión" : "Sign out"}
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (isDark: boolean) => StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: (isDark ? colors.dark.background : "#F4F6F1"),
  },

  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },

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

  card: {
    width: "100%",
    maxWidth: 720,
    backgroundColor: (isDark ? colors.dark.surface : "#FFFFFF"),
    borderRadius: 26,
    borderWidth: 1,
    borderColor: (isDark ? colors.dark.border : "#DCE3DC"),
    padding: 20,
    gap: 24,
  },

  topRow: {
    flexWrap:"wrap",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },

  brand: {
    color: (isDark ? colors.dark.accentText : "#163B2A"),
    fontSize: 22,
    fontWeight: "900",
  },

  secureBadge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: (isDark ? colors.dark.surfaceSecondary : "#EDF4EE"),
  },

  secureBadgeText: {
    color: (isDark ? colors.dark.accentText : "#376248"),
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
  },

  heading: {
    gap: 8,
  },

  eyebrow: {
    color: (isDark ? colors.dark.textSecondary : "#52735F"),
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.5,
  },

  title: {
    color: (isDark ? colors.dark.text : "#12281E"),
    fontSize: 30,
    fontWeight: "900",
  },

  subtitle: {
    maxWidth: 600,
    color: (isDark ? colors.dark.textSecondary : "#637168"),
    fontSize: 15,
    lineHeight: 23,
  },

  ownerBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 16,
    padding: 16,
    backgroundColor: (isDark ? colors.dark.surfaceSecondary : "#F4F8F4"),
    borderWidth: 1,
    borderColor: (isDark ? colors.dark.border : "#DDE8DF"),
  },

  ownerNumber: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#173B2B",
  },

  ownerNumberText: {
    color: "#FFFFFF",
    fontWeight: "900",
    fontSize: 12,
  },

  ownerContent: {
    flex: 1,
    gap: 3,
  },

  ownerTitle: {
    color: (isDark ? colors.dark.accentText : "#173B2B"),
    fontSize: 15,
    fontWeight: "900",
  },

  ownerDescription: {
    color: (isDark ? colors.dark.textSecondary : "#65736B"),
    fontSize: 13,
    lineHeight: 19,
  },

  field: {
    gap: 8,
  },

  label: {
    color: (isDark ? colors.dark.textSecondary : "#33483C"),
    fontSize: 13,
    fontWeight: "800",
  },

  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: (isDark ? colors.dark.border : "#D6DDD7"),
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 12,
    backgroundColor: (isDark ? colors.dark.surface : "#FFFFFF"),
    color: (isDark ? colors.dark.text : "#17261E"),
    fontSize: 16,
  },

  helper: {
    color: (isDark ? colors.dark.textSecondary : "#7A867F"),
    fontSize: 12,
    lineHeight: 18,
  },

  slugRow: {
    minHeight: 52,
    flexDirection: "row",
    borderWidth: 1,
    borderColor: (isDark ? colors.dark.border : "#D6DDD7"),
    borderRadius: 13,
    overflow: "hidden",
    backgroundColor: (isDark ? colors.dark.surface : "#FFFFFF"),
  },

  slugPrefix: {
    justifyContent: "center",
    paddingHorizontal: 14,
    backgroundColor: (isDark ? colors.dark.background : "#F3F5F2"),
    borderRightWidth: 1,
    borderRightColor: (isDark ? colors.dark.border : "#D6DDD7"),
  },

  slugPrefixText: {
    color: (isDark ? colors.dark.textSecondary : "#728078"),
    fontSize: 14,
    fontWeight: "700",
  },

  slugInput: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: (isDark ? colors.dark.text : "#17261E"),
    fontSize: 15,
  },

  architectureBox: {
    gap: 7,
    borderRadius: 14,
    padding: 16,
    backgroundColor: (isDark ? colors.dark.surfaceSecondary : "#FAFBF8"),
    borderWidth: 1,
    borderColor: (isDark ? colors.dark.border : "#E3E7E2"),
  },

  architectureTitle: {
    color: (isDark ? colors.dark.textSecondary : "#344A3D"),
    fontSize: 12,
    fontWeight: "900",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },

  architectureText: {
    color: (isDark ? colors.dark.textSecondary : "#66746C"),
    fontSize: 13,
    lineHeight: 20,
  },

  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 13,
    borderRadius: 12,
    backgroundColor: (isDark ? colors.dark.surfaceSecondary : "#EFF5F0"),
  },

  statusText: {
    flex: 1,
    color: (isDark ? colors.dark.textSecondary : "#50645A"),
    fontSize: 13,
    fontWeight: "700",
  },

  errorBox: {
    borderWidth: 1,
    borderColor: (isDark ? colors.dark.error : "#E4B8B8"),
    backgroundColor: (isDark ? colors.dark.surfaceSecondary : "#FFF4F4"),
    padding: 13,
    borderRadius: 12,
  },

  errorText: {
    color: (isDark ? colors.dark.error : "#9F2727"),
    fontWeight: "700",
    lineHeight: 19,
  },

  primaryButton: {
    minHeight: 54,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: "#173B2B",
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "900",
  },

  buttonPressed: {
    opacity: 0.72,
  },

  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 7,
    paddingTop: 4,
  },

  footerText: {
    color: (isDark ? colors.dark.textSecondary : "#7A867F"),
    fontSize: 12,
  },

  emailText: {
    flexShrink:1, maxWidth:"100%",
    color: (isDark ? colors.dark.textSecondary : "#45584D"),
    fontSize: 12,
    fontWeight: "800",
  },

  logoutText: {
    marginLeft: 4,
    color: (isDark ? colors.dark.accentText : "#173B2B"),
    fontSize: 12,
    fontWeight: "900",
  },
});

const themedStyles = { light: makeStyles(false), dark: makeStyles(true) };
