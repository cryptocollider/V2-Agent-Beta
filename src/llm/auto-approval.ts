import type { ManagerLlmAction } from "./types.js";

const source = /^(grid|history|copy-seed|manager|manual)$/;
const hole = /^(0|1|2|3|4|5|6)$/;
const rankingKeys = { candidateSourceScoreDeltas: source, holeTypeScoreDeltas: hole };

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
