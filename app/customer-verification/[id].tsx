import { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Platform,
  Alert,
  Image,
  Modal,
  useWindowDimensions,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { getWorkOrder, upsertWorkOrder } from "@/lib/storage";
import { useToast } from "@/contexts/ToastContext";
import type { WorkOrder, CustomerVerificationLineItem } from "@/types/workOrder";
import { theme, primaryButtonStyle, primaryButtonTextStyle, secondaryButtonStyle, secondaryButtonTextStyle } from "@/lib/theme";
import { FieldInput } from "@/components/FieldInput";

const isWeb = Platform.OS === "web";

export default function CustomerVerificationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [workOrder, setWorkOrder] = useState<WorkOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [lineItems, setLineItems] = useState<CustomerVerificationLineItem[]>([
    { description: "Labor", amount: "" },
    { description: "Parts / Materials", amount: "" },
  ]);
  const [totalAmount, setTotalAmount] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [approveCheckbox, setApproveCheckbox] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [sendingPdf, setSendingPdf] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [signatureModalVisible, setSignatureModalVisible] = useState(false);
  const sigRef = useRef<{ getSignaturePad: () => { toDataURL: (type?: string) => string }; clear: () => void } | null>(null);
  const { width: winWidth, height: winHeight } = useWindowDimensions();

  useEffect(() => {
    load();
  }, [id]);

  async function load() {
    if (!id) return;
    const wo = await getWorkOrder(id);
    setWorkOrder(wo ?? null);
    if (wo?.customerVerification) {
      setLineItems(wo.customerVerification.lineItems.length ? wo.customerVerification.lineItems : lineItems);
      setTotalAmount(wo.customerVerification.totalAmount);
      setCustomerName(wo.customerVerification.customerName);
      setSignatureDataUrl(wo.customerVerification.signatureDataUrl ?? null);
    } else if (wo?.nte) {
      const nteNum = wo.nte.replace(/[^0-9.]/g, "");
      if (nteNum) setTotalAmount(wo.nte);
    }
    setLoading(false);
  }

  const canOpen = workOrder?.approvalStatus === "ready_for_customer" && !workOrder?.completionStatus;
  const isCompleted = workOrder?.completionStatus === "completed_billed";

  useEffect(() => {
    if (!loading && workOrder && !canOpen && !isCompleted) {
      router.replace("/admin");
    }
  }, [loading, workOrder, canOpen, isCompleted]);

  function addLineItem() {
    setLineItems([...lineItems, { description: "", amount: "" }]);
  }

  function removeLineItem(i: number) {
    if (lineItems.length <= 1) return;
    setLineItems(lineItems.filter((_, idx) => idx !== i));
  }

  function updateLineItem(i: number, field: "description" | "amount", value: string) {
    const next = [...lineItems];
    next[i] = { ...next[i], [field]: value };
    setLineItems(next);
  }

  const computedTotal = lineItems.reduce((sum, item) => {
    const n = parseFloat(String(item.amount).replace(/[^0-9.]/g, "")) || 0;
    return sum + n;
  }, 0);
  const displayTotal = totalAmount.trim() || (computedTotal > 0 ? `$${computedTotal.toFixed(2)}` : "");

  function getPayload() {
    const signedAt = new Date().toISOString();
    const total = totalAmount.trim() || (computedTotal > 0 ? `$${computedTotal.toFixed(2)}` : "");
    return {
      workOrder: workOrder!,
      lineItems,
      totalAmount: total,
      customerName: customerName.trim(),
      signatureDataUrl,
      signedAt,
    };
  }

  async function handleSendToCustomer() {
    if (!workOrder) return;
    if (!customerName.trim()) {
      Alert.alert("Missing", "Enter customer name.");
      return;
    }
    setSendingPdf(true);
    try {
      if (isWeb) {
        const { getVerificationPdfBlob } = await import("@/lib/verificationPdf.web");
        const blob = await getVerificationPdfBlob(getPayload());
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `verification-${workOrder.clientWoNumber}.pdf`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const { getVerificationPdfHtml } = await import("@/lib/verificationPdf.native");
        const html = getVerificationPdfHtml(getPayload());
        const { uri } = await Print.printToFileAsync({ html });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Send to Customer" });
      }
    } catch (e) {
      Alert.alert("Error", String(e));
    } finally {
      setSendingPdf(false);
    }
  }

  async function handleMarkSigned() {
    if (!workOrder) return;
    if (!customerName.trim()) {
      Alert.alert("Missing", "Enter customer name.");
      return;
    }
    if (!approveCheckbox) {
      Alert.alert("Approval", 'Customer must check "Approve Services".');
      return;
    }
    setSubmitting(true);
    try {
      const signedAt = new Date().toISOString();
      const total = totalAmount.trim() || (computedTotal > 0 ? `$${computedTotal.toFixed(2)}` : "");
      const updated: WorkOrder = {
        ...workOrder,
        completionStatus: "completed_billed",
        customerVerification: {
          lineItems,
          totalAmount: total,
          customerName: customerName.trim(),
          signatureDataUrl: signatureDataUrl ?? undefined,
          signedAt,
        },
      };
      await upsertWorkOrder(updated);
      setWorkOrder(updated);
      toast.showToast("Completed & Billed", "success");
      router.back();
    } catch (e) {
      Alert.alert("Error", String(e));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || !workOrder) {
    return (
      <View style={styles.centered}>
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    );
  }

  if (isCompleted) {
    return (
      <View style={styles.centered}>
        <Ionicons name="checkmark-circle" size={64} color="#22c55e" />
        <Text style={styles.completedTitle}>Completed & Billed</Text>
        <Text style={styles.completedSub}>This work order has been signed and closed.</Text>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>Back to Admin</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const beforePhotos = workOrder.checklist?.beforePhotos ?? [];
  const afterPhotos = workOrder.checklist?.afterPhotos ?? [];
  const allPhotos = [...beforePhotos, ...afterPhotos];

  const SignaturePadWeb = isWeb ? require("react-signature-canvas").default : null;

  const content = (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionTitle}>Services & Charges (editable by office)</Text>
      {lineItems.map((item, i) => (
        <View key={i} style={styles.lineRow}>
          <TextInput
            value={item.description}
            onChangeText={(v) => updateLineItem(i, "description", v)}
            placeholder="Description"
            placeholderTextColor="#64748b"
            style={[styles.input, styles.lineDesc]}
          />
          <TextInput
            value={item.amount}
            onChangeText={(v) => updateLineItem(i, "amount", v)}
            placeholder="Amount"
            placeholderTextColor="#64748b"
            keyboardType="decimal-pad"
            style={[styles.input, styles.lineAmount]}
          />
          <TouchableOpacity onPress={() => removeLineItem(i)} style={styles.removeLine}>
            <Ionicons name="trash-outline" size={18} color="#94a3b8" />
          </TouchableOpacity>
        </View>
      ))}
      <TouchableOpacity onPress={addLineItem} style={styles.addLine}>
        <Ionicons name="add-circle-outline" size={20} color="#22c55e" />
        <Text style={styles.addLineText}>Add line</Text>
      </TouchableOpacity>
      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>Total amount</Text>
        <TextInput
          value={totalAmount}
          onChangeText={setTotalAmount}
          placeholder={computedTotal > 0 ? `$${computedTotal.toFixed(2)}` : "Total"}
          placeholderTextColor="#64748b"
          style={styles.totalInput}
        />
      </View>

      <Text style={styles.sectionTitle}>Before / After Photos</Text>
      <View style={styles.photoGrid}>
        {allPhotos.slice(0, 12).map((uri, i) => (
          <View key={i} style={styles.photoCell}>
            <Image source={{ uri: uri?.startsWith("data:") ? uri : uri }} style={styles.photoImg} resizeMode="cover" />
          </View>
        ))}
      </View>

      <Text style={styles.sectionTitle}>Total</Text>
      <Text style={styles.totalDisplay}>{displayTotal || "—"}</Text>

      <Text style={styles.sectionTitle}>Signature</Text>
      {isWeb && SignaturePadWeb ? (
        <>
          <TouchableOpacity
            onPress={() => setSignatureModalVisible(true)}
            style={styles.signatureTrigger}
          >
            {signatureDataUrl ? (
              <Image source={{ uri: signatureDataUrl }} style={styles.signaturePreviewImg} resizeMode="contain" />
            ) : (
              <Text style={styles.signatureTriggerText}>Tap to sign</Text>
            )}
          </TouchableOpacity>
          <Modal
            visible={signatureModalVisible}
            animationType="slide"
            onRequestClose={() => setSignatureModalVisible(false)}
          >
            <View style={[styles.signatureModal, { minHeight: winHeight }]}>
              <View style={styles.signatureModalHeader}>
                <Text style={styles.signatureModalTitle}>Sign here</Text>
                <TouchableOpacity onPress={() => setSignatureModalVisible(false)} style={styles.signatureModalClose}>
                  <Text style={styles.signatureModalCloseText}>Done</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.signatureModalPad}>
                <SignaturePadWeb
                  ref={(ref: typeof sigRef.current) => {
                    sigRef.current = ref;
                  }}
                  canvasProps={{
                    width: Math.min(winWidth - 32, 600),
                    height: Math.min(winHeight - 220, 320),
                    className: "rounded-xl bg-slate-800",
                  }}
                  penColor="#e2e8f0"
                  onEnd={() => {
                    try {
                      const url = sigRef.current?.getSignaturePad?.().toDataURL("image/png");
                      if (url) setSignatureDataUrl(url);
                    } catch (_) {}
                  }}
                />
              </View>
              <View style={styles.signatureModalActions}>
                <TouchableOpacity
                  onPress={() => {
                    sigRef.current?.clear?.();
                    setSignatureDataUrl(null);
                  }}
                  style={[secondaryButtonStyle, styles.signatureActionBtn]}
                >
                  <Text style={secondaryButtonTextStyle}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setSignatureModalVisible(false)}
                  style={[primaryButtonStyle, styles.signatureActionBtn]}
                >
                  <Text style={primaryButtonTextStyle}>Confirm</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Modal>
        </>
      ) : (
        <View style={styles.signaturePlaceholder}>
          <Text style={styles.placeholderText}>Signature pad available on web. Use "Send to Customer" to generate PDF; sign on device if needed.</Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>Customer name</Text>
      <FieldInput
        label="Full name"
        value={customerName}
        onChangeText={setCustomerName}
        placeholder="Customer full name"
      />

      <TouchableOpacity
        onPress={() => setApproveCheckbox(!approveCheckbox)}
        style={styles.checkboxRow}
        activeOpacity={0.8}
      >
        <View style={[styles.checkbox, approveCheckbox && styles.checkboxChecked]}>
          {approveCheckbox && <Ionicons name="checkmark" size={18} color="#fff" />}
        </View>
        <Text style={styles.checkboxLabel}>Approve Services</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={handleSendToCustomer}
        disabled={sendingPdf || !customerName.trim()}
        style={[styles.primaryBtn, styles.sendBtn]}
      >
        <Ionicons name="document-text-outline" size={22} color="#fff" />
        <Text style={styles.primaryBtnText}>{sendingPdf ? "Generating…" : "Send to Customer (PDF)"}</Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={handleMarkSigned}
        disabled={submitting || !customerName.trim() || !approveCheckbox}
        style={[styles.primaryBtn, styles.completeBtn]}
      >
        <Ionicons name="checkmark-done" size={22} color="#fff" />
        <Text style={styles.primaryBtnText}>
          {submitting ? "Saving…" : "Mark as Signed → Completed & Billed"}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );

  return (
    <View style={styles.screen}>
      {isWeb && (
        <>
          <Text style={styles.pageTitle}>Customer Verification</Text>
          <Text style={styles.pageSubtitle}>WO# {workOrder.clientWoNumber} · {workOrder.title}</Text>
        </>
      )}
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#0f172a", padding: 24 },
  loadingText: { fontSize: 16, color: "#94a3b8" },
  completedTitle: { fontSize: 22, fontWeight: "700", color: "#22c55e", marginTop: 16 },
  completedSub: { fontSize: 14, color: "#94a3b8", marginTop: 8 },
  backBtn: { marginTop: 24, paddingVertical: 12, paddingHorizontal: 24, backgroundColor: "#1e293b", borderRadius: 12 },
  backBtnText: { fontSize: 16, fontWeight: "600", color: "#e2e8f0" },
  screen: { flex: 1, backgroundColor: "#0f172a" },
  pageTitle: { fontSize: 22, fontWeight: "700", color: "#f8fafc", paddingHorizontal: 16, paddingTop: 16 },
  pageSubtitle: { fontSize: 14, color: "#94a3b8", paddingHorizontal: 16, paddingBottom: 12 },
  scroll: { flex: 1 },
  container: { padding: 16, paddingBottom: 48 },
  sectionTitle: { fontSize: 16, fontWeight: "600", color: "#e2e8f0", marginTop: 20, marginBottom: 8 },
  lineRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  input: { backgroundColor: "#1e293b", borderWidth: 1, borderColor: "#334155", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: "#f8fafc" },
  lineDesc: { flex: 1, minWidth: 0 },
  lineAmount: { width: 100 },
  removeLine: { padding: 8 },
  addLine: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  addLineText: { fontSize: 14, color: "#22c55e", fontWeight: "500" },
  totalRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  totalLabel: { fontSize: 14, color: "#94a3b8" },
  totalInput: { backgroundColor: "#1e293b", borderWidth: 1, borderColor: "#334155", borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16, fontWeight: "600", color: "#22c55e", minWidth: 120 },
  totalDisplay: { fontSize: 20, fontWeight: "700", color: "#22c55e", marginBottom: 8 },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  photoCell: { width: "31%", aspectRatio: 1, backgroundColor: "#1e293b", borderRadius: 8, overflow: "hidden" },
  photoImg: { width: "100%", height: "100%" },
  signatureTrigger: { backgroundColor: "#1e293b", borderRadius: 12, borderWidth: 1.5, borderColor: "#334155", minHeight: 120, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  signaturePreviewImg: { width: "100%", height: 120, borderRadius: 12 },
  signatureTriggerText: { fontSize: 16, color: "#94a3b8", fontWeight: "500" },
  signatureModal: { flex: 1, backgroundColor: "#0f172a", paddingTop: 56, paddingHorizontal: 16, paddingBottom: 32 },
  signatureModalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  signatureModalTitle: { fontSize: 20, fontWeight: "700", color: "#f8fafc" },
  signatureModalClose: { paddingVertical: 8, paddingHorizontal: 12 },
  signatureModalCloseText: { fontSize: 16, color: "#94a3b8", fontWeight: "500" },
  signatureModalPad: { flex: 1, alignItems: "center", justifyContent: "center", marginBottom: 24 },
  signatureModalActions: { flexDirection: "row", gap: 12 },
  signatureActionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  signaturePlaceholder: { backgroundColor: "#1e293b", borderRadius: 12, padding: 16, minHeight: 100, justifyContent: "center" },
  placeholderText: { fontSize: 13, color: "#94a3b8" },
  inputFull: { backgroundColor: "#1e293b", borderWidth: 1.5, borderColor: "#334155", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 14, fontSize: 15, color: "#f8fafc", minHeight: 52 },
  checkboxRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16 },
  checkbox: { width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: "#64748b", alignItems: "center", justifyContent: "center" },
  checkboxChecked: { backgroundColor: "#22c55e", borderColor: "#22c55e" },
  checkboxLabel: { fontSize: 16, color: "#e2e8f0" },
  primaryBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 9999, marginTop: 16, minWidth: 140 },
  sendBtn: { backgroundColor: "#3b82f6" },
  completeBtn: { backgroundColor: "#22c55e" },
  primaryBtnText: { fontSize: 17, fontWeight: "600", color: "#fff" },
});
