import { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { router } from "expo-router";
import MapView, { Marker } from "react-native-maps";
import { Ionicons } from "@expo/vector-icons";
import { getWorkOrders } from "@/lib/storage";
import {
  getWorkOrdersForDay,
  getWorkOrdersForWeek,
  getWorkOrderCoords,
  formatWeekRange,
} from "@/lib/dashboardUtils";
import type { WorkOrder } from "@/types/workOrder";

const OHIO_CENTER = {
  latitude: 40.367474,
  longitude: -82.996216,
  latitudeDelta: 4.5,
  longitudeDelta: 4.5,
};

type ViewMode = "today" | "week";

interface MapMarker {
  workOrder: WorkOrder;
  coords: { lat: number; lng: number };
}

export default function MapViewNative() {
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [weekDate, setWeekDate] = useState(new Date());

  useEffect(() => {
    loadOrders();
  }, []);

  async function loadOrders() {
    const stored = await getWorkOrders();
    setOrders(stored);
  }

  const filtered =
    viewMode === "today"
      ? getWorkOrdersForDay(orders, new Date())
      : getWorkOrdersForWeek(orders, weekDate);

  const markers: MapMarker[] = filtered
    .map((wo) => {
      const coords = getWorkOrderCoords(wo);
      return coords ? { workOrder: wo, coords } : null;
    })
    .filter((m): m is MapMarker => m !== null);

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
    <View style={styles.container}>
      <View style={styles.controls}>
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
              <Ionicons name="chevron-back" size={24} color="#94a3b8" />
            </TouchableOpacity>
            <Text style={styles.weekLabel} numberOfLines={1}>
              {formatWeekRange(weekDate)}
            </Text>
            <TouchableOpacity onPress={nextWeek} style={styles.weekBtn}>
              <Ionicons name="chevron-forward" size={24} color="#94a3b8" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      <MapView
        style={styles.map}
        initialRegion={OHIO_CENTER}
      >
        {markers.map(({ workOrder, coords }) => (
          <Marker
            key={workOrder.id}
            coordinate={coords}
            title={workOrder.location}
            description={workOrder.clientWoNumber}
            onCalloutPress={() => router.push(`/work-order/${workOrder.id}`)}
          />
        ))}
      </MapView>

      {markers.length === 0 && (
        <View style={styles.overlay}>
          <Text style={styles.overlayText}>
            No locations with GPS data for {viewMode === "today" ? "today" : "this week"}
          </Text>
          <Text style={styles.overlaySub}>
            Locations appear after you confirm arrival or clock in at a job site.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  controls: {
    padding: 12,
    paddingTop: 8,
    backgroundColor: "#0f172a",
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
  },
  segmentRow: {
    flexDirection: "row",
    marginBottom: 8,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 10,
    backgroundColor: "#1e293b",
    marginHorizontal: 4,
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
    justifyContent: "space-between",
  },
  weekBtn: {
    padding: 4,
  },
  weekLabel: {
    flex: 1,
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "center",
  },
  map: {
    flex: 1,
    width: "100%",
  },
  overlay: {
    position: "absolute",
    bottom: 24,
    left: 16,
    right: 16,
    backgroundColor: "rgba(15, 23, 42, 0.95)",
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#334155",
  },
  overlayText: {
    color: "#f8fafc",
    fontSize: 14,
    fontWeight: "600",
  },
  overlaySub: {
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 4,
  },
});
