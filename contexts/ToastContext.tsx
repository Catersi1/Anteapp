import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { Text, StyleSheet, Animated, Platform } from "react-native";

type ToastType = "success" | "error" | "info";

type ToastContextValue = {
  showToast: (message: string, type?: ToastType) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => {},
    };
  }
  return ctx;
}

const TOAST_DURATION = 2500;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const [type, setType] = useState<ToastType>("success");
  const [opacity] = useState(() => new Animated.Value(0));

  const [slide] = useState(() => new Animated.Value(100));

  const showToast = useCallback((msg: string, t: ToastType = "success") => {
    setMessage(msg);
    setType(t);
    opacity.setValue(0);
    slide.setValue(100);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.spring(slide, {
        toValue: 0,
        useNativeDriver: true,
        tension: 80,
        friction: 12,
      }),
    ]).start();
  }, [opacity, slide]);

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(slide, {
          toValue: 100,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start(() => setMessage(null));
    }, TOAST_DURATION);
    return () => clearTimeout(timer);
  }, [message, opacity, slide]);

  const bg =
    type === "success"
      ? "#22c55e"
      : type === "error"
        ? "#dc2626"
        : "#3b82f6";

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {message != null && (
        <Animated.View
          style={[
            styles.toast,
            {
              backgroundColor: bg,
              opacity,
              transform: [{ translateY: slide }],
            },
          ]}
          pointerEvents="none"
        >
          <Text style={styles.toastText} numberOfLines={2}>
            {message}
          </Text>
        </Animated.View>
      )}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    bottom: Platform.OS === "web" ? 24 : 100,
    left: 16,
    right: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    minHeight: 48,
  },
  toastText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
});
