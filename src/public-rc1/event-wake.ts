import { setTimeout as sleep } from "node:timers/promises";
import WebSocket from "ws";
import { PUBLIC_RC1 } from "./contract.js";

const schema = "collider.rc1.events.v1";
const ttlMs = 12_000;
const reconnectMinMs = 2_000;
const reconnectMaxMs = 60_000;
const pinHash = /^0x[0-9a-f]{64}$/;
const streamId = /^[0-9a-f]{32}$/;
const nativeUser = /^0x0{24}[0-9a-f]{40}$/;

type Snapshot = { stream: string; height: number; hash: string; observedAt: number; expiresAt: number; identity: string; receivedAt: number };

export function publicRc1EventsUrl(user?: string): string {
  const url = new URL("/rc1/events", PUBLIC_RC1.origin);
  url.protocol = "wss:";
  if (user && nativeUser.test(user)) url.searchParams.set("user", user);
  return url.href;
}

export function scopedEvent(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const event = value as Record<string, unknown>;
  const scope = event.scope as Record<string, unknown> | undefined;
  if (event.schema !== schema || typeof event.stream_id !== "string" || !streamId.test(event.stream_id)
    || scope?.network_id !== 5 || scope.evm_chain_id !== 43113 || scope.chain_id !== PUBLIC_RC1.chain
    || scope.network_domain !== PUBLIC_RC1.domain) return null;
  return event;
}

export function readEventWakeSnapshot(event: Record<string, unknown>, now: number): Snapshot | null {
  const data = event.data as Record<string, unknown> | undefined;
  const observedAt = event.observed_at_ms;
  const expiresAt = event.expires_at_ms;
  const height = event.height;
  const hash = event.state_hash;
  if (event.type !== "snapshot" || typeof observedAt !== "number" || !Number.isSafeInteger(observedAt)
    || observedAt > now + 1_000 || typeof expiresAt !== "number" || !Number.isSafeInteger(expiresAt)
    || expiresAt <= now || expiresAt <= observedAt || expiresAt > observedAt + ttlMs || typeof height !== "number"
    || !Number.isSafeInteger(height) || height < 0 || typeof hash !== "string" || !pinHash.test(hash)
    || !Array.isArray(data?.games)) return null;
  const games = [];
  for (const value of data.games) {
    if (!value || typeof value !== "object" || typeof value.game_id !== "string" || !pinHash.test(value.game_id)) return null;
    games.push([value.game_id, value.status, value.throws, value.stake, value.last_throw_height,
      value.close_deadline_height, value.close_deadline_ts]);
  }
  games.sort((a,b) => String(a[0]).localeCompare(String(b[0])));
  const wallet = data.wallet as Record<string, unknown> | null | undefined;
  const balances = wallet?.balances;
  const walletIdentity = balances && typeof balances === "object" && !Array.isArray(balances)
    ? [wallet?.user, Object.entries(balances).sort(([a],[b]) => a.localeCompare(b))] : null;
  const oracle = Array.isArray(data.oracle_feeds) ? data.oracle_feeds.flatMap(feed=>{
    if(!feed||typeof feed.asset!=="string")return [];
    return [[feed.asset,feed.usable,feed.current?.price_e8]];
  }).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))) : [];
  return { stream: String(event.stream_id), height, hash, observedAt, expiresAt, receivedAt: now,
    identity: JSON.stringify([games, walletIdentity, oracle]) };
}

export type Rc1EventWake = { beginCycle(): void; wait(pollMs: number): Promise<void>; suspend(): void; close(): void };
export type Rc1WakeSample = {
  event: "snapshot" | "wake";
  height: number;
  stateHash: string;
  observedAt: number;
  receivedAt: number;
  expiresAt: number;
  wakeAt?: number;
};

