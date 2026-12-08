import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PUBLIC_RC1 } from "./contract.js";
import { DEPOSIT_QUEUE_WARNING, readFaucetAdmission, readPublicDepositAdmission } from "./faucet-admission.js";
import { assertFaucetHealth, AwaitingBridgeReadinessError, ensurePublicFunding, fundPublicWalletOnStartup, hasUnfinishedPublicFunding } from "./funding.js";
import { fundingFixture } from "./fixtures.test-support.js";
import { publicJson } from "./http.js";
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

test("public Fuji submits a queue-admitted deposit once and waits for exact native credit", async t => {
  const f = await fundingFixture(t);
  f.state.depositQueued = true;
  f.state.creditLag = true;
  const details: (string | null)[] = [];
  const run = () => ensurePublicFunding({ settings: f.settings, wallet: f.wallet, dataDir: f.dir,
    dependencies: f.dependencies, onProgress: row => {
      if (row.stage === "DEPOSIT_ATTEMPTED") details.push(row.detail);
      if (row.stage === "COLLIDER_CREDIT_PENDING") {
        assert.equal(f.state.sourceWrites.length, 2);
        f.state.creditLag = false;
      }
    } });
  const completed = await run();
  assert.deepEqual(details, [DEPOSIT_QUEUE_WARNING]);
  assert.equal(completed.colliderCredit, PUBLIC_RC1.grant);
  await run();
  assert.equal(f.state.challenges, 1);
  assert.equal(f.state.claimWrites, 1);
  assert.equal(f.state.sourceWrites.length, 2);
});

test("deposit admission enforces freshness, route, queue warning and explicit submission permission",async()=>{
  const sample=vectors.fixtures.find(vector=>vector.name==="queueable-deposit")!;
  const check=(body:unknown)=>readPublicDepositAdmission(async()=>new Response(JSON.stringify(body),{
    status:503,headers:{"content-type":"application/json"},
  }),()=>sample.fixtureNowMs);
  const body=sample.readiness.body;
  assert.equal((await check(body)).warning,DEPOSIT_QUEUE_WARNING);
  await assert.rejects(check({...body,expiresAtMs:sample.fixtureNowMs}));
  await assert.rejects(check({...body,scope:{...body.scope,evmChainId:1}}));
  for(const change of [{canSubmit:false},{warning:null},{status:"blocked"}]){
    await assert.rejects(check({...body,operations:{...body.operations,deposits:{...body.operations!.deposits,...change}}}));
  }
  const withdrawalReason="Withdrawal operator or attestor inactive";
  const ownDeposit={...body,withdrawalIndexHeight:null,withdrawalIndexStateHash:null,withdrawalIndexCaughtUp:false,
    operations:{...body.operations,withdrawals:{ready:false,canSubmit:false,status:"blocked",reasons:[withdrawalReason],warning:null}},
    reasons:[...body.reasons,`withdrawals: ${withdrawalReason}`]};
  assert.equal((await check(ownDeposit)).warning,DEPOSIT_QUEUE_WARNING);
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
