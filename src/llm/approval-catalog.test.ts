import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { prepareAutomaticManagerAction } from "./auto-approval.js";
import { listManagerModels, managerModelCatalogUrl } from "./model-catalog.js";
import { getPublicManagerLlmState, initManagerLlmState, saveManagerLlmConfig } from "./state.js";
import type { ManagerLlmAction } from "./types.js";

const proposal: ManagerLlmAction = {
  id:"overlay-1", kind:"overlay", title:"Prefer public history", why:"Fresh replays support it.",
  payload:{candidateSourceScoreDeltas:{history:4}}, createdAt:"2026-12-09T08:00:00Z",
  appliedAt:null, rejectedAt:null, rejection:null, guidedAt:null, guideMessage:null, hiddenAt:null, failedAt:null, failure:null,
};

test("fresh Fuji approval is on, and restarts preserve an explicit opt-out", async t => {
  const home = await mkdtemp(path.join(tmpdir(),"manager-approval-"));
  t.after(()=>rm(home,{recursive:true,force:true}));
  await initManagerLlmState(home,true);
  assert.equal(getPublicManagerLlmState().config.autoApply,true);
  await saveManagerLlmConfig({autoApply:false});
  await initManagerLlmState(home,true);
  assert.equal(getPublicManagerLlmState().config.autoApply,false);
  await assert.rejects(()=>saveManagerLlmConfig({autoApply:"false"}),/boolean/);
});

test("automatic proposals are isolated to small expiring ranking changes",()=>{
  const action = prepareAutomaticManagerAction(proposal,0);
  assert.deepEqual(action?.payload,{candidateSourceScoreDeltas:{history:4},id:"overlay-1",updatedAt:"1970-01-01T00:00:00.000Z",expiresAt:"1970-01-01T00:20:00.000Z"});
  assert.equal(prepareAutomaticManagerAction({...proposal,kind:"settings_patch"}),null);
  assert.equal(prepareAutomaticManagerAction({...proposal,payload:{candidateSourceScoreDeltas:{history:13}}}),null);
  assert.equal(prepareAutomaticManagerAction({...proposal,payload:{candidateSourceScoreDeltas:{history:4},candidateSet:{}}}),null);
  assert.equal(prepareAutomaticManagerAction({...proposal,payload:{holeTypeScoreDeltas:{"3":0}}}),null);
});

test("model catalogs follow the saved compatible or Ollama path without following redirects",async()=>{
  const endpoint = "https://api.example.test/api/v1/chat/completions";
  const models = await listManagerModels("local",{endpointUrl:endpoint,enabled:true,model:"one",apiKey:"example-key"},async (url,request)=>{
    assert.equal(String(url),"https://api.example.test/api/v1/models");
    assert.equal(request?.redirect,"error");
    assert.equal(new Headers(request?.headers).get("authorization"),"Bearer example-key");
    return Response.json({data:[{id:"model-b"},{id:"model-a"},{id:"model-a"},{id:"\ninvalid"}]});
  });
  assert.deepEqual(models,["model-a","model-b"]);
  assert.equal(managerModelCatalogUrl("ollama","http://127.0.0.1:11434/api/chat").pathname,"/api/tags");
  assert.throws(()=>managerModelCatalogUrl("local","http://private.example/v1/chat/completions"),/HTTPS/);
});
