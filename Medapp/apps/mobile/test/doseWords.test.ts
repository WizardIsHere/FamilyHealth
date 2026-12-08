import assert from "node:assert/strict";
import { test } from "node:test";
import { amountText, spokenStrength, doseSentence } from "../src/lib/doseWords.ts";

test("amountText uses the medicine's own unit", () => {
  assert.equal(amountText(1, "Tablet"), "1 tablet");
  assert.equal(amountText(2, null), "2 tablets");
  assert.equal(amountText(1, "Syrup"), "1 dose");
  assert.equal(amountText(3, "Drops"), "3 drops");
  assert.equal(amountText(2, "Inhaler"), "2 puffs");
  assert.equal(amountText(undefined, "Capsule"), "1 capsule");
});

test("spokenStrength reads units in full", () => {
  assert.equal(spokenStrength("500 mg"), "500 milligrams");
  assert.equal(spokenStrength("1 mg"), "1 milligram");
  assert.equal(spokenStrength("40mg"), "40 milligrams");
  assert.equal(spokenStrength("250 mcg"), "250 micrograms");
  assert.equal(spokenStrength("125 mg/5 ml"), "125 milligrams per 5 millilitres");
  assert.equal(spokenStrength("1000 IU"), "1000 units");
});

test("doseSentence says what, how much and any instruction", () => {
  const dose = { medicationName: "Metformin", strength: "500 mg", quantity: 1, form: "Tablet", instructions: "After food" };
  assert.equal(doseSentence(dose, { dueNow: true, time: "8:00 PM" }), "It's time for your Metformin, 500 milligrams. Take 1 tablet. After food.");
  assert.equal(
    doseSentence({ ...dose, instructions: null }, { dueNow: false, time: "8:00 PM" }),
    "Your next medicine is Metformin, 500 milligrams, at 8:00 PM. Take 1 tablet."
  );
});

test("the Hindi sentence names the medicine, strength and amount", () => {
  assert.equal(
    doseSentence({ medicationName: "Metformin", strength: "500 mg", quantity: 2, form: "Tablet" }, { dueNow: true, time: "8:00 PM", lang: "hi" }),
    "अब आपकी दवा का समय है: Metformin, 500 मिलीग्राम। 2 गोली लें।"
  );
  assert.match(doseSentence({ medicationName: "Calpol", strength: "5 ml", form: "Syrup" }, { dueNow: false, time: "9:00 AM", lang: "hi" }), /अगली दवा Calpol, 5 मिलीलीटर है, समय 9:00 AM/);
});
