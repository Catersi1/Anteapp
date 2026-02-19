import "../global.css";
import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import * as Notifications from "expo-notifications";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { View, Text, Platform, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { enableScreens } from "react-native-screens";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SyncProvider } from "@/contexts/SyncContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { SyncStatusBanner } from "@/components/SyncStatusBanner";
import { theme } from "@/lib/theme";

if (Platform.OS === "web") {
  enableScreens(false);
}

const RootWrapper = Platform.OS === "web" ? View : GestureHandlerRootView;

if (Platform.OS !== "web") {
  SplashScreen.preventAutoHideAsync();
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      priority: Notifications.AndroidNotificationPriority.HIGH,
    }),
  });
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: theme.background,
    ...(Platform.OS === "web"
      ? ({ minHeight: "100vh" } as { minHeight: string })
      : {}),
  },
  stackContent: {
    backgroundColor: theme.background,
    ...(Platform.OS === "web"
      ? ({ minHeight: "100vh" } as { minHeight: string })
      : {}),
  },
  errorBox: {
    padding: 24,
    justifyContent: "center",
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#fca5a5",
    marginBottom: 12,
  },
  errorText: {
    fontSize: 16,
    color: theme.foreground,
  },
});

export default function RootLayout() {
  const [webError, setWebError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== "web") {
      SplashScreen.hideAsync();
    }
  }, []);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onError = (event: ErrorEvent) => {
      setWebError(event.message || String(event.error));
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      setWebError(event.reason?.message ?? String(event.reason));
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  if (Platform.OS === "web" && webError) {
    return (
      <View style={[styles.root, styles.errorBox]}>
        <Text style={styles.errorTitle}>Error (web)</Text>
        <Text style={styles.errorText} selectable>
          {webError}
        </Text>
      </View>
    );
  }

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <RootWrapper style={styles.root}>
          <ThemeProvider>
          <SyncProvider>
            <ToastProvider>
            <View className="flex-1" style={styles.root}>
              <SyncStatusBanner />
              <StatusBar style="light" />
              <Stack
            screenOptions={{
              headerStyle: { backgroundColor: theme.background },
              headerTintColor: theme.foreground,
              headerTitleStyle: { fontFamily: "Inter", fontWeight: "600" },
              headerBackVisible: true,
              contentStyle: styles.stackContent,
              gestureEnabled: true,
              fullScreenGestureEnabled: true,
              ...(Platform.OS !== "web"
                ? { animation: "slide_from_right" as const }
                : {}),
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="work-order/[id]"
              options={{ title: "Work Order", headerBackTitle: "Back" }}
            />
            <Stack.Screen
              name="add-work-order"
              options={{ title: "Add Work Order", headerBackTitle: "Cancel" }}
            />
            <Stack.Screen
              name="admin"
              options={{ title: "Admin Dashboard", headerBackTitle: "Back" }}
            />
            <Stack.Screen
              name="customer-verification/[id]"
              options={{
                title: "Customer Verification",
                headerBackTitle: "Back",
                ...(Platform.OS !== "web" ? { presentation: "fullScreenModal" as const } : {}),
              }}
            />
            <Stack.Screen
              name="measure-dimensions"
              options={{
                title: "Measure Dimensions",
                headerBackTitle: "Back",
                ...(Platform.OS !== "web" ? { presentation: "modal" as const } : {}),
              }}
            />
            <Stack.Screen
              name="measure-dimensions/[id]"
              options={{
                title: "Measure",
                headerBackTitle: "Back",
                ...(Platform.OS !== "web" ? { presentation: "fullScreenModal" as const } : {}),
              }}
            />
          </Stack>
            </View>
            </ToastProvider>
          </SyncProvider>
          </ThemeProvider>
        </RootWrapper>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
