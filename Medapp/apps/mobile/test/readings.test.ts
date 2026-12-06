import assert from "node:assert/strict";
import { test } from "node:test";
import type { ReadingDto } from "@familyhealth/shared";
import { averageText, readingValue, urgentAdvice } from "../src/lib/readings.ts";

const now = new Date(2026, 11, 7, 12).getTime();
const daysAgo = (n: number) => new Date(now - n * 24 * 3600 * 1000).toISOString();
const bp = (back: number, systolic: number, diastolic: number): ReadingDto => ({
  id: `bp${back}`, memberId: "m", kind: "BP", systolic, diastolic, pulse: null, sugar: null, context: null,
  takenAt: daysAgo(back), note: null, recordedBy: null, flag: "NORMAL",
});
const sugar = (back: number, value: number, context: ReadingDto["context"]): ReadingDto => ({
  ...bp(back, 0, 0), id: `s${back}${context}`, kind: "SUGAR", systolic: null, diastolic: null, sugar: value, context,
});

test("values read the way a monitor shows them", () => {
  assert.equal(readingValue(bp(0, 138, 86)), "138/86");
  assert.equal(readingValue(sugar(0, 124, "FASTING")), "124 mg/dL");
});

test("the week's average leaves out older readings", () => {
  assert.equal(averageText([bp(1, 140, 90), bp(3, 130, 84), bp(10, 170, 100)], 7, now), "135/87");
  assert.equal(averageText([], 7, now), null);
});

test("sugar averages fasting readings only", () => {
  assert.equal(averageText([sugar(1, 120, "FASTING"), sugar(2, 210, "AFTER_MEAL"), sugar(3, 130, "FASTING")], 7, now), "125 mg/dL fasting");
  assert.equal(averageText([sugar(1, 210, "AFTER_MEAL")], 7, now), null);
});

test("only urgent readings come with advice", () => {
  assert.match(urgentAdvice("BP", "VERY_HIGH") ?? "", /five minutes/);
  assert.match(urgentAdvice("SUGAR", "VERY_LOW") ?? "", /15 minutes/);
  assert.equal(urgentAdvice("BP", "HIGH"), null);
  assert.equal(urgentAdvice("SUGAR", "NORMAL"), null);
});
