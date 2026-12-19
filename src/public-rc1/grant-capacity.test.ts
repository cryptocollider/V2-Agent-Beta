import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { POLICY_SHA256, PUBLIC_RC1 } from "./contract.js";
import { assertChallenge, ensurePublicFunding } from "./funding.js";
import { assertV4GrantScope, EXPANDED_POLICY_SHA256, readV4GrantAdmission } from "./grant-capacity.js";
import { fundingFixture } from "./fixtures.test-support.js";
import vectors from "./fixtures/faucet-v4-r03.json" with { type: "json" };
import capacity from "./fixtures/grant-capacity-r01.json" with { type: "json" };

test("public RC1 accepts the deployed v4 policy at claim count 21 and retains original status scope", async () => {
  const bytes = await readFile(new URL("./fixtures/grant-capacity-r01.json", import.meta.url));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), "ba928c4f71a89e5c666bf59731084e42ed41230945b87bd4ecc5f476db427fc6");
  assert.equal(capacity.health.claim_count, 21);
  const ready = {
    ...vectors.fixtures.find(row => row.name === "ready")!.readiness.body,
    checkedAtMs: capacity.health.readiness_checked_at_ms,
    expiresAtMs: capacity.health.readiness_expires_at_ms,
  };
  const admission = await readV4GrantAdmission({
    now: () => capacity.fixtureNowMs,
    fetchFn: async (url, init) => {
      if (url === PUBLIC_RC1.readiness) return Response.json(ready);
      assert.equal(url, PUBLIC_RC1.faucet + "/healthz");
      assert.equal(new Headers(init?.headers).get("X-Collider-Faucet-Admission"), "v4");
      return Response.json(capacity.health);
    },
  });
  assert.equal(admission.scope.grant_policy_sha256, EXPANDED_POLICY_SHA256);
  assertChallenge(capacity.challenge, capacity.challenge.address, capacity.fixtureNowMs, EXPANDED_POLICY_SHA256);
  assertV4GrantScope(capacity.originalStatus, POLICY_SHA256);
  assertV4GrantScope(capacity.newStatus, EXPANDED_POLICY_SHA256);
  assert.throws(() => assertV4GrantScope(capacity.originalStatus, EXPANDED_POLICY_SHA256), /policy mismatch/);
});

const expanded = {
  digest: EXPANDED_POLICY_SHA256, claimCount: capacity.health.claim_count, policy: capacity.health.grant_policy,
};
const fund = (f: Awaited<ReturnType<typeof fundingFixture>>) =>
  ensurePublicFunding({ settings: f.settings, dataDir: f.dir, wallet: f.wallet, dependencies: f.dependencies, acceptScopedFaucet: true });
const journal = async (f: Awaited<ReturnType<typeof fundingFixture>>) =>
  JSON.parse(await readFile(path.join(f.dir, "public-testnet-funding-state.json"), "utf8"));

test("fresh self-funded profile reaches exact native credit once with the expanded policy", async t => {
  const f = await fundingFixture(t, expanded);
  f.state.claimLostResponse = true;
  f.state.lostSendResponse = true;
  assert.equal((await fund(f)).colliderCredit, PUBLIC_RC1.grant);
  assert.equal((await journal(f)).scope.grant_policy_sha256, EXPANDED_POLICY_SHA256);
  assert.equal((await fund(f)).colliderCredit, PUBLIC_RC1.grant);
  assert.equal(f.state.challenges, 1);
  assert.equal(f.state.claimWrites, 1);
  assert.equal(new Set(f.state.sourceWrites).size, 2);
  assert.equal(f.state.sourceWrites.length, 2);
});

test("a prior claim keeps its original policy across restart", async t => {
  const f = await fundingFixture(t);
  f.dependencies.checkpoint = async stage => { if (stage === "CLAIM_PENDING") throw Error("fixture interruption"); };
  await assert.rejects(fund(f), /fixture interruption/);
  const original = await journal(f);
  f.dependencies.checkpoint = undefined;
  f.state.healthUnavailable = true;
  assert.equal((await fund(f)).colliderCredit, PUBLIC_RC1.grant);
  const resumed = await journal(f);
  assert.equal(resumed.scope.grant_policy_sha256, POLICY_SHA256);
  assert.deepEqual(resumed.challenge, original.challenge);
  assert.equal(resumed.claimAttemptedAt, original.claimAttemptedAt);
  assert.equal(f.state.claimWrites, 1);
});

test("a challenge signed under another policy cannot be substituted or retried", async t => {
  const f = await fundingFixture(t, { ...expanded, challengeDigest: POLICY_SHA256 });
  await assert.rejects(fund(f), /challenge domain\/purpose\/message differs/);
  await assert.rejects(fund(f), /claim admission uncertain/);
  assert.equal(f.state.challenges, 1);
  assert.equal(f.state.claimWrites, 0);
  assert.equal(f.state.sourceWrites.length, 0);
});
