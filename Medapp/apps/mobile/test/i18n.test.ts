import assert from "node:assert/strict";
import { test } from "node:test";
import { STRINGS, translate, WEEKDAYS_HI, MONTHS_HI, greetingKey } from "../src/lib/i18n.ts";

test("every English string has a Hindi one, with the same placeholders", () => {
  assert.deepEqual(Object.keys(STRINGS.hi).sort(), Object.keys(STRINGS.en).sort());
  for (const [k, v] of Object.entries(STRINGS.en)) {
    const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    assert.equal(slots((STRINGS.hi as Record<string, string>)[k]), slots(v), k);
  }
});

test("placeholders fill in either order", () => {
  assert.equal(translate("en", "takenOf", { a: 1, b: 3 }), "1 of 3 taken");
  assert.equal(translate("hi", "takenOf", { a: 1, b: 3 }), "3 में से 1 ली गईं");
});

test("day and month names are complete", () => {
  assert.equal(WEEKDAYS_HI.length, 7);
  assert.equal(MONTHS_HI.length, 12);
});

test("the greeting follows the hour, with a plain hello after midnight", () => {
  assert.equal(greetingKey(0), "hello");
  assert.equal(greetingKey(4), "hello");
  assert.equal(greetingKey(5), "morning");
  assert.equal(greetingKey(11), "morning");
  assert.equal(greetingKey(12), "afternoon");
  assert.equal(greetingKey(16), "afternoon");
  assert.equal(greetingKey(17), "evening");
  assert.equal(greetingKey(23), "evening");
  assert.equal(translate("hi", greetingKey(1)), "नमस्ते");
});
