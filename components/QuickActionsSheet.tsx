import React, { useEffect, useRef } from "react";
import {
  View,
  Text,
  Modal,
  TouchableWithoutFeedback,
  StyleSheet,
  Animated,
  Dimensions,
  Platform,
  Pressable,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  Clock,
  Car,
  Receipt,
  Ruler,
  Send,
  Camera,
  ChevronRight,
} from "lucide-react-native";
import { theme } from "@/lib/theme";
import { triggerHaptic } from "@/lib/haptics";

const { height: SCREEN_HEIGHT } = Dimensions.get("window");
const SHEET_MAX_HEIGHT = 420;
const MIN_TOUCH = 48;
const ICON_SIZE = 26;

export interface QuickActionsSheetProps {
  visible: boolean;
  onClose: () => void;
}

type ActionItem = {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  accent: "emerald" | "blue" | "violet" | "amber" | "cyan";
  onPress: () => void;
};

function buildActions(onClose: () => void): ActionItem[] {
  return [
    {
      id: "clock",
      label: "Clock In / Out",
      icon: Clock,
      accent: "emerald",
      onPress: () => {
        triggerHaptic("light");
        onClose();
        router.push("/(tabs)");
      },
    },
    {
      id: "travel",
      label: "Start Travel",
      icon: Car,
      accent: "blue",
      onPress: () => {
        triggerHaptic("light");
        onClose();
        router.push("/(tabs)/map");
      },
    },
    {
      id: "receipt",
      label: "Upload Receipt",
      icon: Receipt,
      accent: "violet",
      onPress: () => {
        triggerHaptic("light");
        onClose();
        router.push("/(tabs)/receipts");
      },
    },
    {
      id: "measurement",
      label: "Measure Dimension",
      icon: Ruler,
      accent: "amber",
      onPress: () => {
        triggerHaptic("light");
        onClose();
        router.push("/measure-dimensions");
      },
    },
    {
      id: "submit",
      label: "Submit WO",
      icon: Send,
      accent: "emerald",
      onPress: () => {
        triggerHaptic("light");
        onClose();
        router.push("/(tabs)");
      },
    },
    {
      id: "note-photo",
      label: "Add Note / Photo",
      icon: Camera,
      accent: "emerald",
      onPress: () => {
        triggerHaptic("light");
        onClose();
        router.push("/(tabs)");
      },
    },
  ];
}

const ACCENT_COLORS: Record<string, string> = {
  emerald: theme.primary,
  blue: "#3b82f6",
  violet: "#8b5cf6",
  amber: "#f59e0b",
  cyan: "#06b6d4",
};

const GROUPS: { title: string; ids: string[] }[] = [
  { title: "Time & Travel", ids: ["clock", "travel"] },
  { title: "Capture", ids: ["receipt", "measurement", "note-photo"] },
  { title: "Submit", ids: ["submit"] },
];

export function QuickActionsSheet({ visible, onClose }: QuickActionsSheetProps) {
  const insets = useSafeAreaInsets();
  const slideAnim = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;
  const allActions = buildActions(onClose);
  const actionsById = Object.fromEntries(allActions.map((a) => [a.id, a]));

  useEffect(() => {
    if (visible) {
      triggerHaptic("light");
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          useNativeDriver: true,
          damping: 28,
          stiffness: 220,
        }),
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: SCREEN_HEIGHT,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, slideAnim, backdropAnim]);

  const backdropStyle = {
    opacity: backdropAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 1],
    }),
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={StyleSheet.absoluteFill} pointerEvents={visible ? "auto" : "none"}>
        <TouchableWithoutFeedback onPress={onClose}>
          <Animated.View style={[styles.backdrop, backdropStyle]} />
        </TouchableWithoutFeedback>
        <Animated.View
          style={[
            styles.sheet,
            {
              paddingBottom: Math.max(insets.bottom, 20),
              maxHeight: SHEET_MAX_HEIGHT,
            },
            {
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          <View style={styles.handleWrap}>
            <View style={styles.handle} />
          </View>
          <Text style={styles.title}>Quick Actions</Text>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {GROUPS.map((group, gIdx) => (
              <View key={group.title} style={styles.group}>
                {gIdx > 0 && <View style={styles.divider} />}
                <Text style={styles.groupTitle}>{group.title}</Text>
                {group.ids.map((id) => {
                  const action = actionsById[id];
                  if (!action) return null;
                  const color = ACCENT_COLORS[action.accent] ?? theme.primary;
                  const Icon = action.icon;
                  return (
                    <Pressable
                      key={action.id}
                      onPress={action.onPress}
                      style={({ pressed }) => [
                        styles.actionRow,
                        pressed && [styles.actionRowPressed, { borderLeftColor: color }],
                      ]}
                    >
                      <View style={[styles.actionIconWrap, { backgroundColor: `${color}22` }]}>
                        <Icon size={ICON_SIZE} color={color} strokeWidth={2} />
                      </View>
                      <Text style={styles.actionLabel}>{action.label}</Text>
                      <ChevronRight size={20} color={theme.mutedForeground} strokeWidth={2} />
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: theme.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: theme.cardBorder,
    paddingHorizontal: 16,
    paddingTop: 8,
    ...(Platform.OS === "ios"
      ? {
          shadowColor: "#000",
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.25,
          shadowRadius: 12,
        }
      : { elevation: 16 }),
  },
  handleWrap: {
    alignItems: "center",
    paddingVertical: 8,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#475569",
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
    color: theme.foreground,
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  scrollContent: { paddingBottom: 8 },
  group: { marginBottom: 8 },
  groupTitle: {
    fontSize: 12,
    fontWeight: "600",
    color: theme.mutedForeground,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  divider: {
    height: 1,
    backgroundColor: theme.cardBorder,
    marginVertical: 12,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: MIN_TOUCH,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: theme.background,
    marginBottom: 4,
    borderLeftWidth: 3,
    borderLeftColor: "transparent",
  },
  actionRowPressed: {
    backgroundColor: "rgba(30, 41, 59, 0.5)",
  },
  actionIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 14,
  },
  actionLabel: {
    flex: 1,
    fontSize: 17,
    fontWeight: "600",
    color: theme.foreground,
  },
  chevronWrap: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
});
