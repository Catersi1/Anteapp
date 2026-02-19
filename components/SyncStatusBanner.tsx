import React from "react";
import { View, Text, TouchableOpacity, StyleSheet, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSync } from "@/contexts/SyncContext";
import { theme } from "@/lib/theme";

export function SyncStatusBanner() {
  const { queueCount, status, isOnline, retrySync } = useSync();

  if (queueCount === 0 && isOnline) return null;

  const label = status === "syncing"
    ? "Real-time sync in progress…"
    : !isOnline
      ? "Offline — all changes saved locally; will sync when back online"
      : queueCount > 0
        ? `${queueCount} item(s) queued for sync — full transparency when connected`
        : null;

  if (!label) return null;

  return (
    <View style={styles.banner}>
      <View style={styles.content}>
        {status === "syncing" ? (
          <Ionicons name="sync" size={18} color={theme.primary} />
        ) : !isOnline ? (
          <Ionicons name="cloud-offline" size={18} color="#fef08a" />
        ) : (
          <Ionicons name="cloud-upload" size={18} color="#fef08a" />
        )}
        <Text style={styles.text} numberOfLines={2}>
          {label}
        </Text>
        {queueCount > 0 && status !== "syncing" && (
          <TouchableOpacity
            onPress={retrySync}
            style={styles.retryBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.retryText}>Sync now</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: theme.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.cardBorder,
    paddingVertical: 10,
    paddingHorizontal: 16,
    ...(Platform.OS === "web" ? { minHeight: 44 } : {}),
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  text: {
    flex: 1,
    fontSize: 13,
    color: theme.foreground,
    fontWeight: "500",
  },
  retryBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    backgroundColor: theme.primary,
    borderRadius: 8,
  },
  retryText: {
    fontSize: 12,
    fontWeight: "600",
    color: theme.primaryForeground,
  },
});
