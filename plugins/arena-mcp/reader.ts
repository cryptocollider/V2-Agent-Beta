import { replayChoice } from '../../src/experiments/choice-replay.js';
import { hex } from '../../src/agent/exact-payouts.js';
import { controlThrowToPlaceThrowArgs } from '../../src/collider/throw-builder.js';
import type { AgentControlThrow } from '../../src/collider/types.js';
import path from 'node:path';
import { loadPublicGameRuntime } from '../../src/public-rc1/artifacts.js';
import { decodeGameResult } from '../../src/sim/decode.js';
import { ColliderClient } from '../../src/collider/client.js';
import { PUBLIC_RC1 } from '../../src/public-rc1/contract.js';

export const chain = PUBLIC_RC1.chain;
export const rpc = PUBLIC_RC1.rpc;
const client = new ColliderClient(PUBLIC_RC1.rpc);
async function gameRuntime(gameId:string) {
    const loader = await loadPublicGameRuntime(client, path.join(__dirname, 'agent1-simulator.wasm'));
    return loader.forGame!(gameId);
}
export const reader = {
  listGames: client.listGames.bind(client),
  getGameSimulator: client.getGameSimulator.bind(client),
  getFrozenConfirmationInput: client.getFrozenConfirmationInput.bind(client),
  getHoleRules: client.getHoleRules.bind(client),
  getBalances: client.getBalances.bind(client),
  getLadderUser: client.getLadderUser.bind(client),
  getClcRedemptionQuote: client.getClcRedemptionQuote.bind(client),
  getAssetsMeta: client.getAssetsMeta.bind(client),
  getBridgeDepositCredit: client.getBridgeDepositCredit.bind(client),
  listOracleFeeds: client.listOracleFeeds.bind(client),
  getAuthContext: client.getAuthContext.bind(client),
  userIdFromEvmAddress: client.userIdFromEvmAddress.bind(client),
  getBlockEventsAt: client.getBlockEventsAt.bind(client),
  async simulateGame(gameId: string) {
    const runtime = await gameRuntime(gameId);
    const board = await client.getSimInput(gameId);
    const result = decodeGameResult(await runtime.runToFinalize(board));
    return {artifact_hash:PUBLIC_RC1.wasmSha256, observed_throws:board.throws.length,
      final_hash:result.final_hash, end_frame:result.end_frame, outcomes:result.per_throw,
      asset_totals:result.per_asset_totals.map(item=>({...item,amount_delta:item.amount_delta.toString()}))};
  },
  async replayShot(gameId: string, throwId:string, motion:Omit<AgentControlThrow,'asset'|'amount'>) {
    const runtime=await gameRuntime(gameId);
    const [game,board,rules]=await Promise.all([client.getGame(gameId),client.getSimInput(gameId),client.getHoleRules()]);
    const settled=game as {game_id:string;status:number;final_hash:string};
    if(settled?.status!==4 || hex(settled.game_id)!==hex(gameId) || !settled.final_hash)throw Error('Settled game required');
    const row=board.throws.find(t=>hex(t.id)===hex(throwId));
    if(!row)throw Error('Throw absent from settled board');
    const alt=controlThrowToPlaceThrowArgs(gameId,hex(row.user),{...motion,asset:hex(row.asset),amount:row.amount},board);
    const chosen={...alt,init_pose:row.init_pose,init_linvel:row.init_linvel,init_angvel:row.init_angvel};
    return replayChoice(runtime,board,settled.final_hash,throwId,chosen,alt,rules);
  },
  openGames: () => client.listGames(1),
  game: (id: string) => client.getGame(id),
  board: (id: string) => client.getSimInput(id),
  report: (id: string) => client.getGameReport(id),
};
