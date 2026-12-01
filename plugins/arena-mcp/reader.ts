import { ColliderClient } from '../../src/collider/client.js';
import { PUBLIC_RC1 } from '../../src/public-rc1/contract.js';

export const chain = PUBLIC_RC1.chain;
export const rpc = PUBLIC_RC1.rpc;
const client = new ColliderClient(PUBLIC_RC1.rpc);
export const reader = {
  openGames: () => client.listGames(1),
  game: (id: string) => client.getGame(id),
  board: (id: string) => client.getSimInput(id),
  report: (id: string) => client.getGameReport(id),
};
