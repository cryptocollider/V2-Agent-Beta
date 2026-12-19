import { createHash } from "node:crypto";
import { FAUCET_SCOPE, GRANT_POLICY, POLICY_SHA256, PUBLIC_RC1, requirePublic } from "./contract.js";
import { readFaucetAdmission } from "./faucet-admission.js";

const expandedPolicy = Object.freeze({
  ...GRANT_POLICY,
  lifetime_token_cap: "1000000000000000000000000",
  lifetime_gas_grants_cap: "1250000000000000000",
});

export const EXPANDED_POLICY_SHA256 = "d4bb41404f48256c4bcab842abc768a80860675b651481ee7863dce59a06a987";
const expandedDigest = createHash("sha256")
  .update(JSON.stringify(Object.fromEntries(Object.keys(expandedPolicy).sort().map(
    key => [key, expandedPolicy[key as keyof typeof expandedPolicy]],
  ))))
  .digest("hex");
requirePublic(expandedDigest === EXPANDED_POLICY_SHA256, "expanded v4 grant policy digest differs");
const policies = new Map<string, typeof GRANT_POLICY | typeof expandedPolicy>([
  [POLICY_SHA256, GRANT_POLICY],
  [EXPANDED_POLICY_SHA256, expandedPolicy],
]);

export type V4GrantScope = typeof FAUCET_SCOPE;

export function assertV4GrantScope(value: unknown, expectedDigest?: string): V4GrantScope {
  const row = value as Record<string, unknown> | null;
  const digest = expectedDigest ?? row?.grant_policy_sha256;
  requirePublic(typeof digest === "string" && policies.has(digest), "unrecognized v4 grant policy");
  const scope = { ...FAUCET_SCOPE, grant_policy_sha256: digest };
  requirePublic(row && Object.entries(scope).every(([key, expected]) => row[key] === expected),
    "faucet deployment/route/token/policy mismatch");
  return scope;
}

function validateFaucetHealth(health: unknown, now: number): V4GrantScope {
  const scope = assertV4GrantScope(health);
  const row = health as Record<string, unknown>;
  const policy = policies.get(scope.grant_policy_sha256)!;
  const claimed = row.claim_count;
  requirePublic(row.ready === true && row.network === "fuji" && row.faucet === "test-only"
    && row.amount === PUBLIC_RC1.grant && row.gas_wei === PUBLIC_RC1.gasGrant
    && typeof claimed === "number" && Number.isSafeInteger(claimed) && claimed >= 0
    && (BigInt(claimed) + 1n) * BigInt(PUBLIC_RC1.grant) <= BigInt(policy.lifetime_token_cap)
    && typeof row.readiness_expires_at_ms === "number" && row.readiness_expires_at_ms > now,
  "faucet held or not scoped ready");
  const terms = row.grant_policy as Record<string, unknown> | null;
  requirePublic(terms && Object.keys(terms).length === Object.keys(policy).length
    && Object.entries(policy).every(([key, expected]) => terms[key] === expected),
  "sealed grant policy differs");
  requirePublic(typeof row.inventory_token_base === "string" && /^\d+$/.test(row.inventory_token_base)
    && BigInt(row.inventory_token_base) >= BigInt(PUBLIC_RC1.grant)
    && typeof row.inventory_gas_wei === "string" && /^\d+$/.test(row.inventory_gas_wei)
    && BigInt(row.inventory_gas_wei) >= 57000000000000000n,
  "faucet token/gas inventory insufficient");
  return scope;
}

export function assertFaucetHealth(health: unknown, now = Date.now()): void {
  validateFaucetHealth(health, now);
}

export async function readV4GrantAdmission({ fetchFn, now }: { fetchFn?: typeof fetch; now?: () => number } = {}) {
  let scope: V4GrantScope | undefined;
  const decision = await readFaucetAdmission({
    fetchFn, now,
    assertFaucetHealth: (health, sampledAt) => { scope = validateFaucetHealth(health, sampledAt); },
  });
  if (!scope) throw Error("public_rc1_hold: unverified v4 grant scope");
  return { ...decision, scope };
}
