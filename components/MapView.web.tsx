import { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from "react-native";
import { router } from "expo-router";
import { getWorkOrders } from "@/lib/storage";
import {
  getWorkOrdersForDay,
  getWorkOrdersForWeek,
  formatWeekRange,
} from "@/lib/dashboardUtils";
import type { WorkOrder } from "@/types/workOrder";

export default function MapView() {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [viewMode, setViewMode] = useState<"today" | "week">("week");
  const [weekDate, setWeekDate] = useState(new Date());

  useEffect(() => {
    getWorkOrders().then(setOrders);
  }, []);

  const filtered =
    viewMode === "today"
      ? getWorkOrdersForDay(orders, new Date())
      : getWorkOrdersForWeek(orders, weekDate);

  function prevWeek() {
    const d = new Date(weekDate);
    d.setDate(d.getDate() - 7);
    setWeekDate(d);
  }

  function nextWeek() {
    const d = new Date(weekDate);
    d.setDate(d.getDate() + 7);
    setWeekDate(d);
  }

  return (
    <ScrollView
      className="flex-1 bg-slate-900"
      contentContainerStyle={styles.webFallback}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.webTitle}>Work Locations Map</Text>
      <Text style={styles.webText}>
        The map view is available on iOS and Android. On web, view work
        locations below.
      </Text>

      <View style={styles.segmentRow}>
        <TouchableOpacity
          style={[styles.segmentBtn, viewMode === "today" && styles.segmentActive]}
          onPress={() => setViewMode("today")}
        >
          <Text
            style={[
              styles.segmentText,
              viewMode === "today" && styles.segmentTextActive,
            ]}
          >
            Today
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.segmentBtn, viewMode === "week" && styles.segmentActive]}
          onPress={() => setViewMode("week")}
        >
          <Text
            style={[
              styles.segmentText,
              viewMode === "week" && styles.segmentTextActive,
            ]}
          >
            Week
          </Text>
        </TouchableOpacity>
      </View>

      {viewMode === "week" && (
        <View style={styles.weekNav}>
          <TouchableOpacity onPress={prevWeek} style={styles.weekBtn}>
            <Text style={styles.weekBtnText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.weekLabel}>{formatWeekRange(weekDate)}</Text>
          <TouchableOpacity onPress={nextWeek} style={styles.weekBtn}>
            <Text style={styles.weekBtnText}>→</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.listWrapper}>
        {filtered.length === 0 ? (
          <Text style={styles.emptyText}>No work locations this period</Text>
        ) : (
          filtered.map((wo) => (
            <TouchableOpacity
              key={wo.id}
              style={styles.listItem}
              onPress={() => router.push(`/work-order/${wo.id}`)}
            >
              <Text style={styles.listTitle}>{wo.location}</Text>
              <Text style={styles.listSub}>{wo.clientWoNumber}</Text>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  webFallback: {
    padding: 24,
    paddingBottom: 40,
  },
  webTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#f8fafc",
    marginBottom: 12,
  },
  webText: {
    color: "#94a3b8",
    fontSize: 14,
    marginBottom: 24,
  },
  segmentRow: {
    flexDirection: "row",
    marginBottom: 16,
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 10,
    backgroundColor: "#1e293b",
  },
  segmentActive: {
    backgroundColor: "#22c55e",
  },
  segmentText: {
    color: "#94a3b8",
    fontWeight: "600",
    fontSize: 14,
  },
  segmentTextActive: {
    color: "#fff",
  },
  weekNav: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  weekBtn: {
    padding: 8,
  },
  weekBtnText: {
    color: "#94a3b8",
    fontSize: 18,
  },
  weekLabel: {
    flex: 1,
    fontSize: 14,
    color: "#f8fafc",
    textAlign: "center",
  },
  listWrapper: {
    backgroundColor: "#1e293b",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#334155",
    overflow: "hidden",
  },
  listItem: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
  },
  listTitle: {
    color: "#f8fafc",
    fontSize: 16,
    fontWeight: "600",
  },
  listSub: {
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 4,
  },
  emptyText: {
    color: "#64748b",
    fontSize: 14,
    padding: 24,
    textAlign: "center",
  },
});
