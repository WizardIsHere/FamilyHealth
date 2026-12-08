import { test } from "node:test";
import assert from "node:assert/strict";
import type { FamilyDto, MemberProfileDto } from "@familyhealth/shared";
import { personLanguage } from "../src/lib/i18n";

const person = (id: string, language: "en" | "hi"): MemberProfileDto => ({
  id, familyId: "f", name: id, dob: "1950-01-01", sex: "FEMALE", relation: "Mother", isManaged: true, timezone: "Asia/Kolkata", avatarStyle: null, language,
});
const family = (role: FamilyDto["role"], members: MemberProfileDto[], myMemberId: string | null = null): FamilyDto => ({ id: "f", name: "F", role, myMemberId, members });

test("Member Mode speaks the chosen person's language", () => {
  const fams = [family("ADMIN", [person("amma", "hi"), person("appa", "en")])];
  assert.equal(personLanguage(fams, "amma"), "hi");
  assert.equal(personLanguage(fams, "appa"), "en");
  assert.equal(personLanguage(fams, "gone"), "en");
});

test("a caregiver's phone is English, whatever the family speaks", () => {
  assert.equal(personLanguage([family("ADMIN", [person("amma", "hi")])], null), "en");
  assert.equal(personLanguage([family("VIEWER", [person("amma", "hi")])], null), "en");
  assert.equal(personLanguage([family("MEMBER", [person("amma", "hi")], "amma"), family("CAREGIVER", [person("x", "hi")])], null), "en");
});

test("a parent's own login speaks their language", () => {
  assert.equal(personLanguage([family("MEMBER", [person("amma", "hi")], "amma")], null), "hi");
  assert.equal(personLanguage([], null), "en");
});
