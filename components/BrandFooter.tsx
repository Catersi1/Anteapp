import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { BRAND } from "@/lib/branding";

export function BrandFooter() {
  return (
    <View style={styles.wrap}>
      <Text style={styles.tagline}>{BRAND.footerTagline}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(51, 65, 85, 0.8)",
    alignItems: "center",
  },
  tagline: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: "500",
  },
});
