import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Linking,
} from "react-native";
import { router } from "expo-router";
import Swipeable from "react-native-gesture-handler/Swipeable";
import { Lightbulb, Bug, Car, Clock } from "lucide-react-native";
import type { WorkOrder } from "@/types/workOrder";
import { theme } from "@/lib/theme";
import { getPriorityTier, getDistanceLabel } from "@/lib/queueUtils";
import { getCountdownState } from "@/lib/countdownUtils";

const CARD_BORDER_RADIUS = 12;
const ACTION_WIDTH = 80;

type WorkOrderQueueCardProps = {
  workOrder: WorkOrder;
  onStartTravel?: (wo: WorkOrder) => void;
  onClockIn?: (wo: WorkOrder) => void;
};

function getTradeIcon(involvesLighting: boolean) {
  return involvesLighting ? Lightbulb : Bug;
}

function openMaps(wo: WorkOrder) {
  const address = (wo.address || wo.location || "").trim();
  if (!address) return;
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}&travelmode=driving`;
  if (Platform.OS === "web" && typeof window !== "undefined") {
    window.open(url, "_blank");
  } else {
    Linking.openURL(url);
  }
}

export function WorkOrderQueueCard({
  workOrder: wo,
  onStartTravel,
  onClockIn,
}: WorkOrderQueueCardProps) {
  const tier = getPriorityTier(wo.priority);
  const countdown = getCountdownState(wo.dueDate);
  const isUrgent = countdown.urgent || countdown.isOverdue || (tier.bgColor === "#dc2626");
  const isP5 = (wo.priority ?? "").toString().toUpperCase() === "P5";
  const TradeIcon = getTradeIcon(wo.involvesLighting);
  const statusLabel = wo.submitted ? "Pending" : "Open";
  const statusChipOutline = !wo.submitted;

  const renderRightActions = () => (
    <TouchableOpacity
      style={[styles.actionPanel, styles.actionRight]}
      onPress={() => {
        onClockIn?.(wo);
        router.push(`/work-order/${wo.id}`);
      }}
      activeOpacity={1}
    >
      <Clock size={24} color="#fff" strokeWidth={2} />
      <Text style={styles.actionLabel}>Clock In</Text>
    </TouchableOpacity>
  );

  const renderLeftActions = () => (
    <TouchableOpacity
      style={[styles.actionPanel, styles.actionLeft]}
      onPress={() => {
        onStartTravel?.(wo);
        openMaps(wo);
      }}
      activeOpacity={1}
    >
      <Car size={24} color="#fff" strokeWidth={2} />
      <Text style={styles.actionLabel}>Travel</Text>
    </TouchableOpacity>
  );

  const cardContent = (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => router.push(`/work-order/${wo.id}`)}
      style={[
        styles.card,
        isUrgent && styles.cardUrgent,
        isP5 && styles.cardP5Border,
      ]}
    >
      {/* Top: Store name, WO#, Trade icon */}
      <View style={styles.topRow}>
        <View style={styles.storeRow}>
          <Text style={styles.storeName} numberOfLines={1}>
            {wo.location || "Store"}
          </Text>
          <Text style={styles.woNumber}>WO #{wo.clientWoNumber}</Text>
        </View>
        <View style={[styles.tradeIconWrap, isUrgent && styles.tradeIconWrapUrgent]}>
          <TradeIcon size={22} color={isUrgent ? theme.destructive : theme.primary} strokeWidth={2} />
        </View>
      </View>

      {/* Middle: Priority badge, Countdown */}
      <View style={styles.middleRow}>
        <View style={[styles.priorityBadge, { backgroundColor: tier.bgColor + "30" }]}>
          <Text style={[styles.priorityText, { color: tier.bgColor }]}>
            {tier.label.split(" · ")[0]}
          </Text>
        </View>
        <Text
          style={[
            styles.countdown,
            (countdown.urgent || countdown.isOverdue) && styles.countdownUrgent,
          ]}
          numberOfLines={1}
        >
          Arrive by: {countdown.text}
        </Text>
      </View>

      {/* Bottom: Distance, Status chip */}
      <View style={styles.bottomRow}>
        <Text style={styles.distance}>{getDistanceLabel(wo)}</Text>
        <View style={[styles.statusChip, statusChipOutline && styles.statusChipOpen]}>
          <Text style={[styles.statusChipText, statusChipOutline && styles.statusChipTextOpen]}>
            {statusLabel}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <Swipeable
      renderRightActions={renderRightActions}
      renderLeftActions={renderLeftActions}
      friction={2}
      leftThreshold={40}
      rightThreshold={40}
    >
      {cardContent}
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.card,
    borderRadius: CARD_BORDER_RADIUS,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    padding: 16,
    minHeight: 120,
    ...(Platform.OS === "ios"
      ? { shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1, shadowRadius: 3 }
      : { elevation: 2 }),
  },
  cardUrgent: {
    borderColor: "rgba(220, 38, 38, 0.4)",
  },
  cardP5Border: {
    borderLeftWidth: 4,
    borderLeftColor: "#dc2626",
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  storeRow: { flex: 1, marginRight: 8 },
  storeName: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.foreground,
  },
  woNumber: {
    fontSize: 12,
    color: theme.mutedForeground,
    marginTop: 2,
  },
  tradeIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.glow,
    alignItems: "center",
    justifyContent: "center",
  },
  tradeIconWrapUrgent: {
    backgroundColor: "rgba(220, 38, 38, 0.2)",
  },
  middleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  priorityText: { fontSize: 11, fontWeight: "700" },
  countdown: {
    flex: 1,
    fontSize: 13,
    fontWeight: "600",
    color: "#f59e0b",
  },
  countdownUrgent: {
    color: theme.destructive,
    fontWeight: "700",
  },
  bottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  distance: {
    fontSize: 12,
    color: theme.mutedForeground,
  },
  statusChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "rgba(100, 116, 139, 0.4)",
  },
  statusChipOpen: {
    backgroundColor: "transparent",
    borderWidth: 1.5,
    borderColor: theme.primary,
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: "600",
    color: theme.mutedForeground,
  },
  statusChipTextOpen: {
    color: theme.primary,
  },
  actionPanel: {
    width: ACTION_WIDTH,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: CARD_BORDER_RADIUS,
    marginHorizontal: 4,
  },
  actionLeft: {
    backgroundColor: "#3b82f6",
  },
  actionRight: {
    backgroundColor: theme.primary,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: "#fff",
    marginTop: 4,
  },
});
