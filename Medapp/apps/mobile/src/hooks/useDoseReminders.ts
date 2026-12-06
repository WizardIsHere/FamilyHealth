import { useEffect, useMemo } from "react";
import { AppState, Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { useQueries, useQueryClient } from "@tanstack/react-query";
import type { DoseDto } from "@familyhealth/shared";
import { api } from "../api/client";
import { keys, useDoseAction, useFamilies } from "../api/hooks";
import { useSession } from "../stores/session";
import { addDays, clock, todayDay, toDay } from "../lib/dates";
import { planReminders, type PlannedReminder } from "../lib/reminders";
import { useSpeech } from "../lib/speech";

// Reminders at dose time, scheduled on the phone of the person who takes the medicine:
// the phone in Member Mode, or a family member signed in with their own account.
// They are local notifications, so they fire with no signal and never leave the phone.
// Caregivers' phones get none of these; they get the server's missed-dose alerts.

const CHANNEL = "doses";
const CATEGORY = "dose";
const TAKE_ACTION = "take";
const DAYS_AHEAD = 3;

let setUp: Promise<void> | null = null;
function setUpOnce() {
  setUp ??= (async () => {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: "Medicine reminders",
        importance: Notifications.AndroidImportance.HIGH,
        sound: "default",
        vibrationPattern: [0, 400, 200, 400],
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }
    await Notifications.setNotificationCategoryAsync(CATEGORY, [
      { identifier: TAKE_ACTION, buttonTitle: "I took it", options: { opensAppToForeground: true } },
    ]);
  })().catch((err) => {
    setUp = null;
    throw err;
  });
  return setUp;
}

async function allowed() {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Replaces every dose reminder on this phone with `plan`. */
async function schedule(plan: PlannedReminder[]) {
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing.filter((n) => n.content.data?.kind === "dose").map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
  );
  if (plan.length === 0 || !(await allowed())) return;
  await setUpOnce();
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: { title: r.title, body: r.body, data: r.data, sound: "default", categoryIdentifier: CATEGORY },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
  }
}

const timeLabel = (iso: string) => {
  const c = clock(iso);
  return `${c.time} ${c.meridiem}`;
};

/** Whose medicines this phone reminds about, if anyone's. */
function useReminderMember() {
  const user = useSession((s) => s.user);
  const memberMode = useSession((s) => s.memberMode);
  const memberModeId = useSession((s) => s.memberModeId);
  const families = useFamilies();
  if (Platform.OS === "web" || !user) return null;
  if (memberMode && memberModeId) return memberModeId;
  return families.data?.find((f) => f.role === "MEMBER" && f.myMemberId)?.myMemberId ?? null;
}

export function useDoseReminders() {
  const memberId = useReminderMember();
  const qc = useQueryClient();
  const act = useDoseAction();
  const today = todayDay();
  const days = useMemo(() => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i)), [today]);

  const results = useQueries({
    queries: days.map((day) => ({
      queryKey: keys.doses(memberId ?? "", day),
      queryFn: () => api.get<DoseDto[]>(`/members/${memberId}/doses?date=${day}`),
      enabled: !!memberId,
    })),
  });
  const ready = results.every((r) => r.isSuccess);
  const doses = results.flatMap((r) => r.data ?? []);
  // A string, so the effect below re-runs only when what would be scheduled changes.
  const signature = memberId && ready ? JSON.stringify(doses.map((d) => [d.dueAt, d.status, d.medicationName, d.strength, d.quantity, d.instructions])) : memberId ? null : "none";

  useEffect(() => {
    if (Platform.OS === "web" || signature === null) return;
    const plan = memberId ? planReminders(memberId, doses, new Date(), timeLabel) : [];
    schedule(plan).catch((err) => console.warn("could not schedule dose reminders", err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, memberId]);

  // Coming back to the app: refresh, so doses marked on another phone drop their reminders.
  useEffect(() => {
    if (!memberId) return;
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") qc.invalidateQueries({ queryKey: ["doses", memberId] });
    });
    return () => sub.remove();
  }, [memberId, qc]);

  // Tapping a reminder, or its "I took it" button.
  useEffect(() => {
    if (Platform.OS === "web") return;
    const handle = async (response: Notifications.NotificationResponse) => {
      const data = response.notification.request.content.data as { kind?: string; memberId?: string; dueAt?: string } | undefined;
      Notifications.clearLastNotificationResponse();
      if (data?.kind !== "dose" || !data.memberId || !data.dueAt) return;
      if (response.actionIdentifier !== TAKE_ACTION) {
        useSpeech.getState().requestAutoRead();
        return;
      }
      // Reminders can name a dose before the server has created it, so match by time.
      const day = toDay(new Date(data.dueAt));
      const list = await api.get<DoseDto[]>(`/members/${data.memberId}/doses?date=${day}`);
      qc.setQueryData(keys.doses(data.memberId, day), list);
      for (const d of list) {
        if (d.dueAt === data.dueAt && !d.planned && (d.status === "PENDING" || d.status === "MISSED")) act.mutate({ id: d.id, action: "take" });
      }
    };
    const cold = Notifications.getLastNotificationResponse();
    if (cold) handle(cold).catch(() => {});
    const sub = Notifications.addNotificationResponseReceivedListener((r) => handle(r).catch(() => {}));
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

/** Mounted once in the root layout. */
export function DoseReminders() {
  useDoseReminders();
  return null;
}
