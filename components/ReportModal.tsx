import React, { useRef, useState } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  Share,
  Alert,
  Linking,
} from "react-native";
import * as Sharing from "expo-sharing";
import type { WorkOrder } from "@/types/workOrder";

interface ReportModalProps {
  visible: boolean;
  workOrder: WorkOrder | null;
  onClose: () => void;
  onComplete: (markedCompleted: boolean) => void;
}

export function ReportModal({
  visible,
  workOrder,
  onClose,
  onComplete,
}: ReportModalProps) {
  const [markedCompleted, setMarkedCompleted] = useState(false);

  if (!workOrder) return null;

  const c = workOrder.checklist;

  async function handleShare() {
    try {
      const content = buildReportText();
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Share.share({
          message: content,
          title: `Work Order ${workOrder!.clientWoNumber} Report`,
        });
      }
    } catch (e) {
      Alert.alert("Error", "Could not share report.");
    }
  }

  async function handleSaveToPhotos() {
    try {
      const content = buildReportText();
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Share.share({
          message: content,
          title: `Work Order ${workOrder!.clientWoNumber} Report`,
        });
      } else {
        Alert.alert("Share", "Use Share to save or send the report.");
      }
    } catch (e) {
      Alert.alert("Error", "Could not share report.");
    }
  }

  function buildReportText(): string {
    return `
ANTE SERVICEPRO - WORK ORDER REPORT
====================================

Work Order: ${workOrder.clientWoNumber}
Title: ${workOrder.title}
Location: ${workOrder.location}
NTE: ${workOrder.nte}
Due: ${workOrder.due}

ARRIVAL CONFIRMED: ${c.arrivedAt ? new Date(c.arrivedAt).toLocaleString() : "N/A"}
GPS: ${c.arrivedCoords ? `${c.arrivedCoords.lat}, ${c.arrivedCoords.lng}` : "N/A"}

CLOCK IN: ${c.clockedInAt ? new Date(c.clockedInAt).toLocaleString() : "N/A"}
GPS: ${c.clockedInCoords ? `${c.clockedInCoords.lat}, ${c.clockedInCoords.lng}` : "N/A"}

CLOCK OUT: ${c.clockedOutAt ? new Date(c.clockedOutAt).toLocaleString() : "N/A"}

NOTES:
${c.notes}

Before Photos: ${c.beforePhotos.length}
After Photos: ${c.afterPhotos.length}

Return Trip Needed: ${c.returnTripNeeded ? "Yes" : "No"}
Bid Required: ${c.bidRequired ? "Yes" : "No"}
EMS Confirmed: ${c.emsConfirmed ? "Yes" : "No"}
`.trim();
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <Text className="text-xl font-bold text-white mb-4">
              Submit & Report
            </Text>

            <View style={styles.reportCard}>
              <Text className="text-slate-400 text-sm mb-2">
                Work Order #{workOrder.clientWoNumber}
              </Text>
              <Text className="text-white font-semibold mb-4">
                {workOrder.title}
              </Text>

              <View className="border-b border-slate-600 pb-3 mb-3">
                <Text className="text-slate-400 text-xs">Clock In</Text>
                <Text className="text-white">
                  {c.clockedInAt
                    ? new Date(c.clockedInAt).toLocaleString()
                    : "—"}
                </Text>
                {c.clockedInCoords && (
                  <Text className="text-slate-500 text-xs mt-1">
                    GPS: {c.clockedInCoords.lat.toFixed(5)},{" "}
                    {c.clockedInCoords.lng.toFixed(5)}
                  </Text>
                )}
              </View>
              <View className="border-b border-slate-600 pb-3 mb-3">
                <Text className="text-slate-400 text-xs">Clock Out</Text>
                <Text className="text-white">
                  {c.clockedOutAt
                    ? new Date(c.clockedOutAt).toLocaleString()
                    : "—"}
                </Text>
              </View>

              <View className="border-b border-slate-600 pb-3 mb-3">
                <Text className="text-slate-400 text-xs">Notes</Text>
                <Text className="text-white">{c.notes || "—"}</Text>
              </View>

              <View className="flex-row gap-4">
                <View>
                  <Text className="text-slate-400 text-xs">Before Photos</Text>
                  <Text className="text-white font-semibold">
                    {c.beforePhotos.length}
                  </Text>
                </View>
                <View>
                  <Text className="text-slate-400 text-xs">After Photos</Text>
                  <Text className="text-white font-semibold">
                    {c.afterPhotos.length}
                  </Text>
                </View>
              </View>

              <View className="mt-4 flex-row gap-2 flex-wrap">
                {c.returnTripNeeded && (
                  <View className="bg-amber-500/20 px-2 py-1 rounded">
                    <Text className="text-amber-400 text-xs">
                      Return Trip Needed
                    </Text>
                  </View>
                )}
                {c.bidRequired && (
                  <View className="bg-blue-500/20 px-2 py-1 rounded">
                    <Text className="text-blue-400 text-xs">Bid Required</Text>
                  </View>
                )}
              </View>

              <View className="mt-4 pt-4 border-t border-slate-600">
                <Text className="text-slate-500 text-xs italic">
                  Signatures placeholder
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={handleShare}
              style={styles.actionButton}
              className="bg-blue-600 rounded-xl py-4 mb-3"
            >
              <Text className="text-white font-semibold text-center">
                Share via AirDrop / Email / WhatsApp
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleSaveToPhotos}
              style={styles.actionButton}
              className="bg-slate-600 rounded-xl py-4 mb-3"
            >
              <Text className="text-white font-semibold text-center">
                Save to Photos
              </Text>
            </TouchableOpacity>

            <View className="flex-row items-center py-4 border-b border-slate-600">
              <TouchableOpacity
                onPress={() => setMarkedCompleted(!markedCompleted)}
                style={styles.checkbox}
                className="w-8 h-8 rounded border-2 border-slate-500 items-center justify-center"
              >
                {markedCompleted && (
                  <Text className="text-emerald-400 text-lg">✓</Text>
                )}
              </TouchableOpacity>
              <Text
                onPress={() => setMarkedCompleted(!markedCompleted)}
                className="text-slate-300 ml-3 flex-1"
              >
                Mark as Completed (simulated)
              </Text>
            </View>

            <TouchableOpacity
              onPress={() => onComplete(markedCompleted)}
              style={styles.actionButton}
              className="bg-emerald-500 rounded-xl py-5 mt-4"
            >
              <Text className="text-white font-bold text-center text-lg">
                DONE
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  container: {
    backgroundColor: "#0f172a",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
  },
  scrollContent: { padding: 24, paddingBottom: 40 },
  reportCard: {
    backgroundColor: "#1e293b",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "#334155",
  },
  actionButton: {
    minHeight: 56,
    justifyContent: "center",
  },
  checkbox: {
    minWidth: 32,
    minHeight: 32,
  },
});
