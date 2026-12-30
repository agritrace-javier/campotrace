import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { colors, radius, spacing, typography } from "../theme/tokens";

type StatCardProps = {
  label: string;
  value: string | number;
  icon?: ReactNode;
  helper?: string;
  themeName?: "light" | "dark";
};

export function StatCard({
  label,
  value,
  icon,
  helper,
  themeName = "light",
}: StatCardProps) {
  const styles = themedStyles[themeName];
  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <Text style={styles.label}>{label}</Text>

        {icon ? <View style={styles.icon}>{icon}</View> : null}
      </View>

      <Text style={styles.value}>{value}</Text>

      {helper ? (
        <Text style={styles.helper}>{helper}</Text>
      ) : null}
    </View>
  );
}

const makeStyles = (palette: (typeof colors)["light" | "dark"]) => StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 150,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  },

  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },

  label: {
    color: palette.textSecondary,
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
  },

  icon: {
    alignItems: "center",
    justifyContent: "center",
  },

  value: {
    marginTop: spacing.sm,
    color: palette.text,
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
  },

  helper: {
    marginTop: spacing.xs,
    color: palette.textSecondary,
    fontSize: typography.size.xs,
  },
});

const themedStyles = { light: makeStyles(colors.light), dark: makeStyles(colors.dark) };
