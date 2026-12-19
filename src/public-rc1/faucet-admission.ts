// Adapted from review revision r03 of the Collider faucet admission v4 reader.
import { PUBLIC_RC1, PUBLIC_ASSETS, assertPublicReadiness } from './contract.js';
import { PublicHttpError, retryAfterMs } from './http.js';

const purpose = 'external-test-wallet-grant-only';
export const FAUCET_ADMISSION_HEADERS = Object.freeze({
  'X-Collider-Faucet-Admission': 'v4',
  'X-Collider-Faucet-Purpose': purpose,
});
export const DEPOSIT_QUEUE_WARNING = 'Deposits may be delayed. Funds are not guaranteed usable before a game closes.';

const withdrawalQueueWarning = 'Withdrawals may be delayed. Funds are not guaranteed usable before a game closes.';
const movingWithdrawalFrontier = [
  'Withdrawal frontier moving: validator heights differ',
  'Withdrawal frontier moved during collection',
  'Withdrawal index changed during collection',
];
const faucetHealthUrl = PUBLIC_RC1.faucet + '/healthz';
const readinessUrl = PUBLIC_RC1.readiness;
const maximumBytes = 65_536;
const scopePins = {
  networkId: 5, evmChainId: 43113, chainIdCb58: PUBLIC_RC1.chain, networkDomain: PUBLIC_RC1.domain,
  contract: PUBLIC_RC1.custody, routeId: PUBLIC_RC1.route,
};
const clcAsset = PUBLIC_RC1.clc;
const assetIds = PUBLIC_ASSETS.map(row => row.asset);

type Body = Record<string, any>;
type ResponseSample = {status: number; retryAfter: number; body: Body};

function requireAdmission(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error(`public_rc1_faucet_v4_hold: ${reason}`);
}

