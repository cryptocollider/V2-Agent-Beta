import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { readJsonlTail } from "../core/jsonl.js";

export const DEFAULT_DAILY_REVIEW_LIMIT = 12;
const minute = 60_000;
const day = 24 * 60 * minute;
const minimumInterval = 30 * minute;
type Reason = "settled sample" | "forecast drift" | "provider retry";
type Attempt = { at: number; reason: Reason; tokens?: Record<string, number>; outcome?: "completed" | "unavailable" };
type Ledger = { attempts: Attempt[]; reviewedThrough: number; retryUntil: number };
type Outcome = { at: number; game: string; hps: number | null; pnlUsd: number | null };

function recentAttempts(ledger: Ledger, now: number) {
  return ledger.attempts.filter(attempt => attempt.at > now - day);
}

export function pickBackgroundReview(ledger: Ledger, rows: Outcome[], limit: number, now: number) {
  const attempts = recentAttempts(ledger, now);
  if (attempts.length >= limit || (ledger.retryUntil > now)) return null;
  const since = now - (attempts.at(-1)?.at ?? 0);
  const fresh = rows.filter(row => row.at > Math.max(ledger.reviewedThrough, now - day) && row.at <= now);
  const drift = fresh.filter(row => row.hps !== null && row.hps < 35).length;
  const retry = attempts.at(-1)?.outcome === "unavailable" && ledger.retryUntil > 0;
  const earlyAttempts = attempts.filter(attempt=>attempt.reason !== "settled sample").length;
  const early = since >= minimumInterval && earlyAttempts < Math.min(4,Math.floor(limit/3)+1)
    && (retry || (fresh.length >= 4 && drift >= 3));
  if (fresh.length < 4 || (!early && (fresh.length < 6 || since < day / limit))) return null;
  const scored = fresh.flatMap(row => row.hps === null ? [] : [row.hps]);
  const pnl = fresh.flatMap(row => row.pnlUsd === null ? [] : [row.pnlUsd]);
  return {
    reason: (early && retry ? "provider retry" : early && drift >= 3 ? "forecast drift" : "settled sample") as Reason,
    through: Math.max(...fresh.map(row => row.at)),
    evidence: {
      sample: fresh.length,
      games: new Set(fresh.map(row => row.game)).size,
      hps: scored.length ? Math.round(scored.reduce((sum, value) => sum + value, 0) / scored.length) : null,
      below35: drift,
      netUsd: pnl.length ? Number(pnl.reduce((sum, value) => sum + value, 0).toFixed(3)) : null,
      recent: fresh.slice(-4).map(({game,hps,pnlUsd}) => [game.slice(0,12),hps,pnlUsd]),
    },
  };
}

export type BackgroundEvidence = NonNullable<ReturnType<typeof pickBackgroundReview>>["evidence"];
const finite = (value: unknown) => typeof value === "number" && Number.isFinite(value) ? value : null;

export class BackgroundReviewBudget {
  private ledger: Ledger = { attempts: [], reviewedThrough: 0, retryUntil: 0 };
  private readonly filename: string;
  constructor(dir: string) {
    this.filename = path.join(dir, "manager-background-usage.json");
  }

  async load() {
    try {
      const saved: Ledger = JSON.parse(await readFile(this.filename, "utf8"));
      if (!Array.isArray(saved.attempts) || !saved.attempts.every(row => Number.isFinite(row.at))
        || !Number.isFinite(saved.reviewedThrough) || !Number.isFinite(saved.retryUntil)) throw Error("Invalid manager usage ledger");
      this.ledger = saved;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  status(now = Date.now()) {
    const attempts = recentAttempts(this.ledger, now);
    return {
      attempts: attempts.length,
      reportedCalls: attempts.filter(row => row.tokens).length,
      inputTokens: attempts.reduce((sum,row) => sum + (row.tokens?.prompt_tokens ?? row.tokens?.input_tokens ?? 0),0),
      outputTokens: attempts.reduce((sum,row) => sum + (row.tokens?.completion_tokens ?? row.tokens?.output_tokens ?? 0),0),
      lastReason: attempts.at(-1)?.reason ?? null,
      lastAt: attempts.at(-1)?.at ?? null,
      retryUntil: this.ledger.retryUntil > now ? this.ledger.retryUntil : null,
    };
  }

  async prepare(limit: number, now = Date.now()) {
    const attempts = recentAttempts(this.ledger, now);
    if (attempts.length >= limit || now < this.ledger.retryUntil || now - (attempts.at(-1)?.at ?? 0) < minimumInterval) return null;
    const page = await readJsonlTail<Record<string, any>>(path.join(path.dirname(this.filename),"results.jsonl"),32,4*1024*1024);
    const rows = new Map<string,Outcome>();
    for (const row of page.rows) {
      const id = row.actual?.throwMatch?.throw_id;
      const at = Date.parse(row.ts);
      if (typeof id !== "string" || !Number.isFinite(at) || typeof row.gameId !== "string") continue;
      rows.set(id,{
        at, game: row.gameId,
        hps: finite(row.honestScore?.honestScore),
        pnlUsd: finite(row.actual?.expectationVsActual?.actual_pnl_usd),
      });
    }
    return pickBackgroundReview(this.ledger,[...rows.values()].sort((a,b)=>a.at-b.at),limit,now);
  }

  async reserve(reason: Reason, now = Date.now()) {
    const attempt: Attempt = { at: now, reason };
    await this.save({ ...this.ledger, attempts: [...recentAttempts(this.ledger, now), attempt] });
    return attempt.at;
  }

  async finish(at: number, through: number, tokens?: Record<string, number>, retryMinutes = 0) {
    await this.save({
      attempts: this.ledger.attempts.map(row => row.at === at
        ? {...row, tokens:tokens && Object.keys(tokens).length ? tokens : undefined, outcome:retryMinutes ? "unavailable" : "completed"}
        : row),
      reviewedThrough: retryMinutes ? this.ledger.reviewedThrough : Math.max(this.ledger.reviewedThrough,through),
      retryUntil: retryMinutes ? at + retryMinutes * minute : 0,
    });
  }

  private async save(next: Ledger) {
    const temp = this.filename + ".tmp";
    await writeFile(temp, JSON.stringify(next) + "\n");
    await rename(temp, this.filename);
    this.ledger = next;
  }
}
