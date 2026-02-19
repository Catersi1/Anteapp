import { Platform } from "react-native";

/** Light haptic feedback for native feel. Uses navigator.vibrate on web; expo-haptics on native if available. */
export function triggerHaptic(type: "light" | "medium" = "light") {
  if (Platform.OS === "web") {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      (navigator as { vibrate: (pattern: number | number[]) => boolean }).vibrate(10);
    }
    return;
  }
  // Native: try expo-haptics (add expo-haptics for full support)
  try {
    const Haptics = require("expo-haptics");
    const style = type === "light"
      ? (Haptics.ImpactFeedbackStyle?.Light ?? 1)
      : (Haptics.ImpactFeedbackStyle?.Medium ?? 2);
    Haptics.impactAsync?.(style);
  } catch {
    // expo-haptics not installed
  }
}
