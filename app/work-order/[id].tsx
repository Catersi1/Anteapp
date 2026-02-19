import { useEffect, useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Switch,
  StyleSheet,
  Linking,
  Alert,
  Image,
  Platform,
  Modal,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import * as Location from "expo-location";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { getWorkOrder, upsertWorkOrder, getSettings, submitWorkOrderLocally, type AppSettings } from "@/lib/storage";
import { addReceipt, getReceiptsByWorkOrder } from "@/lib/receiptStorage";
import { isChecklistComplete, getChecklistSubmitErrors } from "@/lib/checklistUtils";
import { storePhotoFromUri, resolvePhotoUri, deleteStoredPhoto, isStoredPhotoUri } from "@/lib/photoStorage";
import { generateAndStoreSummaryPdf, type PhotoDataUrl } from "@/lib/summaryPdf";
import type { WorkOrder, WorkOrderChecklist, PhotoCategory } from "@/types/workOrder";
import { PHOTO_CATEGORIES } from "@/types/workOrder";
import { getPriorityTier } from "@/lib/queueUtils";
import { getCountdownState, formatDeadline, formatDueDate, URGENT_BANNER_MESSAGE } from "@/lib/countdownUtils";
import type { Receipt } from "@/types/receipt";
import { RECEIPT_CATEGORIES, type ReceiptCategory } from "@/types/receipt";
import { ReportModal } from "@/components/ReportModal";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Skeleton } from "@/components/Skeleton";
import { LazyImage } from "@/components/LazyImage";
import { useToast } from "@/contexts/ToastContext";
import { useSync } from "@/contexts/SyncContext";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { theme, primaryButtonStyle, primaryButtonTextStyle } from "@/lib/theme";
import { getChecklistProgress } from "@/lib/checklistUtils";
import { MapPin, Car, Clock, Receipt, Ruler, Send } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const MIN_TOUCH_TARGET = 56;
const SECTION_PADDING = 24;

const QUICK_NOTES = [
  "Drive-thru light replaced",
  "All lights now working",
  "Return trip needed",
  "Part ordered",
  "Customer unavailable",
  "Bid required",
];

