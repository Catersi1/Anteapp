import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Animated, Platform } from "react-native";

type Size = "small" | "medium" | "large";

const SIZES: Record<Size, number> = { small: 20, medium: 32, large: 44 };

export function LoadingSpinner({ size = "medium" }: { size?: Size }) {
  const spin = useRef(new Animated.Value(0)).current;
  const dim = SIZES[size];

  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [spin]);

  const rotate = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <Animated.View
      style={[
        styles.ring,
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          borderWidth: Math.max(2, Math.floor(dim / 10)),
        },
        { transform: [{ rotate }] },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  ring: {
    borderColor: "#334155",
    borderTopColor: "#22c55e",
  },
});