/** Event hints schedule ordinary canonical reads. The socket supplies no signing data. */
export function createPublicRc1EventWake(user?: string, onSample?: (sample: Rc1WakeSample) => void): Rc1EventWake {
  let socket: WebSocket | null = null;
  let stopped = false;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let delayMs = reconnectMinMs;
  let helloStream: string | null = null;
  let snapshot: Snapshot | null = null;
  let changed = 0;
  let seen = 0;
  let lastWake = 0;
  let notify: (() => void) | undefined;

  function sample(event: Rc1WakeSample["event"], frame: Snapshot, wakeAt?: number) {
    onSample?.({ event, height: frame.height, stateHash: frame.hash, observedAt: frame.observedAt,
      receivedAt: frame.receivedAt, expiresAt: frame.expiresAt, wakeAt });
  }

  function invalidate() {
    snapshot = null;
    helloStream = null;
    notify?.();
  }

  function schedule() {
    if (stopped || reconnect) return;
    reconnect = setTimeout(() => {
      reconnect = undefined;
      connect();
    }, delayMs + Math.floor(Math.random() * 500));
    reconnect.unref();
    delayMs = Math.min(delayMs * 2, reconnectMaxMs);
  }

  function connect() {
    if (stopped || socket) return;
    const current = new WebSocket(publicRc1EventsUrl(user), {
      origin: PUBLIC_RC1.origin,
      followRedirects: false,
      perMessageDeflate: false,
      handshakeTimeout: 5_000,
      maxPayload: 2 * 1024 * 1024,
    });
    socket = current;
    const baselineDeadline = setTimeout(() => {
      if (socket === current && !snapshot) current.terminate();
    }, 10_000);
    baselineDeadline.unref();
    current.on("message", raw => {
      if (socket !== current || stopped) return;
      let parsed: unknown;
      try { parsed = JSON.parse(raw.toString()); } catch { invalidate(); current.close(1008); return; }
      const event = scopedEvent(parsed);
      if (!event) { invalidate(); current.close(1008); return; }
      if (event.type === "hello" || event.type === "resync_required") {
        invalidate();
        helloStream = String(event.stream_id);
        return;
      }
      if (event.type !== "snapshot") return;
      const next = readEventWakeSnapshot(event, Date.now());
      if (!next || next.stream !== helloStream || (snapshot && (next.height < snapshot.height
        || (next.height === snapshot.height && next.hash !== snapshot.hash)))) {
        invalidate();
        current.close(1008);
        return;
      }
      const changedIdentity = snapshot === null || snapshot.identity !== next.identity;
      clearTimeout(baselineDeadline);
      snapshot = next;
      delayMs = reconnectMinMs;
      if (changedIdentity) {
        changed++;
        sample("snapshot", next);
        notify?.();
      }
    });
    current.on("error", () => current.terminate());
    current.on("close", () => {
      clearTimeout(baselineDeadline);
      if (socket !== current) return;
      socket = null;
      invalidate();
      schedule();
    });
  }

  function suspend() {
    if (reconnect) clearTimeout(reconnect);
    reconnect = undefined;
    const current = socket;
    socket = null;
    invalidate();
    current?.terminate();
  }

  function maintainConnection() {
    if (stopped) return;
    if (snapshot && snapshot.expiresAt <= Date.now()) {
      invalidate();
      socket?.terminate();
    }
    if (!socket && !reconnect) connect();
  }

  return {
    beginCycle() {
      seen = changed;
      maintainConnection();
    },
    async wait(pollMs) {
      maintainConnection();
      const now = Date.now();
      if (stopped) { await sleep(pollMs); return; }
      const watchMs = snapshot ? Math.min(Math.max(pollMs, Math.min(pollMs * 2, 8_000)), snapshot.expiresAt - now) : pollMs;
      const woke = snapshot && seen !== changed || await new Promise<boolean>(resolve => {
        let timer: ReturnType<typeof setTimeout>;
        const finish = (available: boolean) => {
          clearTimeout(timer);
          notify = undefined;
          resolve(available);
        };
        timer = setTimeout(() => finish(false), watchMs);
        notify = () => { if (snapshot && seen !== changed) finish(true); };
      });
      if (woke) {
        const remaining = lastWake + 750 - Date.now();
        if (remaining > 0) await sleep(remaining);
        lastWake = Date.now();
        if (snapshot && snapshot.expiresAt > lastWake) sample("wake", snapshot, lastWake);
      }
    },
    suspend,
    close() { stopped = true; suspend(); },
  };
}
