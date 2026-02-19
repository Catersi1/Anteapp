import { View, Text, ScrollView, StyleSheet } from "react-native";
import { GUIDELINES_COPY } from "@/lib/branding";
import { BrandFooter } from "@/components/BrandFooter";

export default function GuidelinesScreen() {
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>General Guidelines</Text>
      <View style={styles.card}>
        <Text style={styles.body}>{GUIDELINES_COPY}</Text>
      </View>
      <BrandFooter />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#020617" },
  content: { padding: 24, paddingBottom: 40 },
  title: { fontSize: 22, fontWeight: "700", color: "#f1f5f9", marginBottom: 16 },
  card: {
    backgroundColor: "#0b122a",
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: "rgba(30, 41, 59, 0.5)",
  },
  body: { fontSize: 16, color: "#e2e8f0", lineHeight: 26 },
});
