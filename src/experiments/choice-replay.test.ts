import assert from "node:assert/strict";
import test from "node:test";
import {replayChoice,sameMotion} from "./choice-replay.js";
import type {SimRunInput} from "../collider/types.js";
import {DEFAULT_SHARES} from "../agent/exact-payouts.js";

test("paired replay checks factual hash and compares exactly the focal motion at a fixed stake",async()=>{
  const id="ab".repeat(32),user="01".repeat(32),asset="02".repeat(32),finalHash="00".repeat(32);
  const chosen={game_id:id,user,asset,amount:"400",init_pose:{pos:{x:1,y:1},angle_rad:0.1},init_linvel:{x:1,y:0},init_angvel:0,data_commit:null};
  const baseline={...chosen,init_angvel:1};
  const input={game:{no_winner_policy:"Refund"},throws:[{...chosen,id,value_usd_e8:"100"}]} as unknown as SimRunInput;
  const wasm={runToFinalize:async(board:SimRunInput)=>{
    const b=Buffer.alloc(100);b.writeBigUInt64LE(1n);Buffer.from(id,"hex").copy(b,8);
    b.writeUInt16LE(board.throws[0].init_angvel===1?2:3,40);return b;
  }};
  assert.ok(sameMotion(chosen,{...chosen,init_pose:{...chosen.init_pose,angle_rad:Math.fround(0.1)}}));
  await assert.rejects(replayChoice(wasm,input,id,id,chosen,baseline,DEFAULT_SHARES),/settlement hash mismatch/);
  await assert.rejects(replayChoice(wasm,input,finalHash,id,chosen,{...baseline,amount:"401"},DEFAULT_SHARES),/incomparable/);
  const before=JSON.stringify(input);
  const pair=await replayChoice(wasm,input,finalHash,id,chosen,baseline,DEFAULT_SHARES);
  assert.equal(pair.selected.hole,3);assert.equal(pair.baseline.hole,2);
  assert.equal(JSON.stringify(input),before);
});
