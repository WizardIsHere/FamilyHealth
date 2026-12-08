// Smoke test: register → login → refresh → create family → add member → role checks.
// Assumes API running on :4000. Run: npm test -w apps/api
import assert from "node:assert";

const BASE = "http://localhost:4000";
const email = `smoke-${Date.now()}@test.local`;

async function call(path: string, body?: unknown, token?: string) {
  const res = await fetch(BASE + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text(); // 204s have no body
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const reg = await call("/auth/register", { email, password: "password123", name: "Smoke Tester" });
assert.equal(reg.status, 201, "register");
assert.ok(reg.body.accessToken && reg.body.refreshToken);

const badLogin = await call("/auth/login", { email, password: "wrong-password" });
assert.equal(badLogin.status, 401, "bad login rejected");

const login = await call("/auth/login", { email, password: "password123" });
assert.equal(login.status, 200, "login");

const refreshed = await call("/auth/refresh", { refreshToken: login.body.refreshToken });
assert.equal(refreshed.status, 200, "refresh");
const reused = await call("/auth/refresh", { refreshToken: login.body.refreshToken });
assert.equal(reused.status, 401, "refresh token rotated (old one dead)");

const token = refreshed.body.accessToken;

const noAuth = await call("/families");
assert.equal(noAuth.status, 401, "families requires auth");

const fam = await call("/families", { name: "Smoke Family" }, token);
assert.equal(fam.status, 201, "create family");
assert.equal(fam.body.role, "ADMIN");

const noConsent = await call(
  `/families/${fam.body.id}/members`,
  { name: "Amma", dob: "1958-04-12", sex: "FEMALE", relation: "Mother", consent: false },
  token
);
assert.equal(noConsent.status, 400, "member without consent rejected");

const member = await call(
  `/families/${fam.body.id}/members`,
  { name: "Amma", dob: "1958-04-12", sex: "FEMALE", relation: "Mother", consent: true },
  token
);
assert.equal(member.status, 201, "add member");
assert.equal(member.body.dob, "1958-04-12");

// A second user must not see the first user's family.
const reg2 = await call("/auth/register", { email: `x${email}`, password: "password123", name: "Outsider" });
const stranger = await call(`/families/${fam.body.id}/members`, undefined, reg2.body.accessToken);
assert.equal(stranger.status, 403, "outsider blocked by role middleware");

// Invite flow lets the outsider in as CAREGIVER.
const invite = await call(`/families/${fam.body.id}/invites`, {}, token);
assert.equal(invite.status, 201, "create invite");
const accept = await call(`/invites/${invite.body.code}/accept`, {}, reg2.body.accessToken);
assert.equal(accept.status, 200, "accept invite");
assert.equal(accept.body.role, "CAREGIVER");
const nowAllowed = await call(`/families/${fam.body.id}/members`, undefined, reg2.body.accessToken);
assert.equal(nowAllowed.status, 200, "caregiver can view members");

// MEMBER-scoped invite: linked login sees only its own profile.
const second = await call(
  `/families/${fam.body.id}/members`,
  { name: "Ravi", dob: "1990-02-02", sex: "MALE", relation: "Son", consent: true },
  token
);
const memberInvite = await call(`/families/${fam.body.id}/invites`, { memberId: member.body.id }, token);
assert.equal(memberInvite.status, 201, "member invite");
const reg3 = await call("/auth/register", { email: `y${email}`, password: "password123", name: "Amma Login" });
const acc3 = await call(`/invites/${memberInvite.body.code}/accept`, {}, reg3.body.accessToken);
assert.equal(acc3.body.role, "MEMBER", "member invite grants MEMBER");
const own = await call(`/members/${member.body.id}/medications`, undefined, reg3.body.accessToken);
assert.equal(own.status, 200, "member sees own meds");
const other = await call(`/members/${second.body.id}/medications`, undefined, reg3.body.accessToken);
assert.equal(other.status, 403, "member blocked from another profile");
const reuse = await call(`/invites/${memberInvite.body.code}/accept`, {}, reg2.body.accessToken);
assert.equal(reuse.status, 404, "invite is single-use");

// Doses: who marked each one, notes, a late time that must make sense, the month count.
const med = await call(`/members/${member.body.id}/medications`, { name: "Metformin", strength: "500 mg", timesOfDay: ["00:00", "06:00"], pillsRemaining: 10 }, token);
assert.equal(med.status, 201, "add medicine");
const doses = await call(`/members/${member.body.id}/doses`, undefined, token);
const [midnight, six] = doses.body as { id: string; dueAt: string }[];
const byCaregiver = await call(`/doses/${midnight.id}/take`, { note: "After breakfast" }, reg2.body.accessToken);
assert.equal(byCaregiver.status, 204, "caregiver marks a dose");
const future = await call(`/doses/${six.id}/take`, { takenAt: new Date(Date.now() + 3600_000).toISOString() }, token);
assert.equal(future.status, 400, "a taken time in the future is refused");
const bySelf = await call(`/doses/${six.id}/take`, {}, reg3.body.accessToken);
assert.equal(bySelf.status, 204, "member marks their own dose");
const marked = (await call(`/members/${member.body.id}/doses`, undefined, token)).body as { id: string; markedBy: string | null; note: string | null }[];
assert.equal(marked.find((d) => d.id === midnight.id)?.markedBy, "Outsider", "caregiver named");
assert.equal(marked.find((d) => d.id === midnight.id)?.note, "After breakfast", "note kept");
assert.equal(marked.find((d) => d.id === six.id)?.markedBy, null, "a dose the person marked names nobody");
const renote = await fetch(`${BASE}/doses/${midnight.id}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ note: "After lunch" }),
});
assert.equal((await renote.json()).note, "After lunch", "note corrected");
const month = await call(`/members/${member.body.id}/adherence`, undefined, token);
assert.equal(month.status, 200, "adherence");
assert.ok(month.body.days.some((d: { taken: number }) => d.taken === 2), "today's two doses counted");
const strangerMonth = await call(`/members/${second.body.id}/adherence`, undefined, reg3.body.accessToken);
assert.equal(strangerMonth.status, 403, "member can't see another profile's month");

// Readings: written down by the family or the person, flagged against the usual range.
const bpHigh = await call(`/members/${member.body.id}/readings`, { kind: "BP", systolic: 152, diastolic: 96, pulse: 80 }, token);
assert.equal(bpHigh.status, 201, "add a blood pressure reading");
assert.equal(bpHigh.body.flag, "HIGH", "152/96 is high");
const swapped = await call(`/members/${member.body.id}/readings`, { kind: "BP", systolic: 80, diastolic: 120 }, token);
assert.equal(swapped.status, 400, "top number must be the bigger one");
const ownSugar = await call(`/members/${member.body.id}/readings`, { kind: "SUGAR", sugar: 118, context: "FASTING" }, reg3.body.accessToken);
assert.equal(ownSugar.status, 201, "member writes down their own sugar");
assert.equal(ownSugar.body.recordedBy, null, "a reading the person wrote names nobody");
const othersReading = await call(`/members/${second.body.id}/readings`, { kind: "SUGAR", sugar: 118, context: "FASTING" }, reg3.body.accessToken);
assert.equal(othersReading.status, 403, "member can't write another profile's readings");
const bpList = await call(`/members/${member.body.id}/readings?kind=BP`, undefined, token);
assert.equal(bpList.body.length, 1, "readings filter by kind");
const overviewAlerts = await call("/overview", undefined, token);
assert.ok(overviewAlerts.body.alerts.some((x: { kind: string; targetId: string }) => x.kind === "READING" && x.targetId === "BP"), "a high reading is an alert");
const delReading = await fetch(`${BASE}/readings/${bpHigh.body.id}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
assert.equal(delReading.status, 204, "delete a reading");

// Appointments: caregivers add and move them; the person can see theirs.
const soon = new Date(Date.now() + 3 * 24 * 3600_000).toISOString();
const appt = await call(`/members/${member.body.id}/appointments`, { doctor: "Dr. Rao", purpose: "Check-up", startsAt: soon }, token);
assert.equal(appt.status, 201, "add an appointment");
const noDoctor = await call(`/members/${member.body.id}/appointments`, { doctor: " ", startsAt: soon }, token);
assert.equal(noDoctor.status, 400, "an appointment needs a doctor");
const memberAdds = await call(`/members/${member.body.id}/appointments`, { doctor: "Dr. X", startsAt: soon }, reg3.body.accessToken);
assert.equal(memberAdds.status, 403, "member can't book appointments");
const memberSees = await call(`/members/${member.body.id}/appointments`, undefined, reg3.body.accessToken);
assert.equal(memberSees.body.length, 1, "member sees their own appointment");
const moved = await fetch(`${BASE}/appointments/${appt.body.id}`, {
  method: "PATCH",
  headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
  body: JSON.stringify({ notes: "Bring the readings", purpose: null }),
});
const movedBody = await moved.json();
assert.equal(movedBody.notes, "Bring the readings", "appointment notes saved");
assert.equal(movedBody.purpose, null, "purpose cleared");
const inOverview = await call("/overview", undefined, token);
assert.ok(inOverview.body.appointments.some((x: { id: string }) => x.id === appt.body.id), "appointments reach the overview");

// Emergency details: caregivers keep them right, the person sees theirs, bad input is refused.
const medicalBody = { bloodGroup: "B+", allergies: "Sulfa drugs", conditions: "", contacts: [{ name: "Priya", relation: "Daughter", phone: "+91 98765 43210" }] };
const patchMedical = (id: string, body: unknown, tok: string) =>
  fetch(`${BASE}/members/${id}/medical`, { method: "PATCH", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` }, body: JSON.stringify(body) });
const medOk = await patchMedical(member.body.id, medicalBody, token);
assert.equal(medOk.status, 200, "caregiver saves emergency details");
const medDto = (await medOk.json()).medical;
assert.equal(medDto.bloodGroup, "B+", "blood group saved");
assert.equal(medDto.conditions, null, "an empty field is stored as unknown");
assert.equal(medDto.contacts[0].phone, "+91 98765 43210", "contact saved");
assert.equal((await patchMedical(member.body.id, { bloodGroup: "Z+" }, token)).status, 400, "unknown blood group refused");
assert.equal((await patchMedical(member.body.id, { contacts: [{ name: "X", phone: "abc" }] }, token)).status, 400, "bad phone number refused");
assert.equal((await patchMedical(member.body.id, medicalBody, reg3.body.accessToken)).status, 403, "member can't edit the details");
const famList = await call(`/families/${fam.body.id}/members`, undefined, reg3.body.accessToken);
assert.equal(famList.status, 403, "member still can't list the family");

// Roles: a viewer can look but not change; the admin manages people; removal is immediate.
const send = (method: string, path: string, tok: string, body?: unknown) =>
  fetch(BASE + path, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}` }, body: body === undefined ? undefined : JSON.stringify(body) });
const viewerInvite = await call(`/families/${fam.body.id}/invites`, { role: "VIEWER" }, token);
assert.equal(viewerInvite.status, 201, "admin invites a viewer");
const reg4 = await call("/auth/register", { email: `v${email}`, password: "password123", name: "Wife Viewer" });
assert.equal((await call(`/invites/${viewerInvite.body.code}/accept`, {}, reg4.body.accessToken)).body.role, "VIEWER", "invite gives the viewer role");
const vt = reg4.body.accessToken;
assert.equal((await call(`/members/${member.body.id}/doses`, undefined, vt)).status, 200, "viewer sees doses");
assert.equal((await call(`/members/${member.body.id}/medications`, undefined, vt)).status, 200, "viewer sees medicines");
assert.equal((await call(`/members/${member.body.id}/readings?kind=BP`, undefined, vt)).status, 200, "viewer sees readings");
assert.equal((await call(`/members/${member.body.id}/appointments`, undefined, vt)).status, 200, "viewer sees appointments");
assert.equal((await call("/overview", undefined, vt)).status, 200, "viewer sees the overview");
assert.equal((await call(`/doses/${midnight.id}/skip`, {}, vt)).status, 403, "viewer can't mark a dose");
assert.equal((await call(`/members/${member.body.id}/readings`, { kind: "BP", systolic: 120, diastolic: 80 }, vt)).status, 403, "viewer can't add a reading");
assert.equal((await call(`/members/${member.body.id}/appointments`, { doctor: "Dr. V", startsAt: soon }, vt)).status, 403, "viewer can't add an appointment");
assert.equal((await send("PATCH", `/members/${member.body.id}/medical`, vt, medicalBody)).status, 403, "viewer can't edit emergency details");
assert.equal((await call(`/families/${fam.body.id}/invites`, {}, vt)).status, 403, "viewer can't invite");
assert.equal((await call(`/families/${fam.body.id}/people`, undefined, vt)).status, 403, "viewer can't see the people list");

// Each person's language: a caregiver or the person sets it; a viewer can't; only English or Hindi.
const setLang = (tok: string, id: string, language: string) => send("PATCH", `/members/${id}/language`, tok, { language });
const hiRes = await setLang(token, member.body.id, "hi");
assert.equal(hiRes.status, 200, "admin sets a member's language");
assert.equal((await hiRes.json()).language, "hi", "the language comes back");
const withLang = await call("/families", undefined, token);
assert.equal(withLang.body[0].members.find((m: { id: string }) => m.id === member.body.id).language, "hi", "the family list carries the language");
assert.equal((await setLang(token, member.body.id, "fr")).status, 400, "only English or Hindi");
assert.equal((await setLang(vt, member.body.id, "en")).status, 403, "viewer can't change a language");
assert.equal((await setLang(reg3.body.accessToken, member.body.id, "en")).status, 200, "the person sets their own language");
assert.equal((await setLang(reg3.body.accessToken, second.body.id, "hi")).status, 403, "but not someone else's");

const people = await call(`/families/${fam.body.id}/people`, undefined, token);
assert.equal(people.status, 200, "admin lists people");
const roleOf = (name: string) => people.body.people.find((x: { name: string }) => x.name === name);
assert.equal(roleOf("Smoke Tester").isMe, true, "the list marks the caller");
assert.equal(roleOf("Wife Viewer").role, "VIEWER", "the viewer is listed");
assert.ok(people.body.invites.every((i: { code: string }) => i.code !== viewerInvite.body.code), "a used invite is not pending");

const me = roleOf("Smoke Tester").membershipId;
assert.equal((await send("PATCH", `/families/${fam.body.id}/people/${me}`, token, { role: "CAREGIVER" })).status, 409, "the last admin can't demote themselves");
assert.equal((await send("DELETE", `/families/${fam.body.id}/people/${me}`, token)).status, 409, "an admin can't remove themselves");
assert.equal((await send("PATCH", `/families/${fam.body.id}/people/${roleOf("Wife Viewer").membershipId}`, token, { role: "NOPE" })).status, 400, "unknown role refused");
assert.equal((await send("PATCH", `/families/${fam.body.id}/people/${roleOf("Wife Viewer").membershipId}`, token, { role: "CAREGIVER" })).status, 204, "admin makes the viewer a caregiver");
assert.equal((await call(`/doses/${midnight.id}/skip`, {}, vt)).status, 204, "now she can mark a dose");
assert.equal((await send("PATCH", `/families/${fam.body.id}/people/${roleOf("Amma Login").membershipId}`, token, { role: "VIEWER" })).status, 409, "a person's own login keeps its role");
assert.equal((await send("PATCH", `/families/${fam.body.id}/people/${roleOf("Wife Viewer").membershipId}`, vt, { role: "ADMIN" })).status, 403, "a caregiver can't promote");

const pending = await call(`/families/${fam.body.id}/invites`, { role: "VIEWER" }, token);
const listed = await call(`/families/${fam.body.id}/people`, undefined, token);
assert.ok(listed.body.invites.some((i: { code: string }) => i.code === pending.body.code), "a pending invite is listed");
assert.equal((await send("DELETE", `/families/${fam.body.id}/invites/${pending.body.code}`, token)).status, 204, "admin revokes an invite");
assert.equal((await call(`/invites/${pending.body.code}/accept`, {}, reg2.body.accessToken)).status, 404, "a revoked invite no longer works");

assert.equal((await send("DELETE", `/families/${fam.body.id}/people/${roleOf("Wife Viewer").membershipId}`, token)).status, 204, "admin removes someone");
assert.equal((await call(`/members/${member.body.id}/doses`, undefined, vt)).status, 403, "removal cuts access at once, with the same token");

// A token for a deleted account is signed out, not "no families yet".
const gone = await call("/auth/register", { email: `gone${email}`, password: "password123", name: "Gone Soon" });
assert.equal((await call("/families", undefined, gone.body.accessToken)).status, 200, "a new account has an empty family list");
assert.equal((await send("DELETE", "/me", gone.body.accessToken)).status, 204, "account deleted");
assert.equal((await call("/families", undefined, gone.body.accessToken)).status, 401, "the deleted account's token is refused");

// Password reset never reveals whether an email exists.
const forgot = await call("/auth/forgot", { email: "nobody@test.local" });
assert.equal(forgot.status, 200, "forgot is uniform");

console.log("SMOKE OK");
