import { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  FlatList,
} from "react-native";
import { router } from "expo-router";
import { getWorkOrders, upsertWorkOrder, getSettings } from "@/lib/storage";
import { scheduleDueDateReminder } from "@/lib/notifications";
import { HARDCODED_WORK_ORDER } from "@/types/workOrder";
import type { WorkOrder } from "@/types/workOrder";
import { BRAND } from "@/lib/branding";
import { theme, textTitle, textMuted, primaryButtonStyle, primaryButtonTextStyle } from "@/lib/theme";
import { sortByUrgency, getDistanceLabel } from "@/lib/queueUtils";
import { getCountdownState } from "@/lib/countdownUtils";
import { WorkOrderQueueCard } from "@/components/WorkOrderQueueCard";
import { SkeletonCard } from "@/components/SkeletonCard";
import { Sparkles } from "lucide-react-native";

const POLL_INTERVAL_MS = 60 * 1000;
const FILTER_OPTIONS = ["Open", "My Active", "Urgent"] as const;
type ListFilter = (typeof FILTER_OPTIONS)[number];
const CARD_GAP = 12;
const TWO_COL_BREAKPOINT = 520;

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ListFilter>("Open");
  const [technicianId, setTechnicianId] = useState<string>("");
  const [refreshing, setRefreshing] = useState(false);

  async function loadOrders(silent = false) {
    if (!silent) setLoading(true);
    if (silent) setRefreshing(true);
    try {
      const stored = await getWorkOrders();
      if (stored.length === 0) {
        const initial = [HARDCODED_WORK_ORDER];
        try {
          await upsertWorkOrder(initial[0]);
        } catch {
          // storage may fail on web
        }
        setOrders(initial);
        if (initial[0].dueDate) {
          scheduleDueDateReminder(
            initial[0].id,
            initial[0].title,
            initial[0].dueDate
          );
        }
      } else {
        setOrders(stored);
      }
    } catch {
      if (!silent) setOrders([HARDCODED_WORK_ORDER]);
    } finally {
      if (!silent) setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadOrders();
  }, []);

  useEffect(() => {
    getSettings().then((s) => setTechnicianId(s.technicianName || ""));
  }, []);

  useEffect(() => {
    const t = setInterval(() => loadOrders(true), POLL_INTERVAL_MS);
    return () => clearInterval(t);
  }, []);

  const filtered = useMemo(() => {
    let list = orders.filter((o) => !o.submitted);
    if (filter === "My Active") {
      list = list.filter(
        (o) => o.assignedToTechnicianId == null || o.assignedToTechnicianId === technicianId
      );
    } else if (filter === "Urgent") {
      list = list.filter((o) => {
        const countdown = getCountdownState(o.dueDate);
        return countdown.urgent || countdown.isOverdue;
      });
    }
    return sortByUrgency(list);
  }, [orders, filter, technicianId]);

  const isTwoCol = width >= TWO_COL_BREAKPOINT;
  const paddingH = 16;
  const cardWidth = isTwoCol ? (width - paddingH * 2 - CARD_GAP) / 2 : width - paddingH * 2;
  const chunked = useMemo(() => {
    if (!isTwoCol) return filtered.map((o) => [o]);
    const rows: WorkOrder[][] = [];
    for (let i = 0; i < filtered.length; i += 2) {
      rows.push(filtered.slice(i, i + 2));
    }
    return rows;
  }, [filtered, isTwoCol]);

  function handleStartTravel(wo: WorkOrder) {
    router.push(`/work-order/${wo.id}`);
  }

  function handleClockIn(wo: WorkOrder) {
    router.push(`/work-order/${wo.id}`);
  }

  if (loading) {
    const skeletonCount = isTwoCol ? 4 : 4;
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.pageTitle}>{BRAND.appTitle}</Text>
          <Text style={styles.pageSubtitle}>{BRAND.tagline}</Text>
        </View>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.skeletonGrid, isTwoCol && styles.skeletonGridTwoCol]}
          showsVerticalScrollIndicator={false}
        >
          {Array.from({ length: skeletonCount }).map((_, i) => (
            <View key={i} style={isTwoCol ? [styles.skeletonCell, { width: cardWidth }] : undefined}>
              <SkeletonCard />
            </View>
          ))}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>{BRAND.appTitle}</Text>
        <Text style={styles.pageSubtitle}>{BRAND.tagline}</Text>
      </View>

      {/* Filter chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterScroll}
        style={styles.filterWrap}
      >
        {FILTER_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt}
            onPress={() => setFilter(opt)}
            style={[styles.chip, filter === opt && styles.chipActive]}
          >
            <Text style={[styles.chipText, filter === opt && styles.chipTextActive]}>
              {opt}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filtered.length === 0 ? (
        <View style={styles.emptyWrap}>
          <View style={styles.emptyIconWrap}>
            <Sparkles size={48} color={theme.primary} strokeWidth={1.5} />
          </View>
          <Text style={styles.emptyTitle}>No orders? Time to shine elsewhere!</Text>
          <Text style={styles.emptySub}>
            {filter === "Open"
              ? "No open work orders right now."
              : filter === "Urgent"
                ? "No urgent orders."
                : "No work orders assigned to you."}
          </Text>
          <TouchableOpacity
            onPress={() => loadOrders()}
            style={[primaryButtonStyle, styles.emptyButton]}
          >
            <Text style={primaryButtonTextStyle}>Refresh / Sync</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={chunked}
          key={isTwoCol ? "2col" : "1col"}
          keyExtractor={(row) => row.map((o) => o.id).join("-")}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item: row }) => (
            <View style={styles.row}>
              {row.map((wo) => (
                <View key={wo.id} style={[styles.cardWrap, { width: isTwoCol ? cardWidth : undefined }]}>
                  <WorkOrderQueueCard
                    workOrder={wo}
                    onStartTravel={handleStartTravel}
                    onClockIn={handleClockIn}
                  />
                </View>
              ))}
              {isTwoCol && row.length === 1 && <View style={{ width: cardWidth }} />}
            </View>
          )}
          ListFooterComponent={
            <TouchableOpacity
              onPress={() => router.push("/add-work-order")}
              style={styles.addButton}
            >
              <Text style={styles.addButtonText}>+ Add New Work Order</Text>
            </TouchableOpacity>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  pageTitle: { ...textTitle, fontSize: 24, marginBottom: 4 },
  pageSubtitle: { fontSize: 17, color: theme.primary, fontWeight: "600" },
  filterWrap: { maxHeight: 48, marginBottom: 8 },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
    paddingRight: 24,
  },
  chip: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 9999,
    backgroundColor: theme.card,
    borderWidth: 1,
    borderColor: theme.cardBorder,
    marginRight: 8,
  },
  chipActive: {
    backgroundColor: theme.glow,
    borderColor: theme.primary,
  },
  chipText: { fontSize: 15, fontWeight: "600", color: theme.mutedForeground },
  chipTextActive: { color: theme.primary },
  scroll: { flex: 1 },
  skeletonGrid: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  skeletonGridTwoCol: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: CARD_GAP,
  },
  skeletonCell: {
    marginBottom: CARD_GAP,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  row: {
    flexDirection: "row",
    gap: CARD_GAP,
    marginBottom: CARD_GAP,
  },
  cardWrap: {
    flex: 1,
  },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  emptyIconWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: theme.glow,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: theme.foreground,
    textAlign: "center",
    marginBottom: 8,
  },
  emptySub: {
    ...textMuted,
    textAlign: "center",
    marginBottom: 24,
  },
  emptyButton: {
    minWidth: 180,
  },
  addButton: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: theme.cardBorder,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    marginBottom: 24,
  },
  addButtonText: { fontSize: 16, color: theme.mutedForeground, fontWeight: "600" },
});
