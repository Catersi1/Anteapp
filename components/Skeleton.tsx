import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated } from "react-native";
import { theme } from "@/lib/theme";

export function Skeleton({
  width,
  height = 16,
  style,
  borderRadius,
}: {
  width?: number | string;
  height?: number;
  style?: object;
  borderRadius?: number;
}) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.7, duration: 600, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 600, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.skeleton,
        { width: width ?? "100%", height, borderRadius: borderRadius ?? theme.radius.md, opacity },
        style,
      ]}
    />
  );
}

export function SkeletonBlock({ height = 120 }: { height?: number }) {
  return <Skeleton width="100%" height={height} borderRadius={12} />;
}

export function SkeletonRow({ count = 3 }: { count?: number }) {
  return (
    <View style={styles.row}>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} width={`${100 / count}%`} height={14} style={{ marginHorizontal: 2 }} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  skeleton: { backgroundColor: theme.cardBorder },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
});
