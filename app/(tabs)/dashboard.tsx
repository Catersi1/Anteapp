import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { getWorkOrders, getSettings } from "@/lib/storage";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { useToast } from "@/contexts/ToastContext";
import {
  getWorkOrdersForWeek,
  formatWeekRange,
} from "@/lib/dashboardUtils";
import type { WorkOrder } from "@/types/workOrder";
import { BRAND } from "@/lib/branding";

export default function DashboardScreen() {
  const toast = useToast();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [weekDate, setWeekDate] = useState(new Date());
  const [techName, setTechName] = useState("Employee");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    loadData();
  }, [weekDate]);

  async function loadData() {
    setLoading(true);
    try {
      const [stored, settings] = await Promise.all([
        getWorkOrders(),
        getSettings(),
      ]);
      setOrders(stored);
      setTechName(settings.technicianName || "Employee");
    } finally {
      setLoading(false);
    }
  }

  const weekOrders = getWorkOrdersForWeek(orders, weekDate);
  const weekStr = formatWeekRange(weekDate);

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

  function formatDate(iso?: string) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function getWorkedHours(wo: WorkOrder): number | null {
    const inAt = wo.checklist.clockedInAt;
    const outAt = wo.checklist.clockedOutAt;
    if (!inAt || !outAt) return null;
    const ms = new Date(outAt).getTime() - new Date(inAt).getTime();
    if (ms <= 0) return null;
    return ms / (1000 * 60 * 60);
  }

  function formatHours(hours: number): string {
    const h = Math.floor(hours);
    const m = Math.round((hours - h) * 60);
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h}h`;
    return `${m}m`;
  }

  const totalHours = weekOrders.reduce((sum, wo) => {
    const hrs = getWorkedHours(wo);
    return sum + (hrs ?? 0);
  }, 0);

  function escapeHtml(s: string): string {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function buildPdfHtml(): string {
    const rows = weekOrders
      .map((wo) => {
        const hrs = getWorkedHours(wo);
        const hrsStr = hrs !== null ? formatHours(hrs) : "—";
        return `
      <tr>
        <td>${wo.submittedAt ? formatDate(wo.submittedAt) : formatDate(wo.checklist.clockedInAt)}</td>
        <td>${wo.clientWoNumber}</td>
        <td>${wo.title}</td>
        <td>${wo.location}</td>
        <td>${hrsStr}</td>
        <td>${wo.nte}</td>
        <td>${wo.submitted ? (wo.syncStatus === "synced" ? "Submitted" : "Queued") : "In Progress"}</td>
      </tr>
    `;
      })
      .join("");

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 24px; color: #0f172a; }
    h1 { font-size: 18px; margin-bottom: 4px; }
    .meta { color: #64748b; font-size: 12px; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    tr:nth-child(even) { background: #f8fafc; }
    .footer { margin-top: 24px; font-size: 10px; color: #94a3b8; }
  </style>
</head>
<body>
  <h1>${escapeHtml(BRAND.fullTitle)} – Weekly Work Summary</h1>
  <p class="meta">Technician: ${techName} | Week: ${weekStr} | Total Hours: ${formatHours(totalHours)} | Generated: ${new Date().toLocaleString()}</p>
  <table>
    <thead>
      <tr>
        <th>Date</th>
        <th>WO #</th>
        <th>Title</th>
        <th>Location</th>
        <th>Hours</th>
        <th>NTE</th>
        <th>Status</th>
      </tr>
    </thead>
    <tbody>
      ${rows || "<tr><td colspan='7'>No work orders for this week</td></tr>"}
    </tbody>
  </table>
  <p class="footer">${escapeHtml(BRAND.footerTagline)} — This report is for proof and record-keeping purposes.</p>
</body>
</html>
    `.trim();
  }

  async function handleExportPdf() {
    if (Platform.OS === "web") {
      Alert.alert("Info", "PDF export is available on iOS and Android. On web, use Print (Ctrl+P) to save as PDF.");
      return;
    }
    setExporting(true);
    try {
      const html = buildPdfHtml();
      const { uri } = await Print.printToFileAsync({ html });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          dialogTitle: "Save Weekly Report",
        });
        toast.showToast("PDF ready to share", "success");
      } else {
        Alert.alert("Saved", `PDF saved to: ${uri}`);
        toast.showToast("PDF saved", "success");
      }
    } catch (e) {
      Alert.alert("Error", "Could not generate PDF.");
      toast.showToast("Could not generate PDF", "error");
    } finally {
      setExporting(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <LoadingSpinner size="large" />
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1 bg-slate-900"
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.container}>
        <Text style={styles.title}>Weekly Dashboard</Text>
        <Text style={styles.subtitle}>{techName}</Text>

        <View style={styles.weekNav}>
          <TouchableOpacity onPress={prevWeek} style={styles.weekBtn}>
            <Ionicons name="chevron-back" size={24} color="#94a3b8" />
          </TouchableOpacity>
          <Text style={styles.weekLabel}>{weekStr}</Text>
          <TouchableOpacity onPress={nextWeek} style={styles.weekBtn}>
            <Ionicons name="chevron-forward" size={24} color="#94a3b8" />
          </TouchableOpacity>
        </View>

        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Total Hours</Text>
          <Text style={styles.summaryValue}>{formatHours(totalHours)}</Text>
        </View>

        <TouchableOpacity
          onPress={handleExportPdf}
          disabled={exporting}
          style={[styles.exportBtn, exporting && styles.exportDisabled]}
        >
          {exporting ? (
            <LoadingSpinner size="small" />
          ) : (
            <Ionicons name="download" size={24} color="white" />
          )}
          <Text style={styles.exportText}>
            {exporting ? "Generating…" : "Download PDF"}
          </Text>
        </TouchableOpacity>

        <View style={styles.tableWrapper}>
          <View style={styles.tableHeader}>
            <Text style={[styles.cell, styles.headerCell, styles.colDate]}>
              Date
            </Text>
            <Text style={[styles.cell, styles.headerCell, styles.colWo]}>
              WO #
            </Text>
            <Text style={[styles.cell, styles.headerCell, styles.colTitle]}>
              Title
            </Text>
            <Text style={[styles.cell, styles.headerCell, styles.colLoc]}>
              Location
            </Text>
            <Text style={[styles.cell, styles.headerCell, styles.colHours]}>
              Hours
            </Text>
            <Text style={[styles.cell, styles.headerCell, styles.colNte]}>
              NTE
            </Text>
            <Text style={[styles.cell, styles.headerCell, styles.colStatus]}>
              Status
            </Text>
          </View>

          {weekOrders.length === 0 ? (
            <View style={styles.emptyRow}>
              <Text style={styles.emptyText}>No work orders this week</Text>
            </View>
          ) : (
            weekOrders.map((wo) => (
              <TouchableOpacity
                key={wo.id}
                style={styles.tableRow}
                onPress={() => router.push(`/work-order/${wo.id}`)}
                activeOpacity={0.7}
              >
                <Text style={[styles.cell, styles.colDate]} numberOfLines={1}>
                  {wo.submittedAt
                    ? formatDate(wo.submittedAt)
                    : formatDate(wo.checklist.clockedInAt)}
                </Text>
                <Text style={[styles.cell, styles.colWo]} numberOfLines={1}>
                  {wo.clientWoNumber}
                </Text>
                <Text style={[styles.cell, styles.colTitle]} numberOfLines={2}>
                  {wo.title}
                </Text>
                <Text style={[styles.cell, styles.colLoc]} numberOfLines={1}>
                  {wo.location}
                </Text>
                <Text style={[styles.cell, styles.colHours]}>
                  {getWorkedHours(wo) !== null
                    ? formatHours(getWorkedHours(wo)!)
                    : "—"}
                </Text>
                <Text style={[styles.cell, styles.colNte]} numberOfLines={1}>
                  {wo.nte}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    styles.colStatus,
                    wo.submitted
                      ? wo.syncStatus === "synced"
                        ? styles.statusSubmitted
                        : styles.statusQueued
                      : styles.statusProgress,
                  ]}
                >
                  {wo.submitted ? (wo.syncStatus === "synced" ? "Submitted" : "Queued for sync") : "In Progress"}
                </Text>
              </TouchableOpacity>
            ))
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#0f172a",
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: { fontSize: 15, color: "#94a3b8" },
  scrollContent: { paddingBottom: 40 },
  container: {
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#f8fafc",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#94a3b8",
    marginBottom: 20,
  },
  weekNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  weekBtn: {
    padding: 8,
  },
  weekLabel: {
    fontSize: 14,
    color: "#f8fafc",
    fontWeight: "600",
  },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#1e293b",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#334155",
  },
  summaryLabel: {
    fontSize: 14,
    color: "#94a3b8",
    fontWeight: "600",
  },
  summaryValue: {
    fontSize: 18,
    color: "#22c55e",
    fontWeight: "700",
  },
  exportBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#22c55e",
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 20,
    gap: 8,
  },
  exportDisabled: {
    opacity: 0.6,
  },
  exportText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
  tableWrapper: {
    borderWidth: 1,
    borderColor: "#334155",
    borderRadius: 12,
    overflow: "hidden",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#1e293b",
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
    paddingVertical: 12,
    paddingHorizontal: 8,
    backgroundColor: "#0f172a",
  },
  cell: {
    fontSize: 12,
    color: "#e2e8f0",
  },
  headerCell: {
    color: "#94a3b8",
    fontWeight: "600",
  },
  colDate: { width: "12%" },
  colWo: { width: "10%" },
  colTitle: { flex: 1, minWidth: 0 },
  colLoc: { width: "16%", minWidth: 0 },
  colHours: { width: "10%" },
  colNte: { width: "10%" },
  colStatus: { width: "12%" },
  emptyRow: {
    padding: 24,
    alignItems: "center",
  },
  emptyText: {
    color: "#64748b",
    fontSize: 14,
  },
  statusSubmitted: {
    color: "#22c55e",
  },
  statusQueued: {
    color: "#f59e0b",
  },
  statusProgress: {
    color: "#f59e0b",
  },
});
