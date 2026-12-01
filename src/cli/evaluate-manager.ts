import {createReadStream} from "node:fs";
import {readFile,writeFile} from "node:fs/promises";
import {createInterface} from "node:readline";
import path from "node:path";
import {parseArgs} from "node:util";
import {ColliderClient} from "../collider/client.js";
import {controlThrowToPlaceThrowArgs} from "../collider/throw-builder.js";
import {buildContentAddressRefFromJson} from "../core/content-address.js";
import {PUBLIC_RC1} from "../public-rc1/contract.js";
import {loadPublicGameRuntime} from "../public-rc1/artifacts.js";
import {hashCandidate} from "../strategy/tactical-overlay.js";
import {hex} from "../agent/exact-payouts.js";
import {replayChoice,sameMotion} from "../experiments/choice-replay.js";

const {values}=parseArgs({options:{runs:{type:"string"},results:{type:"string"},prefix:{type:"string"},out:{type:"string"},limit:{type:"string",default:"10"}}});
const limit=Number(values.limit);
if(!values.runs||!Number.isSafeInteger(limit)||limit<1||limit>100)throw Error("Use --runs <runs.jsonl> [--prefix <policy prefix>] [--limit 1..100]");
const client=new ColliderClient(PUBLIC_RC1.rpc), runtime=await loadPublicGameRuntime(client);
const cases=[],seen=new Set<string>();
let accepted=0,policiesWithBaseline=0,hashChanges=0;
const lines=createInterface({input:createReadStream(values.runs),crlfDelay:Infinity});
for await(const line of lines){
  if(!line.trim())continue;
  const run=JSON.parse(line), receipt=run.signedIntent, baselineHash=run.overlay?.withoutOverlayWinnerHash;
  if(!run.submitted||receipt?.status!=="throw_accepted"||!run.managerAdvice?.policyId?.startsWith(values.prefix??""))continue;
  const key=run.gameId+"/"+receipt.throwId;
  if(seen.has(key))continue;
  seen.add(key);accepted++;
  if(!baselineHash)continue;
  policiesWithBaseline++;
  if(!run.managerAdvice.selectedChanged)continue;
  hashChanges++;
  if(cases.length>=limit)continue;
  const identity={gameId:run.gameId,throwId:receipt.throwId,nonce:receipt.nonce,policy:run.managerAdvice.policyId};
  try{
    let control=run.topDetailed?.find((r:any)=>r.candidateHash===baselineHash);
    let boardSha256=null,selectedControl=null,observed:string[]|null=null;
    if(run.evaluation){
      const ref=run.evaluation;
      if(!/^b[a-z2-7]+$/.test(ref.cid))throw Error("invalid evaluation CID");
      const runsDir=path.dirname(values.runs);
      const profileDir=path.basename(runsDir)==="archive"?path.dirname(runsDir):runsDir;
      const record=JSON.parse(await readFile(path.join(profileDir,"manager-evaluations",ref.cid+".json"),"utf8"));
      const digest=buildContentAddressRefFromJson(record);
      if(record.schema!=="agent1.manager-choice.v1"||digest.cid!==ref.cid||digest.sha256Hex!==ref.sha256Hex
        ||record.gameId!==run.gameId||record.baseline!==baselineHash||record.policyId!==identity.policy)throw Error("decision artifact mismatch");
      control=record.candidates.find((r:any)=>r.hash===record.baseline)?.control;
      selectedControl=record.candidates.find((r:any)=>r.hash===record.selected)?.control;
      if(!selectedControl||hashCandidate(selectedControl)!==record.selected)throw Error("selected control missing");
      if(!/^b[a-z2-7]+$/.test(record.boardCid))throw Error("invalid stored board CID");
      const board=JSON.parse(await readFile(path.join(profileDir,"manager-evaluations","boards",record.boardCid+".json"),"utf8"));
      const boardRef=buildContentAddressRefFromJson(board);
      if(boardRef.cid!==record.boardCid||boardRef.sha256Hex!==record.boardSha256)throw Error("stored board hash mismatch");
      boardSha256=record.boardSha256;observed=board.throws.map((t:any)=>hex(t.id));
    }
    if(!control||hashCandidate(control)!==baselineHash)throw Error("baseline control unavailable");
    const [game,input,wasm,rules]=await Promise.all([client.getGame(run.gameId) as Promise<any>,client.getSimInput(run.gameId),
      runtime.forGame!(run.gameId),client.getHoleRules()]);
    if(!game.settled_height||!game.final_hash)throw Error("awaiting settlement");
    if(observed && (observed.length>input.throws.findIndex(t=>hex(t.id)===hex(receipt.throwId))
      || !observed.every((id,i)=>hex(input.throws[i]?.id)===hex(id))))throw Error("decision-board prefix mismatch");
    const toPayload=(c:typeof control)=>controlThrowToPlaceThrowArgs(run.gameId,run.botUser,c,input);
    const chosen=run.chosenPayload;
    if(hex(chosen.game_id)!==hex(run.gameId)||hex(chosen.user)!==hex(run.botUser))throw Error("accepted game or wallet mismatch");
    if(selectedControl&&!sameMotion(toPayload(selectedControl),chosen))throw Error("decision artifact choice mismatch");
    const pair=await replayChoice(wasm,input,game.final_hash,receipt.throwId,chosen,toPayload(control),rules);
    cases.push({...identity,boardSha256,predictedPnlUsd:run.basePrediction?.pnlUsd??null,
      simulatedScenarios:run.search?.simulatedScenarios??null,planningMs:run.search?.elapsedMs??null,...pair});
  }catch(error){cases.push({...identity,unavailable:error instanceof Error?error.message:"replay unavailable"});}
}
const settled=new Map<string,object>();
if(values.results){
  const wanted=new Set(cases.map(c=>hex(c.gameId)+"/"+hex(c.throwId)));
  for await(const line of createInterface({input:createReadStream(values.results),crlfDelay:Infinity})){
    if(!line.trim())continue;
    const r=JSON.parse(line),key=hex(r.gameId)+"/"+hex(r.actual?.throwMatch?.throw_id);
    if(!r.actual?.matched||!wanted.has(key))continue;
    const awards=new Map<string,number>();
    for(const award of r.actual.bonuses??[]){
      if(hex(award.throw_id)===hex(r.actual.throwMatch.throw_id))awards.set(JSON.stringify([award.kind,award.points]),Number(award.points));
    }
    settled.set(key,{decisionId:r.decisionId,attributedPoints:Array.isArray(r.actual.bonuses)?[...awards.values()].reduce((a,b)=>a+b,0):null,
      hps:r.honestScore?.honestScore??null,walletPnlUsd:r.actual.expectationVsActual?.actual_pnl_usd??null});
  }
}
const report=JSON.stringify({scope:"One runs file, first changed selections in file order. Subsequent moves fixed. Wallet returns model stake-asset returns and winner distributions.",accepted,policiesWithBaseline,hashChanges,
  cases:cases.map(c=>({...c,observedSettlement:settled.get(hex(c.gameId)+"/"+hex(c.throwId))??null}))},null,2);
if(values.out)await writeFile(values.out,report+"\n",{flag:"wx"});
else console.log(report);
