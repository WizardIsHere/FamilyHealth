import assert from "node:assert/strict";
import { test } from "node:test";
import { CreateReadingInput, readingFlag } from "@familyhealth/shared";

const bp = (systolic: number, diastolic: number) => readingFlag({ kind: "BP", systolic, diastolic });
const sugar = (value: number, context: "FASTING" | "AFTER_MEAL" | "RANDOM") => readingFlag({ kind: "SUGAR", sugar: value, context });

test("blood pressure against the usual adult range", () => {
  assert.equal(bp(124, 82), "NORMAL");
  assert.equal(bp(139, 89), "NORMAL");
  assert.equal(bp(140, 80), "HIGH");
  assert.equal(bp(130, 90), "HIGH");
  assert.equal(bp(180, 100), "VERY_HIGH");
  assert.equal(bp(160, 120), "VERY_HIGH");
  assert.equal(bp(88, 62), "LOW");
});

test("blood sugar depends on when it was taken", () => {
  assert.equal(sugar(128, "FASTING"), "NORMAL");
  assert.equal(sugar(131, "FASTING"), "HIGH");
  assert.equal(sugar(170, "AFTER_MEAL"), "NORMAL");
  assert.equal(sugar(181, "AFTER_MEAL"), "HIGH");
  assert.equal(sugar(181, "RANDOM"), "HIGH");
  assert.equal(sugar(300, "AFTER_MEAL"), "VERY_HIGH");
  assert.equal(sugar(65, "FASTING"), "LOW");
  assert.equal(sugar(50, "RANDOM"), "VERY_LOW");
});

test("a reading must make sense before it is saved", () => {
  assert.equal(CreateReadingInput.safeParse({ kind: "BP", systolic: 132, diastolic: 84, pulse: 72 }).success, true);
  const swapped = CreateReadingInput.safeParse({ kind: "BP", systolic: 80, diastolic: 130 });
  assert.equal(swapped.success, false);
  assert.match(swapped.error!.issues[0].message, /top number/);
  const noContext = CreateReadingInput.safeParse({ kind: "SUGAR", sugar: 110 });
  assert.match(noContext.error!.issues[0].message, /fasting, after a meal/);
  assert.equal(CreateReadingInput.safeParse({ kind: "WEIGHT", value: 70 }).success, false);
});
