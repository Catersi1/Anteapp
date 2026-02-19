import { useEffect, useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Alert,
  Modal,
  TextInput,
  Image,
  Linking,
  useWindowDimensions,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import {
  getSettings,
  getWorkOrders,
  getReceipts,
  approveWorkOrder,
  rejectWorkOrder,
  upsertWorkOrder,
} from "@/lib/storage";
import { useToast } from "@/contexts/ToastContext";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { Skeleton } from "@/components/Skeleton";
import { EmptyState } from "@/components/EmptyState";
import {
  formatHours,
  getHoursByTechThisWeek,
  getHoursByTechThisMonth,
  getPayrollRowsForWeek,
  getCompletionsByDay,
  getTradesBreakdown,
} from "@/lib/adminUtils";
import { AdminKPICards, type KPIData } from "@/components/AdminKPICards";
import { AdminBarChart, AdminPieChart, AdminLineChart } from "@/components/AdminCharts";
import { resolvePhotoUri } from "@/lib/photoStorage";
import { generateAndStoreSummaryPdf, type PhotoDataUrl } from "@/lib/summaryPdf";
import { sumReceiptAmounts, getWeekKey } from "@/lib/receiptUtils";
import type { WorkOrder } from "@/types/workOrder";
import type { Receipt } from "@/types/receipt";

type StatusFilter = "all" | "open" | "pending" | "ready" | "rejected";
type AdminTab = "work-orders" | "hours" | "expenses";

function getClientVerificationUrl(woId: string): string {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `${window.location.origin}/customer-verification/${woId}`;
  }
  return `https://yourapp.com/customer-verification/${woId}`;
}

