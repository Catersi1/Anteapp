import { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getWorkOrders } from "@/lib/storage";
import type { WorkOrder } from "@/types/workOrder";

export default function MeasureDimensionsPickerScreen() {
  const [orders, setOrders] = useState<WorkOrder[]>([]);

  useEffect(() => {
    getWorkOrders().then(setOrders);
  }, []);

  const recent = [...orders]
    .sort((a, b) => {
      const ta = a.submittedAt ?? a.checklist?.clockedInAt ?? "";
      const tb = b.submittedAt ?? b.checklist?.clockedInAt ?? "";
      return new Date(tb).getTime() - new Date(ta).getTime();
    })
    .slice(0, 30);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Measure Dimensions</Text>
      <Text style={styles.subtitle}>Select a work order to add a measurement</Text>
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {recent.map((wo) => (
          <TouchableOpacity
            key={wo.id}
            style={styles.row}
            onPress={() => router.replace(`/measure-dimensions/${wo.id}`)}
          >
            <Text style={styles.woNumber}>{wo.clientWoNumber}</Text>
            <Text style={styles.woTitle} numberOfLines={2}>{wo.title}</Text>
            <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
          </TouchableOpacity>
        ))}
        {recent.length === 0 && (
          <Text style={styles.empty}>No work orders</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#020617", padding: 16 },
  title: { fontSize: 22, fontWeight: "700", color: "#f1f5f9", marginBottom: 4 },
  subtitle: { fontSize: 14, color: "#94a3b8", marginBottom: 20 },
  list: { flex: 1 },
  listContent: { paddingBottom: 24 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0b122a",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "rgba(30, 41, 59, 0.5)",
  },
  woNumber: { fontSize: 14, fontWeight: "600", color: "#22c55e", width: 90 },
  woTitle: { flex: 1, fontSize: 14, color: "#e2e8f0" },
  empty: { fontSize: 14, color: "#94a3b8", textAlign: "center", marginTop: 24 },
});
