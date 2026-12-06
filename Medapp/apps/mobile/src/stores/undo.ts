import { create } from "zustand";

/** The last dose marked taken or skipped, offered back for a few seconds. */
type UndoItem = { doseId: string; text: string; key: number };

type UndoState = {
  item: UndoItem | null;
  show: (doseId: string, text: string) => void;
  clear: (doseId?: string) => void;
};

export const useUndo = create<UndoState>((set, get) => ({
  item: null,
  show: (doseId, text) => set({ item: { doseId, text, key: Date.now() } }),
  // With a dose id, only clears if that dose is still the one on offer.
  clear: (doseId) => {
    if (!doseId || get().item?.doseId === doseId) set({ item: null });
  },
}));
