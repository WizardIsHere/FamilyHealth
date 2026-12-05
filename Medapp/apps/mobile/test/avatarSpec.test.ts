import { test } from "node:test";
import assert from "node:assert/strict";
import { avatarSpec, ageFromDob } from "../src/components/avatarSpec.ts";

test("same person always gets the same avatar", () => {
  const a = avatarSpec({ name: "Amma", sex: "FEMALE", age: 66 });
  assert.deepEqual(a, avatarSpec({ name: "Amma", sex: "FEMALE", age: 66 }));
});

test("elders get grey hair and glasses; infants get a tuft and smaller body", () => {
  const elder = avatarSpec({ name: "Appa", sex: "MALE", age: 70 });
  assert.equal(elder.hair, "#D4D4D8");
  assert.ok(elder.glasses);
  const baby = avatarSpec({ name: "Tiny", sex: "OTHER", age: 1 });
  assert.equal(baby.hairStyle, "tuft");
  assert.ok(baby.bodyScale < 1 && baby.headScale > 1);
});

test("ageFromDob tolerates bad input", () => {
  assert.equal(ageFromDob("not-a-date"), 30);
  assert.ok(Math.abs(ageFromDob("2000-01-01", new Date("2020-01-01")) - 20) < 0.1);
});
