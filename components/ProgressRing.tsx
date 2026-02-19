import React from "react";
import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { theme } from "@/lib/theme";

interface ProgressRingProps {
  progress: number;
  size?: number;
  strokeWidth?: number;
  steps: { label: string; done: boolean }[];
}

export function ProgressRing({
  progress,
  size = 48,
  strokeWidth = 4,
  steps,
}: ProgressRingProps) {
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <View className="flex-row items-center gap-3" style={styles.row}>
      <View className="relative" style={{ width: size, height: size }}>
        <Svg width={size} height={size} style={{ transform: [{ rotate: "-90deg" }] }}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke="rgba(30, 41, 59, 0.6)"
            strokeWidth={strokeWidth}
            fill="transparent"
          />
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={progress === 100 ? theme.primary : "rgba(34, 197, 94, 0.5)"}
            strokeWidth={strokeWidth}
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
          />
        </Svg>
        <View
          className="absolute inset-0 items-center justify-center"
          pointerEvents="none"
        >
          <Text
            className="text-xs font-semibold text-white"
            style={{ fontSize: size * 0.22 }}
          >
            {progress}%
          </Text>
        </View>
      </View>
      <View className="flex-1">
        {steps.map((s, i) => (
          <Text
            key={i}
            className={`text-xs ${s.done ? "text-emerald-400" : "text-slate-400"}`}
          >
            {s.done ? "✓" : "○"} {s.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
});
