/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultFigure, parseStyle } from "../src/lib/avatarStyle.ts";

const today = new Date();
const bornYearsAgo = (y: number) => `${today.getFullYear() - y}-01-01`;

test("the default figure follows age and sex", () => {
  assert.equal(defaultFigure({ sex: "FEMALE", dob: bornYearsAgo(70) }), "old_woman");
  assert.equal(defaultFigure({ sex: "MALE", dob: bornYearsAgo(40) }), "man");
  assert.equal(defaultFigure({ sex: "OTHER", dob: bornYearsAgo(30) }), "person");
  assert.equal(defaultFigure({ sex: "MALE", dob: bornYearsAgo(5) }), "boy");
  assert.equal(defaultFigure({ sex: "OTHER", dob: bornYearsAgo(8) }), "child");
  assert.equal(defaultFigure({ sex: "FEMALE", dob: bornYearsAgo(1) }), "baby");
});

test("a saved look wins over the default", () => {
  assert.deepEqual(parseStyle({ sex: "FEMALE", dob: bornYearsAgo(70), avatarStyle: "woman_curly_hair:medium-dark" }), {
    figure: "woman_curly_hair",
    tone: "medium-dark",
  });
});

test("an unknown or missing look falls back safely", () => {
  assert.deepEqual(parseStyle({ sex: "MALE", dob: bornYearsAgo(70), avatarStyle: "dragon:purple" }), { figure: "old_man", tone: "default" });
  assert.deepEqual(parseStyle({ sex: "MALE", dob: bornYearsAgo(70), avatarStyle: null }), { figure: "old_man", tone: "default" });
  assert.deepEqual(parseStyle({ sex: "MALE", dob: bornYearsAgo(70), avatarStyle: "man:dark" }), { figure: "man", tone: "dark" });
});
