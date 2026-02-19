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
import type { CustomerVerificationLineItem } from "@/types/workOrder";
import { BRAND } from "@/lib/branding";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica" },
  title: { fontSize: 18, marginBottom: 8, fontWeight: "bold" },
  subtitle: { fontSize: 11, color: "#64748b", marginBottom: 20 },
  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 12, fontWeight: "bold", marginBottom: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: "#e2e8f0" },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 8, marginTop: 8, fontSize: 12, fontWeight: "bold" },
  photoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  photoWrap: { width: "30%", aspectRatio: 1, backgroundColor: "#f1f5f9" },
  photo: { width: "100%", height: "100%", objectFit: "cover" },
  signatureBox: { marginTop: 16, padding: 12, borderWidth: 1, borderColor: "#cbd5e1", minHeight: 80 },
  signatureImg: { width: 200, height: 60, objectFit: "contain" },
  footer: { marginTop: 24, fontSize: 9, color: "#94a3b8" },
});

type Props = {
  workOrder: WorkOrder;
  lineItems: CustomerVerificationLineItem[];
  totalAmount: string;
  customerName: string;
  signatureDataUrl: string | null;
  signedAt: string;
};

export function VerificationPdfDocument({
  workOrder,
  lineItems,
  totalAmount,
  customerName,
  signatureDataUrl,
  signedAt,
}: Props) {
  const beforePhotos = workOrder.checklist?.beforePhotos ?? [];
  const afterPhotos = workOrder.checklist?.afterPhotos ?? [];
  const photoUrls = [...beforePhotos, ...afterPhotos];

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.title}>Customer Verification</Text>
        <Text style={styles.subtitle}>
          WO# {workOrder.clientWoNumber} · {workOrder.title} · {workOrder.location}
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Services & Charges</Text>
          {lineItems.map((item, i) => (
            <View key={i} style={styles.row}>
              <Text>{item.description}</Text>
              <Text>{item.amount}</Text>
            </View>
          ))}
          <View style={styles.totalRow}>
            <Text>Total</Text>
            <Text>{totalAmount}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Before / After Photos</Text>
          <View style={styles.photoGrid}>
            {photoUrls.slice(0, 6).map((src, i) => (
              <View key={i} style={styles.photoWrap}>
                {src ? (
                  <Image src={src.startsWith("data:") ? src : `file://${src}`} style={styles.photo} />
                ) : (
                  <View style={styles.photo} />
                )}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Customer Approval</Text>
          <Text>Signed by: {customerName}</Text>
          <Text>Date: {new Date(signedAt).toLocaleString()}</Text>
          {signatureDataUrl ? (
            <View style={styles.signatureBox}>
              <Image src={signatureDataUrl} style={styles.signatureImg} />
            </View>
          ) : (
            <View style={styles.signatureBox}>
              <Text>Signature on file</Text>
            </View>
          )}
        </View>

        <Text style={styles.footer}>
          {BRAND.footerTagline} — This document certifies customer approval of work performed. Generated {new Date().toLocaleString()}.
        </Text>
      </Page>
    </Document>
  );
}
