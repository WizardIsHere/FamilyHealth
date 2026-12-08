import assert from "node:assert/strict";
import { test } from "node:test";
import { dequeue, enqueue, flushQueue, isNetworkError, type QueuedDose } from "../src/lib/offlineQueue.ts";

const tap = (doseId: string, action: "take" | "skip" = "take"): QueuedDose => ({ doseId, action, at: "2026-12-08T02:35:00.000Z", name: "Metformin" });

test("the last tap on a dose wins", () => {
  const list = enqueue(enqueue([tap("a")], tap("b")), tap("a", "skip"));
  assert.deepEqual(list.map((q) => [q.doseId, q.action]), [["b", "take"], ["a", "skip"]]);
});

test("undoing a queued tap forgets it; an unqueued dose reports nothing removed", () => {
  assert.deepEqual(dequeue([tap("a"), tap("b")], "a").list.map((q) => q.doseId), ["b"]);
  assert.equal(dequeue([tap("a")], "a").removed, true);
  assert.equal(dequeue([tap("a")], "z").removed, false);
});

test("flushing sends in order and stops at a lost connection", async () => {
  const seen: string[] = [];
  const r = await flushQueue([tap("a"), tap("b"), tap("c")], async (q) => {
    if (q.doseId === "b") throw new TypeError("Failed to fetch");
    seen.push(q.doseId);
  });
  assert.deepEqual(seen, ["a"]);
  assert.deepEqual(r.left.map((q) => q.doseId), ["b", "c"]);
  assert.equal(r.sent, 1);
});

test("a refusal from the server drops that tap and carries on", async () => {
  const r = await flushQueue([tap("a"), tap("b")], async (q) => {
    if (q.doseId === "a") throw new Error("Dose not found");
  });
  assert.deepEqual(r, { left: [], sent: 1, dropped: 1 });
});

test("only a TypeError counts as being offline", () => {
  assert.equal(isNetworkError(new TypeError("x")), true);
  assert.equal(isNetworkError(new Error("x")), false);
});
