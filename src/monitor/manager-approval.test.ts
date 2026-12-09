import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { DEFAULT_SETTINGS, saveSettings } from "../core/settings.js";
import { buildPublicSettings } from "../public-rc1/profile.js";
import { startMonitorServer } from "./server.js";

test("public manager applies a bounded ranking and leaves risk settings for review", async t => {
  const directory = await mkdtemp(path.join(tmpdir(),"manager-approved-"));
  const wallet = "0x" + "41".repeat(20);
  await saveSettings(buildPublicSettings({ ...DEFAULT_SETTINGS, minMillisBetweenLiveThrows:30000, expectedEvmAddress:wallet, signingKeyEnv:"TEST_KEY" },directory,wallet),directory);
  const endpoint = "http://127.0.0.1:39492/v1/chat/completions";
  const original = globalThis.fetch;
  globalThis.fetch = async (input,options) => {
    if (String(input) === endpoint) return Response.json({ model:"fixture", choices:[{message:{content:JSON.stringify({reply:"Two proposals",proposals:[
      {kind:"settings_patch",title:"Change stake",payload:{maxSingleThrowUsd:8}},
      {kind:"overlay",title:"Prefer public history",payload:{candidateSourceScoreDeltas:{history:4}}},
    ]})}}] });
    if (String(input) === endpoint.replace("chat/completions","models")) return Response.json({data:[{id:"fixture"}]});
    return original(input,options);
  };
  t.after(async()=>{globalThis.fetch=original;await rm(directory,{recursive:true,force:true});});
  const applied:unknown[]=[];
  const server=await startMonitorServer({port:0,dataDir:directory,bridge:{saveManagerOverlay:payload=>{applied.push(payload);return payload;}}});
  t.after(()=>new Promise<void>(resolve=>server.close(()=>resolve())));
  const address=server.address();
  assert(address&&typeof address==="object");
  const base=`http://127.0.0.1:${address.port}`;
  const post=async (route:string,body:unknown)=>await (await original(base+route,{method:"POST",headers:{origin:base,"content-type":"application/json"},body:JSON.stringify(body)})).json() as any;
  const configured=await post("/api/manager/llm/config",{activeProvider:"local",providers:{local:{enabled:true,model:"fixture",endpointUrl:endpoint}}});
  assert.equal(configured.state.config.autoApply,true);
  assert.deepEqual((await post("/api/manager/llm/models",{})).models,["fixture"]);
  const first=await post("/api/manager/llm/chat",{message:"Review this board."});
  assert(first.ok);
  assert.equal(applied.length,1);
  assert.equal(first.state.pendingActions.find((action:any)=>action.kind==="settings_patch").appliedAt,null);
  assert(first.state.pendingActions.find((action:any)=>action.kind==="overlay").appliedAt);
  const audit=await (await original(base+"/api/manager/llm/audit")).json() as any;
  assert.equal(audit.rows.find((row:any)=>row.event==="applied").result.approval,"automatic");
  await post("/api/manager/llm/config",{autoApply:false});
  assert((await post("/api/manager/llm/chat",{message:"Review again."})).ok);
  assert.equal(applied.length,1);
});
