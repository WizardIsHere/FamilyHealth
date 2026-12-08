import { create } from "zustand";
import { storage } from "../storage";
import { api } from "../api/client";
import { dequeue, enqueue, flushQueue, type QueuedDose } from "../lib/offlineQueue";

const KEY = "familyhealth.offline";

type OfflineState = {
  items: QueuedDose[];
  flushing: boolean;
  hydrate: () => Promise<void>;
  add: (item: QueuedDose) => void;
  /** Forgets a queued tap; true if there was one. */
  remove: (doseId: string) => boolean;
  /** Sends what's waiting; returns how many went through. */
  flush: () => Promise<number>;
};

const save = (items: QueuedDose[]) => (items.length ? storage.setItem(KEY, JSON.stringify(items)) : storage.deleteItem(KEY)).catch(() => {});

export const useOffline = create<OfflineState>((set, get) => ({
  items: [],
  flushing: false,
  hydrate: async () => {
    try {
      const raw = await storage.getItem(KEY);
      if (raw) set({ items: [...JSON.parse(raw) as QueuedDose[], ...get().items] });
    } catch {
      // unreadable queue: start empty
    }
  },
  add: (item) => {
    const items = enqueue(get().items, item);
    set({ items });
    save(items);
  },
  remove: (doseId) => {
    const { list, removed } = dequeue(get().items, doseId);
    if (removed) {
      set({ items: list });
      save(list);
    }
    return removed;
  },
  flush: async () => {
    if (get().flushing || get().items.length === 0) return 0;
    set({ flushing: true });
    try {
      const batch = get().items;
      const r = await flushQueue(batch, (q) =>
        api.post(`/doses/${q.doseId}/${q.action}`, { takenAt: q.action === "take" ? q.at : undefined, note: q.note, self: q.self }).then(() => {})
      );
      // Taps added while sending stay; the ones handled (sent or refused) go.
      const items = get().items.filter((q) => !batch.includes(q) || r.left.includes(q));
      set({ items });
      await save(items);
      return r.sent;
    } finally {
      set({ flushing: false });
    }
  },
}));
