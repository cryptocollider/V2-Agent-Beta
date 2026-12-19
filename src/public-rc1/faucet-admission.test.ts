import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { FAUCET_SCOPE, PUBLIC_RC1 } from "./contract.js";
import { DEPOSIT_QUEUE_WARNING, readFaucetAdmission, readPublicDepositAdmission } from "./faucet-admission.js";
import { assertFaucetHealth, AwaitingBridgeReadinessError, ensurePublicFunding, fundPublicWalletOnStartup, hasUnfinishedPublicFunding } from "./funding.js";
import { fundingFixture, readinessFixture } from "./fixtures.test-support.js";
import { PublicHttpError, publicJson } from "./http.js";
import vectors from "./fixtures/faucet-v4-r03.json" with { type: "json" };

test("backend faucet admission fixtures match the reviewed r03 pin", async () => {
  const bytes = await readFile(new URL("./fixtures/faucet-v4-r03.json", import.meta.url));
  assert.equal(createHash("sha256").update(bytes).digest("hex"),
    "5a915238e58173988a7341b4777fad7ea951ea16ffff57470899d900c8c292ba");
});

for (const vector of vectors.fixtures) {
  test("standalone faucet admission / " + vector.name, async () => {
    const fetchFn: typeof fetch = async (input, init) => {
      const url = String(input), health = url === PUBLIC_RC1.faucet + "/healthz";
      assert.ok(health || url === PUBLIC_RC1.readiness);
      assert.equal(init?.method, "GET");
      assert.equal(init.redirect, "error");
      const headers = new Headers(init.headers);
      assert.equal(headers.get("X-Collider-Faucet-Admission"), health ? "v4" : null);
      assert.equal(headers.get("X-Collider-Faucet-Purpose"), health ? "external-test-wallet-grant-only" : null);
      const sample = health ? vector.health : vector.readiness;
      return new Response(JSON.stringify(sample.body), { status: sample.httpStatus, headers: { "content-type": "application/json" } });
    };
    const result = readFaucetAdmission({ fetchFn, assertFaucetHealth, now: () => vector.fixtureNowMs });
    if (!vector.expected.fundingEligible) {
      await assert.rejects(result);
      return;
    }
    const admission = await result;
    assert.equal(admission.bridgeReady, vector.expected.globalBridgeReady);
    assert.equal(admission.depositStatus, vector.readiness.body.operations!.deposits.status);
    assert.equal(admission.warning, admission.depositStatus === "queued" ? DEPOSIT_QUEUE_WARNING : null);
  });
}

function depositDecision(now: number, status: "ready" | "queued") {
  return {
    schema: "collider.fuji.agent-admission/1",
    purpose: "agent-custody-deposit",
    scope: {
      networkId: 5, evmChainId: 43113, chainIdCb58: PUBLIC_RC1.chain, networkDomain: PUBLIC_RC1.domain,
      contract: PUBLIC_RC1.custody, routeId: PUBLIC_RC1.route,
    },
    status, warning: status === "queued" ? DEPOSIT_QUEUE_WARNING : null,
    checkedAtMs: now - 1, expiresAtMs: now + 15_000,
  };
}

for (const admission of ["ready", "queued"] as const) {
  test("original v4 grant and typed " + admission + " deposit reconcile exact credit without replay", async t => {
    const f = await fundingFixture(t);
    // The dispenser's untagged readiness fixture and v4 response continue using the deployed contract.
    f.state.depositQueued = true;
    f.state.creditLag = true;
    f.state.claimLostResponse = true;
    f.state.lostSendResponse = true;
    const seen: {route: string; tagged: boolean; grant: string | null; purpose: string | null}[] = [];
    const fetchFixture = f.dependencies.fetchFn!;
    f.dependencies.fetchFn = async (input, init) => {
      const route = String(input), headers = new Headers(init?.headers);
      const tagged = headers.get("X-Collider-Agent-Admission") === "1";
      seen.push({route, tagged, grant: headers.get("X-Collider-Faucet-Admission"), purpose: headers.get("X-Collider-Faucet-Purpose")});
      if (!tagged) return fetchFixture(input, init);
      assert.equal(route, PUBLIC_RC1.readiness);
      assert.equal(init?.method, "GET");
      assert.equal(init.redirect, "error");
      const decision = depositDecision(f.dependencies.now!().getTime(), admission);
      return Response.json({agentDepositAdmission: decision}, {status: admission === "queued" ? 503 : 200});
    };
    const details: (string | null)[] = [];
    const run = () => ensurePublicFunding({settings: f.settings, wallet: f.wallet, dataDir: f.dir,
      dependencies: f.dependencies, onProgress: row => {
        if (row.stage === "DEPOSIT_ATTEMPTED") details.push(row.detail);
        if (row.stage === "COLLIDER_CREDIT_PENDING" && f.state.creditLag) throw Error("exact credit pending");
      }});
    await assert.rejects(run(), /exact credit pending/);
    assert.equal(await hasUnfinishedPublicFunding(f.dir, f.wallet.address), true);
    const {schema, scope, stage, expectedCredit} = JSON.parse(await readFile(path.join(f.dir, "public-testnet-funding-state.json"), "utf8"));
    assert.equal(schema, "collider.agent1.public-funding.v1");
    assert.deepEqual(scope, FAUCET_SCOPE);
    assert.equal(stage, "HOLD");
    assert.equal(expectedCredit, PUBLIC_RC1.grant);
    assert.deepEqual(details, [admission === "queued" ? DEPOSIT_QUEUE_WARNING : null]);
    const writes = [...f.state.sourceWrites];
    assert.equal(writes.length, 2);
    assert.ok(seen[0].route.includes("/v1/claims/"));
    assert.equal(seen.filter(row => row.tagged).length, 5);
    assert.ok(seen.some(row => !row.tagged && row.route === PUBLIC_RC1.readiness));
    for (const row of seen) {
      const grant = /\/(?:healthz|v1\/challenge\?[^/]+|v1\/claim)$/.test(row.route);
      assert.equal(row.grant, grant ? "v4" : null);
      assert.equal(row.purpose, grant ? "external-test-wallet-grant-only" : null);
    }
    f.state.creditLag = false;
    assert.equal((await run()).colliderCredit, PUBLIC_RC1.grant);
    assert.equal(await hasUnfinishedPublicFunding(f.dir, f.wallet.address), false);
    assert.equal(f.state.challenges, 1);
    assert.equal(f.state.claimWrites, 1);
    assert.deepEqual(f.state.sourceWrites, writes);
  });
}

