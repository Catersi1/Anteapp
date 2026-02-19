import React, { useEffect, useState, useCallback } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform } from "react-native";
import { useFocusEffect } from "expo-router";
import { router } from "expo-router";
import { Clock } from "lucide-react-native";
import { getWorkOrders } from "@/lib/storage";
import { theme } from "@/lib/theme";
import type { WorkOrder } from "@/types/workOrder";

function formatElapsed(iso: string): string {
  const start = new Date(iso).getTime();
  const now = Date.now();
  const mins = Math.floor((now - start) / 60_000);
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

export function ClockedInBanner() {
  const [clockedInWo, setClockedInWo] = useState<WorkOrder | null>(null);
  const [elapsed, setElapsed] = useState("");

  const refresh = useCallback(async () => {
    const orders = await getWorkOrders();
    const active =
      orders.find(
        (wo) =>
          wo.checklist?.clockedIn === true && wo.checklist?.clockedOut !== true
      ) ?? null;
    setClockedInWo(active);
    if (active?.checklist?.clockedInAt) {
      setElapsed(formatElapsed(active.checklist.clockedInAt));
    } else {
      setElapsed("");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!clockedInWo?.checklist?.clockedInAt) return;
    const t = setInterval(() => {
      setElapsed(formatElapsed(clockedInWo.checklist!.clockedInAt!));
    }, 60_000);
    return () => clearInterval(t);
  }, [clockedInWo?.checklist?.clockedInAt]);

  if (!clockedInWo) return null;

  const location = clockedInWo.location || clockedInWo.address || "Store";

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => router.push(`/work-order/${clockedInWo.id}`)}
      style={styles.banner}
    >
      <View style={styles.content}>
        <View style={styles.iconWrap}>
          <Clock size={18} color="#fff" strokeWidth={2.5} />
        </View>
        <Text style={styles.text} numberOfLines={1}>
          Clocked in at {location}
          {elapsed ? ` · ${elapsed}` : ""}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: theme.primary,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(34, 197, 94, 0.6)",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 0,
    ...(Platform.OS === "web" ? { minHeight: 44 } : {}),
    shadowColor: theme.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center",
    justifyContent: "center",
  },
  text: {
    flex: 1,
    fontSize: 15,
    color: "#fff",
    fontWeight: "600",
  },
});
