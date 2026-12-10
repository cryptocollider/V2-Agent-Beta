import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { BackgroundReviewBudget, pickBackgroundReview } from "./background-review.js";
import { buildBackgroundPrompt } from "./session.js";

const now=Date.parse("2026-12-10T12:00:00Z");
const minutes=(count:number)=>count*60000;
const evidence=Array.from({length:8},(_,i)=>({at:now-i*1000,game:"test",hps:70,pnlUsd:0.02}));
const empty={attempts:[],reviewedThrough:0,retryUntil:0};

test("reviews need fresh evidence, respect spacing, and make room for early forecast drift",()=>{
  assert.equal(pickBackgroundReview(empty,evidence.slice(0,3),12,now),null);
  assert.equal(pickBackgroundReview({...empty,reviewedThrough:now},evidence,12,now),null);
  const drift=evidence.map(row=>({...row,hps:20}));
  const last={...empty,attempts:[{at:now-minutes(31),reason:"settled sample" as const}]};
  assert.equal(pickBackgroundReview(last,evidence,12,now),null);
  assert.equal(pickBackgroundReview(last,drift,12,now)?.reason,"forecast drift");
  assert.equal(pickBackgroundReview(last,drift,1,now),null);
  assert.equal(pickBackgroundReview({...last,retryUntil:now+minutes(30)},drift,12,now),null);
});

test("an attempted paid review counts across restarts, with exact usage and no repeat of reviewed rows",async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),"agent1-background-"));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  await writeFile(path.join(dir,"results.jsonl"),evidence.map((row,i)=>JSON.stringify({
    ts:new Date(row.at).toISOString(),gameId:row.game,actual:{throwMatch:{throw_id:"throw-"+i}},
    honestScore:{honestScore:row.hps},
  })).join("\n")+"\n");
  const ledger=new BackgroundReviewBudget(dir);
  const review=await ledger.prepare(12,now);
  assert(review);
  const started=await ledger.reserve(review.reason,now);
  const restarted=new BackgroundReviewBudget(dir);
  await restarted.load();
  assert.equal(restarted.status(now).attempts,1);
  assert.equal(await restarted.prepare(1,now+minutes(121)),null);
  await restarted.finish(started,review.through,{prompt_tokens:512,completion_tokens:43});
  assert.equal(restarted.status(now).inputTokens,512);
  assert.equal(restarted.status(now).outputTokens,43);
  assert.equal(await restarted.prepare(12,now+minutes(121)),null);
});

test("background prompts only include the compact evidence and shortlist",()=>{
  const snapshot:any={settings:{doctrinePack:"tough_nut",secret:"ignored"},latestEligibility:{unused:"x".repeat(50_000)},
    latestCandidates:{candidates:Array.from({length:12},()=>({candidate:{source:"history"},basePrediction:{holeType:3,pnlUsd:0.05,scenarioCount:2},private:"ignored"}))}};
  const review=pickBackgroundReview(empty,evidence,12,now)!;
  const prompt=buildBackgroundPrompt(snapshot,review.evidence,true);
  assert(prompt.length<3500);
  assert.match(prompt,/candidateSourceScoreDeltas/);
  assert.equal((prompt.match(/"hole":3/g)??[]).length,3);
  assert.doesNotMatch(prompt,/ignored/);
});
