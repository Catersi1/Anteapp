import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Switch,
} from "react-native";
import Constants from "expo-constants";
import { Ionicons } from "@expo/vector-icons";
import { getSettings, saveSettings, type AppSettings } from "@/lib/storage";
import { router } from "expo-router";
import { useToast } from "@/contexts/ToastContext";
import { BRAND } from "@/lib/branding";
import { BrandFooter } from "@/components/BrandFooter";
import { theme, textTitle, textMuted } from "@/lib/theme";

const APP_VERSION = Constants.expoConfig?.version ?? "1.2";
const VERSION_LABEL = "v1.2 — Enhanced for Shine";

export default function SettingsScreen() {
  const toast = useToast();
  const [settings, setSettings] = useState<AppSettings>({
    technicianName: "Ante",
    defaultStore: "",
    quickAddTemplate: "",
    isAdmin: false,
    role: "technician",
  });

  useEffect(() => {
    getSettings().then(setSettings);
  }, []);

  async function updateSettings(updates: Partial<AppSettings>) {
    const next = { ...settings, ...updates };
    setSettings(next);
    await saveSettings(next);
    toast.showToast("Settings saved", "success");
  }

  return (
    <ScrollView
      style={styles.scrollBg}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[textTitle, styles.screenTitle]}>{BRAND.fullTitle}</Text>
      <Text style={styles.screenSubtitle}>Settings</Text>

      <View className="mb-6">
        <Text className="text-slate-400 text-sm mb-2">Technician Name</Text>
        <TextInput
          value={settings.technicianName}
          onChangeText={(t) => updateSettings({ technicianName: t })}
          placeholder="Ante"
          placeholderTextColor="#64748b"
          className="bg-slate-800 rounded-xl p-4 text-white border border-slate-600"
        />
      </View>

      <View className="mb-6">
        <Text className="text-slate-400 text-sm mb-2">Default Store</Text>
        <TextInput
          value={settings.defaultStore}
          onChangeText={(t) => updateSettings({ defaultStore: t })}
          placeholder="e.g., CVS 379560"
          placeholderTextColor="#64748b"
          className="bg-slate-800 rounded-xl p-4 text-white border border-slate-600"
        />
      </View>

      <View style={styles.switchRow}>
        <Text className="text-slate-300 flex-1">Office / Admin role</Text>
        <Switch
          value={settings.isAdmin}
          onValueChange={(v) => updateSettings({ isAdmin: v })}
          trackColor={{ false: "#334155", true: "#22c55e" }}
          thumbColor="#fff"
        />
      </View>
      <Text className="text-slate-500 text-xs mb-4 -mt-2">
        Admin can edit "Office Instructions" on work orders. Technicians see them read-only.
      </Text>

      <View className="mb-4">
        <Text className="text-slate-400 text-sm mb-2">Role</Text>
        <View className="flex-row gap-2">
          <TouchableOpacity
            onPress={() => updateSettings({ role: "technician" })}
            className={`flex-1 py-3 rounded-xl border-2 ${settings.role === "technician" ? "bg-slate-600 border-emerald-500" : "bg-slate-800 border-slate-600"}`}
          >
            <Text className={`text-center font-semibold ${settings.role === "technician" ? "text-white" : "text-slate-400"}`}>Technician</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => updateSettings({ role: "admin" })}
            className={`flex-1 py-3 rounded-xl border-2 ${settings.role === "admin" ? "bg-slate-600 border-emerald-500" : "bg-slate-800 border-slate-600"}`}
          >
            <Text className={`text-center font-semibold ${settings.role === "admin" ? "text-white" : "text-slate-400"}`}>Admin</Text>
          </TouchableOpacity>
        </View>
      </View>

      {settings.role === "admin" && (
        <TouchableOpacity
          onPress={() => router.push("/admin")}
          className="mb-6 py-4 rounded-xl bg-emerald-600 border border-emerald-500 flex-row items-center justify-center gap-2"
        >
          <Ionicons name="shield-checkmark" size={22} color="#fff" />
          <Text className="text-white font-semibold">Open Admin Dashboard</Text>
        </TouchableOpacity>
      )}

      <View className="mb-6">
        <Text className="text-slate-400 text-sm mb-2">Quick-Add WO Template</Text>
        <TextInput
          value={settings.quickAddTemplate}
          onChangeText={(t) => updateSettings({ quickAddTemplate: t })}
          placeholder="Template for new work orders..."
          placeholderTextColor="#64748b"
          multiline
          numberOfLines={3}
          className="bg-slate-800 rounded-xl p-4 text-white border border-slate-600 min-h-[100px]"
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardText}>
          Offline-first: all data is stored locally. Every submit is queued
          for sync—no data loss. Real-time sync when online. Photo evidence
          and transparency built in.
        </Text>
      </View>

      <TouchableOpacity
        onPress={() => router.push("/(tabs)/guidelines")}
        style={styles.guidelinesLink}
      >
        <Text style={styles.guidelinesLinkText}>General Guidelines</Text>
      </TouchableOpacity>

      <View style={styles.versionRow}>
        <Text style={styles.versionLabel}>Version</Text>
        <Text style={styles.versionValue}>{VERSION_LABEL}</Text>
      </View>

      <BrandFooter />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, paddingBottom: 40 },
  screenTitle: { marginBottom: 4 },
  screenSubtitle: { fontSize: 17, color: theme.mutedForeground, marginBottom: 24 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  scrollBg: { flex: 1, backgroundColor: theme.background },
  card: {
    backgroundColor: theme.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  cardText: { ...textMuted, fontSize: 15, lineHeight: 22 },
  guidelinesLink: {
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  guidelinesLinkText: { fontSize: 15, color: theme.primary, fontWeight: "600" },
  versionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#334155",
  },
  guidelinesLink: {
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.cardBorder,
  },
  guidelinesLinkText: { fontSize: 15, color: theme.primary, fontWeight: "600" },
  versionLabel: { ...textMuted, fontSize: 13 },
  versionValue: { fontSize: 14, color: theme.foreground, fontWeight: "600" },
});
