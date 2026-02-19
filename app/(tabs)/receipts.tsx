import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
  Image,
  Switch,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Sharing from "expo-sharing";
import * as FileSystem from "expo-file-system";
import JSZip from "jszip";
import { getSettings, getWorkOrders } from "@/lib/storage";
import { getReceipts, updateReceipt } from "@/lib/receiptStorage";
import type { Receipt } from "@/types/receipt";
import { useToast } from "@/contexts/ToastContext";
import { groupReceiptsByWo, sumReceiptAmounts, parseNte } from "@/lib/receiptUtils";
import type { WorkOrder } from "@/types/workOrder";
import { EmptyState } from "@/components/EmptyState";

export default function ReceiptsScreen() {
  const toast = useToast();
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [technicianId, setTechnicianId] = useState("");
  const [adminShowAll, setAdminShowAll] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [zipping, setZipping] = useState(false);

  useEffect(() => {
    load();
  }, [adminShowAll]);

  async function load() {
    const [list, wos, settings] = await Promise.all([
      getReceipts(),
      getWorkOrders(),
      getSettings(),
    ]);
    setReceipts(list);
    setWorkOrders(wos);
    setTechnicianId(settings.technicianName || "Me");
  }

  const filtered = adminShowAll
    ? receipts
    : receipts.filter((r) => r.technicianId === technicianId);

  const nteByWo = new Map<string, number>();
  workOrders.forEach((wo) => {
    nteByWo.set(wo.id, parseNte(wo.nte));
    nteByWo.set(wo.clientWoNumber, parseNte(wo.nte));
  });
  const woBreakdown = groupReceiptsByWo(filtered);
  const totalAll = sumReceiptAmounts(filtered);

  async function toggleNteApproval(r: Receipt) {
    await updateReceipt(r.id, { nteApprovalNeeded: !r.nteApprovalNeeded });
    setReceipts((prev) => prev.map((x) => (x.id === r.id ? { ...x, nteApprovalNeeded: !x.nteApprovalNeeded } : x)));
  }

  function needsNteApproval(r: Receipt): boolean {
    const amt = parseFloat(String(r.amount).replace(/[$,\s]/g, ""));
    if (!Number.isFinite(amt)) return false;
    const nte = nteByWo.get(r.workOrderId) ?? nteByWo.get(r.clientWoNumber) ?? 0;
    return nte > 0 && amt > nte;
  }

  const sorted = [...filtered].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  function formatDate(iso: string) {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function receiptImageSource(r: Receipt): { uri: string } | null {
    if (r.imageUri) return { uri: r.imageUri };
    if (r.imageData) {
      const base64 = r.imageData.startsWith("data:") ? r.imageData : `data:image/jpeg;base64,${r.imageData}`;
      return { uri: base64 };
    }
    return null;
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const headers = ["WO#", "Date", "Tech", "Amount", "Vendor", "Category", "Photos", "Notes", "Status"];
      const rows = sorted.map((r) => [
        r.clientWoNumber,
        formatDate(r.date),
        r.technicianId,
        r.amount,
        r.vendorName ?? "",
        r.category ?? "",
        r.imageUri || r.imageData ? "Yes" : "No",
        (r.notes ?? "").replace(/\s+/g, " ").trim(),
        r.status,
      ]);
      const csv = [headers.join(","), ...rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
      if (Platform.OS === "web") {
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `receipts-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.showToast("CSV downloaded", "success");
      } else {
        const path = `${FileSystem.cacheDirectory}receipts-${Date.now()}.csv`;
        await FileSystem.writeAsStringAsync(path, csv, { encoding: FileSystem.EncodingType.UTF8 });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) await Sharing.shareAsync(path, { mimeType: "text/csv", dialogTitle: "Export Receipts CSV" });
        toast.showToast("CSV exported", "success");
      }
    } catch (e) {
      Alert.alert("Export failed", String(e));
      toast.showToast("Export failed", "error");
    }
    setExporting(false);
  }

  async function downloadAllZip() {
    setZipping(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < sorted.length; i++) {
        const r = sorted[i];
        let base64: string | null = null;
        if (r.imageData) {
          base64 = r.imageData.replace(/^data:image\/\w+;base64,/, "");
        } else if (r.imageUri && Platform.OS !== "web") {
          try {
            base64 = await FileSystem.readAsStringAsync(r.imageUri, { encoding: FileSystem.EncodingType.Base64 });
          } catch {
            base64 = null;
          }
        }
        if (base64) {
          zip.file(`receipt-${r.clientWoNumber}-${r.id.slice(-6)}.jpg`, base64, { base64: true });
        }
      }
      const blob = await zip.generateAsync({ type: "blob" });
      if (Platform.OS === "web") {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `receipts-all-${new Date().toISOString().slice(0, 10)}.zip`;
        a.click();
        URL.revokeObjectURL(url);
        toast.showToast("ZIP downloaded", "success");
      } else {
        const base64zip = await zip.generateAsync({ type: "base64" });
        const path = `${FileSystem.cacheDirectory}receipts-${Date.now()}.zip`;
        await FileSystem.writeAsStringAsync(path, base64zip, { encoding: FileSystem.EncodingType.Base64 });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) await Sharing.shareAsync(path, { mimeType: "application/zip", dialogTitle: "Receipts ZIP" });
        toast.showToast("ZIP exported", "success");
      }
    } catch (e) {
      Alert.alert("ZIP failed", String(e));
      toast.showToast("ZIP failed", "error");
    }
    setZipping(false);
  }

  return (
    <ScrollView
      className="flex-1 bg-slate-900"
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.container}>
        <Text style={styles.title}>Receipts</Text>
        <Text style={styles.subtitle}>
          {filtered.length} receipt{filtered.length !== 1 ? "s" : ""}
          {adminShowAll ? " (all technicians)" : " (yours)"}
        </Text>

        <View style={styles.adminRow}>
          <Text style={styles.adminLabel}>Show all (admin)</Text>
          <Switch
            value={adminShowAll}
            onValueChange={setAdminShowAll}
            trackColor={{ false: "#334155", true: "#22c55e" }}
            thumbColor="#fff"
          />
        </View>

        <TouchableOpacity
          onPress={exportCsv}
          disabled={exporting || sorted.length === 0}
          style={[styles.exportBtn, (exporting || sorted.length === 0) && styles.exportDisabled]}
        >
          <Ionicons name="document-text-outline" size={22} color="#fff" />
          <Text style={styles.exportText}>
            {exporting ? "Exporting…" : "Export to CSV"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={downloadAllZip}
          disabled={zipping || sorted.length === 0}
          style={[styles.exportBtn, styles.exportBtnSecondary, (zipping || sorted.length === 0) && styles.exportDisabled]}
        >
          <Ionicons name="archive-outline" size={22} color="#fff" />
          <Text style={styles.exportText}>
            {zipping ? "Creating ZIP…" : "Download All as ZIP"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/measure-dimensions")}
          style={[styles.exportBtn, styles.measureBtn]}
        >
          <Ionicons name="resize-outline" size={22} color="#fff" />
          <Text style={styles.exportText}>Measure Dimensions</Text>
        </TouchableOpacity>

        {sorted.length > 0 && (
          <View style={styles.breakdownCard}>
            <Text style={styles.breakdownTitle}>Total by WO#</Text>
            {Array.from(woBreakdown.entries()).map(([woKey, { receipts: recs, total }]) => {
              const woNum = recs[0]?.clientWoNumber ?? woKey;
              return (
                <View key={woKey} style={styles.breakdownRow}>
                  <Text style={styles.breakdownWo}>WO# {woNum}</Text>
                  <Text style={styles.breakdownTotal}>${total.toFixed(2)}</Text>
                </View>
              );
            })}
            <View style={styles.breakdownTotalRow}>
              <Text style={styles.breakdownTotalLabel}>Total</Text>
              <Text style={styles.breakdownGrandTotal}>${totalAll.toFixed(2)}</Text>
            </View>
          </View>
        )}

        <View style={styles.tableWrapper}>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerCell, styles.colWo]}>WO#</Text>
            <Text style={[styles.headerCell, styles.colDate]}>Date</Text>
            <Text style={[styles.headerCell, styles.colAmount]}>Amount</Text>
            <Text style={[styles.headerCell, styles.colVendor]}>Vendor</Text>
            <Text style={[styles.headerCell, styles.colCategory]}>Category</Text>
            <Text style={[styles.headerCell, styles.colPreview]}>Preview</Text>
            <Text style={[styles.headerCell, styles.colNte]}>NTE OK?</Text>
            <Text style={[styles.headerCell, styles.colStatus]}>Status</Text>
            {adminShowAll && (
              <Text style={[styles.headerCell, styles.colTech]}>Tech</Text>
            )}
          </View>
          {sorted.length === 0 ? (
            <EmptyState preset="receipts" style={styles.emptyRow} />
          ) : (
            sorted.map((r) => {
              const src = receiptImageSource(r);
              const showNte = needsNteApproval(r);
              return (
                <View key={r.id} style={styles.tableRow}>
                  <Text style={[styles.cell, styles.colWo]} numberOfLines={1}>
                    {r.clientWoNumber}
                  </Text>
                  <Text style={[styles.cell, styles.colDate]}>
                    {formatDate(r.date)}
                  </Text>
                  <Text style={[styles.cell, styles.colAmount]} numberOfLines={1}>
                    {r.amount}
                  </Text>
                  <Text style={[styles.cell, styles.colVendor]} numberOfLines={1}>
                    {r.vendorName ?? "—"}
                  </Text>
                  <Text style={[styles.cell, styles.colCategory]} numberOfLines={1}>
                    {r.category ?? "—"}
                  </Text>
                  <View style={[styles.cell, styles.colPreview]}>
                    {src ? (
                      <Image
                        source={src}
                        style={styles.previewImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.previewPlaceholder}>
                        <Ionicons name="receipt-outline" size={20} color="#64748b" />
                      </View>
                    )}
                  </View>
                  <View style={[styles.cell, styles.colNte]}>
                    {showNte ? (
                      <View style={styles.nteRow}>
                        <Text style={styles.nteLabel}>NTE</Text>
                        <Switch
                          value={r.nteApprovalNeeded === true}
                          onValueChange={() => toggleNteApproval(r)}
                          trackColor={{ false: "#334155", true: "#22c55e" }}
                          thumbColor="#fff"
                        />
                      </View>
                    ) : (
                      <Text style={styles.nteOk}>—</Text>
                    )}
                  </View>
                  <Text
                    style={[
                      styles.cell,
                      styles.colStatus,
                      r.status === "submitted" ? styles.statusSubmitted : styles.statusPending,
                    ]}
                  >
                    {r.status}
                  </Text>
                  {adminShowAll && (
                    <Text style={[styles.cell, styles.colTech]} numberOfLines={1}>
                      {r.technicianId}
                    </Text>
                  )}
                </View>
              );
            })
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: 40, flexGrow: 1, maxWidth: "100%" },
  container: { padding: 16 },
  title: {
    fontSize: 24,
    fontWeight: "700",
    color: "#f8fafc",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: "#94a3b8",
    marginBottom: 16,
  },
  adminRow: {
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
  adminLabel: {
    fontSize: 14,
    color: "#e2e8f0",
    fontWeight: "600",
  },
  exportBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#22c55e",
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 12,
    gap: 8,
  },
  exportBtnSecondary: {
    backgroundColor: "#3b82f6",
  },
  measureBtn: {
    backgroundColor: "#16a34a",
  },
  exportDisabled: { opacity: 0.6 },
  exportText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  breakdownCard: {
    backgroundColor: "#1e293b",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#334155",
  },
  breakdownTitle: { fontSize: 14, fontWeight: "700", color: "#94a3b8", marginBottom: 10 },
  breakdownRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  breakdownWo: { fontSize: 13, color: "#e2e8f0" },
  breakdownTotal: { fontSize: 13, fontWeight: "600", color: "#22c55e" },
  breakdownTotalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: "#334155" },
  breakdownTotalLabel: { fontSize: 14, fontWeight: "700", color: "#f8fafc" },
  breakdownGrandTotal: { fontSize: 16, fontWeight: "700", color: "#22c55e" },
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
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
    paddingVertical: 10,
    paddingHorizontal: 8,
    backgroundColor: "#0f172a",
  },
  cell: { fontSize: 11, color: "#e2e8f0" },
  headerCell: { color: "#94a3b8", fontWeight: "600", fontSize: 11 },
  colWo: { width: "10%" },
  colDate: { width: "12%" },
  colAmount: { width: "10%" },
  colVendor: { width: "14%", minWidth: 0 },
  colCategory: { width: "10%" },
  colPreview: { width: "14%", alignItems: "center" },
  colNte: { width: "12%", alignItems: "center" },
  colStatus: { width: "10%" },
  colTech: { width: "10%" },
  nteRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  nteLabel: { fontSize: 9, color: "#f59e0b" },
  nteOk: { fontSize: 11, color: "#64748b" },
  previewImg: { width: 44, height: 44, borderRadius: 8 },
  previewPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: "#1e293b",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyRow: { padding: 24, alignItems: "center" },
  emptyText: { color: "#64748b", fontSize: 14 },
  statusSubmitted: { color: "#22c55e" },
  statusPending: { color: "#f59e0b" },
});
