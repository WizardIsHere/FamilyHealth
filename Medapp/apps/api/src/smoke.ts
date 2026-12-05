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
  return { status: res.status, body: await res.json() };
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

// Password reset never reveals whether an email exists.
const forgot = await call("/auth/forgot", { email: "nobody@test.local" });
assert.equal(forgot.status, 200, "forgot is uniform");

console.log("SMOKE OK");
