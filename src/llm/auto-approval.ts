import type { ManagerLlmAction } from "./types.js";

const source = /^(grid|history|copy-seed|manager|manual)$/;
const hole = /^(0|1|2|3|4|5|6)$/;
const rankingKeys = { candidateSourceScoreDeltas: source, holeTypeScoreDeltas: hole };

export const automaticRankingInstructions = [
  "On public Fuji, Approve for me can apply one temporary ranking overlay within the current play limits.",
  'For example: {"kind":"overlay","title":"Favor replayed winners","why":"Recent simulations support this source","payload":{"candidateSourceScoreDeltas":{"history":4}}}',
  'Use integer nonzero changes from -12 to 12. Source keys are grid, history, copy-seed, manager and manual. For hole ranking use holeTypeScoreDeltas with keys 0 through 6. Use only those ranking fields in the payload.',
].join("\n");

export function prepareAutomaticManagerAction(action: ManagerLlmAction, now = Date.now()): ManagerLlmAction | null {
  if (action.kind !== "overlay" || !action.payload || Object.keys(action.payload).length === 0) return null;
  const payload: Record<string, Record<string, number>> = {};
  for (const [key, value] of Object.entries(action.payload)) {
    const pattern = rankingKeys[key as keyof typeof rankingKeys];
    if (!(pattern instanceof RegExp) || !value || typeof value !== "object" || Array.isArray(value)) return null;
    const entries = Object.entries(value);
    if (!entries.length || entries.length > 7 || !entries.every(([name, delta]) =>
      pattern.test(name) && typeof delta === "number" && Number.isInteger(delta) && Math.abs(delta) <= 12)) return null;
    payload[key] = Object.fromEntries(entries);
  }
  if (!Object.values(payload).some(deltas => Object.values(deltas).some(delta => delta !== 0))) return null;
  return {
    ...action,
    payload: { ...payload, id: action.id, updatedAt: new Date(now).toISOString(), expiresAt: new Date(now + 20 * 60_000).toISOString() },
  };
}
