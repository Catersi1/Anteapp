import React from "react";
import { View, Text, StyleSheet, ViewStyle } from "react-native";
import { theme } from "@/lib/theme";

type Preset = "work-orders" | "receipts" | "hours" | "search" | "generic";

const PRESETS: Record<
  Preset,
  { title: string; subtitle: string; icon: string }
> = {
  "work-orders": {
    title: "No work orders yet",
    subtitle: "Add your first job and get rolling. You've got this.",
    icon: "📋",
  },
  receipts: {
    title: "No receipts here",
    subtitle: "Snap a receipt after your next run and it'll show up.",
    icon: "🧾",
  },
  hours: {
    title: "No hours logged",
    subtitle: "Clock in on a work order to start tracking time.",
    icon: "⏱",
  },
  search: {
    title: "No results",
    subtitle: "Try a different filter or search term.",
    icon: "🔍",
  },
  generic: {
    title: "Nothing here yet",
    subtitle: "When there's something to show, it'll appear here.",
    icon: "✨",
  },
};

export function EmptyState({
  preset = "generic",
  title,
  subtitle,
  icon,
  style,
  children,
}: {
  preset?: Preset;
  title?: string;
  subtitle?: string;
  icon?: string;
  style?: ViewStyle;
  children?: React.ReactNode;
}) {
  const p = PRESETS[preset];
  const displayTitle = title ?? p.title;
  const displaySubtitle = subtitle ?? p.subtitle;
  const displayIcon = icon ?? p.icon;

  return (
    <View style={[styles.wrap, style]}>
      <Text style={styles.icon}>{displayIcon}</Text>
      <Text style={styles.title}>{displayTitle}</Text>
      <Text style={styles.subtitle}>{displaySubtitle}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: theme.spacing[12],
    paddingHorizontal: theme.spacing[6],
    alignItems: "center",
    justifyContent: "center",
  },
  icon: {
    fontSize: 48,
    marginBottom: theme.spacing[4],
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.foreground,
    marginBottom: theme.spacing[2],
    textAlign: "center",
  },
  subtitle: {
    fontSize: 15,
    color: theme.mutedForeground,
    textAlign: "center",
    lineHeight: 22,
  },
});
