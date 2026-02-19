import { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Platform,
  Alert,
  Image,
  ScrollView,
  Modal,
  Dimensions,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { getWorkOrder, upsertWorkOrder } from "@/lib/storage";
import { useToast } from "@/contexts/ToastContext";
import type { WorkOrder, DimensionMeasurement } from "@/types/workOrder";
import { primaryButtonStyle, primaryButtonTextStyle, secondaryButtonStyle, secondaryButtonTextStyle } from "@/lib/theme";

const isWeb = Platform.OS === "web";
const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const PIXELS_PER_INCH_HINT = 96; // optional scale for ~inches (device-dependent)

function generateId() {
  return "dm-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
}

export default function MeasureDimensionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const toast = useToast();
  const [workOrder, setWorkOrder] = useState<WorkOrder | null>(null);
  const [mode, setMode] = useState<"camera" | "manual">("camera");
  const [point1, setPoint1] = useState<{ x: number; y: number } | null>(null);
  const [point2, setPoint2] = useState<{ x: number; y: number } | null>(null);
  const [note, setNote] = useState("");
  const [manualValue, setManualValue] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoData, setPhotoData] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [scalePxPerInch, setScalePxPerInch] = useState(String(PIXELS_PER_INCH_HINT));

  // Web camera
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [webStream, setWebStream] = useState<MediaStream | null>(null);
  const [webCameraReady, setWebCameraReady] = useState(false);
  const [webError, setWebError] = useState<string | null>(null);

  // Native camera
  const cameraRef = useRef<{ takePictureAsync: (opts?: object) => Promise<{ uri: string }> } | null>(null);

  useEffect(() => {
    if (!id) return;
    getWorkOrder(id).then(setWorkOrder);
  }, [id]);

  useEffect(() => {
    if (!isWeb || !id || mode !== "camera") return;
    let mounted = true;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        setWebStream(stream);
        setWebCameraReady(true);
      } catch (e) {
        if (mounted) setWebError(String(e));
      }
    })();
    return () => {
      mounted = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setWebStream(null);
      setWebCameraReady(false);
    };
  }, [id, mode]);

  useEffect(() => {
    if (!isWeb || !webStream || !videoRef.current) return;
    const video = videoRef.current;
    video.srcObject = webStream;
    video.play().catch(() => {});
  }, [webStream]);

  const distancePx =
    point1 && point2
      ? Math.round(Math.hypot(point2.x - point1.x, point2.y - point1.y))
      : null;
  const scale = parseFloat(scalePxPerInch) || PIXELS_PER_INCH_HINT;
  const distanceInches = distancePx != null ? distancePx / scale : null;
  const distanceCm = distanceInches != null ? distanceInches * 2.54 : null;

  const handleWebOverlayClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!overlayRef.current) return;
      const rect = overlayRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (!point1) {
        setPoint1({ x, y });
        setPoint2(null);
      } else {
        setPoint2({ x, y });
      }
    },
    [point1]
  );

  function captureWebFrame(): Promise<string> {
    return new Promise((resolve, reject) => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) {
        reject(new Error("Video not ready"));
        return;
      }
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("No canvas context"));
        return;
      }
      ctx.drawImage(video, 0, 0);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    });
  }

  async function saveFromCamera() {
    if (!workOrder) return;
    const measurementNote = note.trim() || (distancePx != null ? `${distancePx} px` : "Measurement");
    let imageData: string | undefined;
    let imageUri: string | undefined;

    if (isWeb) {
      try {
        imageData = await captureWebFrame();
      } catch (e) {
        Alert.alert("Capture failed", "Could not capture photo. Try again.");
        return;
      }
    } else {
      try {
        const cam = cameraRef.current as { takePicture?: (opts?: object) => Promise<{ uri: string }> } | null;
        const pic = await cam?.takePicture?.({ quality: 0.8 });
        if (pic?.uri) imageUri = pic.uri;
      } catch (e) {
        Alert.alert("Capture failed", "Could not take photo.");
        return;
      }
    }

    const payload: DimensionMeasurement = {
      id: generateId(),
      note: measurementNote,
      distancePx: distancePx ?? undefined,
      distanceInches: distanceInches ?? undefined,
      distanceCm: distanceCm ?? undefined,
      point1: point1 ?? undefined,
      point2: point2 ?? undefined,
      imageData,
      imageUri,
      createdAt: new Date().toISOString(),
    };

    const list = workOrder.dimensionMeasurements ?? [];
    await upsertWorkOrder({
      ...workOrder,
      dimensionMeasurements: [...list, payload],
    });
    setWorkOrder({ ...workOrder, dimensionMeasurements: [...list, payload] });
    setPoint1(null);
    setPoint2(null);
    setNote("");
    toast.showToast("Measurement saved", "success");
    router.back();
  }

  async function saveFromManual() {
    if (!workOrder) return;
    const measurementNote = (note.trim() || manualValue.trim()) || "Manual measurement";
    setSaving(true);
    try {
      const payload: DimensionMeasurement = {
        id: generateId(),
        note: measurementNote,
        imageUri: photoUri ?? undefined,
        imageData: photoData ?? undefined,
        createdAt: new Date().toISOString(),
      };
      const list = workOrder.dimensionMeasurements ?? [];
      await upsertWorkOrder({
        ...workOrder,
        dimensionMeasurements: [...list, payload],
      });
      toast.showToast("Measurement saved", "success");
      router.back();
    } finally {
      setSaving(false);
    }
  }

  async function pickPhoto() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Photo library access required.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    setPhotoUri(result.assets[0].uri);
    if (isWeb) {
      const res = await fetch(result.assets[0].uri);
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onloadend = () => resolve(r.result as string);
        r.onerror = reject;
        r.readAsDataURL(blob);
      });
      setPhotoData(dataUrl);
    }
  }

  async function takePhotoManual() {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Camera access required.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    setPhotoUri(result.assets[0].uri);
    if (isWeb) {
      const res = await fetch(result.assets[0].uri);
      const blob = await res.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onloadend = () => resolve(r.result as string);
        r.onerror = reject;
        r.readAsDataURL(blob);
      });
      setPhotoData(dataUrl);
    }
  }

  if (!workOrder) {
    return (
      <View style={styles.centered}>
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#f8fafc" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Measure Dimensions</Text>
        <Text style={styles.headerWo}>WO# {workOrder.clientWoNumber}</Text>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity
          style={[styles.tab, mode === "camera" && styles.tabActive]}
          onPress={() => setMode("camera")}
        >
          <Ionicons name="camera" size={20} color={mode === "camera" ? "#fff" : "#94a3b8"} />
          <Text style={[styles.tabText, mode === "camera" && styles.tabTextActive]}>Camera + tap</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, mode === "manual" && styles.tabActive]}
          onPress={() => setMode("manual")}
        >
          <Ionicons name="create-outline" size={20} color={mode === "manual" ? "#fff" : "#94a3b8"} />
          <Text style={[styles.tabText, mode === "manual" && styles.tabTextActive]}>Manual + photo</Text>
        </TouchableOpacity>
      </View>

      {mode === "camera" && (
        <>
          {isWeb ? (
            <View style={styles.cameraFullScreen}>
              <div style={webCameraWrapStyle}>
                {webError && (
                  <div style={webErrorStyle}>
                    <p>{webError}</p>
                    <p style={{ fontSize: 12, marginTop: 8 }}>Use Manual + photo as fallback.</p>
                  </div>
                )}
                {!webError && (
                  <>
                    <video
                      ref={videoRef}
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                      playsInline
                      muted
                      autoPlay
                    />
                    <div
                      ref={overlayRef}
                      onClick={handleWebOverlayClick}
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        right: 0,
                        bottom: 0,
                        cursor: "crosshair",
                      }}
                    >
                      {/* Center crosshairs */}
                      <div
                        style={{
                          position: "absolute",
                          left: "50%",
                          top: "50%",
                          transform: "translate(-50%, -50%)",
                          width: 40,
                          height: 40,
                          pointerEvents: "none",
                          borderLeft: "2px solid rgba(34, 197, 94, 0.8)",
                          borderTop: "2px solid rgba(34, 197, 94, 0.8)",
                          boxSizing: "border-box",
                        }}
                      />
                      <div
                        style={{
                          position: "absolute",
                          left: "calc(50% - 20px)",
                          top: "50%",
                          width: 40,
                          height: 2,
                          backgroundColor: "rgba(34, 197, 94, 0.6)",
                          transform: "translateY(-50%)",
                          pointerEvents: "none",
                        }}
                      />
                      <div
                        style={{
                          position: "absolute",
                          left: "50%",
                          top: "calc(50% - 20px)",
                          width: 2,
                          height: 40,
                          backgroundColor: "rgba(34, 197, 94, 0.6)",
                          transform: "translateX(-50%)",
                          pointerEvents: "none",
                        }}
                      />
                      {point1 && (
                        <div
                          style={{
                            position: "absolute",
                            left: point1.x - 10,
                            top: point1.y - 10,
                            width: 20,
                            height: 20,
                            borderRadius: 10,
                            border: "3px solid #22c55e",
                            backgroundColor: "rgba(34,197,94,0.3)",
                          }}
                        />
                      )}
                      {point2 && (
                        <>
                          <div
                            style={{
                              position: "absolute",
                              left: point2.x - 10,
                              top: point2.y - 10,
                              width: 20,
                              height: 20,
                              borderRadius: 10,
                              border: "3px solid #22c55e",
                              backgroundColor: "rgba(34,197,94,0.3)",
                            }}
                          />
                          <svg
                            style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%", pointerEvents: "none" }}
                          >
                            <line
                              x1={point1.x}
                              y1={point1.y}
                              x2={point2.x}
                              y2={point2.y}
                              stroke="#22c55e"
                              strokeWidth="2"
                            />
                          </svg>
                        </>
                      )}
                    </div>
                  </>
                )}
              </div>
              {webCameraReady && (
                <View style={styles.measureBar}>
                  <Text style={styles.measureLabel}>Tap two points on the image to measure</Text>
                  {distancePx != null && (
                    <Text style={styles.measureValue}>
                      {distancePx} px
                      {distanceInches != null && ` · ~${distanceInches.toFixed(2)} in · ~${distanceCm?.toFixed(1)} cm`}
                    </Text>
                  )}
                  <TextInput
                    style={styles.scaleInput}
                    value={scalePxPerInch}
                    onChangeText={setScalePxPerInch}
                    placeholder="px per inch (for scale)"
                    placeholderTextColor="#64748b"
                    keyboardType="numeric"
                  />
                  <View style={styles.cameraActions}>
                    <TouchableOpacity
                      onPress={() => {
                        setPoint1(null);
                        setPoint2(null);
                      }}
                      style={[secondaryButtonStyle, styles.cameraActionBtn]}
                    >
                      <Text style={secondaryButtonTextStyle}>Reset points</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={saveFromCamera}
                      style={[primaryButtonStyle, styles.cameraActionBtn]}
                      disabled={!distancePx && !note.trim()}
                    >
                      <Ionicons name="checkmark" size={24} color="#fff" />
                      <Text style={primaryButtonTextStyle}>Save Measurement</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </View>
          ) : (
            <NativeCameraMeasure
              cameraRef={cameraRef}
              point1={point1}
              point2={point2}
              setPoint1={setPoint1}
              setPoint2={setPoint2}
              distancePx={distancePx}
              distanceInches={distanceInches}
              distanceCm={distanceCm}
              note={note}
              setNote={setNote}
              onSave={saveFromCamera}
            />
          )}
        </>
      )}

      {mode === "manual" && (
        <ScrollView style={styles.manualScroll} contentContainerStyle={styles.manualContent}>
          <Text style={styles.inputLabel}>Measurement note (e.g. Door width 36 in)</Text>
          <TextInput
            style={styles.input}
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Crack length 12 in, Door width 36 in"
            placeholderTextColor="#64748b"
            multiline
          />
          <Text style={styles.inputLabel}>Or enter value</Text>
          <TextInput
            style={styles.input}
            value={manualValue}
            onChangeText={setManualValue}
            placeholder="e.g. 24 inches"
            placeholderTextColor="#64748b"
          />
          <Text style={styles.inputLabel}>Photo (optional)</Text>
          <View style={styles.photoRow}>
            <TouchableOpacity onPress={takePhotoManual} style={styles.photoBtn}>
              <Ionicons name="camera" size={24} color="#22c55e" />
              <Text style={styles.photoBtnText}>Take photo</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={pickPhoto} style={styles.photoBtn}>
              <Ionicons name="image" size={24} color="#22c55e" />
              <Text style={styles.photoBtnText}>Choose from library</Text>
            </TouchableOpacity>
          </View>
          {(photoUri || photoData) && (
            <View style={styles.previewWrap}>
              <Image
                source={{ uri: photoData || photoUri || undefined }}
                style={styles.previewImg}
                resizeMode="contain"
              />
            </View>
          )}
          <TouchableOpacity
            onPress={saveFromManual}
            disabled={saving || (!note.trim() && !manualValue.trim())}
            style={[primaryButtonStyle, styles.primaryBtnBlock]}
          >
            <Ionicons name="checkmark" size={24} color="#fff" />
            <Text style={primaryButtonTextStyle}>{saving ? "Saving…" : "Save measurement"}</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

function NativeCameraMeasure({
  cameraRef,
  point1,
  point2,
  setPoint1,
  setPoint2,
  distancePx,
  distanceInches,
  distanceCm,
  note,
  setNote,
  onSave,
}: {
  cameraRef: React.MutableRefObject<{ takePictureAsync: (opts?: object) => Promise<{ uri: string }> } | null>;
  point1: { x: number; y: number } | null;
  point2: { x: number; y: number } | null;
  setPoint1: (p: { x: number; y: number } | null) => void;
  setPoint2: (p: { x: number; y: number } | null) => void;
  distancePx: number | null;
  distanceInches: number | null;
  distanceCm: number | null;
  note: string;
  setNote: (s: string) => void;
  onSave: () => void;
}) {
  const [layout, setLayout] = useState({ width: 0, height: 0 });
  const CameraView = require("expo-camera").CameraView;
  const [permission, requestPermission] = require("expo-camera").useCameraPermissions();

  const handleTouch = (e: any) => {
    const { locationX, locationY } = e.nativeEvent;
    if (!point1) {
      setPoint1({ x: locationX, y: locationY });
      setPoint2(null);
    } else {
      setPoint2({ x: locationX, y: locationY });
    }
  };

  if (!permission?.granted) {
    return (
      <View style={styles.permWrap}>
        <Text style={styles.permText}>Camera permission is needed to measure.</Text>
        <TouchableOpacity onPress={requestPermission} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>Grant access</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const centerX = layout.width / 2;
  const centerY = layout.height / 2;
  const crosshairSize = 24;

  return (
    <View style={styles.nativeCameraWrap}>
      <View
        style={StyleSheet.absoluteFill}
        onLayout={(e) => setLayout(e.nativeEvent.layout)}
        onTouchEnd={handleTouch}
      >
        <CameraView
          ref={cameraRef as any}
          style={StyleSheet.absoluteFill}
        />
        {/* Center crosshairs */}
        {layout.width > 0 && (
          <>
            <View style={[styles.crosshairH, { left: centerX - crosshairSize, top: centerY - 1, width: crosshairSize * 2 }]} />
            <View style={[styles.crosshairV, { left: centerX - 1, top: centerY - crosshairSize, height: crosshairSize * 2 }]} />
          </>
        )}
        {point1 && (
          <View
            style={[
              styles.tapMarker,
              { left: point1.x - 14, top: point1.y - 14 },
            ]}
          />
        )}
        {point2 && (
          <View
            style={[
              styles.tapMarker,
              { left: point2.x - 14, top: point2.y - 14 },
            ]}
          />
        )}
      </View>
      <View style={styles.measureBar}>
        <Text style={styles.measureLabel}>Tap two points to measure</Text>
        {distancePx != null && (
          <Text style={styles.measureValue}>
            {distancePx} px
            {distanceInches != null && ` · ~${distanceInches.toFixed(2)} in`}
          </Text>
        )}
        <TextInput
          style={styles.scaleInput}
          value={note}
          onChangeText={setNote}
          placeholder="Note (optional)"
          placeholderTextColor="#64748b"
        />
        <View style={styles.cameraActions}>
          <TouchableOpacity
            onPress={() => {
              setPoint1(null);
              setPoint2(null);
            }}
            style={[secondaryButtonStyle, styles.cameraActionBtn]}
          >
            <Text style={secondaryButtonTextStyle}>Reset points</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onSave}
            style={[primaryButtonStyle, styles.cameraActionBtn]}
            disabled={!distancePx && !note.trim()}
          >
            <Ionicons name="checkmark" size={24} color="#fff" />
            <Text style={primaryButtonTextStyle}>Save Measurement</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const webCameraWrapStyle: Record<string, string | number> = {
  position: "relative",
  width: "100%",
  flex: 1,
  minHeight: 400,
  backgroundColor: "#0f172a",
};
const webErrorStyle: Record<string, string | number> = {
  padding: 24,
  color: "#fca5a5",
  fontSize: 14,
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0f172a" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  loadingText: { fontSize: 16, color: "#94a3b8" },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#334155" },
  backBtn: { padding: 8, marginRight: 8 },
  headerTitle: { fontSize: 18, fontWeight: "600", color: "#f8fafc", flex: 1 },
  headerWo: { fontSize: 13, color: "#94a3b8" },
  tabs: { flexDirection: "row", padding: 12, gap: 8 },
  tab: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 10, backgroundColor: "#1e293b", borderWidth: 1, borderColor: "#334155" },
  tabActive: { backgroundColor: "#22c55e", borderColor: "#22c55e" },
  tabText: { fontSize: 14, fontWeight: "600", color: "#94a3b8" },
  tabTextActive: { color: "#fff" },
  cameraFullScreen: { flex: 1, minHeight: 400 },
  measureBar: { padding: 16, backgroundColor: "#0b122a", borderTopWidth: 1, borderTopColor: "#334155" },
  measureLabel: { fontSize: 14, color: "#94a3b8", marginBottom: 4 },
  measureValue: { fontSize: 17, fontWeight: "700", color: "#22c55e", marginBottom: 8 },
  scaleInput: { backgroundColor: "#1e293b", borderWidth: 1.5, borderColor: "#334155", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: "#f8fafc", marginBottom: 12, minHeight: 48 },
  cameraActions: { flexDirection: "row", gap: 12, alignItems: "center" },
  cameraActionBtn: { flex: 1, flexDirection: "row", gap: 8 },
  secondaryBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 9999, borderWidth: 1.5, borderColor: "#334155" },
  secondaryBtnText: { fontSize: 14, fontWeight: "600", color: "#e2e8f0" },
  primaryBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderRadius: 9999, backgroundColor: "#22c55e", minWidth: 140 },
  primaryBtnText: { fontSize: 17, fontWeight: "600", color: "#fff" },
  primaryBtnBlock: { marginTop: 16 },
  nativeCameraWrap: { flex: 1 },
  crosshairH: { position: "absolute", height: 2, backgroundColor: "rgba(34, 197, 94, 0.7)" },
  crosshairV: { position: "absolute", width: 2, backgroundColor: "rgba(34, 197, 94, 0.7)" },
  tapMarker: { position: "absolute", width: 28, height: 28, borderRadius: 14, borderWidth: 3, borderColor: "#22c55e", backgroundColor: "rgba(34,197,94,0.3)" },
  permWrap: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  permText: { fontSize: 16, color: "#e2e8f0", marginBottom: 16, textAlign: "center" },
  manualScroll: { flex: 1 },
  manualContent: { padding: 16, paddingBottom: 48 },
  inputLabel: { fontSize: 14, color: "#94a3b8", marginBottom: 6, marginTop: 12 },
  input: { backgroundColor: "#1e293b", borderWidth: 1.5, borderColor: "#334155", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: "#f8fafc", minHeight: 48 },
  photoRow: { flexDirection: "row", gap: 12, marginTop: 8 },
  photoBtn: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 14, borderRadius: 12, backgroundColor: "#1e293b", borderWidth: 1.5, borderColor: "#334155" },
  photoBtnText: { fontSize: 14, color: "#22c55e", marginTop: 4, fontWeight: "600" },
  previewWrap: { marginTop: 16, borderRadius: 12, overflow: "hidden", backgroundColor: "#1e293b" },
  previewImg: { width: "100%", height: 200 },
});
