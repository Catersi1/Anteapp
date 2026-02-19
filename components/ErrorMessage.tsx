import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Animated } from "react-native";
import { theme } from "@/lib/theme";

export interface ErrorMessageProps {
  message: string;
  shake?: boolean;
}

export function ErrorMessage({ message, shake = true }: ErrorMessageProps) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!shake || !message) return;
    const s = 8;
    Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 50, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 2, duration: 50, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 3, duration: 50, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 4, duration: 50, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [message, shake, anim]);

  const translateX = anim.interpolate({
    inputRange: [0, 1, 2, 3, 4],
    outputRange: [0, s, -s, s, 0],
  });

  if (!message) return null;

  return (
    <Animated.View style={[styles.wrap, { transform: [{ translateX }] }]}>
      <Text style={styles.text}>{message}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8 },
  text: {
    fontSize: 15,
    color: theme.destructive,
    fontWeight: "500",
  },
});
