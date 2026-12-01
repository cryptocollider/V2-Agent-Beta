import type {PlaceThrowArgs, SimRunInput, ThrowRecord} from "../collider/types.js";
import {computePayouts, hex} from "../agent/exact-payouts.js";
import {decodeGameResult} from "../sim/decode.js";
import type {WasmVizRuntime} from "../sim/wasm.js";

type Motion = Pick<ThrowRecord, "init_pose" | "init_angvel" | "init_linvel">;
function components(t:Motion) {
  return [t.init_pose.pos.x,t.init_pose.pos.y,t.init_pose.angle_rad,t.init_linvel.x,t.init_linvel.y,t.init_angvel];
}
export function sameMotion(a:Motion,b:Motion):boolean {
  const other = components(b);
  return components(a).every((n,i)=>Number.isFinite(n) && Number.isFinite(other[i]) && Math.fround(n)===Math.fround(other[i]));
}

/** Both arms use the same settlement input, including subsequent opponents' recorded moves. */
export async function replayChoice(wasm:WasmVizRuntime, input:SimRunInput, finalHash:string, throwId:string,
  chosen:PlaceThrowArgs, baseline:PlaceThrowArgs, rules:unknown) {
  const id=hex(throwId), index=input.throws.findIndex(t=>hex(t.id)===id);
  if(index<0)throw Error("accepted throw missing from settlement");
  const actual=input.throws[index];
  for(const arm of [chosen,baseline]){
    if(hex(arm.user)!==hex(actual.user)||hex(arm.asset)!==hex(actual.asset)||arm.amount!==actual.amount
      ||hex(arm.game_id)!==hex(chosen.game_id))throw Error("incomparable player, game, asset or stake");
    if(!components(arm).every(Number.isFinite))throw Error("invalid candidate motion");
  }
  if(!sameMotion(actual,chosen))throw Error("recorded choice differs from accepted motion");
  const factual=decodeGameResult(await wasm.runToFinalize(input));
  if(hex(factual.final_hash)!==hex(finalHash))throw Error("settlement hash mismatch");
  const alternative={...input,throws:input.throws.map((row,i)=>i===index?{...row,init_pose:baseline.init_pose,
    init_linvel:baseline.init_linvel,init_angvel:baseline.init_angvel}:row)};
  const motionChanged=!sameMotion(actual,baseline);
  const counter=motionChanged?decodeGameResult(await wasm.runToFinalize(alternative)):factual;
  function outcome(board:SimRunInput,result:typeof factual){
    const focal=result.per_throw.find(t=>hex(t.throw_id)===id);
    if(!focal)throw Error("missing focal outcome");
    const key=hex(actual.user)+":"+hex(actual.asset);
    const payouts=computePayouts(board,result.per_throw,rules);
    const walletReturn=(payouts.returns.get(key)??0n)+(payouts.winners.get(key)??0n);
    return {hole:focal.hole_type,endFrame:focal.endFrame,walletReturnBase:walletReturn.toString(),finalHash:result.final_hash};
  }
  const selected=outcome(input,factual),reference=outcome(alternative,counter);
  return {motionChanged,throwIndex:index,subsequentThrows:input.throws.length-index-1,selected,baseline:reference,
    deltaWalletReturnBase:(BigInt(selected.walletReturnBase)-BigInt(reference.walletReturnBase)).toString()};
}
