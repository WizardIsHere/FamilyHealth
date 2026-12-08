// Dose taps made with no signal wait here and are sent when the phone is back online.
// The tap's real time travels with it, so a dose taken at 8:05 in a lift still reads 8:05.

export type QueuedDose = {
  doseId: string;
  action: "take" | "skip";
  /** When the tap happened (ISO), sent as takenAt for a take. */
  at: string;
  note?: string;
  self?: boolean;
  name: string;
};

/** fetch rejects with a TypeError when there is no connection; a server reply is never one. */
export const isNetworkError = (e: unknown) => e instanceof TypeError;

/** The last tap on a dose wins: taking then skipping leaves one skip. */
export const enqueue = (list: QueuedDose[], item: QueuedDose): QueuedDose[] => [...list.filter((q) => q.doseId !== item.doseId), item];

/** Undoing a dose that never left the phone just forgets the tap. */
export const dequeue = (list: QueuedDose[], doseId: string): { list: QueuedDose[]; removed: boolean } => {
  const next = list.filter((q) => q.doseId !== doseId);
  return { list: next, removed: next.length !== list.length };
};

/**
 * Sends the queue in order. A network failure stops and keeps the rest; a refusal from
 * the server (dose gone, no access, bad time) drops that tap, since retrying can't help.
 */
export async function flushQueue(list: QueuedDose[], send: (q: QueuedDose) => Promise<void>): Promise<{ left: QueuedDose[]; sent: number; dropped: number }> {
  let sent = 0;
  let dropped = 0;
  for (let i = 0; i < list.length; i++) {
    try {
      await send(list[i]);
      sent++;
    } catch (e) {
      if (isNetworkError(e)) return { left: list.slice(i), sent, dropped };
      dropped++;
    }
  }
  return { left: [], sent, dropped };
}
