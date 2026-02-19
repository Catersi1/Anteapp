import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

const isWeb = Platform.OS === "web";

export async function ensureNotificationChannel(): Promise<void> {
  if (isWeb) return;
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("work-orders", {
      name: "Work Order Reminders",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export async function requestNotificationPermissions(): Promise<boolean> {
  if (isWeb) return false;
  await ensureNotificationChannel();
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === "granted") return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === "granted";
}

export async function scheduleDueDateReminder(
  workOrderId: string,
  title: string,
  dueDate: string
): Promise<string | null> {
  const granted = await requestNotificationPermissions();
  if (!granted) return null;

  const date = new Date(dueDate);
  const now = new Date();
  if (date <= now) return null;

  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title: "Work Order Due",
      body: `${title} – Due ${dueDate}`,
      data: { workOrderId },
    },
    trigger: {
      date,
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      channelId: "work-orders",
    },
  });
  return id;
}

export async function cancelNotification(notificationId: string): Promise<void> {
  if (isWeb) return;
  await Notifications.cancelScheduledNotificationAsync(notificationId);
}
