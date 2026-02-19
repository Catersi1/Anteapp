import React from "react";
import { View, Text, StyleSheet, useWindowDimensions } from "react-native";
import { theme } from "@/lib/theme";

export type KPIData = {
  openWOs: number;
  completedToday: number;
  totalHours: number;
  pendingReceipts: number;
};

const CARD_NAMES: { key: keyof KPIData; label: string }[] = [
  { key: "openWOs", label: "Open WOs" },
  { key: "completedToday", label: "Completed Today" },
  { key: "totalHours", label: "Total Hours" },
  { key: "pendingReceipts", label: "Pending Receipts" },
];

function formatValue(key: keyof KPIData, value: number): string {
  if (key === "totalHours") {
    const h = Math.floor(value);
    const m = Math.round((value - h) * 60);
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  }
  return String(value);
}

export function AdminKPICards({ data }: { data: KPIData }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 640;

  return (
    <View style={[styles.wrap, isDesktop ? styles.grid : styles.stack]}>
      {CARD_NAMES.map(({ key, label }) => (
        <View key={key} style={styles.card}>
          <View style={styles.cardInner}>
            <Text style={styles.value}>{formatValue(key, data[key])}</Text>
            <Text style={styles.label}>{label}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 20 },
  stack: { gap: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    flex: 1,
    minWidth: 140,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: theme.primary,
    overflow: "hidden",
    backgroundColor: theme.card,
    shadowColor: theme.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  cardInner: {
    paddingVertical: 20,
    paddingHorizontal: 16,
  },
  value: {
    fontSize: 28,
    fontWeight: "800",
    color: theme.foreground,
    marginBottom: 4,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.mutedForeground,
  },
});