test("typed deposit admission enforces HTTP pairing, freshness, scope and explicit queue advisory",async()=>{
  const sample=vectors.fixtures.find(vector=>vector.name==="queueable-deposit")!;
  const now=sample.fixtureNowMs;
  const check=(status:number,body:unknown)=>readPublicDepositAdmission(async()=>Response.json(body,{
    status,headers:{"retry-after":"7"},
  }),()=>now);
  const queued=depositDecision(now,"queued"),ready=depositDecision(now,"ready"),legacy=readinessFixture(now);
  assert.equal((await check(503,{agentDepositAdmission:queued})).warning,DEPOSIT_QUEUE_WARNING);
  assert.equal((await check(200,{agentDepositAdmission:ready})).warning,null);
  assert.equal((await check(200,legacy)).warning,null);
  await assert.rejects(check(200,{...legacy,ready:false}));
  const unavailable=(error:unknown)=>error instanceof PublicHttpError&&error.status===503&&error.retryAfterMs===7000;
  await assert.rejects(check(503,sample.readiness.body),unavailable);
  await assert.rejects(check(503,legacy),unavailable);
  for(const bad of [ready,{...queued,status:"blocked"},{...queued,warning:null},{...queued,expiresAtMs:now},
    {...queued,purpose:"external-test-wallet-grant"},{...queued,scope:{...queued.scope,evmChainId:1}}]){
    await assert.rejects(check(503,{agentDepositAdmission:bad}),unavailable);
  }
  for(const bad of [null,queued,{...ready,warning:"uncertain"},{...ready,checkedAtMs:now+1},
    {...ready,scope:{...ready.scope,networkId:1}}]){
    await assert.rejects(check(200,{...legacy,agentDepositAdmission:bad}),/invalid agent deposit readiness/);
  }
  const duplicate='{"agentDepositAdmission":null,"agentDepositAdmission":'+JSON.stringify(queued)+'}';
  await assert.rejects(readPublicDepositAdmission(async()=>new Response(duplicate,{
    status:503,headers:{"content-type":"application/json","retry-after":"7"},
  }),()=>now),unavailable);
});

test("startup retries a temporary faucet health hold before allocating its one challenge",async t=>{
  const f=await fundingFixture(t);
  f.state.healthUnavailable=true;
  f.dependencies.sleep=async()=>{
    assert.equal(f.state.challenges+f.state.claimWrites+f.state.sourceWrites.length,0);
    f.state.healthUnavailable=false;
  };
  const result=await fundPublicWalletOnStartup({settings:f.settings,wallet:f.wallet,dataDir:f.dir,dependencies:f.dependencies});
  assert.equal(result.colliderCredit,PUBLIC_RC1.grant);
  assert.equal(f.state.challenges,1);
  assert.equal(f.state.claimWrites,1);
});

test("a positive wallet balance cannot complete an outstanding grant journal before the original credit arrives", async t => {
  const f = await fundingFixture(t);
  const open = () => hasUnfinishedPublicFunding(f.dir, f.wallet.address);
  const run = () => ensurePublicFunding({settings:f.settings,wallet:f.wallet,dataDir:f.dir,dependencies:f.dependencies});
  assert.equal(await open(), false);
  f.state.creditLag = true;
  f.dependencies.checkpoint = async stage => { if(stage === "COLLIDER_CREDIT_PENDING")throw Error("fixture relay delay"); };
  await assert.rejects(run(), /fixture relay delay/);
  f.state.nativeFunded = 10n;
  assert.equal(await open(), true);
  await assert.rejects(run(), /fixture relay delay/);
  assert.equal(await open(), true);
  f.state.creditLag = false;
  assert.equal((await run()).colliderCredit, PUBLIC_RC1.grant);
  assert.equal(await open(), false);
  assert.equal(f.state.claimWrites, 1);
  assert.equal(f.state.sourceWrites.length, 2);
});