function ClientLinkRow({ woId }: { woId: string }) {
  const url = getClientVerificationUrl(woId);
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(url)}`;
  return (
    <View style={adminStyles.clientLinkRow}>
      <Text style={adminStyles.clientLinkLabel}>Client link (signature pad):</Text>
      <TouchableOpacity
        onPress={() => Platform.OS === "web" && navigator.clipboard?.writeText(url)}
        style={adminStyles.clientLinkCopy}
      >
        <Text style={adminStyles.clientLinkUrl} numberOfLines={1}>{url}</Text>
        <Ionicons name="copy-outline" size={16} color="#94a3b8" />
      </TouchableOpacity>
      {Platform.OS === "web" && (
        <Image source={{ uri: qrUrl }} style={adminStyles.qrImg} />
      )}
    </View>
  );
}

const adminStyles = StyleSheet.create({
  clientLinkRow: { marginTop: 8 },
  clientLinkLabel: { fontSize: 11, color: "#94a3b8", marginBottom: 4 },
  clientLinkCopy: { flexDirection: "row", alignItems: "center", gap: 6 },
  clientLinkUrl: { fontSize: 11, color: "#3b82f6", flex: 1 },
  qrImg: { width: 80, height: 80, marginTop: 6, borderRadius: 8 },
});

function SortableTh({
  label,
  colStyle,
  baseTh,
  sortKey,
  currentSort,
  dir,
  onPress,
}: {
  label: string;
  colStyle: object;
  baseTh: object;
  sortKey: string;
  currentSort: string;
  dir: "asc" | "desc";
  onPress: () => void;
}) {
  const active = currentSort === sortKey;
  return (
    <TouchableOpacity onPress={onPress} style={[baseTh, colStyle, sortableThStyles.sortableTh]}>
      <Text style={[baseTh, active && sortableThStyles.thTextActive]}>
        {label}{active ? (dir === "asc" ? " ↑" : " ↓") : ""}
      </Text>
    </TouchableOpacity>
  );
}

const sortableThStyles = StyleSheet.create({
  sortableTh: { flexDirection: "row", alignItems: "center" },
  thTextActive: { color: "#22c55e", fontWeight: "700" },
});

export default function AdminScreen() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>("work-orders");
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [receipts, setReceipts] = useState<Awaited<ReturnType<typeof getReceipts>>>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [tradeFilter, setTradeFilter] = useState<"all" | "lighting" | "other">("all");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const settings = await getSettings();
        const role = (settings as { role?: string }).role ?? (settings.isAdmin ? "admin" : "technician");
        if (role !== "admin") {
          router.replace("/(tabs)");
          return;
        }
        const [wo, rec] = await Promise.all([getWorkOrders(), getReceipts()]);
        setWorkOrders(wo);
        setReceipts(rec);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useFocusEffect(
    useCallback(() => {
      getWorkOrders().then(setWorkOrders);
      getReceipts().then(setReceipts);
    }, [])
  );

  const filtered = workOrders.filter((wo) => {
    if (statusFilter === "open" && wo.submitted) return false;
    if (statusFilter === "open" && !wo.submitted) return true;
    if (statusFilter === "pending" && (!wo.submitted || wo.approvalStatus !== "pending")) return false;
    if (statusFilter === "pending") return true;
    if (statusFilter === "rejected" && wo.approvalStatus !== "rejected") return false;
    if (statusFilter === "rejected") return true;
    if (statusFilter === "ready" && wo.approvalStatus !== "ready_for_customer") return false;
    if (statusFilter === "ready") return true;
    if (tradeFilter === "lighting" && !wo.involvesLighting) return false;
    if (tradeFilter === "other" && wo.involvesLighting) return false;
    return true;
  });

  const hoursByTechWeek = getHoursByTechThisWeek(workOrders);
  const maxHoursWeek = Math.max(1, ...hoursByTechWeek.map((x) => x.hours));
  const totalBilledWeek = hoursByTechWeek.reduce((s, x) => s + x.hours, 0);
  const payrollRows = getPayrollRowsForWeek(workOrders);

  const expensesByTech = new Map<string, number>();
  const expensesByClient = new Map<string, number>();
  const expensesByWeek = new Map<string, number>();
  receipts.forEach((r: Receipt) => {
    const amt = parseFloat(String(r.amount).replace(/[$,\s]/g, ""));
    if (!Number.isFinite(amt)) return;
    expensesByTech.set(r.technicianId, (expensesByTech.get(r.technicianId) ?? 0) + amt);
    const client = r.clientWoNumber || r.workOrderId || "—";
    expensesByClient.set(client, (expensesByClient.get(client) ?? 0) + amt);
    const week = getWeekKey(r.date);
    expensesByWeek.set(week, (expensesByWeek.get(week) ?? 0) + amt);
  });
  const expensesTechRows = Array.from(expensesByTech.entries()).sort((a, b) => b[1] - a[1]);
  const expensesClientRows = Array.from(expensesByClient.entries()).sort((a, b) => b[1] - a[1]);
  const expensesWeekRows = Array.from(expensesByWeek.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  const expensesTotal = sumReceiptAmounts(receipts);

  const [rejectModal, setRejectModal] = useState<{ id: string; title: string } | null>(null);
  const [rejectNotes, setRejectNotes] = useState("");
  const [approving, setApproving] = useState(false);
  const [sortBy, setSortBy] = useState<"wo" | "title" | "status" | "tech">("wo");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const openWOs = workOrders.filter((wo) => !wo.submitted).length;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayEnd = new Date();
  todayEnd.setHours(23, 59, 59, 999);
  const completedToday = workOrders.filter((wo) => {
    if (wo.completionStatus !== "completed_billed") return false;
    const t = wo.customerVerification?.signedAt ?? wo.submittedAt;
    if (!t) return false;
    const ts = new Date(t).getTime();
    return ts >= todayStart.getTime() && ts <= todayEnd.getTime();
  }).length;
  const totalHoursWeek = hoursByTechWeek.reduce((s, x) => s + x.hours, 0);
  const pendingReceiptsCount = receipts.filter((r: Receipt) => r.status === "pending").length;
  const kpiData: KPIData = {
    openWOs,
    completedToday,
    totalHours: totalHoursWeek,
    pendingReceipts: pendingReceiptsCount,
  };

  const tradesData = getTradesBreakdown(workOrders);
  const completionsData = getCompletionsByDay(workOrders, 7);

  const sortedFiltered = [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case "wo":
        cmp = (a.clientWoNumber || "").localeCompare(b.clientWoNumber || "");
        break;
      case "title":
        cmp = (a.title || "").localeCompare(b.title || "");
        break;
      case "status":
        cmp = statusOrder(a) - statusOrder(b);
        break;
      case "tech":
        cmp = (a.submittedBy || "").localeCompare(b.submittedBy || "");
        break;
      default:
        break;
    }
    return sortDir === "asc" ? cmp : -cmp;
  });
  function statusOrder(wo: WorkOrder): number {
    if (wo.completionStatus === "completed_billed") return 4;
    if (wo.approvalStatus === "ready_for_customer") return 3;
    if (wo.approvalStatus === "pending" && wo.submitted) return 2;
    if (wo.approvalStatus === "rejected") return 1;
    return 0;
  }

  function toggleSort(key: "wo" | "title" | "status" | "tech") {
    setSortBy(key);
    setSortDir((d) => (sortBy === key && d === "asc" ? "desc" : "asc"));
  }

  async function handleApprove(id: string) {
    const wo = workOrders.find((o) => o.id === id);
    if (!wo) return;
    setApproving(true);
    try {
      const before = wo.checklist?.beforePhotos ?? [];
      const after = wo.checklist?.afterPhotos ?? [];
      const photoDataUrls: PhotoDataUrl[] = [];
      for (const uri of before) {
        const dataUrl = await resolvePhotoUri(uri);
        photoDataUrls.push({ label: "Before", dataUrl });
      }
      for (const uri of after) {
        const dataUrl = await resolvePhotoUri(uri);
        photoDataUrls.push({ label: "After", dataUrl });
      }
      const settings = await getSettings();
      await generateAndStoreSummaryPdf(wo, photoDataUrls, settings.technicianName ?? undefined);
    } catch {
      // PDF optional
    }
    await approveWorkOrder(id);
    wo.approvalStatus = "ready_for_customer";
    wo.rejectionNotes = undefined;
    setWorkOrders([...workOrders]);
    toast.showToast("Approved → Ready for Client. PDF breakdown generated.", "success");
  } finally {
    setApproving(false);
  }

  async function handleReject(id: string, notes: string) {
    await rejectWorkOrder(id, notes);
    const wo = workOrders.find((o) => o.id === id);
    if (wo) {
      wo.approvalStatus = "rejected";
      wo.rejectionNotes = notes;
      setWorkOrders([...workOrders]);
      toast.showToast("Work order rejected", "info");
    }
    setRejectModal(null);
    setRejectNotes("");
  }

  function formatDate(iso?: string) {
    if (!iso) return "—";
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  async function exportReceiptsCsv() {
    const headers = ["WO#", "Date", "Tech", "Amount", "Vendor", "Category", "Photos", "Notes", "Status"];
    const rows = receipts.map((r) => [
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
    const csv = [headers.join(","), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
    if (Platform.OS === "web") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `receipts-admin-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.showToast("Receipts CSV downloaded", "success");
    } else {
      Alert.alert("Export", "CSV export on mobile: use Receipts tab Export.");
    }
  }

  function exportPayrollCsv() {
    const headers = ["Technician", "Date", "WO#", "Hours", "Overtime"];
    const rows = payrollRows.map((r) => [
      r.tech,
      r.date,
      r.clientWoNumber,
      r.hours.toFixed(2),
      r.isOvertime ? "Yes" : "No",
    ]);
    const csv = [headers.join(","), ...rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\n");
    if (Platform.OS === "web") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `payroll-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.showToast("Payroll CSV downloaded", "success");
    } else {
      Alert.alert("Export", "Payroll CSV export on mobile: use web or copy data from the table.");
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.skeletonGrid}>
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} width="100%" height={80} borderRadius={16} style={styles.skeletonCard} />
          ))}
        </View>
        <View style={styles.skeletonTable}>
          <Skeleton width="100%" height={40} style={{ marginBottom: 8 }} />
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} width="100%" height={32} style={{ marginBottom: 4 }} />
          ))}
        </View>
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    );
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setActiveTab("work-orders")}
          style={[styles.tab, activeTab === "work-orders" && styles.tabActive]}
        >
          <Ionicons name="list" size={20} color={activeTab === "work-orders" ? "#fff" : "#94a3b8"} />
          <Text style={[styles.tabText, activeTab === "work-orders" && styles.tabTextActive]}>Work Orders</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab("hours")}
          style={[styles.tab, activeTab === "hours" && styles.tabActive]}
        >
          <Ionicons name="time" size={20} color={activeTab === "hours" ? "#fff" : "#94a3b8"} />
          <Text style={[styles.tabText, activeTab === "hours" && styles.tabTextActive]}>Hours</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab("expenses")}
          style={[styles.tab, activeTab === "expenses" && styles.tabActive]}
        >
          <Ionicons name="wallet" size={20} color={activeTab === "expenses" ? "#fff" : "#94a3b8"} />
          <Text style={[styles.tabText, activeTab === "expenses" && styles.tabTextActive]}>Expenses</Text>
        </TouchableOpacity>
      </View>

    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.container, { maxWidth: "100%" }]}
      showsVerticalScrollIndicator={false}
    >
      <AdminKPICards data={kpiData} />

      {activeTab === "work-orders" && (
        <>
      {/* Charts: trades pie + weekly completions line */}
      <View style={[styles.chartsRow, isDesktop && styles.chartsRowGrid]}>
        <View style={isDesktop ? styles.chartCol : undefined}>
          <AdminPieChart data={tradesData} />
        </View>
        <View style={isDesktop ? styles.chartCol : undefined}>
          <AdminLineChart data={completionsData} />
        </View>
      </View>

      <Text style={styles.sectionTitle}>Work Orders</Text>
      <View style={styles.filterRow}>
        <View style={styles.chipRow}>
          {(["all", "open", "pending", "ready", "rejected"] as const).map((s) => (
            <TouchableOpacity
              key={s}
              onPress={() => setStatusFilter(s)}
              style={[styles.chip, statusFilter === s && styles.chipActive]}
            >
              <Text style={[styles.chipText, statusFilter === s && styles.chipTextActive]}>{s}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.chipRow}>
          {(["all", "lighting", "other"] as const).map((t) => (
            <TouchableOpacity
              key={t}
              onPress={() => setTradeFilter(t)}
              style={[styles.chip, tradeFilter === t && styles.chipActive]}
            >
              <Text style={[styles.chipText, tradeFilter === t && styles.chipTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity onPress={() => setViewMode(viewMode === "table" ? "cards" : "table")} style={styles.viewToggle}>
          <Ionicons name={viewMode === "table" ? "grid" : "list"} size={20} color="#94a3b8" />
          <Text style={styles.viewToggleText}>{viewMode === "table" ? "Cards" : "Table"}</Text>
        </TouchableOpacity>
      </View>

      {viewMode === "table" ? (
        <View style={styles.tableWrap}>
          <View style={styles.tableHeader}>
            <SortableTh label="WO#" colStyle={styles.colWo} baseTh={styles.th} sortKey="wo" currentSort={sortBy} dir={sortDir} onPress={() => toggleSort("wo")} />
            <SortableTh label="Title" colStyle={styles.colTitle} baseTh={styles.th} sortKey="title" currentSort={sortBy} dir={sortDir} onPress={() => toggleSort("title")} />
            <SortableTh label="Status" colStyle={styles.colStatus} baseTh={styles.th} sortKey="status" currentSort={sortBy} dir={sortDir} onPress={() => toggleSort("status")} />
            <SortableTh label="Tech" colStyle={styles.colTech} baseTh={styles.th} sortKey="tech" currentSort={sortBy} dir={sortDir} onPress={() => toggleSort("tech")} />
            <Text style={[styles.th, styles.colAction]}>Action</Text>
          </View>
          {sortedFiltered.length === 0 ? (
            <EmptyState preset="search" title="No work orders match" subtitle="Try changing the filter or status." style={styles.emptyState} />
          ) : sortedFiltered.map((wo) => (
            <TouchableOpacity
              key={wo.id}
              style={[styles.tableRow, selectedRowId === wo.id && styles.tableRowSelected]}
              onPress={() => setSelectedRowId(selectedRowId === wo.id ? null : wo.id)}
              activeOpacity={0.9}
            >
              <Text style={[styles.td, styles.colWo]} numberOfLines={1}>{wo.clientWoNumber}</Text>
              <Text style={[styles.td, styles.colTitle]} numberOfLines={2}>{wo.title}</Text>
              <Text style={[styles.td, styles.colStatus]}>
                {wo.approvalStatus === "ready_for_customer"
                  ? (wo.completionStatus === "completed_billed" ? "Completed & Billed" : "Ready for Client")
                  : wo.approvalStatus === "rejected"
                    ? "Rejected"
                    : wo.submitted
                      ? "Pending Office Review"
                      : "Open"}
              </Text>
              <Text style={[styles.td, styles.colTech]} numberOfLines={1}>{wo.submittedBy ?? "—"}</Text>
              <View style={styles.colAction}>
                {wo.submitted && wo.approvalStatus === "pending" && (
                  <>
                    <TouchableOpacity onPress={() => handleApprove(wo.id)} disabled={approving} style={styles.approveBtn}>
                      <Ionicons name="checkmark-circle" size={18} color="#fff" />
                      <Text style={styles.approveBtnText}>Approve</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setRejectModal({ id: wo.id, title: wo.title })} style={styles.rejectBtn}>
                      <Ionicons name="close-circle" size={18} color="#fff" />
                      <Text style={styles.rejectBtnText}>Reject</Text>
                    </TouchableOpacity>
                  </>
                )}
                {wo.approvalStatus === "ready_for_customer" && (
                  <>
                    {wo.completionStatus === "completed_billed" ? (
                      <Text style={styles.readyLabel}>Completed & Billed</Text>
                    ) : (
                      <>
                        <TouchableOpacity
                          onPress={() => router.push(`/customer-verification/${wo.id}`)}
                          style={styles.verifyBtn}
                        >
                          <Ionicons name="document-text" size={16} color="#fff" />
                          <Text style={styles.verifyBtnText}>Client View</Text>
                        </TouchableOpacity>
                        {Platform.OS === "web" && (
                          <TouchableOpacity
                            onPress={() => {
                              navigator.clipboard?.writeText(getClientVerificationUrl(wo.id));
                              toast.showToast("Client link copied", "success");
                            }}
                            style={styles.linkCopyBtn}
                          >
                            <Ionicons name="link" size={16} color="#94a3b8" />
                          </TouchableOpacity>
                        )}
                      </>
                    )}
                  </>
                )}
              </View>
            </TouchableOpacity>
          )))}
        </View>
      ) : (
        <View style={[styles.cardsWrap, isDesktop && styles.cardsWrapGrid]}>
          {sortedFiltered.length === 0 ? (
            <EmptyState preset="work-orders" style={styles.emptyState} />
          ) : sortedFiltered.map((wo) => (
            <View key={wo.id} style={styles.card}>
              <Text style={styles.cardTitle}>{wo.title}</Text>
              <Text style={styles.cardWo}>WO# {wo.clientWoNumber}</Text>
              <Text style={styles.cardStatus}>
                {wo.approvalStatus === "ready_for_customer"
                ? (wo.completionStatus === "completed_billed" ? "Completed & Billed" : "Ready for Client")
                : wo.approvalStatus === "rejected"
                  ? "Rejected"
                  : wo.submitted ? "Pending Office Review" : "Open"}
              </Text>
              {wo.submitted && wo.approvalStatus === "pending" && (
                <View style={styles.cardActions}>
                  <TouchableOpacity onPress={() => handleApprove(wo.id)} disabled={approving} style={styles.approveBtnCard}>
                    <Ionicons name="checkmark-circle" size={20} color="#fff" />
                    <Text style={styles.approveBtnText}>Approve</Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => setRejectModal({ id: wo.id, title: wo.title })} style={styles.rejectBtnCard}>
                    <Ionicons name="close-circle" size={20} color="#fff" />
                    <Text style={styles.rejectBtnText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              )}
              {wo.approvalStatus === "ready_for_customer" && wo.completionStatus !== "completed_billed" && (
                <View>
                  <TouchableOpacity
                    onPress={() => router.push(`/customer-verification/${wo.id}`)}
                    style={styles.verifyBtnCard}
                  >
                    <Ionicons name="document-text" size={20} color="#fff" />
                    <Text style={styles.approveBtnText}>Client Verification</Text>
                  </TouchableOpacity>
                  <ClientLinkRow woId={wo.id} />
                </View>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Receipts */}
      <Text style={styles.sectionTitle}>Receipts Overview</Text>
      <View style={styles.receiptsCard}>
        <Text style={styles.receiptsCount}>{receipts.length} receipt(s)</Text>
        <TouchableOpacity onPress={exportReceiptsCsv} style={styles.exportBtn}>
          <Ionicons name="document-text-outline" size={20} color="#fff" />
          <Text style={styles.exportBtnText}>Export to CSV</Text>
        </TouchableOpacity>
      </View>

      {/* Quick Add WO */}
      <Text style={styles.sectionTitle}>Quick Add Work Order</Text>
      <TouchableOpacity onPress={() => router.push("/add-work-order")} style={styles.addWoBtn}>
        <Ionicons name="add-circle" size={24} color="#22c55e" />
        <Text style={styles.addWoBtnText}>Add New Work Order</Text>
      </TouchableOpacity>

      {/* Reject modal */}
      <Modal visible={rejectModal !== null} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reject + Notes</Text>
            <Text style={styles.modalSubtitle}>{rejectModal?.title}</Text>
            <TextInput
              value={rejectNotes}
              onChangeText={setRejectNotes}
              placeholder="Reason for rejection (required)"
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={3}
              style={styles.modalInput}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={() => { setRejectModal(null); setRejectNotes(""); }} style={styles.modalCancel}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => rejectModal && handleReject(rejectModal.id, rejectNotes.trim() || "Rejected by office")}
                style={styles.modalReject}
              >
                <Text style={styles.modalRejectText}>Reject</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
        </>
      )}

      {activeTab === "hours" && (
        <>
      <Text style={styles.sectionTitle}>Hours (Clock In → Clock Out)</Text>
      <Text style={styles.sectionSubtitle}>Weekly totals from work orders. Overtime = &gt;8 hrs/day.</Text>

      <AdminBarChart data={hoursByTechWeek} maxHours={maxHoursWeek} />
      <View style={styles.totalRowWrap}>
        <Text style={styles.totalLabel}>Week total</Text>
        <Text style={styles.totalValue}>{formatHours(totalBilledWeek)}</Text>
      </View>

      <View style={styles.payrollExportRow}>
        <Text style={styles.sectionTitle}>Payroll (this week)</Text>
        <TouchableOpacity onPress={exportPayrollCsv} style={styles.exportBtn}>
          <Ionicons name="download-outline" size={20} color="#fff" />
          <Text style={styles.exportBtnText}>Export payroll CSV</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.payrollTable}>
        <View style={styles.tableHeader}>
          <Text style={[styles.th, styles.payrollColTech]}>Technician</Text>
          <Text style={[styles.th, styles.payrollColDate]}>Date</Text>
          <Text style={[styles.th, styles.payrollColWo]}>WO#</Text>
          <Text style={[styles.th, styles.payrollColHours]}>Hours</Text>
          <Text style={[styles.th, styles.payrollColOT]}>OT</Text>
        </View>
        {payrollRows.length === 0 ? (
          <View style={[styles.tableRow, { paddingVertical: 24 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.emptyPayroll}>No clock in/out data this week</Text>
            </View>
          </View>
        ) : (
          payrollRows.map((row, i) => (
            <View key={`${row.tech}-${row.date}-${row.clientWoNumber}-${i}`} style={styles.tableRow}>
              <Text style={[styles.td, styles.payrollColTech]} numberOfLines={1}>{row.tech}</Text>
              <Text style={[styles.td, styles.payrollColDate]}>{row.date}</Text>
              <Text style={[styles.td, styles.payrollColWo]} numberOfLines={1}>{row.clientWoNumber}</Text>
              <Text style={[styles.td, styles.payrollColHours]}>{row.hours.toFixed(2)}</Text>
              <Text style={[styles.td, styles.payrollColOT, row.isOvertime && styles.overtimeYes]}>{row.isOvertime ? "Yes" : "—"}</Text>
            </View>
          ))
        )}
      </View>
        </>
      )}

      {activeTab === "expenses" && (
        <>
          <Text style={styles.sectionTitle}>Expenses Overview</Text>
          <Text style={styles.sectionSubtitle}>Totals from receipts — per technician, per WO/client, per week.</Text>

          <View style={styles.expensesSummaryCard}>
            <Text style={styles.expensesTotalLabel}>Total expenses (all receipts)</Text>
            <Text style={styles.expensesTotalValue}>${expensesTotal.toFixed(2)}</Text>
          </View>

          <Text style={styles.expensesSubtitle}>Per technician</Text>
          <View style={styles.expensesTable}>
            <View style={styles.tableHeader}>
              <Text style={[styles.th, styles.expColName]}>Technician</Text>
              <Text style={[styles.th, styles.expColAmount]}>Total</Text>
            </View>
            {expensesTechRows.length === 0 ? (
              <View style={[styles.tableRow, { paddingVertical: 16 }]}>
                <Text style={styles.emptyPayroll}>No receipt data</Text>
              </View>
            ) : (
              expensesTechRows.map(([tech, amt]) => (
                <View key={tech} style={styles.tableRow}>
                  <Text style={[styles.td, styles.expColName]} numberOfLines={1}>{tech}</Text>
                  <Text style={[styles.td, styles.expColAmount]}>${amt.toFixed(2)}</Text>
                </View>
              ))
            )}
          </View>

          <Text style={styles.expensesSubtitle}>Per client (WO#)</Text>
          <View style={styles.expensesTable}>
            <View style={styles.tableHeader}>
              <Text style={[styles.th, styles.expColName]}>WO# / Client</Text>
              <Text style={[styles.th, styles.expColAmount]}>Total</Text>
            </View>
            {expensesClientRows.length === 0 ? (
              <View style={[styles.tableRow, { paddingVertical: 16 }]}>
                <Text style={styles.emptyPayroll}>No receipt data</Text>
              </View>
            ) : (
              expensesClientRows.map(([client, amt]) => (
                <View key={client} style={styles.tableRow}>
                  <Text style={[styles.td, styles.expColName]} numberOfLines={1}>{client}</Text>
                  <Text style={[styles.td, styles.expColAmount]}>${amt.toFixed(2)}</Text>
                </View>
              ))
            )}
          </View>

          <Text style={styles.expensesSubtitle}>Per week</Text>
          <View style={styles.expensesTable}>
            <View style={styles.tableHeader}>
              <Text style={[styles.th, styles.expColName]}>Week</Text>
              <Text style={[styles.th, styles.expColAmount]}>Total</Text>
            </View>
            {expensesWeekRows.length === 0 ? (
              <View style={[styles.tableRow, { paddingVertical: 16 }]}>
                <Text style={styles.emptyPayroll}>No receipt data</Text>
              </View>
            ) : (
              expensesWeekRows.map(([week, amt]) => (
                <View key={week} style={styles.tableRow}>
                  <Text style={[styles.td, styles.expColName]}>{week}</Text>
                  <Text style={[styles.td, styles.expColAmount]}>${amt.toFixed(2)}</Text>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: "#0f172a" },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#0f172a",
    padding: 16,
  },
  skeletonGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 24 },
  skeletonCard: { flex: 1, minWidth: 140 },
  skeletonTable: { width: "100%", maxWidth: "100%", marginBottom: 16 },
  loadingText: { fontSize: 15, color: "#94a3b8", textAlign: "center" },
  emptyState: { paddingVertical: 32, width: "100%" },
  tabBar: { flexDirection: "row", backgroundColor: "#0b122a", borderBottomWidth: 1, borderBottomColor: "#334155" },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 14 },
  tabActive: { backgroundColor: "rgba(34, 197, 94, 0.15)", borderBottomWidth: 3, borderBottomColor: "#22c55e" },
  tabText: { fontSize: 14, fontWeight: "600", color: "#94a3b8" },
  tabTextActive: { color: "#fff" },
  scroll: { flex: 1 },
  container: { padding: 16, paddingBottom: 48 },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#f8fafc",
    marginTop: 24,
    marginBottom: 12,
  },
  sectionSubtitle: { fontSize: 13, color: "#94a3b8", marginBottom: 12, marginTop: -4 },
  chartTitle: { fontSize: 14, fontWeight: "600", color: "#94a3b8", marginBottom: 10 },
  payrollExportRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  payrollTable: { borderWidth: 1, borderColor: "#334155", borderRadius: 12, overflow: "hidden", marginTop: 8 },
  payrollColTech: { width: "22%", minWidth: 0 },
  payrollColDate: { width: "18%" },
  payrollColWo: { width: "18%", minWidth: 0 },
  payrollColHours: { width: "14%" },
  payrollColOT: { width: "12%" },
  overtimeYes: { color: "#f59e0b", fontWeight: "600" },
  emptyPayroll: { fontSize: 13, color: "#94a3b8", paddingVertical: 16, paddingHorizontal: 8 },
  filterRow: { marginBottom: 12 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 8 },
  chip: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "#1e293b",
    borderWidth: 1,
    borderColor: "#334155",
  },
  chipActive: { backgroundColor: "#22c55e", borderColor: "#22c55e" },
  chipText: { fontSize: 13, color: "#94a3b8", fontWeight: "600" },
  chipTextActive: { color: "#fff" },
  viewToggle: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  viewToggleText: { fontSize: 13, color: "#94a3b8" },
  tableWrap: { borderWidth: 1, borderColor: "#334155", borderRadius: 12, overflow: "hidden" },
  tableHeader: { flexDirection: "row", backgroundColor: "#1e293b", paddingVertical: 10, paddingHorizontal: 8 },
  th: { fontSize: 12, fontWeight: "600", color: "#94a3b8" },
  tableRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: "#334155", backgroundColor: "#0f172a" },
  tableRowSelected: { backgroundColor: "rgba(34, 197, 94, 0.15)", borderLeftWidth: 3, borderLeftColor: "#22c55e" },
  td: { fontSize: 12, color: "#e2e8f0" },
  chartsRow: { gap: 12, marginBottom: 8 },
  chartsRowGrid: { flexDirection: "row", flexWrap: "wrap" },
  chartCol: { flex: 1, minWidth: 260 },
  cardsWrapGrid: { flexDirection: "row", flexWrap: "wrap" },
  totalRowWrap: { flexDirection: "row", justifyContent: "space-between", marginTop: 4, marginBottom: 16, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: "#1e293b", borderRadius: 12, borderWidth: 1, borderColor: "#334155" },
  colWo: { width: "14%" },
  colTitle: { flex: 1, minWidth: 0 },
  colStatus: { width: "18%" },
  colTech: { width: "14%" },
  colAction: { width: "22%", flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" },
  approveBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#22c55e", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 9999, minWidth: 90 },
  approveBtnText: { fontSize: 14, fontWeight: "600", color: "#fff" },
  rejectBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#dc2626", paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8 },
  rejectBtnText: { fontSize: 11, fontWeight: "600", color: "#fff" },
  readyLabel: { fontSize: 11, color: "#22c55e" },
  verifyBtn: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#3b82f6", paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8 },
  linkCopyBtn: { padding: 6 },
  verifyBtnText: { fontSize: 11, fontWeight: "600", color: "#fff" },
  verifyBtnCard: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#3b82f6", paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, alignSelf: "flex-start", marginTop: 4 },
  cardsWrap: { gap: 12 },
  card: {
    backgroundColor: "#1e293b",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#334155",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTitle: { fontSize: 16, fontWeight: "600", color: "#f8fafc", marginBottom: 4 },
  cardWo: { fontSize: 13, color: "#94a3b8", marginBottom: 4 },
  cardStatus: { fontSize: 12, color: "#e2e8f0", marginBottom: 8 },
  cardActions: { flexDirection: "row", gap: 8, marginTop: 8 },
  approveBtnCard: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#22c55e", paddingVertical: 10, paddingHorizontal: 16, borderRadius: 9999, minWidth: 120 },
  rejectBtnCard: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "#dc2626", paddingVertical: 10, paddingHorizontal: 16, borderRadius: 9999 },
  periodRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  periodBtn: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: 8, backgroundColor: "#1e293b", borderWidth: 1, borderColor: "#334155" },
  periodBtnActive: { backgroundColor: "#22c55e", borderColor: "#22c55e" },
  periodBtnText: { fontSize: 14, color: "#94a3b8", fontWeight: "600" },
  periodBtnTextActive: { color: "#fff" },
  chartCard: { backgroundColor: "#1e293b", borderRadius: 12, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: "#334155" },
  barChart: { gap: 10 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  barLabel: { width: 80, fontSize: 12, color: "#e2e8f0", fontWeight: "500" },
  barTrack: { flex: 1, height: 20, backgroundColor: "#334155", borderRadius: 4, overflow: "hidden" },
  barFill: { height: "100%", backgroundColor: "#22c55e", borderRadius: 4 },
  barValue: { width: 56, fontSize: 12, color: "#94a3b8", textAlign: "right" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#334155" },
  totalLabel: { fontSize: 14, fontWeight: "600", color: "#94a3b8" },
  totalValue: { fontSize: 18, fontWeight: "700", color: "#22c55e" },
  hoursTable: { borderWidth: 1, borderColor: "#334155", borderRadius: 12, overflow: "hidden", marginBottom: 12 },
  hoursColTech: { flex: 1 },
  hoursColHours: { width: 80 },
  hoursColCount: { width: 50 },
  receiptsCard: { backgroundColor: "#1e293b", borderRadius: 12, padding: 16, borderWidth: 1, borderColor: "#334155", flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  receiptsCount: { fontSize: 14, color: "#e2e8f0", fontWeight: "600" },
  exportBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#3b82f6", paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8 },
  exportBtnText: { fontSize: 14, fontWeight: "600", color: "#fff" },
  addWoBtn: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#1e293b", paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: "#334155" },
  addWoBtnText: { fontSize: 16, fontWeight: "600", color: "#22c55e" },
  expensesSummaryCard: { backgroundColor: "#1e293b", borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: "#334155" },
  expensesTotalLabel: { fontSize: 14, color: "#94a3b8", marginBottom: 4 },
  expensesTotalValue: { fontSize: 24, fontWeight: "700", color: "#22c55e" },
  expensesSubtitle: { fontSize: 14, fontWeight: "600", color: "#94a3b8", marginTop: 16, marginBottom: 8 },
  expensesTable: { borderWidth: 1, borderColor: "#334155", borderRadius: 12, overflow: "hidden", marginBottom: 8 },
  expColName: { flex: 1, minWidth: 0 },
  expColAmount: { width: 90, textAlign: "right" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 24 },
  modalCard: { backgroundColor: "#1e293b", borderRadius: 16, padding: 24, borderWidth: 1, borderColor: "#334155" },
  modalTitle: { fontSize: 18, fontWeight: "700", color: "#f8fafc", marginBottom: 4 },
  modalSubtitle: { fontSize: 13, color: "#94a3b8", marginBottom: 16 },
  modalInput: { backgroundColor: "#0f172a", borderWidth: 1, borderColor: "#334155", borderRadius: 10, padding: 12, color: "#f8fafc", minHeight: 80, marginBottom: 16 },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 12 },
  modalCancel: { paddingVertical: 10, paddingHorizontal: 16 },
  modalCancelText: { fontSize: 15, color: "#94a3b8" },
  modalReject: { backgroundColor: "#dc2626", paddingVertical: 10, paddingHorizontal: 20, borderRadius: 10 },
  modalRejectText: { fontSize: 15, fontWeight: "600", color: "#fff" },
});
