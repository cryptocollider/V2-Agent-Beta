import assert from "node:assert/strict";
import test from "node:test";
import { defaultCandidateCountForDoctrine, normalizeSettings } from "./settings.js";

test("fresh public doctrine budgets leave legacy and explicit settings intact", () => {
  assert.equal(defaultCandidateCountForDoctrine("tough_nut"), 200);
  assert.equal(defaultCandidateCountForDoctrine("nutjob"), 240);
  assert.equal(defaultCandidateCountForDoctrine("peanut"), 150);
  assert.equal(normalizeSettings({ doctrinePack: "tough_nut" }).maxCandidates, 150);
  assert.equal(normalizeSettings({ doctrinePack: "tough_nut", maxCandidates: 60 }).maxCandidates, 60);
  assert.equal(normalizeSettings({ doctrinePack: "nutjob", maxCandidates: 300 }).maxCandidates, 300);
});

test("public RC1 push defaults on and preserves the polling opt-out", () => {
  assert.equal(normalizeSettings({}).eventsPushEnabled, true);
  assert.equal(normalizeSettings({ eventsPushEnabled: false }).eventsPushEnabled, false);
});

test("throw caps default to unlimited and preserve existing finite limits", () => {
  const fresh=normalizeSettings({});
  assert.equal(fresh.maxThrowsPerGame,0);
  assert.equal(fresh.maxThrowsPerSession,0);
  const trial=normalizeSettings({maxThrowsPerGame:22,maxThrowsPerSession:11});
  assert.equal(trial.maxThrowsPerGame,22);
  assert.equal(trial.maxThrowsPerSession,11);
  assert.equal(normalizeSettings({maxThrowsPerSession:"0" as unknown as number}).maxThrowsPerSession,0);
  for(const invalid of [-1,0.5,Infinity,NaN,"" as unknown as number]) {
    assert.throws(()=>normalizeSettings({maxThrowsPerSession:invalid}),/nonnegative whole number/);
  }
});

test("map priorities normalize canonical map IDs and accept only integers 1–10", () => {
  const id="ab".repeat(32);
  assert.deepEqual(normalizeSettings({mapPriorities:{['0x'+id.toUpperCase()]:10, bad:7, ['11'.repeat(32)]:0,
    ['22'.repeat(32)]:11, ['33'.repeat(32)]:1.5, ['44'.repeat(32)]:"10" as any}}).mapPriorities, {[id]:10});
  assert.deepEqual(normalizeSettings({}).mapPriorities, {});
});

test("normalizeSettings collapses maxThrowUsd and maxSingleThrowUsd into one effective cap", () => {
  const settings = normalizeSettings({ maxThrowUsd: 100, maxSingleThrowUsd: 12 });

  assert.equal(settings.maxThrowUsd, 12);
  assert.equal(settings.maxSingleThrowUsd, 12);
});

test("normalizeSettings keeps the legacy single-throw cap when the canonical max is absent", () => {
  const settings = normalizeSettings({ maxThrowUsd: null, maxSingleThrowUsd: 17 });

  assert.equal(settings.maxThrowUsd, 17);
  assert.equal(settings.maxSingleThrowUsd, 17);
});

test("normalizeSettings preserves a trimmed game allowlist", () => {
  const settings = normalizeSettings({ allowedGameIds: [" 0xAA ", "", "0xbb"] });

  assert.deepEqual(settings.allowedGameIds, ["0xAA", "0xbb"]);
});

test("normalizeSettings preserves a valid exact base cap and fails invalid text closed", () => {
  assert.equal(normalizeSettings({ maxSingleThrowBase: "8750000000000000" }).maxSingleThrowBase, "8750000000000000");
  assert.equal(normalizeSettings({ maxSingleThrowBase: "8.75e15" }).maxSingleThrowBase, "0");
});