function record(value: unknown): value is Body {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function exactKeys(value: unknown, keys: readonly string[]) {
  return record(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
}

function matches(value: unknown, pins: Body) {
  return record(value) && Object.entries(pins).every(([key, expected]) => Object.hasOwn(value, key) && value[key] === expected);
}

function parseAdmissionJson(bytes: Uint8Array): Body {
  let text, value;
  try {
    // Preserve a BOM so JSON.parse rejects it. Numeric fields in both v4 responses are safe wire integers.
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    value = JSON.parse(text, (_name: string, value: unknown, context?: {source: string}) => {
      if (typeof value === 'number') {
        requireAdmission(Number.isSafeInteger(value) && /^-?(?:0|[1-9][0-9]*)$/.test(context?.source ?? ''), 'numeric JSON field');
      }
      return value;
    });
  } catch {
    throw new Error('public_rc1_faucet_v4_hold: invalid UTF-8 JSON');
  }

  // JSON.parse validates syntax but discards duplicate names. Scan each decoded object name in its own scope.
  const objects: Set<string>[] = [];
  for (const token of text.matchAll(/("(?:[^"\\]|\\[\s\S])*")([\x20\t\r\n]*:)?|[{}]/g)) {
    if (token[0] === '{') objects.push(new Set());
    else if (token[0] === '}') objects.pop();
    else if (token[2]) {
      const names = objects.at(-1)!, name = JSON.parse(token[1]);
      requireAdmission(!names.has(name), 'duplicate JSON member');
      names.add(name);
    }
  }
  requireAdmission(record(value), 'JSON object expected');
  return value;
}

async function readAdmissionJson(fetchFn: typeof fetch, url: string, statuses: number[], headers: Record<string, string>): Promise<ResponseSample> {
  const response = await fetchFn(url, { method: 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(8_000) });
  const reader = response.body?.getReader();
  const retryAfter = retryAfterMs(response.headers.get('retry-after'));
  const validEndpoint = !response.redirected && (!response.url || response.url === url);
  try {
    requireAdmission(validEndpoint, 'admission endpoint mismatch');
    if (!statuses.includes(response.status)) throw new PublicHttpError(response.status, retryAfter);
    requireAdmission(response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json', 'JSON content type');
    requireAdmission(reader, 'empty body');
    const chunks = [];
    let length = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      requireAdmission(length <= maximumBytes, 'response byte limit');
      chunks.push(value);
    }
    return { status: response.status, retryAfter, body: parseAdmissionJson(Buffer.concat(chunks, length)) };
  } catch (error) {
    if (validEndpoint && response.status === 503) throw new PublicHttpError(response.status, retryAfter);
    throw error;
  } finally {
    await reader?.cancel().catch(() => {});
  }
}

function assertFresh(checked: number, expires: number, now: number) {
  requireAdmission(Number.isSafeInteger(now) && Number.isSafeInteger(checked) && Number.isSafeInteger(expires) &&
    checked <= now && now - checked <= 15_000 && expires - now > 2_000 && expires - checked <= 20_000, 'stale or invalid readiness window');
}

function assertScope(scope: Body) {
  requireAdmission(matches(scope, scopePins) && exactKeys(scope.assets, assetIds), 'readiness scope or asset set');
  for (const {asset, symbol, token, policy: policyHash, decimals, minimum} of PUBLIC_ASSETS) {
    requireAdmission(matches(scope.assets[asset], {
      symbol, token, policyHash, decimals, depositsEnabled: true, minDepositAmount: minimum, minWithdrawalAmount: minimum,
    }), 'readiness asset policy');
  }
}

function assertLag(reason: string, pattern: RegExp, target: number) {
  const match = pattern.exec(reason);
  requireAdmission(match?.[0] === reason, 'unknown readiness lag');
  const current = Number(match[1]), tip = Number(match[2]);
  requireAdmission(Number.isSafeInteger(current) && Number.isSafeInteger(tip) && current < tip && tip === target, 'invalid readiness lag');
}

function assertOperation(operation: Body, name: string, snapshot: Body) {
  requireAdmission(record(operation) && operation.canSubmit === true && typeof operation.ready === 'boolean' &&
    Array.isArray(operation.reasons) && operation.reasons.every((reason: unknown) => typeof reason === 'string'), 'held readiness operation');
  if (operation.status === 'ready') {
    requireAdmission(operation.ready && operation.reasons.length === 0 && operation.warning === null, 'inconsistent ready operation');
    return;
  }

  const deposits = name === 'deposits';
  requireAdmission(operation.status === 'queued' && !operation.ready && operation.reasons.length === 1 &&
    operation.warning === (deposits ? DEPOSIT_QUEUE_WARNING : withdrawalQueueWarning), 'unknown queued operation or warning');
  const [reason] = operation.reasons;
  if (deposits) assertLag(reason, /^Deposit relay catching up: ([0-9]+)\/([0-9]+)$/, snapshot.fujiFinalizedTip);
  else if (!movingWithdrawalFrontier.includes(reason)) {
    assertLag(reason, /^Withdrawal index catching up: ([0-9]+)\/([0-9]+)$/, snapshot.commonHeight);
  }
}

function assertReadinessProof(snapshot: Body, deposits: Body, withdrawals: Body) {
  const { fujiFinalizedTip, relayFinalizedHeight, relayCursorHeight, depositFrontierCovered, withdrawalIndexCaughtUp,
    withdrawalIndexHeight, withdrawalIndexStateHash, commonHeight, stateHash } = snapshot;
  if (deposits.ready) {
    requireAdmission(depositFrontierCovered === true && Number.isSafeInteger(fujiFinalizedTip) && fujiFinalizedTip >= 0 &&
      relayFinalizedHeight === fujiFinalizedTip && Number.isSafeInteger(relayCursorHeight) && relayCursorHeight >= fujiFinalizedTip,
    'missing deposit frontier proof');
  } else {
    requireAdmission(depositFrontierCovered === false && relayCursorHeight === null && relayFinalizedHeight === null,
      'inconsistent queued deposit proof');
  }
  if (withdrawals.ready) {
    requireAdmission(withdrawalIndexCaughtUp === true && withdrawalIndexHeight === commonHeight && withdrawalIndexStateHash === stateHash,
      'missing withdrawal frontier proof');
  } else {
    requireAdmission(withdrawalIndexCaughtUp === false && withdrawalIndexHeight === null && withdrawalIndexStateHash === null,
      'inconsistent queued withdrawal proof');
  }
}

function validateReadiness({ status, body }: ResponseSample, now: number) {
  requireAdmission(matches(body, {
    collectorVersion: 'v4', admissionPolicy: 'queue-with-warning-v1', mode: 'readiness_shadow',
    public_ready: false, signing_enabled: false, ready: status === 200,
  }), 'readiness schema or HTTP status');
  assertFresh(body.checkedAtMs, body.expiresAtMs, now);
  assertScope(body.scope);
  requireAdmission(Number.isSafeInteger(body.commonHeight) && body.commonHeight > 0 &&
    typeof body.stateHash === 'string' && body.stateHash.length === 66 && /^0x[0-9a-f]{64}$/.test(body.stateHash), 'native readiness anchor');
  const names = ['deposits', 'withdrawals'];
  requireAdmission(exactKeys(body.operations, names), 'readiness operations missing or unknown');
  const { deposits, withdrawals } = body.operations;
  const expectedReasons = [];
  for (const name of names) {
    const operation = body.operations[name];
    assertOperation(operation, name, body);
    for (const reason of operation.reasons) expectedReasons.push(`${name}: ${reason}`);
  }
  requireAdmission(body.ready === (deposits.ready && withdrawals.ready) && Array.isArray(body.reasons) &&
    expectedReasons.length === body.reasons.length && expectedReasons.every((reason, i) => reason === body.reasons[i]),
  'inconsistent global readiness reasons');
  assertReadinessProof(body, deposits, withdrawals);
  return body;
}

/** Source writes require scoped admission. Collider credit is checked separately. */
export async function readPublicDepositAdmission(fetchFn = globalThis.fetch, now = Date.now) {
  const { status, retryAfter, body } = await readAdmissionJson(fetchFn, readinessUrl, [200, 503],
    { accept: 'application/json', 'X-Collider-Agent-Admission': '1' });
  const at = now();
  if (status === 200 && !Object.hasOwn(body, 'agentDepositAdmission')) {
    assertPublicReadiness(body, at);
    return { warning: null };
  }
  const decision = body.agentDepositAdmission;
  const scoped = record(decision) && decision.schema === 'collider.fuji.agent-admission/1' &&
    decision.purpose === 'agent-custody-deposit' && matches(decision.scope, scopePins) &&
    Number.isSafeInteger(at) && Number.isSafeInteger(decision.checkedAtMs) && Number.isSafeInteger(decision.expiresAtMs) &&
    decision.checkedAtMs > 0 && decision.checkedAtMs <= at && at < decision.expiresAtMs;
  if (status === 503) {
    if (scoped && decision.status === 'queued' && typeof decision.warning === 'string' &&
      decision.warning.trim().length > 0 && decision.warning.length <= 256) return { warning: decision.warning as string };
    throw new PublicHttpError(status, retryAfter);
  }
  requireAdmission(scoped && decision.status === 'ready' && decision.warning === null, 'invalid agent deposit readiness');
  return { warning: null };
}

function validateHealth(health: Body, readiness: Body, now: number) {
  const { scope } = readiness, clc = scope.assets[clcAsset];
  requireAdmission(matches(health, {
    ready: true, faucet_admission_version: 'v4', admission_purpose: purpose, network_id: scope.networkId,
    evm_chain_id: scope.evmChainId, collider_chain_id: scope.chainIdCb58, network_domain: scope.networkDomain,
    custody_address: scope.contract, route_id: scope.routeId, asset: clcAsset, token: clc.token, policy_hash: clc.policyHash,
  }) && typeof health.snapshot_bridge_ready === 'boolean' && typeof health.inventory_token_base === 'string' &&
    typeof health.inventory_gas_wei === 'string', 'faucet purpose, profile or scope');
  assertFresh(health.readiness_checked_at_ms, health.readiness_expires_at_ms, now);
  const deposit = health.deposit_admission;
  requireAdmission(exactKeys(deposit, ['ready', 'canSubmit', 'status', 'warning']) && deposit.canSubmit === true && (
    (deposit.status === 'ready' && deposit.ready === true && deposit.warning === null) ||
    (deposit.status === 'queued' && deposit.ready === false && deposit.warning === DEPOSIT_QUEUE_WARNING && !health.snapshot_bridge_ready)
  ), 'faucet deposit status or warning');

  // Health and the readiness GET can describe different collections. One collection must describe one status.
  if (health.readiness_checked_at_ms === readiness.checkedAtMs) {
    requireAdmission(health.readiness_expires_at_ms === readiness.expiresAtMs && health.snapshot_bridge_ready === readiness.ready &&
      deposit.status === readiness.operations.deposits.status, 'inconsistent matching readiness samples');
  }
  return deposit;
}

/** Both snapshots authorize only an external Fuji test-wallet grant. */
export async function readFaucetAdmission({ fetchFn = globalThis.fetch, now = Date.now, assertFaucetHealth }: {
  fetchFn?: typeof fetch; now?: () => number; assertFaucetHealth: (health: unknown, now: number) => void | boolean;
}) {
  requireAdmission(typeof fetchFn === 'function' && typeof now === 'function' && typeof assertFaucetHealth === 'function',
    'funding transport, clock or pinned faucet assertion missing');
  const [healthResponse, readinessResponse] = await Promise.all([
    readAdmissionJson(fetchFn, faucetHealthUrl, [200], { accept: 'application/json', ...FAUCET_ADMISSION_HEADERS }),
    readAdmissionJson(fetchFn, readinessUrl, [200, 503], { accept: 'application/json' }),
  ]);
  const sampledAt = now(), health = healthResponse.body;
  const readiness = validateReadiness(readinessResponse, sampledAt);
  const healthDeposit = validateHealth(health, readiness, sampledAt);
  requireAdmission(await assertFaucetHealth(health, sampledAt) !== false, 'sealed faucet grant or inventory hold');

  const completedAt = now();
  assertFresh(health.readiness_checked_at_ms, health.readiness_expires_at_ms, completedAt);
  assertFresh(readiness.checkedAtMs, readiness.expiresAtMs, completedAt);
  const queued = healthDeposit.status === 'queued' || readiness.operations.deposits.status === 'queued';
  return Object.freeze({
    faucetReadyUntilMs: health.readiness_expires_at_ms,
    depositReadyUntilMs: readiness.expiresAtMs,
    bridgeReady: health.snapshot_bridge_ready && readiness.ready,
    depositStatus: queued ? 'queued' : 'ready',
    warning: queued ? DEPOSIT_QUEUE_WARNING : null,
  });
}