export default function WorkOrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCamera, setShowCamera] = useState<"before" | "after" | null>(null);
  const [showReport, setShowReport] = useState(false);
  const toast = useToast();
  const [orderReceipts, setOrderReceipts] = useState<Receipt[]>([]);
  const [receiptModal, setReceiptModal] = useState<{ imageUri?: string; imageData?: string } | null>(null);
  const [receiptAmount, setReceiptAmount] = useState("");
  const [receiptVendor, setReceiptVendor] = useState("");
  const [receiptCategory, setReceiptCategory] = useState<ReceiptCategory | "">("");
  const [receiptNotes, setReceiptNotes] = useState("");
  const [officeInstructionsExpanded, setOfficeInstructionsExpanded] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showOfficePreview, setShowOfficePreview] = useState(false);
  const [fullscreenPhoto, setFullscreenPhoto] = useState<string | null>(null);
  const [resolvedFullscreenUri, setResolvedFullscreenUri] = useState<string | null>(null);
  const [photoTagModal, setPhotoTagModal] = useState<{ uri: string; type: "before" | "after"; index: number } | null>(null);
  const [, setCountdownTick] = useState(0);
  const { isOnline } = useSync();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadOrder();
  }, [id]);

  useEffect(() => {
    if (id) loadReceipts();
  }, [id]);

  useEffect(() => {
    getSettings().then((s: AppSettings) => setIsAdmin(s.isAdmin ?? false));
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (id) getWorkOrder(id).then((wo) => wo != null && setOrder(wo));
    }, [id])
  );

  async function loadOrder() {
    if (!id) return;
    const wo = await getWorkOrder(id);
    setOrder(wo ?? null);
    setLoading(false);
  }

  async function loadReceipts() {
    if (!id) return;
    const list = await getReceiptsByWorkOrder(id);
    setOrderReceipts(list);
  }

  function updateChecklist(updates: Partial<WorkOrderChecklist>) {
    if (!order) return;
    setOrder({
      ...order,
      checklist: { ...order.checklist, ...updates },
    });
  }

  async function handleConfirmArrival() {
    if (!order) return;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Location is required to confirm arrival.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      updateChecklist({
        arrivedAt: new Date().toISOString(),
        arrivedCoords: {
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
        },
      });
      toast.showToast("Arrival confirmed", "success");
    } catch (e) {
      Alert.alert("Error", "Could not get location for arrival confirmation.");
    }
  }

  async function handleClockIn() {
    if (!order) return;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Location is required for clock-in.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      updateChecklist({
        clockedIn: true,
        clockedInAt: new Date().toISOString(),
        clockedInCoords: {
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
        },
      });
      toast.showToast("Clocked in", "success");
    } catch (e) {
      Alert.alert("Error", "Could not get location for clock-in.");
    }
  }

  async function handleClockOut() {
    if (!order) return;
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Location is required for clock-out.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      updateChecklist({
        clockedOut: true,
        clockedOutAt: new Date().toISOString(),
        clockedOutCoords: {
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
        },
      });
      toast.showToast("Clocked out", "success");
    } catch (e) {
      Alert.alert("Error", "Could not get location for clock-out.");
    }
  }

  async function handleTakePhoto(type: "before" | "after") {
    try {
      if (type === "before" && order!.checklist.beforePhotos.length >= 10) return;
      if (type === "after" && order!.checklist.afterPhotos.length >= 10) return;
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Camera access is required.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const uri = result.assets[0].uri;
      let storedUri = uri;
      if (Platform.OS === "web") {
        try {
          const kind = type;
          const index = type === "before" ? order!.checklist.beforePhotos.length : order!.checklist.afterPhotos.length;
          storedUri = await storePhotoFromUri(order!.id, kind, index, uri);
        } catch {
          // fallback to blob URI
        }
      }
      if (type === "before") {
        updateChecklist({
          beforePhotos: [...order!.checklist.beforePhotos, storedUri],
        });
      } else {
        updateChecklist({
          afterPhotos: [...order!.checklist.afterPhotos, storedUri],
        });
      }
      toast.showToast("Photos saved — helping make communities shine with clear evidence!", "success");
    } catch (e) {
      Alert.alert("Error", "Could not take photo.");
    }
    setShowCamera(null);
  }

  async function handlePickPhoto(type: "before" | "after") {
    try {
      if (type === "before" && order!.checklist.beforePhotos.length >= 10) return;
      if (type === "after" && order!.checklist.afterPhotos.length >= 10) return;
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Photo library access is required.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.[0]?.uri) return;
      const uri = result.assets[0].uri;
      let storedUri = uri;
      if (Platform.OS === "web") {
        try {
          const kind = type;
          const index = type === "before" ? order!.checklist.beforePhotos.length : order!.checklist.afterPhotos.length;
          storedUri = await storePhotoFromUri(order!.id, kind, index, uri);
        } catch {
          // fallback
        }
      }
      if (type === "before") {
        updateChecklist({
          beforePhotos: [...order!.checklist.beforePhotos, storedUri],
        });
      } else {
        updateChecklist({
          afterPhotos: [...order!.checklist.afterPhotos, storedUri],
        });
      }
      toast.showToast("Photos saved — helping make communities shine with clear evidence!", "success");
    } catch (e) {
      Alert.alert("Error", "Could not select photo.");
    }
    setShowCamera(null);
  }

  function removePhoto(type: "before" | "after", index: number) {
    if (type === "before") {
      const arr = [...order!.checklist.beforePhotos];
      const removedUri = arr[index];
      arr.splice(index, 1);
      updateChecklist({ beforePhotos: arr });
      if (removedUri && order!.checklist.photoTags?.length) {
        const tags = order!.checklist.photoTags.filter((t) => t.uri !== removedUri);
        updateChecklist({ photoTags: tags.length ? tags : undefined });
      }
      if (removedUri && Platform.OS === "web" && isStoredPhotoUri(removedUri)) {
        deleteStoredPhoto(removedUri).catch(() => {});
      }
    } else {
      const arr = [...order!.checklist.afterPhotos];
      const removedUri = arr[index];
      arr.splice(index, 1);
      updateChecklist({ afterPhotos: arr });
      if (removedUri && order!.checklist.photoTags?.length) {
        const tags = order!.checklist.photoTags.filter((t) => t.uri !== removedUri);
        updateChecklist({ photoTags: tags.length ? tags : undefined });
      }
      if (removedUri && Platform.OS === "web" && isStoredPhotoUri(removedUri)) {
        deleteStoredPhoto(removedUri).catch(() => {});
      }
    }
  }

  function getPhotoTag(uri: string): PhotoCategory | undefined {
    const tag = order?.checklist.photoTags?.find((t) => t.uri === uri);
    return tag?.category as PhotoCategory | undefined;
  }

  function setPhotoTag(uri: string, category: PhotoCategory, receiptId?: string) {
    if (!order) return;
    const existing = order.checklist.photoTags ?? [];
    const without = existing.filter((t) => t.uri !== uri);
    const next = [...without, { uri, category, receiptId }];
    updateChecklist({ photoTags: next.length ? next : undefined });
  }

  function clearPhotoTag(uri: string) {
    if (!order) return;
    const existing = order.checklist.photoTags ?? [];
    const next = existing.filter((t) => t.uri !== uri);
    updateChecklist({ photoTags: next.length ? next : undefined });
  }

  function getStoreAddress(wo: WorkOrder): string {
    return (wo.address && wo.address.trim()) ? wo.address.trim() : wo.location;
  }

  async function uriToBase64(uri: string): Promise<string> {
    if (Platform.OS !== "web") return "";
    try {
      const res = await fetch(uri);
      const blob = await res.blob();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const data = reader.result as string;
          resolve(data.includes(",") ? data.split(",")[1]! : data);
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch {
      return "";
    }
  }

  async function handleReceiptFromCamera() {
    if (!order) return;
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Camera access is required.");
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        allowsMultipleSelection: true,
      });
      if (result.canceled || !result.assets?.length) return;
      for (const asset of result.assets) {
        if (!asset.uri) continue;
        const imageData = Platform.OS === "web" ? await uriToBase64(asset.uri) : undefined;
        const imageUri = Platform.OS !== "web" ? asset.uri : undefined;
        setReceiptModal(imageData ? { imageData } : imageUri ? { imageUri } : null);
        setReceiptAmount("");
        setReceiptVendor("");
        setReceiptCategory("");
        setReceiptNotes("");
        return;
      }
    } catch (e) {
      Alert.alert("Error", "Could not take photo.");
    }
  }

  async function handleReceiptFromLibrary() {
    if (!order) return;
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Photo library access is required.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsMultipleSelection: true,
        quality: 0.8,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      if (!asset?.uri) return;
      const imageData = Platform.OS === "web" ? await uriToBase64(asset.uri) : undefined;
      const imageUri = Platform.OS !== "web" ? asset.uri : undefined;
      setReceiptModal(imageData ? { imageData } : imageUri ? { imageUri } : null);
      setReceiptAmount("");
      setReceiptVendor("");
      setReceiptCategory("");
      setReceiptNotes("");
    } catch (e) {
      Alert.alert("Error", "Could not select photo.");
    }
  }

  async function saveReceiptFromModal() {
    if (!order || !receiptModal) return;
    const amount = receiptAmount.trim() || "0";
    const settings = await getSettings();
    const techId = settings.technicianName || "Me";
    await addReceipt({
      workOrderId: order.id,
      clientWoNumber: order.clientWoNumber,
      date: new Date().toISOString().slice(0, 10),
      amount,
      vendorName: receiptVendor.trim() || undefined,
      category: receiptCategory || undefined,
      notes: receiptNotes.trim() || undefined,
      imageUri: receiptModal.imageUri,
      imageData: receiptModal.imageData,
      status: "pending",
      technicianId: techId,
    });
    setReceiptModal(null);
    setReceiptAmount("");
    setReceiptVendor("");
    setReceiptCategory("");
    setReceiptNotes("");
    loadReceipts();
    toast.showToast("Receipt saved", "success");
  }

  function openGoogleMapsDirections() {
    if (!order) return;
    const address = getStoreAddress(order);
    if (!address) {
      Alert.alert("No address", "This work order has no address set.");
      return;
    }
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}&travelmode=driving`;
    toast.showToast("Opening Google Maps…", "info");
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(url, "_blank");
    } else {
      Linking.openURL(url);
    }
  }

  function handleEMSConfirm() {
    updateChecklist({
      emsConfirmed: true,
      emsConfirmedAt: new Date().toISOString(),
    });
  }

  /** Persist to local storage on every change — offline-first, no data loss. Submit queues for sync. */
  async function saveOrder() {
    if (!order) return;
    await upsertWorkOrder(order);
  }

  useEffect(() => {
    if (order) saveOrder();
  }, [order]);

  useEffect(() => {
    const t = setInterval(() => setCountdownTick((n) => n + 1), 60 * 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!fullscreenPhoto) {
      setResolvedFullscreenUri(null);
      return;
    }
    let cancelled = false;
    resolvePhotoUri(fullscreenPhoto).then((resolved) => {
      if (!cancelled) setResolvedFullscreenUri(resolved);
    });
    return () => { cancelled = true; };
  }, [fullscreenPhoto]);

  function handleSubmit() {
    if (!order) return;
    const errs = getChecklistSubmitErrors(order.checklist, order.involvesLighting);
    if (errs.length > 0) {
      Alert.alert("Complete required steps", errs.join("\n\n"));
      return;
    }
    setShowReport(true);
  }

  async function onReportComplete(markedCompleted: boolean) {
    setShowReport(false);
    if (order && markedCompleted) {
      const updated = {
        ...order,
        submitted: true,
        submittedAt: new Date().toISOString(),
        syncStatus: "pending" as const,
      };
      const before = updated.checklist.beforePhotos ?? [];
      const after = updated.checklist.afterPhotos ?? [];
      const photoDataUrls: PhotoDataUrl[] = [];
      try {
        for (const uri of before) {
          const dataUrl = await resolvePhotoUri(uri);
          photoDataUrls.push({ label: "Before", dataUrl });
        }
        for (const uri of after) {
          const dataUrl = await resolvePhotoUri(uri);
          photoDataUrls.push({ label: "After", dataUrl });
        }
        const settings = await getSettings();
        await generateAndStoreSummaryPdf(updated, photoDataUrls, settings.technicianName ?? undefined);
      } catch {
        // PDF generation optional; still submit
      }
      setOrder(updated);
      await submitWorkOrderLocally(updated);
      toast.showToast("Submitted. Saved locally and queued for sync.", "success");
      router.back();
    }
  }

  if (loading || !order) {
    return (
      <View style={styles.loadingContainer}>
        <Skeleton width="100%" height={120} borderRadius={12} style={{ marginBottom: 16 }} />
        <Skeleton width="100%" height={56} style={{ marginBottom: 8 }} />
        <Skeleton width="80%" height={56} style={{ marginBottom: 24 }} />
        <LoadingSpinner size="large" />
        <Text style={styles.loadingText}>Loading work order…</Text>
      </View>
    );
  }

  if (showCamera) {
    const cameraContent = (
      <View style={styles.cameraFullScreen}>
        <Text style={styles.cameraFullScreenTitle}>
          Add {showCamera === "before" ? "Before" : "After"} Photo
        </Text>
        <Text style={styles.cameraFullScreenSubtitle}>Photo evidence • MCS360 standards</Text>
        <TouchableOpacity
          onPress={() => handleTakePhoto(showCamera)}
          style={[styles.bigButton, styles.cameraPrimaryBtn]}
        >
          <Text style={styles.cameraPrimaryBtnText}>Take Photo</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => handlePickPhoto(showCamera)}
          style={[styles.bigButton, styles.cameraSecondaryBtn]}
        >
          <Text style={styles.cameraSecondaryBtnText}>Choose from Library</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setShowCamera(null)} style={styles.cameraCancelBtn}>
          <Text style={styles.cameraCancelBtnText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
    return (
      <Modal visible animationType="slide" statusBarTranslucent>
        <View style={styles.cameraModalRoot}>{cameraContent}</View>
      </Modal>
    );
  }

  const checklist = order.checklist;
  const canSubmit = isChecklistComplete(checklist, order.involvesLighting);
  const submitErrors = getChecklistSubmitErrors(checklist, order.involvesLighting);
  const repairCompleteUndefined = checklist.repairComplete === undefined;
  const repairCompleteNo = checklist.repairComplete === false;
  const hasMinPhotos = checklist.beforePhotos.length >= 1 && checklist.afterPhotos.length >= 1;
  const hasMinNotes = checklist.notes.trim().length > 0;
  const canSetWorkDoneYes = hasMinPhotos && hasMinNotes;
  const countdown = getCountdownState(order.dueDate);
  const tier = getPriorityTier(order.priority);
  const showUrgentBanner = !order.submitted && countdown.urgent;
  const completionPercent = getChecklistProgress(checklist, order.involvesLighting);
  const storeAddress = getStoreAddress(order);

  return (
    <View style={styles.screen}>
      {/* Offline banner */}
      {!isOnline && (
        <View style={styles.offlineBanner}>
          <Ionicons name="cloud-offline" size={20} color="#fff" />
          <Text style={styles.offlineBannerText}>Offline — changes saved locally</Text>
        </View>
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 120 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
      <View style={styles.content}>
        {/* Progress bar */}
        <View style={styles.progressSection}>
          <View style={styles.progressBarBg}>
            <View style={[styles.progressBarFill, { width: `${completionPercent}%` }]} />
          </View>
          <Text style={styles.progressLabel}>{completionPercent}% complete</Text>
        </View>

        {showUrgentBanner && (
          <View style={styles.urgentBanner}>
            <Ionicons name="warning" size={20} color="#fff" />
            <Text style={styles.urgentBannerText}>{URGENT_BANNER_MESSAGE}</Text>
          </View>
        )}

        {order.approvalStatus === "rejected" && order.rejectionNotes && (
          <View style={styles.rejectedBanner}>
            <Ionicons name="close-circle" size={20} color="#fff" />
            <View style={{ flex: 1 }}>
              <Text style={styles.rejectedBannerTitle}>Rejected by office</Text>
              <Text style={styles.rejectedBannerNotes}>{order.rejectionNotes}</Text>
            </View>
          </View>
        )}

        {/* Hero: Store address + map thumbnail + Start Travel */}
        <View style={styles.hero}>
          <Text style={styles.heroAddress} numberOfLines={3}>{storeAddress || "No address"}</Text>
          <TouchableOpacity
            onPress={openGoogleMapsDirections}
            style={styles.mapThumb}
            activeOpacity={0.9}
          >
            <MapPin size={32} color={theme.mutedForeground} />
            <Text style={styles.mapThumbText}>Tap for directions</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={openGoogleMapsDirections}
            style={[primaryButtonStyle, styles.startTravelBtn]}
            activeOpacity={0.9}
          >
            <Car size={24} color="#fff" strokeWidth={2.5} />
            <Text style={[primaryButtonTextStyle, styles.startTravelBtnText]}>Start Travel</Text>
          </TouchableOpacity>
        </View>

        {order.dueDate && (
          <View style={[styles.deadlineCard, { borderLeftColor: tier.bgColor }]}>
            <Text style={styles.deadlineTitle}>{tier.label}</Text>
            <Text style={[styles.deadlineCountdown, countdown.urgent && styles.deadlineCountdownUrgent, countdown.isOverdue && styles.deadlineCountdownOverdue]}>
              {countdown.isOverdue ? "Overdue" : countdown.text}
            </Text>
            <Text style={[styles.deadlineSubtext, (countdown.urgent || countdown.isOverdue) && styles.deadlineUrgent]}>
              Arrive by: {formatDueDate(order.dueDate)}
            </Text>
          </View>
        )}

        <View style={styles.divider} />

        {/* Upload Receipt */}
        <Section title="Upload Receipt">
          {orderReceipts.length > 0 && (
            <View className="mb-3 rounded-xl bg-slate-800 border border-slate-600 overflow-hidden">
              {orderReceipts.map((r) => (
                <View key={r.id} className="flex-row items-center p-3 border-b border-slate-600 last:border-b-0">
                  <View className="w-12 h-12 rounded-lg bg-slate-700 overflow-hidden mr-3">
                    {r.imageUri ? (
                      <Image source={{ uri: r.imageUri }} style={{ width: 48, height: 48 }} resizeMode="cover" />
                    ) : r.imageData ? (
                      <Image source={{ uri: r.imageData.startsWith("data:") ? r.imageData : `data:image/jpeg;base64,${r.imageData}` }} style={{ width: 48, height: 48 }} resizeMode="cover" />
                    ) : null}
                  </View>
                  <View className="flex-1">
                    <Text className="text-white font-medium">{r.amount}</Text>
                    <Text className="text-slate-400 text-xs">{new Date(r.date).toLocaleDateString()}</Text>
                  </View>
                  <Text className="text-slate-500 text-xs">{r.status}</Text>
                </View>
              ))}
            </View>
          )}
          <View className="flex-row gap-3">
            <TouchableOpacity
              onPress={handleReceiptFromCamera}
              style={styles.bigButton}
              className="flex-1 bg-slate-600 rounded-2xl py-4"
            >
              <Ionicons name="camera" size={24} color="#e2e8f0" />
              <Text className="text-slate-200 font-semibold mt-1">Camera</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleReceiptFromLibrary}
              style={styles.bigButton}
              className="flex-1 bg-slate-600 rounded-2xl py-4"
            >
              <Ionicons name="document-attach" size={24} color="#e2e8f0" />
              <Text className="text-slate-200 font-semibold mt-1">Choose File</Text>
            </TouchableOpacity>
          </View>
        </Section>

        {/* Office Instructions — yellow highlight */}
        <View style={styles.sectionBlock}>
          <TouchableOpacity
            onPress={() => setOfficeInstructionsExpanded((e) => !e)}
            style={styles.sectionHeaderTouch}
          >
            <Text style={styles.sectionTitle}>Office Instructions</Text>
            <Ionicons
              name={officeInstructionsExpanded ? "chevron-up" : "chevron-down"}
              size={24}
              color={theme.mutedForeground}
            />
          </TouchableOpacity>
          {officeInstructionsExpanded && (
            <View style={styles.officeInstructionsBox}>
              {isAdmin ? (
                <>
                  <TextInput
                    value={order.officeInstructions ?? ""}
                    onChangeText={(t) =>
                      setOrder((o) => (o ? { ...o, officeInstructions: t } : o))
                    }
                    placeholder="Instructions for the technician..."
                    placeholderTextColor="#64748b"
                    multiline
                    numberOfLines={6}
                    style={styles.officeInput}
                  />
                  <TouchableOpacity
                    onPress={() => setShowOfficePreview((p) => !p)}
                    style={styles.previewToggle}
                  >
                    <Ionicons name={showOfficePreview ? "eye-off" : "eye"} size={18} color={theme.mutedForeground} />
                    <Text style={styles.previewToggleText}>
                      {showOfficePreview ? "Hide preview" : "Preview (as technician sees)"}
                    </Text>
                  </TouchableOpacity>
                  {showOfficePreview && (
                    <View style={[styles.officeInstructionsReadOnly, styles.officeBox]}>
                      <Text style={styles.officeBoxText} selectable>
                        {order.officeInstructions?.trim() ? order.officeInstructions : "No content yet."}
                      </Text>
                    </View>
                  )}
                </>
              ) : (
                <View style={[styles.officeInstructionsReadOnly, styles.officeBox]}>
                  <Text style={styles.officeBoxText} selectable>
                    {order.officeInstructions?.trim()
                      ? order.officeInstructions
                      : "No office instructions for this work order."}
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        <View style={styles.divider} />

        {/* Description */}
        <Section title="Description">
          <Text style={styles.bodyText}>{order.description || "No description."}</Text>
        </Section>

        {/* Confirm Arrival */}
        <Section title="1. Confirm Arrival">
          {checklist.arrivedAt ? (
            <View className="bg-blue-500/20 rounded-xl p-4 border border-blue-500/50">
              <Text className="text-blue-400 font-semibold mb-1">✓ Arrival Confirmed</Text>
              <Text className="text-slate-300 text-sm">
                {new Date(checklist.arrivedAt).toLocaleString()}
              </Text>
              {checklist.arrivedCoords && (
                <Text className="text-slate-400 text-xs mt-1">
                  GPS: {checklist.arrivedCoords.lat.toFixed(5)},{" "}
                  {checklist.arrivedCoords.lng.toFixed(5)}
                </Text>
              )}
            </View>
          ) : (
            <TouchableOpacity
              onPress={handleConfirmArrival}
              style={styles.bigButton}
              className="bg-blue-500 rounded-2xl py-5"
            >
              <Ionicons name="location" size={28} color="white" />
              <Text className="text-white text-xl font-bold mt-2">
                GPS CONFIRM ARRIVAL
              </Text>
            </TouchableOpacity>
          )}
        </Section>

        {/* Clock In */}
        <Section title="2. Clock In">
          {checklist.clockedIn ? (
            <View className="bg-emerald-500/20 rounded-xl p-4 border border-emerald-500/50">
              <Text className="text-emerald-400 font-semibold mb-1">✓ Clocked In</Text>
              <Text className="text-slate-300 text-sm">
                {checklist.clockedInAt
                  ? new Date(checklist.clockedInAt).toLocaleString()
                  : ""}
              </Text>
              {checklist.clockedInCoords && (
                <Text className="text-slate-400 text-xs mt-1">
                  GPS: {checklist.clockedInCoords.lat.toFixed(5)},{" "}
                  {checklist.clockedInCoords.lng.toFixed(5)}
                </Text>
              )}
            </View>
          ) : (
            <TouchableOpacity
              onPress={handleClockIn}
              style={styles.bigButton}
              className="bg-emerald-500 rounded-2xl py-5"
            >
              <Ionicons name="time" size={28} color="white" />
              <Text className="text-white text-xl font-bold mt-2">
                CLOCK IN
              </Text>
            </TouchableOpacity>
          )}
        </Section>

        {/* Before Photos — mandatory for Work Done = Yes */}
        <Section title="3. Before Photos (required: at least 1, max 10)">
          <PhotoGrid
            photos={checklist.beforePhotos}
            onAdd={() => setShowCamera("before")}
            onRemove={(i) => removePhoto("before", i)}
            onPhotoPress={(uri) => setFullscreenPhoto(uri)}
            onTagPress={(uri, i) => setPhotoTagModal({ uri, type: "before", index: i })}
            getTag={getPhotoTag}
            minCount={1}
            maxCount={10}
          />
        </Section>

        {/* Notes */}
        <Section title="4. Notes">
          <TextInput
            value={checklist.notes}
            onChangeText={(t) => updateChecklist({ notes: t })}
            placeholder="Enter work notes (required)..."
            placeholderTextColor="#64748b"
            multiline
            numberOfLines={4}
            className="bg-slate-800 rounded-xl p-4 text-white border border-slate-600 min-h-[120px]"
          />
          <View className="flex-row flex-wrap gap-2 mt-2">
            {QUICK_NOTES.map((note) => (
              <TouchableOpacity
                key={note}
                onPress={() =>
                  updateChecklist({
                    notes: checklist.notes
                      ? `${checklist.notes}\n${note}`
                      : note,
                  })
                }
                style={styles.quickNote}
                className="bg-slate-700 rounded-lg px-3 py-2"
              >
                <Text className="text-slate-300 text-sm">{note}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Section>

        {/* Proof of Job / After Photos — mandatory for Work Done = Yes */}
        <Section title="5. Proof of Job — After Photos (required: at least 1, max 10)">
          <PhotoGrid
            photos={checklist.afterPhotos}
            onAdd={() => setShowCamera("after")}
            onRemove={(i) => removePhoto("after", i)}
            onPhotoPress={(uri) => setFullscreenPhoto(uri)}
            onTagPress={(uri, i) => setPhotoTagModal({ uri, type: "after", index: i })}
            getTag={getPhotoTag}
            minCount={1}
            maxCount={10}
          />
        </Section>

        {/* Measure Dimensions */}
        <Section title="Measure Dimensions">
          <TouchableOpacity
            onPress={() => id && router.push(`/measure-dimensions/${id}`)}
            className="bg-slate-800 rounded-xl p-4 border border-slate-600 flex-row items-center gap-3"
          >
            <Ionicons name="resize-outline" size={28} color="#22c55e" />
            <View className="flex-1">
              <Text className="text-white font-semibold">Measure Dimensions</Text>
              <Text className="text-slate-400 text-sm mt-0.5">
                Tap two points on camera or enter manually + photo
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={22} color="#94a3b8" />
          </TouchableOpacity>
          {order?.dimensionMeasurements && order.dimensionMeasurements.length > 0 && (
            <View className="mt-3 gap-2">
              {order.dimensionMeasurements.map((m) => (
                <View key={m.id} className="bg-slate-800 rounded-lg p-3 border border-slate-600 flex-row items-center gap-3">
                  {(m.imageUri || m.imageData) ? (
                    <Image
                      source={{ uri: m.imageData ?? m.imageUri ?? undefined }}
                      className="w-14 h-14 rounded-lg bg-slate-700"
                      resizeMode="cover"
                    />
                  ) : (
                    <View className="w-14 h-14 rounded-lg bg-slate-700 items-center justify-center">
                      <Ionicons name="document-text" size={24} color="#64748b" />
                    </View>
                  )}
                  <View className="flex-1 min-w-0">
                    <Text className="text-slate-200 text-sm" numberOfLines={2}>{m.note}</Text>
                    {(m.distancePx != null || m.distanceInches != null) && (
                      <Text className="text-slate-400 text-xs mt-0.5">
                        {m.distancePx != null && `${m.distancePx} px`}
                        {m.distanceInches != null && ` · ${m.distanceInches.toFixed(2)} in`}
                      </Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}
        </Section>

        {/* Clock Out */}
        <Section title="6. Clock Out">
          {checklist.clockedOut ? (
            <View className="bg-red-500/20 rounded-xl p-4 border border-red-500/50">
              <Text className="text-red-400 font-semibold mb-1">✓ Clocked Out</Text>
              <Text className="text-slate-300 text-sm">
                {checklist.clockedOutAt
                  ? new Date(checklist.clockedOutAt).toLocaleString()
                  : ""}
              </Text>
              {checklist.clockedOutCoords && (
                <Text className="text-slate-400 text-xs mt-1">
                  GPS: {checklist.clockedOutCoords.lat.toFixed(5)},{" "}
                  {checklist.clockedOutCoords.lng.toFixed(5)}
                </Text>
              )}
            </View>
          ) : (
            <TouchableOpacity
              onPress={handleClockOut}
              style={styles.bigButton}
              className="bg-red-500 rounded-2xl py-5"
            >
              <Ionicons name="time-outline" size={28} color="white" />
              <Text className="text-white text-xl font-bold mt-2">
                CLOCK OUT
              </Text>
            </TouchableOpacity>
          )}
        </Section>

        {/* EMS Confirmation */}
        {order.involvesLighting && (
          <Section title="7. EMS Confirmation (Lighting)">
            {checklist.emsConfirmed ? (
              <View className="bg-emerald-500/20 rounded-xl p-4 border border-emerald-500/50">
                <Text className="text-emerald-400 font-semibold mb-1">
                  ✓ Confirmed with EMS
                </Text>
                <Text className="text-slate-300 text-sm">
                  {checklist.emsConfirmedAt
                    ? new Date(checklist.emsConfirmedAt).toLocaleString()
                    : ""}
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                onPress={handleEMSConfirm}
                style={styles.bigButton}
                className="bg-blue-600 rounded-2xl py-5"
              >
                <Ionicons name="checkmark-circle" size={28} color="white" />
                <Text className="text-white text-lg font-bold mt-2">
                  Confirm with EMS
                </Text>
              </TouchableOpacity>
            )}
          </Section>
        )}

        {/* Toggles */}
        <Section title="Options">
          <Row>
            <Text className="text-slate-300 flex-1">
              Return Trip Needed
              {repairCompleteNo && (
                <Text className="text-amber-400 text-xs ml-1"> (required when not complete)</Text>
              )}
            </Text>
            <Switch
              value={checklist.returnTripNeeded}
              onValueChange={(v) => updateChecklist({ returnTripNeeded: v })}
              trackColor={{ false: "#334155", true: "#22c55e" }}
              thumbColor="#fff"
              disabled={repairCompleteNo}
            />
          </Row>
          <Row>
            <Text className="text-slate-300 flex-1">Bid Required</Text>
            <Switch
              value={checklist.bidRequired}
              onValueChange={(v) => updateChecklist({ bidRequired: v })}
              trackColor={{ false: "#334155", true: "#22c55e" }}
              thumbColor="#fff"
            />
          </Row>
        </Section>

        {/* Is Work Done? — prominent Yes/No, disabled until min photos + notes */}
        <Section title="Is Work Done?">
          {(!hasMinPhotos || !hasMinNotes) && (
            <ErrorMessage
              message={
                !hasMinPhotos
                  ? "Need at least 1 before photo and 1 after photo (and notes) to continue."
                  : "Add work notes before selecting Yes."
              }
              shake
            />
          )}
          <View style={styles.workDoneRow}>
            <TouchableOpacity
              onPress={() => canSetWorkDoneYes && updateChecklist({ repairComplete: true })}
              disabled={!canSetWorkDoneYes}
              style={[
                styles.workDoneBtn,
                styles.workDoneYes,
                checklist.repairComplete === true && styles.workDoneYesActive,
                !canSetWorkDoneYes && styles.workDoneBtnDisabled,
              ]}
            >
              <Ionicons name="checkmark-circle" size={36} color={checklist.repairComplete === true ? "#fff" : theme.mutedForeground} />
              <Text style={[styles.workDoneBtnText, checklist.repairComplete === true && styles.workDoneBtnTextActive]}>Yes</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => updateChecklist({ repairComplete: false, returnTripNeeded: true })}
              style={[styles.workDoneBtn, styles.workDoneNo, checklist.repairComplete === false && styles.workDoneNoActive]}
            >
              <Ionicons name="close-circle" size={36} color={checklist.repairComplete === false ? "#fff" : theme.mutedForeground} />
              <Text style={[styles.workDoneBtnText, checklist.repairComplete === false && styles.workDoneBtnTextActiveRed]}>No</Text>
            </TouchableOpacity>
          </View>
          {repairCompleteNo && (
            <View className="mt-3 bg-amber-500/20 rounded-xl p-3 border border-amber-500/50">
              <Text className="text-amber-200 text-sm">
                Return trip is required. Add notes explaining what’s left to do, then complete the repair on the next visit and select Yes to submit.
              </Text>
            </View>
          )}
        </Section>

        {/* Submit errors */}
        {submitErrors.length > 0 && (
          <View style={styles.submitErrorsBox}>
            <Text style={styles.submitErrorsTitle}>Complete before submitting:</Text>
            {submitErrors.map((msg, i) => (
              <Text key={i} style={styles.submitErrorsItem}>• {msg}</Text>
            ))}
          </View>
        )}
      </View>
      </ScrollView>

      {/* Fixed bottom action bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <TouchableOpacity
          onPress={checklist.clockedIn ? handleClockOut : handleClockIn}
          style={styles.bottomPill}
        >
          <Clock size={22} color={theme.primaryForeground} strokeWidth={2} />
          <Text style={styles.bottomPillText}>{checklist.clockedIn ? "Clock Out" : "Clock In"}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={handleReceiptFromCamera} style={styles.bottomPillSecondary}>
          <Receipt size={22} color={theme.foreground} strokeWidth={2} />
          <Text style={styles.bottomPillTextSecondary}>Receipt</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => id && router.push(`/measure-dimensions/${id}`)}
          style={styles.bottomPillSecondary}
        >
          <Ruler size={22} color={theme.foreground} strokeWidth={2} />
          <Text style={styles.bottomPillTextSecondary}>Measure</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleSubmit}
          disabled={!canSubmit}
          style={[styles.bottomPill, !canSubmit && styles.bottomPillDisabled]}
        >
          <Send size={22} color={theme.primaryForeground} strokeWidth={2} />
          <Text style={styles.bottomPillText}>Submit</Text>
        </TouchableOpacity>
      </View>

      <ReportModal
        visible={showReport}
        workOrder={order}
        onClose={() => setShowReport(false)}
        onComplete={onReportComplete}
      />

      {/* Fullscreen photo viewer */}
      <Modal
        visible={fullscreenPhoto !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setFullscreenPhoto(null)}
      >
        <TouchableOpacity
          activeOpacity={1}
          style={styles.modalOverlay}
          onPress={() => setFullscreenPhoto(null)}
        >
          {resolvedFullscreenUri && (
            <Image
              source={{ uri: resolvedFullscreenUri }}
              style={styles.fullscreenImage}
              resizeMode="contain"
            />
          )}
        </TouchableOpacity>
      </Modal>

      {/* Photo category tag modal */}
      <Modal
        visible={photoTagModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPhotoTagModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.receiptModalCard}>
            <Text style={styles.receiptModalTitle}>Category / Tag</Text>
            <Text style={{ fontSize: 12, color: "#94a3b8", marginBottom: 12 }}>Damage, Repair In Progress, Completed, or Receipt (links to receipts)</Text>
            {PHOTO_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                onPress={() => {
                  if (photoTagModal) {
                    setPhotoTag(photoTagModal.uri, cat, cat === "Receipt" && orderReceipts[0] ? orderReceipts[0].id : undefined);
                    setPhotoTagModal(null);
                  }
                }}
                style={styles.photoTagOption}
              >
                <Text style={styles.photoTagOptionText}>{cat}</Text>
              </TouchableOpacity>
            ))}
            {photoTagModal && getPhotoTag(photoTagModal.uri) && (
              <TouchableOpacity
                onPress={() => { clearPhotoTag(photoTagModal.uri); setPhotoTagModal(null); }}
                style={styles.photoTagOption}
              >
                <Text style={[styles.photoTagOptionText, { color: "#94a3b8" }]}>Clear tag</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setPhotoTagModal(null)} style={styles.bigButton}>
              <Text className="text-slate-400">Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={receiptModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setReceiptModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.receiptModalCard}>
            <Text style={styles.receiptModalTitle}>Receipt details</Text>
            <TextInput
              value={receiptAmount}
              onChangeText={setReceiptAmount}
              placeholder="Amount (e.g. 25.00)"
              placeholderTextColor="#64748b"
              keyboardType="decimal-pad"
              className="bg-slate-800 rounded-xl p-4 text-white border border-slate-600 text-lg mb-3"
            />
            <TextInput
              value={receiptVendor}
              onChangeText={setReceiptVendor}
              placeholder="Vendor / Supplier name"
              placeholderTextColor="#64748b"
              className="bg-slate-800 rounded-xl p-4 text-white border border-slate-600 mb-3"
            />
            <View style={styles.receiptCategoryRow}>
              {RECEIPT_CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  onPress={() => setReceiptCategory(receiptCategory === cat ? "" : cat)}
                  style={[styles.receiptCategoryChip, receiptCategory === cat && styles.receiptCategoryChipActive]}
                >
                  <Text style={[styles.receiptCategoryChipText, receiptCategory === cat && styles.receiptCategoryChipTextActive]}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              value={receiptNotes}
              onChangeText={setReceiptNotes}
              placeholder="Notes (optional)"
              placeholderTextColor="#64748b"
              multiline
              numberOfLines={2}
              className="bg-slate-800 rounded-xl p-4 text-white border border-slate-600 min-h-[60px] mb-4"
            />
            <View className="flex-row gap-3 mt-4">
              <TouchableOpacity
                onPress={() => setReceiptModal(null)}
                className="flex-1 bg-slate-600 rounded-xl py-4 items-center"
              >
                <Text className="text-white font-semibold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={saveReceiptFromModal}
                className="flex-1 bg-emerald-500 rounded-xl py-4 items-center"
              >
                <Text className="text-white font-semibold">Save Receipt</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={sectionStyles.block}>
      <Text style={sectionStyles.title}>{title}</Text>
      {children}
    </View>
  );
}
const sectionStyles = StyleSheet.create({
  block: { marginBottom: SECTION_PADDING },
  title: { fontSize: 18, fontWeight: "700", color: theme.foreground, marginBottom: 12 },
});

function Row({ children }: { children: React.ReactNode }) {
  return (
    <View className="flex-row items-center py-3 border-b border-slate-700">
      {children}
    </View>
  );
}

function PhotoGrid({
  photos,
  onAdd,
  onRemove,
  onPhotoPress,
  onTagPress,
  getTag,
  minCount,
  maxCount = 99,
}: {
  photos: string[];
  onAdd: () => void;
  onRemove: (i: number) => void;
  onPhotoPress?: (uri: string) => void;
  onTagPress?: (uri: string, index: number) => void;
  getTag?: (uri: string) => string | undefined;
  minCount: number;
  maxCount?: number;
}) {
  const canAdd = photos.length < maxCount;
  return (
    <View style={photoGridStyles.wrap}>
      <View style={photoGridStyles.grid}>
        {photos.map((uri, i) => (
          <View key={`${uri}-${i}`} style={photoGridStyles.cell}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => onPhotoPress?.(uri)}
              style={photoGridStyles.thumb}
            >
              <PhotoGridImage uri={uri} />
              <TouchableOpacity
                onPress={() => onRemove(i)}
                style={photoGridStyles.removeBtnOverlay}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={photoGridStyles.removeBtnText}>×</Text>
              </TouchableOpacity>
            </TouchableOpacity>
            <View style={photoGridStyles.cellActions}>
              {getTag?.(uri) ? (
                <TouchableOpacity
                  onPress={() => onTagPress?.(uri, i)}
                  style={photoGridStyles.tagChip}
                >
                  <Text style={photoGridStyles.tagChipText} numberOfLines={1}>{getTag(uri)}</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={() => onTagPress?.(uri, i)} style={photoGridStyles.tagAdd}>
                  <Ionicons name="pricetag-outline" size={14} color="#94a3b8" />
                  <Text style={photoGridStyles.tagAddText}>Tag</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))}
        {canAdd && (
          <TouchableOpacity
            onPress={onAdd}
            style={photoGridStyles.addCell}
            activeOpacity={0.8}
          >
            <Ionicons name="camera" size={44} color={theme.primary} />
            <Text style={photoGridStyles.addCellText}>Add photo</Text>
            <Text style={photoGridStyles.addCellSubtext}>or drag & drop</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const photoGridStyles = StyleSheet.create({
  wrap: { marginVertical: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  cell: { width: "30%", minWidth: 100, maxWidth: 120 },
  thumb: { width: "100%", aspectRatio: 1, backgroundColor: "#1e293b", borderRadius: 12, overflow: "hidden", position: "relative" as const },
  cellActions: { flexDirection: "row", alignItems: "center", marginTop: 4, gap: 4 },
  tagChip: { flex: 1, backgroundColor: "rgba(34, 197, 94, 0.2)", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  tagChipText: { fontSize: 10, color: "#22c55e", fontWeight: "600" },
  tagAdd: { flexDirection: "row", alignItems: "center", gap: 2 },
  tagAddText: { fontSize: 11, color: "#94a3b8" },
  removeBtnOverlay: { position: "absolute" as const, top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: "rgba(220, 38, 38, 0.95)", alignItems: "center", justifyContent: "center" },
  removeBtnText: { color: "#fff", fontSize: 18, fontWeight: "700" },
  addCell: { width: "48%", minWidth: 140, maxWidth: 200, minHeight: 120, backgroundColor: "rgba(30, 41, 59, 0.8)", borderWidth: 2, borderStyle: "dashed" as const, borderColor: theme.primary, borderRadius: 16, alignItems: "center", justifyContent: "center", paddingVertical: 16 },
  addCellText: { fontSize: 16, color: theme.foreground, fontWeight: "600", marginTop: 8 },
  addCellSubtext: { fontSize: 12, color: theme.mutedForeground, marginTop: 2 },
});

function PhotoGridImage({ uri }: { uri: string }) {
  const [resolved, setResolved] = useState(uri);
  useEffect(() => {
    if (uri.startsWith("ante://")) {
      resolvePhotoUri(uri).then(setResolved);
    } else {
      setResolved(uri);
    }
  }, [uri]);
  return (
    <LazyImage source={{ uri: resolved }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.background },
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 40, flexGrow: 1, maxWidth: "100%" },
  content: { padding: SECTION_PADDING, maxWidth: "100%" },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: theme.destructive,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  offlineBannerText: { fontSize: 15, fontWeight: "600", color: "#fff" },
  progressSection: { marginBottom: SECTION_PADDING },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.cardBorder,
    overflow: "hidden",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 4,
    backgroundColor: theme.primary,
  },
  progressLabel: { fontSize: 14, color: theme.mutedForeground, marginTop: 6, fontWeight: "600" },
  hero: { marginBottom: SECTION_PADDING },
  heroAddress: {
    fontSize: 22,
    fontWeight: "700",
    color: theme.foreground,
    marginBottom: 16,
    lineHeight: 30,
  },
  mapThumb: {
    height: 100,
    borderRadius: 12,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  mapThumbText: { fontSize: 15, color: theme.mutedForeground, marginTop: 6 },
  startTravelBtn: { flexDirection: "row", gap: 10 },
  startTravelBtnText: {},
  divider: {
    height: 1,
    backgroundColor: theme.cardBorder,
    marginVertical: SECTION_PADDING,
  },
  sectionBlock: { marginBottom: SECTION_PADDING },
  sectionHeaderTouch: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  sectionTitle: { fontSize: 18, fontWeight: "700", color: theme.foreground },
  officeInstructionsBox: { marginTop: 8 },
  officeInput: {
    backgroundColor: theme.card,
    borderRadius: 12,
    padding: 16,
    color: theme.foreground,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    minHeight: 120,
    fontSize: 16,
  },
  officeBox: { borderRadius: 12, padding: 16, minHeight: 60, marginTop: 12 },
  officeBoxText: { fontSize: 16, color: "#1c1917" },
  previewToggle: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  previewToggleText: { fontSize: 14, color: theme.mutedForeground, marginLeft: 8 },
  bodyText: { fontSize: 16, color: theme.foreground, lineHeight: 24 },
  workDoneRow: { flexDirection: "row", gap: 16 },
  workDoneBtn: {
    flex: 1,
    minHeight: 72,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderWidth: 2,
  },
  workDoneYes: {
    backgroundColor: theme.card,
    borderColor: theme.cardBorder,
  },
  workDoneYesActive: {
    backgroundColor: theme.primary,
    borderColor: theme.primary,
  },
  workDoneNo: {
    backgroundColor: theme.card,
    borderColor: theme.cardBorder,
  },
  workDoneNoActive: {
    backgroundColor: theme.destructive,
    borderColor: theme.destructive,
  },
  workDoneBtnDisabled: { opacity: 0.6 },
  workDoneBtnText: { fontSize: 20, fontWeight: "700", color: theme.mutedForeground },
  workDoneBtnTextActive: { color: "#fff" },
  workDoneBtnTextActiveRed: { color: "#fff" },
  submitErrorsBox: {
    backgroundColor: "rgba(220, 38, 38, 0.2)",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(220, 38, 38, 0.5)",
  },
  submitErrorsTitle: { fontSize: 15, fontWeight: "700", color: "#fca5a5", marginBottom: 8 },
  submitErrorsItem: { fontSize: 14, color: "#fecaca", marginBottom: 4 },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: theme.background,
    borderTopWidth: 1,
    borderTopColor: theme.cardBorder,
    gap: 8,
  },
  bottomPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: theme.primary,
    paddingVertical: 14,
    borderRadius: 9999,
    minHeight: 52,
  },
  bottomPillDisabled: { opacity: 0.6 },
  bottomPillSecondary: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    paddingVertical: 14,
    borderRadius: 9999,
    minHeight: 52,
  },
  bottomPillText: { fontSize: 15, fontWeight: "700", color: theme.primaryForeground },
  bottomPillTextSecondary: { fontSize: 15, fontWeight: "700", color: theme.foreground },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    padding: 24,
  },
  fullscreenImage: {
    width: "100%",
    height: "80%",
  },
  urgentBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#dc2626",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 12,
  },
  urgentBannerText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  rejectedBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#dc2626",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 12,
  },
  rejectedBannerTitle: { fontSize: 14, fontWeight: "700", color: "#fff", marginBottom: 4 },
  rejectedBannerNotes: { fontSize: 13, color: "#fecaca" },
  deadlineCard: {
    backgroundColor: "#1e293b",
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: "#334155",
  },
  deadlineTitle: { fontSize: 14, fontWeight: "700", color: "#e2e8f0", marginBottom: 4 },
  deadlineCountdown: { fontSize: 18, fontWeight: "700", color: "#f59e0b", marginBottom: 4 },
  deadlineCountdownUrgent: { color: "#dc2626" },
  deadlineCountdownOverdue: { color: "#dc2626" },
  deadlineSubtext: { fontSize: 12, color: "#94a3b8" },
  deadlineUrgent: { color: "#fca5a5" },
  photoTagOption: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
  },
  photoTagOptionText: {
    fontSize: 16,
    color: "#f8fafc",
    fontWeight: "500",
  },
  receiptModalCard: {
    backgroundColor: "#1e293b",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "#334155",
  },
  receiptModalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#f8fafc",
    marginBottom: 12,
  },
  receiptCategoryRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  receiptCategoryChip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 8, backgroundColor: "#334155" },
  receiptCategoryChipActive: { backgroundColor: "#22c55e" },
  receiptCategoryChipText: { fontSize: 14, color: "#94a3b8", fontWeight: "600" },
  receiptCategoryChipTextActive: { color: "#fff" },
  officeInstructionsReadOnly: {
    backgroundColor: "#fef08a",
    borderWidth: 1,
    borderColor: "#eab308",
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: theme.background,
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  loadingText: { fontSize: 16, color: theme.mutedForeground },
  bigButton: {
    minHeight: MIN_TOUCH_TARGET * 2,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraModalRoot: {
    flex: 1,
    backgroundColor: theme.background,
  },
  cameraFullScreen: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  cameraFullScreenTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#f8fafc",
    textAlign: "center",
    marginBottom: 8,
  },
  cameraFullScreenSubtitle: {
    fontSize: 14,
    color: "#94a3b8",
    textAlign: "center",
    marginBottom: 32,
  },
  cameraPrimaryBtn: {
    backgroundColor: theme.primary,
    borderRadius: 9999,
    paddingVertical: 18,
    marginBottom: 16,
  },
  cameraPrimaryBtnText: { fontSize: 18, fontWeight: "600", color: theme.primaryForeground },
  cameraSecondaryBtn: {
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    borderRadius: 9999,
    paddingVertical: 18,
    marginBottom: 16,
  },
  cameraSecondaryBtnText: { fontSize: 18, fontWeight: "600", color: theme.foreground },
  cameraCancelBtn: { paddingVertical: 20, alignItems: "center" },
  cameraCancelBtnText: { fontSize: 16, color: theme.mutedForeground },
  submitButton: { marginTop: 8 },
  submitButtonDisabled: { opacity: 0.5 },
  quickNote: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: "center",
  },
});
