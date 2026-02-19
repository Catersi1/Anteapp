import { Tabs } from "expo-router";
import { View, StyleSheet, Pressable, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Home,
  Map,
  BarChart3,
  Receipt,
  Settings,
  Plus,
} from "lucide-react-native";
import { QuickActionsProvider, useQuickActions } from "@/contexts/QuickActionsContext";
import { ClockedInBanner } from "@/components/ClockedInBanner";
import { theme } from "@/lib/theme";
import { triggerHaptic } from "@/lib/haptics";

const TAB_ICON_SIZE = 28;

function TabBarButtonWithLongPress(props: {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  focused?: boolean;
  style?: object;
}) {
  const { openSheet } = useQuickActions();
  const { children, onPress, onLongPress, focused, style, ...rest } = props;

  const handleLongPress = (e: unknown) => {
    triggerHaptic("light");
    openSheet();
    if (typeof onLongPress === "function") (onLongPress as (e: unknown) => void)(e);
  };

  return (
    <Pressable
      {...rest}
      onPress={onPress}
      onLongPress={handleLongPress}
      delayLongPress={400}
      style={[styles.tabButton, focused && styles.tabButtonActive, style]}
    >
      {children}
      {focused && <View style={styles.tabIndicator} />}
    </Pressable>
  );
}

function FAB() {
  const { openSheet } = useQuickActions();

  const handlePress = () => {
    triggerHaptic("light");
    openSheet();
  };

  return (
    <Pressable
      onPress={handlePress}
      style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
    >
      <Plus size={28} color="#fff" strokeWidth={2.5} />
    </Pressable>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <QuickActionsProvider>
      <View style={styles.container}>
        <ClockedInBanner />
        <Tabs
          screenOptions={{
            headerStyle: { backgroundColor: theme.background },
            headerTintColor: theme.foreground,
            tabBarStyle: [
              styles.tabBar,
              { paddingBottom: Math.max(insets.bottom, 8), height: 56 + Math.max(insets.bottom, 8) },
            ],
            tabBarActiveTintColor: theme.primary,
            tabBarInactiveTintColor: theme.mutedForeground,
            tabBarLabelStyle: { fontWeight: "600", fontSize: 11 },
            tabBarIconStyle: { marginBottom: -2 },
            tabBarButton: (props) => (
              <TabBarButtonWithLongPress
                onPress={props.onPress}
                onLongPress={props.onLongPress}
                focused={props["aria-selected"] ?? false}
                style={props.style}
              >
                {props.children}
              </TabBarButtonWithLongPress>
            ),
          }}
        >
          <Tabs.Screen
            name="index"
            options={{
              title: "Home",
              tabBarIcon: ({ color, focused }) => (
                <Home size={TAB_ICON_SIZE} color={color} strokeWidth={focused ? 2.5 : 2} />
              ),
            }}
          />
          <Tabs.Screen
            name="map"
            options={{
              title: "Map",
              tabBarIcon: ({ color, focused }) => (
                <Map size={TAB_ICON_SIZE} color={color} strokeWidth={focused ? 2.5 : 2} />
              ),
            }}
          />
          <Tabs.Screen
            name="dashboard"
            options={{
              title: "Dashboard",
              tabBarIcon: ({ color, focused }) => (
                <BarChart3 size={TAB_ICON_SIZE} color={color} strokeWidth={focused ? 2.5 : 2} />
              ),
            }}
          />
          <Tabs.Screen
            name="receipts"
            options={{
              title: "Receipts",
              tabBarIcon: ({ color, focused }) => (
                <Receipt size={TAB_ICON_SIZE} color={color} strokeWidth={focused ? 2.5 : 2} />
              ),
            }}
          />
          <Tabs.Screen
            name="settings"
            options={{
              title: "Settings",
              tabBarIcon: ({ color, focused }) => (
                <Settings size={TAB_ICON_SIZE} color={color} strokeWidth={focused ? 2.5 : 2} />
              ),
            }}
          />
          <Tabs.Screen
            name="guidelines"
            options={{
              href: null,
              title: "Guidelines",
            }}
          />
        </Tabs>
        <View style={[styles.fabContainer, { bottom: 56 + Math.max(insets.bottom, 8) + 12 }]}>
          <FAB />
        </View>
      </View>
    </QuickActionsProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabBar: {
    backgroundColor: theme.card,
    borderTopWidth: 1,
    borderTopColor: theme.cardBorder,
    ...(Platform.OS === "ios"
      ? {
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 8,
        }
      : { elevation: 8 }),
  },
  tabButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 8,
    minHeight: 48,
  },
  tabButtonActive: {
    // Active tint handled by icon color
  },
  tabIndicator: {
    position: "absolute",
    bottom: 0,
    left: "20%",
    right: "20%",
    height: 3,
    borderRadius: 2,
    backgroundColor: theme.primary,
    shadowColor: theme.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 4,
    elevation: 2,
  },
  fabContainer: {
    position: "absolute",
    right: 20,
    alignSelf: "center",
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.primary,
    alignItems: "center",
    justifyContent: "center",
    ...(Platform.OS === "ios"
      ? {
          shadowColor: theme.primary,
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.35,
          shadowRadius: 8,
        }
      : { elevation: 8 }),
  },
  fabPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
});
