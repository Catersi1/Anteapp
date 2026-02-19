import React from "react";
import { View, Text, useWindowDimensions } from "react-native";
import Svg, { Path, Circle } from "react-native-svg";
import { theme } from "@/lib/theme";
import { formatHours } from "@/lib/adminUtils";
import type { HoursByTech } from "@/lib/adminUtils";
import type { CompletionsByDay } from "@/lib/adminUtils";

const EMERALD = theme.primary;
const MUTED = theme.mutedForeground;
const CARD_BG = theme.card;
const BORDER = theme.cardBorder;

type BarChartProps = { data: HoursByTech[]; maxHours: number };
export function AdminBarChart({ data, maxHours }: BarChartProps) {
  const { width } = useWindowDimensions();
  const chartWidth = Math.min(width - 32 - 32, 400);
  const barHeight = 28;
  const gap = 10;
  const labelWidth = 90;
  const valueWidth = 56;
  const barMaxWidth = chartWidth - labelWidth - valueWidth - 24;

  if (data.length === 0) {
    return (
      <View style={chartCard}>
        <Text style={chartTitle}>Hours per tech (this week)</Text>
        <Text style={emptyText}>No clock data this week</Text>
      </View>
    );
  }

  return (
    <View style={chartCard}>
      <Text style={chartTitle}>Hours per tech (this week)</Text>
      <View style={barChartWrap}>
        {data.map((row, i) => (
          <View key={row.tech} style={barRow}>
            <Text style={barLabel} numberOfLines={1}>{row.tech}</Text>
            <View style={barTrack}>
              <View
                style={[
                  barFill,
                  {
                    width: maxHours > 0 ? (row.hours / maxHours) * barMaxWidth : 0,
                  },
                ]}
              />
            </View>
            <Text style={barValue}>{formatHours(row.hours)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

type PieChartProps = { data: { name: string; value: number }[] };
export function AdminPieChart({ data }: PieChartProps) {
  const total = data.reduce((s, d) => s + d.value, 0);
  if (total === 0) {
    return (
      <View style={chartCard}>
        <Text style={chartTitle}>By trade</Text>
        <Text style={emptyText}>No work orders</Text>
      </View>
    );
  }
  const size = 140;
  const r = 44;
  const cx = size / 2;
  const cy = size / 2;
  const colors = [EMERALD, "#3b82f6", "#94a3b8"];
  let offset = 0;
  const segments = data.map((d, i) => {
    const pct = d.value / total;
    const dash = 2 * Math.PI * r * pct;
    const gap = 2 * Math.PI * r - dash;
    const rotation = (offset / (2 * Math.PI * r)) * 360;
    offset += dash;
    return { dash, gap, rotation, color: colors[i % colors.length], label: d.name, value: d.value };
  });

  return (
    <View style={chartCard}>
      <Text style={chartTitle}>By trade</Text>
      <View style={pieWrap}>
        <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {segments.map((seg, i) => (
            <Circle
              key={i}
              cx={cx}
              cy={cy}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={24}
              strokeDasharray={`${seg.dash} ${seg.gap}`}
              transform={`rotate(${seg.rotation} ${cx} ${cy})`}
            />
          ))}
        </Svg>
        <View style={pieLegend}>
          {segments.map((seg, i) => (
            <View key={i} style={legendRow}>
              <View style={[legendDot, { backgroundColor: seg.color }]} />
              <Text style={legendText}>{seg.label}: {seg.value}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

type LineChartProps = { data: CompletionsByDay[] };
export function AdminLineChart({ data }: LineChartProps) {
  const { width } = useWindowDimensions();
  const chartW = Math.min(width - 32 - 32, 360);
  const chartH = 120;
  const padding = { top: 8, right: 8, bottom: 28, left: 8 };
  const innerW = chartW - padding.left - padding.right;
  const innerH = chartH - padding.top - padding.bottom;
  const maxCount = Math.max(1, ...data.map((d) => d.count));

  const points = data.map((d, i) => {
    const x = padding.left + (i / (data.length - 1 || 1)) * innerW;
    const y = padding.top + innerH - (d.count / maxCount) * innerH;
    return { x, y, ...d };
  });

  const pathD = points.length
    ? `M ${points.map((p) => `${p.x} ${p.y}`).join(" L ")}`
    : "";

  return (
    <View style={chartCard}>
      <Text style={chartTitle}>Weekly completions</Text>
      {data.length === 0 ? (
        <Text style={emptyText}>No completions this week</Text>
      ) : (
        <View style={lineChartWrap}>
          <Svg width={chartW} height={chartH} viewBox={`0 0 ${chartW} ${chartH}`}>
            <Path
              d={pathD}
              fill="none"
              stroke={EMERALD}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {points.map((p, i) => (
              <Circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={4}
                fill={EMERALD}
              />
            ))}
          </Svg>
          <View style={lineLabels}>
            {data.map((d, i) => (
              <Text key={i} style={lineLabel} numberOfLines={1}>{d.label}</Text>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const chartCard = {
  backgroundColor: CARD_BG,
  borderRadius: 16,
  padding: 16,
  borderWidth: 1,
  borderColor: BORDER,
  marginBottom: 12,
} as const;
const chartTitle = {
  fontSize: 14,
  fontWeight: "600",
  color: MUTED,
  marginBottom: 12,
};
const emptyText = { fontSize: 13, color: MUTED };
const barChartWrap = { gap: 10 };
const barRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 8 };
const barLabel = { width: 90, fontSize: 12, color: theme.foreground, fontWeight: "500" };
const barTrack = {
  flex: 1,
  height: 20,
  backgroundColor: theme.cardBorder,
  borderRadius: 8,
  overflow: "hidden" as const,
  maxWidth: 200,
};
const barFill = {
  height: "100%" as const,
  backgroundColor: EMERALD,
  borderRadius: 8,
};
const barValue = { width: 56, fontSize: 12, color: MUTED, textAlign: "right" as const };
const pieWrap = { flexDirection: "row" as const, alignItems: "center" as const, gap: 16, flexWrap: "wrap" as const };
const pieLegend = { gap: 6 };
const legendRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 };
const legendDot = { width: 10, height: 10, borderRadius: 5 };
const legendText = { fontSize: 13, color: theme.foreground, fontWeight: "500" };
const lineChartWrap = { marginTop: 4 };
const lineLabels = {
  flexDirection: "row" as const,
  justifyContent: "space-between" as const,
  marginTop: 4,
  paddingHorizontal: 4,
};
const lineLabel = { fontSize: 10, color: MUTED, flex: 1, textAlign: "center" as const };

