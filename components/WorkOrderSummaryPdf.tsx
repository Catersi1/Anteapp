/**
 * Auto-generated PDF summary for a submitted work order: photos, notes, measurements, hours.
 * Queued for office on submit.
 */
import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
} from "@react-pdf/renderer";
import type { WorkOrder } from "@/types/workOrder";
import { BRAND } from "@/lib/branding";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica" },
  title: { fontSize: 18, marginBottom: 4, fontWeight: "bold" },
  subtitle: { fontSize: 11, color: "#64748b", marginBottom: 16 },
  section: { marginBottom: 14 },
  sectionTitle: { fontSize: 12, fontWeight: "bold", marginBottom: 6 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2 },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 6 },
  photoWrap: { width: "30%", aspectRatio: 1, backgroundColor: "#f1f5f9" },
  photo: { width: "100%", height: "100%", objectFit: "cover" },
  footer: { marginTop: 24, fontSize: 9, color: "#94a3b8" },
});

function getWorkedHours(wo: WorkOrder): number | null {
  const inAt = wo.checklist?.clockedInAt;
  const outAt = wo.checklist?.clockedOutAt;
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

export type WorkOrderSummaryPdfProps = {
  workOrder: WorkOrder;
  /** Resolved data URLs for before/after photos (for embedding in PDF) */
  photoDataUrls: { label: string; dataUrl: string }[];
  submittedBy?: string;
};

export function WorkOrderSummaryPdf({
  workOrder,
  photoDataUrls,
  submittedBy,
}: WorkOrderSummaryPdfProps) {
  const hours = getWorkedHours(workOrder);
  const beforePhotos = workOrder.checklist?.beforePhotos ?? [];
  const afterPhotos = workOrder.checklist?.afterPhotos ?? [];
  const measurements = workOrder.dimensionMeasurements ?? [];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>{BRAND.fullTitle}</Text>
        <Text style={styles.subtitle}>
          Work Order Summary · WO# {workOrder.clientWoNumber} · {workOrder.title}
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Details</Text>
          <View style={styles.row}>
            <Text>Location</Text>
            <Text>{workOrder.location}</Text>
          </View>
          {workOrder.address && (
            <View style={styles.row}>
              <Text>Address</Text>
              <Text>{workOrder.address}</Text>
            </View>
          )}
          {submittedBy && (
            <View style={styles.row}>
              <Text>Submitted by</Text>
              <Text>{submittedBy}</Text>
            </View>
          )}
          {hours != null && (
            <View style={styles.row}>
              <Text>Hours worked</Text>
              <Text>{formatHours(hours)}</Text>
            </View>
          )}
          <View style={styles.row}>
            <Text>Clocked in</Text>
            <Text>{workOrder.checklist?.clockedInAt ? new Date(workOrder.checklist.clockedInAt).toLocaleString() : "—"}</Text>
          </View>
          <View style={styles.row}>
            <Text>Clocked out</Text>
            <Text>{workOrder.checklist?.clockedOutAt ? new Date(workOrder.checklist.clockedOutAt).toLocaleString() : "—"}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notes</Text>
          <Text>{workOrder.checklist?.notes?.trim() || "—"}</Text>
        </View>

        {photoDataUrls.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Photos (Before / After)</Text>
            <View style={styles.photoGrid}>
              {photoDataUrls.slice(0, 9).map((p, i) => (
                <View key={i} style={styles.photoWrap}>
                  {p.dataUrl ? (
                    <Image src={p.dataUrl.startsWith("data:") ? p.dataUrl : `file://${p.dataUrl}`} style={styles.photo} />
                  ) : (
                    <View style={styles.photo} />
                  )}
                </View>
              ))}
            </View>
          </View>
        )}

        {measurements.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Measurements</Text>
            {measurements.map((m, i) => (
              <View key={i} style={styles.row}>
                <Text>{m.note}</Text>
                <Text>
                  {m.distanceInches != null && `${m.distanceInches.toFixed(2)} in`}
                  {m.distanceCm != null && ` · ${m.distanceCm.toFixed(2)} cm`}
                  {m.distancePx != null && !m.distanceInches && ` ${m.distancePx} px`}
                </Text>
              </View>
            ))}
          </View>
        )}

        <Text style={styles.footer}>
          {BRAND.footerTagline} — Generated {new Date().toLocaleString()}. Queued for office.
        </Text>
      </Page>
    </Document>
  );
}
