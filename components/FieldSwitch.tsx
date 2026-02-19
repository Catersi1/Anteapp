import React from "react";
import { View, Text, Switch, StyleSheet, Platform } from "react-native";
import { theme } from "@/lib/theme";

const TRACK_WIDTH = Platform.OS === "ios" ? 51 : 52;
const THUMB_SIZE = Platform.OS === "ios" ? 28 : 24;

export interface FieldSwitchProps {
  value: boolean;
  onValueChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function FieldSwitch({ value, onValueChange, label, disabled }: FieldSwitchProps) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: theme.cardBorder, true: theme.primary }}
        thumbColor="#fff"
        style={styles.switch}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
    paddingVertical: 8,
  },
  label: {
    fontSize: 17,
    fontWeight: "500",
    color: theme.foreground,
    flex: 1,
  },
  switch: {
    transform: Platform.OS === "web" ? [] : [{ scaleX: 1.1 }, { scaleY: 1.1 }],
  },
});
