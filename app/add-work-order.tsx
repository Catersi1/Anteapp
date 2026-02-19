import { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
  Modal,
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { getSettings, getWorkOrders, upsertWorkOrder } from "@/lib/storage";
import { useToast } from "@/contexts/ToastContext";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { FieldInput } from "@/components/FieldInput";
import { FieldSwitch } from "@/components/FieldSwitch";
import type { WorkOrder, WorkOrderChecklist } from "@/types/workOrder";
import { EMPTY_CHECKLIST } from "@/types/workOrder";
import { WO_TEMPLATES, type WorkOrderTemplate } from "@/lib/woTemplates";

const MIN_TOUCH_TARGET = 48;

export default function AddWorkOrderScreen() {
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [address, setAddress] = useState("");
  const [description, setDescription] = useState("");
  const [clientWoNumber, setClientWoNumber] = useState("");
  const [nte, setNte] = useState("");
  const [due, setDue] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [involvesLighting, setInvolvesLighting] = useState(false);
  const [officeInstructions, setOfficeInstructions] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<WorkOrderTemplate | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);

  useEffect(() => {
    loadDefaults();
  }, []);

  function applyTemplate(template: WorkOrderTemplate | null) {
    if (!template) {
      setSelectedTemplate(null);
      setTemplateModalOpen(false);
      return;
    }
    setSelectedTemplate(template);
    setDescription(template.description);
    const hint = template.titleHint.replace("[Location]", location.trim() || "[Location]");
    if (!title.trim()) setTitle(hint);
    setTemplateModalOpen(false);
  }

  async function loadDefaults() {
    const settings = await getSettings();
    if (settings.defaultStore) {
      setLocation(settings.defaultStore);
    }
    if (settings.quickAddTemplate) {
      setDescription(settings.quickAddTemplate);
    }
    setIsAdmin(settings.isAdmin ?? false);
  }

  function formatDueDateFromInput(val: string): string | undefined {
    if (!val.trim()) return undefined;
    const d = new Date(val);
    return isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
  }

  async function handleSubmit() {
    const trimmedTitle = title.trim();
    const trimmedLocation = location.trim();
    const trimmedDescription = description.trim();
    const trimmedClientWo = clientWoNumber.trim();
    const trimmedNte = nte.trim();
    const trimmedDue = due.trim();

    if (!trimmedTitle) {
      Alert.alert("Required", "Title is required.");
      return;
    }
    if (!trimmedLocation) {
      Alert.alert("Required", "Location (store) is required.");
      return;
    }
    if (!trimmedDescription) {
      Alert.alert("Required", "Description is required.");
      return;
    }
    if (!trimmedClientWo) {
      Alert.alert("Required", "Client WO # is required.");
      return;
    }
    if (!trimmedNte) {
      Alert.alert("Required", "NTE is required.");
      return;
    }
    if (!trimmedDue) {
      Alert.alert("Required", "Due date is required.");
      return;
    }

    setSubmitting(true);
    try {
      const orders = await getWorkOrders();
      const id = `wo-${Date.now()}`;

      const checklist: WorkOrderChecklist = { ...EMPTY_CHECKLIST };

      const newOrder: WorkOrder = {
        id,
        title: trimmedTitle,
        location: trimmedLocation,
        address: address.trim() || undefined,
        description: trimmedDescription,
        clientWoNumber: trimmedClientWo,
        nte: trimmedNte,
        due: trimmedDue,
        dueDate: formatDueDateFromInput(dueDate) || undefined,
        involvesLighting,
        checklist,
        submitted: false,
        officeInstructions: officeInstructions.trim() || undefined,
      };

      await upsertWorkOrder(newOrder);
      toast.showToast("Work order created", "success");
      router.replace(`/work-order/${id}`);
    } catch {
      Alert.alert("Error", "Could not save work order.");
      toast.showToast("Could not save work order", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-slate-900"
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.form}>
        <View style={styles.field}>
          <Text style={styles.fieldLabel}>Job template (optional)</Text>
          <TouchableOpacity
            onPress={() => setTemplateModalOpen(true)}
            style={styles.templateTrigger}
          >
            <Text style={[styles.templateTriggerText, !selectedTemplate && styles.templatePlaceholder]}>
              {selectedTemplate ? selectedTemplate.label : "Select template…"}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#94a3b8" />
          </TouchableOpacity>
          {selectedTemplate && (
            <Text style={styles.templatePhotoNote}>Photos: {selectedTemplate.photosNote}</Text>
          )}
        </View>

        <Modal visible={templateModalOpen} transparent animationType="fade">
          <TouchableOpacity
            activeOpacity={1}
            style={styles.modalOverlay}
            onPress={() => setTemplateModalOpen(false)}
          >
            <View style={styles.templateModalCard} onStartShouldSetResponder={() => true}>
              <Text style={styles.templateModalTitle}>MCS-style job template</Text>
              <TouchableOpacity
                onPress={() => applyTemplate(null)}
                style={styles.templateOption}
              >
                <Text style={styles.templateOptionText}>None — fill manually</Text>
              </TouchableOpacity>
              {WO_TEMPLATES.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => applyTemplate(t)}
                  style={styles.templateOption}
                >
                  <Text style={styles.templateOptionText}>{t.label}</Text>
                  <Text style={styles.templateOptionSub} numberOfLines={1}>{t.photosNote}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity onPress={() => setTemplateModalOpen(false)} style={styles.templateCancel}>
                <Text style={styles.templateCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>

        <FormField
          label="Title *"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g., Ante - CVS - 379560 - DUE 2/17"
        />
        <FormField
          label="Location (Store) *"
          value={location}
          onChangeText={setLocation}
          placeholder="e.g., CVS Store 379560"
        />
        <FormField
          label="Address"
          value={address}
          onChangeText={setAddress}
          placeholder="e.g., 123 Main St, City, ST 12345"
        />
        <FormField
          label="Description *"
          value={description}
          onChangeText={setDescription}
          placeholder="Work order details..."
          multiline
          numberOfLines={4}
        />
        <FormField
          label="Client WO # *"
          value={clientWoNumber}
          onChangeText={setClientWoNumber}
          placeholder="e.g., 341327683"
          keyboardType="numeric"
        />
        <FormField
          label="NTE *"
          value={nte}
          onChangeText={setNte}
          placeholder="e.g., $850.00"
        />
        <FormField
          label="Due (Display) *"
          value={due}
          onChangeText={setDue}
          placeholder="e.g., February 17"
        />
        <FormField
          label="Due Date (YYYY-MM-DD)"
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="e.g., 2025-02-17"
        />
        {isAdmin && (
          <FormField
            label="Office Instructions / Notes"
            value={officeInstructions}
            onChangeText={setOfficeInstructions}
            placeholder="Instructions for the technician (optional)..."
            multiline
            numberOfLines={4}
          />
        )}
        <FieldSwitch
          label="Involves Lighting"
          value={involvesLighting}
          onValueChange={setInvolvesLighting}
        />

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={submitting}
          style={[styles.submitButton, submitting && styles.submitDisabled]}
          className="bg-emerald-500 rounded-2xl py-5 items-center justify-center"
        >
          {submitting ? (
            <LoadingSpinner size="small" />
          ) : (
            <Ionicons name="add-circle" size={28} color="white" />
          )}
          <Text style={styles.submitText}>
            {submitting ? "Creating…" : "Create Work Order"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.returnButton}
          className="border-2 border-slate-600 rounded-2xl py-4 mt-3 items-center justify-center"
        >
          <Ionicons name="arrow-back" size={24} color="#94a3b8" />
          <Text style={styles.returnText}>Return to Work Orders</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  numberOfLines,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  numberOfLines?: number;
  keyboardType?: "numeric";
}) {
  return (
    <FieldInput
      label={label}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      multiline={multiline}
      numberOfLines={numberOfLines}
      keyboardType={keyboardType}
    />
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: 40 },
  form: {
    padding: 16,
  },
  field: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#94a3b8",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#1e293b",
    borderRadius: 12,
    padding: 16,
    color: "#f8fafc",
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#334155",
  },
  inputMultiline: {
    minHeight: 100,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 4,
    marginBottom: 24,
  },
  switchLabel: {
    fontSize: 16,
    color: "#f8fafc",
  },
  submitButton: {
    minHeight: MIN_TOUCH_TARGET * 2,
  },
  submitDisabled: {
    opacity: 0.6,
  },
  submitText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    marginTop: 8,
  },
  returnButton: {
    minHeight: MIN_TOUCH_TARGET * 2,
    marginTop: 12,
  },
  returnText: {
    color: "#94a3b8",
    fontSize: 16,
    fontWeight: "600",
    marginTop: 6,
  },
  templateTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#1e293b",
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: "#334155",
    minHeight: MIN_TOUCH_TARGET,
  },
  templateTriggerText: { fontSize: 16, color: "#f8fafc" },
  templatePlaceholder: { color: "#64748b" },
  templatePhotoNote: { fontSize: 12, color: "#22c55e", marginTop: 6 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 24,
  },
  templateModalCard: {
    backgroundColor: "#1e293b",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#334155",
    maxHeight: "80%",
  },
  templateModalTitle: { fontSize: 18, fontWeight: "700", color: "#f8fafc", marginBottom: 16 },
  templateOption: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
  },
  templateOptionText: { fontSize: 16, fontWeight: "600", color: "#f8fafc" },
  templateOptionSub: { fontSize: 12, color: "#94a3b8", marginTop: 4 },
  templateCancel: { paddingVertical: 16, alignItems: "center", marginTop: 8 },
  templateCancelText: { fontSize: 15, color: "#94a3b8" },
});