for(const boundary of ["APPROVAL_CONFIRMED","DEPOSIT_SIGNED"]){
  test("startup waits out bridge 503 at "+boundary+" and completes the original deposit",async t=>{
    const f=await fundingFixture(t);
    let armed=true,waiting=false;
    const signed:string[]=[];
    f.dependencies.checkpoint=async stage=>{
      if(stage==="APPROVAL_SIGNED" || stage==="DEPOSIT_SIGNED")signed.push(stage);
      if(armed && stage===boundary){armed=false;f.state.readinessHeld=true;}
      if(stage==="AWAITING_BRIDGE_READINESS"){waiting=true;assert.equal(f.state.sourceWrites.length,1);}
    };
    f.dependencies.sleep=async ms=>{
      if(waiting && ms>=5000)f.state.readinessHeld=false;
    };
    const result=await fundPublicWalletOnStartup({settings:f.settings,wallet:f.wallet,dataDir:f.dir,dependencies:f.dependencies});
    assert.ok(waiting);
    assert.equal(result.colliderCredit,PUBLIC_RC1.grant);
    assert.equal(f.state.claimWrites,1);
    assert.equal(f.state.challenges,1);
    assert.deepEqual(signed,["APPROVAL_SIGNED","DEPOSIT_SIGNED"]);
    assert.equal(new Set(f.state.sourceWrites).size,2);
    assert.equal(f.state.sourceWrites.length,2);
  });
}

test("persistent bridge 503 leaves the original approved grant recoverable",async t=>{
  const f=await fundingFixture(t);
  const start=f.dependencies.now!().getTime();
  let elapsed=0,waiting=false;
  f.dependencies.now=()=>new Date(start+elapsed);
  f.dependencies.checkpoint=async stage=>{
    if(stage==="APPROVAL_CONFIRMED")f.state.readinessHeld=true;
    if(stage==="AWAITING_BRIDGE_READINESS")waiting=true;
  };
  f.dependencies.sleep=async ms=>{if(waiting)elapsed+=ms;};
  const run=()=>fundPublicWalletOnStartup({settings:f.settings,wallet:f.wallet,dataDir:f.dir,dependencies:f.dependencies});
  await assert.rejects(run(),(e:unknown)=>e instanceof AwaitingBridgeReadinessError && e.operation==="deposit signing");
  assert.equal(f.state.sourceWrites.length,1);
  assert.equal(f.state.claimWrites,1);
  assert.ok(elapsed>=590000 && elapsed<615000);
  f.dependencies.now=()=>new Date(start);
  f.dependencies.checkpoint=undefined;f.state.readinessHeld=false;
  assert.equal((await run()).colliderCredit,PUBLIC_RC1.grant);
  assert.equal(f.state.claimWrites,1);
  assert.equal(f.state.sourceWrites.length,2);
});

test("unavailable nonce-allocating challenge GET is issued once", async () => {
  let calls = 0;
  await assert.rejects(publicJson(PUBLIC_RC1.faucet + "/v1/challenge?address=fixture", {}, {
    fetchFn: async () => { calls++; return new Response(null, {status:503}); }, sleep: async () => {},
  }));
  assert.equal(calls, 1);
});

test("a lost challenge response cannot allocate a replacement on restart", async t => {
  const f = await fundingFixture(t);
  const fetchFixture = f.dependencies.fetchFn!;
  f.dependencies.fetchFn = async (input, init) => {
    const response = await fetchFixture(input, init);
    if (String(input).includes("/v1/challenge?")) throw new Error("fixture lost response");
    return response;
  };
  const run = () => ensurePublicFunding({settings:f.settings,wallet:f.wallet,dataDir:f.dir,dependencies:f.dependencies});
  await assert.rejects(run(), /fixture lost response/);
  await assert.rejects(run(), /claim admission uncertain/);
  assert.equal(f.state.challenges, 1);
  assert.equal(f.state.claimWrites + f.state.sourceWrites.length, 0);
});

for (const stage of ["FAUCET_ADMISSION_CHECKED", "CHALLENGE_JOURNALED", "CLAIM_ATTEMPTED"]) {
  test("expired admission holds funding after " + stage, async t => {
    const f = await fundingFixture(t);
    const start = f.dependencies.now!().getTime();
    let elapsed = 0;
    f.dependencies.now = () => new Date(start + elapsed);
    f.dependencies.checkpoint = async current => { if (current === stage) elapsed = 17_000; };
    await assert.rejects(ensurePublicFunding({settings:f.settings,wallet:f.wallet,dataDir:f.dir,dependencies:f.dependencies}),
      /external wallet grant admission expired/);
    assert.equal(f.state.challenges, stage === "FAUCET_ADMISSION_CHECKED" ? 0 : 1);
    assert.equal(f.state.claimWrites + f.state.sourceWrites.length, 0);
  });
}
