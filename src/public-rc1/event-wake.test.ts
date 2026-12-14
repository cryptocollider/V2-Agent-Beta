import assert from "node:assert/strict";
import test from "node:test";
import { PUBLIC_RC1 } from "./contract.js";
import { publicRc1EventsUrl, readEventWakeSnapshot, scopedEvent } from "./event-wake.js";

const scope = {
  network_id: 5,
  evm_chain_id: 43113,
  chain_id: PUBLIC_RC1.chain,
  network_domain: PUBLIC_RC1.domain,
};
const hash = `0x${"ab".repeat(32)}`;

test("uses the public read-only events path and only a canonical wallet selector", () => {
  const root = "wss://v2.cryptocollider.com:8443/rc1/events";
  const user = `0x${"0".repeat(24)}${"ab".repeat(20)}`;
  assert.equal(publicRc1EventsUrl(user), `${root}?user=${user}`);
  assert.equal(publicRc1EventsUrl("selector=&after=unsafe"), root);
});

test("only fresh scoped change signals wake the idle reader", () => {
  const now = 100_000;
  const game = { game_id: hash, status: 0, throws: 1, stake: "10000000" };
  const frame = { schema: "collider.rc1.events.v1", scope, type: "snapshot", stream_id: "a".repeat(32),
    state_hash: hash, height: 123, observed_at_ms: now, expires_at_ms: now + 12_000, data: { games: [game] } };
  const scoped = scopedEvent(frame);
  assert.ok(scoped);
  const initial = readEventWakeSnapshot(scoped, now);
  assert.ok(initial);
  assert.equal(initial.expiresAt, now + 12_000);
  assert.equal(readEventWakeSnapshot({...scoped,expires_at_ms:now+12_001}, now),null);
  assert.equal(readEventWakeSnapshot(scoped, now + 12_000), null);
  assert.equal(scopedEvent({ ...frame, scope: { ...scope, chain_id: "wrong" } }), null);
  assert.equal(scopedEvent({ ...frame, stream_id: "wrong" }), null);
  const emptyBlock = { ...frame, height: 124, state_hash: `0x${"cd".repeat(32)}` };
  assert.equal(readEventWakeSnapshot(emptyBlock, now)?.identity, initial.identity);
  const newThrow = { ...emptyBlock, data: { games: [{ ...game, throws: 2 }] } };
  assert.notEqual(readEventWakeSnapshot(newThrow, now)?.identity, initial.identity);
});
