import assert from "node:assert/strict";
import { test } from "node:test";
import { roleChangeProblem as p } from "../src/lib/roles.ts";

test("the last admin can't be demoted or removed", () => {
  assert.match(p({ target: { role: "ADMIN", isMe: true }, newRole: "CAREGIVER", admins: 1 })!, /at least one admin/);
  assert.match(p({ target: { role: "ADMIN", isMe: false }, remove: true, admins: 1 })!, /at least one admin/);
});
test("with a second admin, demoting is fine", () => {
  assert.equal(p({ target: { role: "ADMIN", isMe: true }, newRole: "CAREGIVER", admins: 2 }), null);
});
test("you can't remove yourself", () => {
  assert.match(p({ target: { role: "CAREGIVER", isMe: true }, remove: true, admins: 2 })!, /remove yourself/);
});
test("caregiver, viewer and admin swap freely; staying admin is a no-op", () => {
  assert.equal(p({ target: { role: "CAREGIVER", isMe: false }, newRole: "VIEWER", admins: 1 }), null);
  assert.equal(p({ target: { role: "VIEWER", isMe: false }, newRole: "ADMIN", admins: 1 }), null);
  assert.equal(p({ target: { role: "ADMIN", isMe: true }, newRole: "ADMIN", admins: 1 }), null);
});
test("a person's own login can be removed but not re-roled", () => {
  assert.equal(p({ target: { role: "MEMBER", isMe: false }, remove: true, admins: 1 }), null);
  assert.match(p({ target: { role: "MEMBER", isMe: false }, newRole: "CAREGIVER", admins: 1 })!, /own page/);
});
