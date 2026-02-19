import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated } from "react-native";
import { theme } from "@/lib/theme";

export function SkeletonCard() {
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.7,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.4,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const opacity = pulse;

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Animated.View style={[styles.line, styles.storeLine, { opacity }]} />
        <Animated.View style={[styles.line, styles.woLine, { opacity }]} />
      </View>
      <View style={styles.middle}>
        <Animated.View style={[styles.badge, { opacity }]} />
        <Animated.View style={[styles.line, styles.countdownLine, { opacity }]} />
      </View>
      <View style={styles.bottom}>
        <Animated.View style={[styles.line, styles.metaLine, { opacity }]} />
        <Animated.View style={[styles.chip, { opacity }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    padding: 16,
    minHeight: 140,
  },
  top: { marginBottom: 12 },
  storeLine: { height: 20, width: "75%", borderRadius: 4, backgroundColor: theme.muted },
  woLine: { height: 12, width: "40%", borderRadius: 4, backgroundColor: theme.muted, marginTop: 6 },
  middle: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  badge: { width: 44, height: 22, borderRadius: 6, backgroundColor: theme.muted },
  countdownLine: { height: 14, width: "50%", borderRadius: 4, backgroundColor: theme.muted },
  bottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  metaLine: { height: 12, width: "35%", borderRadius: 4, backgroundColor: theme.muted },
  chip: { width: 56, height: 24, borderRadius: 8, backgroundColor: theme.muted },
});
