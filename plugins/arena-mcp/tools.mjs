import { randomUUID } from 'node:crypto';
import { mkdir, open, link, unlink, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import Ajv from 'ajv';
import openaiTools from './openai-tools.json' with { type: 'json' };
import sdk from './dist/reader.cjs';

import { nativeCall, nativeAccess } from './native-tools.mjs';
export { openaiTools, nativeAccess };
const ajv = new Ajv();
const checks = new Map(openaiTools.map(tool => [tool.name, ajv.compile(tool.parameters)]));
const pageSize = 25;

function id(value) {
  const text = Array.isArray(value) && value.length === 32 && value.every(b => Number.isInteger(b) && b >= 0 && b <= 255)
    ? Buffer.from(value).toString('hex') : value;
  if (typeof text !== 'string' || !/^(?:0x)?[0-9a-f]{64}$/i.test(text)) throw Error('Invalid 32-byte identifier');
  return '0x' + text.replace(/^0x/i, '').toLowerCase();
}
async function readRecord(file) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
// A completed receipt becomes visible atomically. Concurrent writers cannot replace it.
async function recordOnce(file, record) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  const temp = file + '.' + randomUUID() + '.tmp';
  const handle = await open(temp, 'wx', 0o600);
  try {
    try { await handle.writeFile(JSON.stringify(record)); await handle.sync(); }
    finally { await handle.close(); }
    try { await link(temp, file); return record; }
    catch (e) { if (e.code !== 'EEXIST') throw e; return await readRecord(file); }
  } finally { await unlink(temp); }
}
function page(rows, offset) {
  return { items: rows.slice(offset, offset + pageSize), total: rows.length,
    next_offset: offset + pageSize < rows.length ? offset + pageSize : null };
}
function summary(g) {
  return { game_id: id(g.game_id), map_id: id(g.map_id), name: g.name ?? g.params?.name,
    status: g.status, throw_count: g.throws, last_throw_height: g.last_throw_height,
    min_throws: g.min_throws ?? g.params?.min_throws, stake: g.stake,
    settled_height: g.settled_height ?? null };
}
async function targetGame(port, gameId) {
  if (!/^\d{1,5}$/.test(String(port)) || +port < 1 || +port > 65535) throw Error('Configure COLLIDER_AGENT_MONITOR_PORT to enable targeting');
  const base = 'http://127.0.0.1:' + port;
  const get = async (route, options = {}) => {
    const res = await fetch(base + route, { ...options, redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw Error('Local Agent1 returned HTTP ' + res.status);
    return res.json();
  };
  const state = await get('/api/manager/state');
  if (state.settings?.rpc !== sdk.rpc || state.runtime?.rpc !== sdk.rpc) throw Error('Agent1 public Fuji routing could not be verified');
  const result = await get('/api/manager/target-game', {method:'POST', headers:{'content-type':'application/json'},
    body:JSON.stringify({gameId})});
  if (!result.ok || id(result.targetGameId) !== gameId) throw Error('Agent1 did not confirm target');
  return {state: result.control?.state ?? null, target_game_id: gameId};
}

export function createArenaTools({reader = sdk.reader, directory = process.env.COLLIDER_ARENA_DIR || path.join(homedir(), '.collider-agent1', 'arena'),
  monitorPort = process.env.COLLIDER_AGENT_MONITOR_PORT,
  allowStrategy = process.env.COLLIDER_AGENT_ALLOW_STRATEGY === 'true', allowControl = process.env.COLLIDER_AGENT_ALLOW_CONTROL === 'true'} = {}) {
  const gameDir = game => path.join(directory, sdk.chain, game.slice(2));
  const receiptFile = (game, ball) => path.join(gameDir(game), ball.slice(2) + '.json');
  const joinedFile = game => path.join(gameDir(game), 'joined.json');
  async function gameState(gameId) {
    const game = await reader.game(gameId);
    if (!game || id(game.game_id) !== gameId) throw Error('Game identity mismatch');
    return game;
  }
  function stillOpen(game) {
    if (game.status !== 0 || game.has_result || game.finalised_height || game.settled_height) throw Error('Game is closed for new forecasts');
  }
  function matchReceipt(receipt, args) {
    if (receipt?.chain !== sdk.chain || receipt.game_id !== id(args.game_id) || receipt.throw_id !== id(args.throw_id) ||
        receipt.hole_type !== args.hole_type || receipt.probability !== args.probability) throw Error('A different forecast already exists for this throw');
    return receipt;
  }
  async function dispatch(name, args) {
    const validate = checks.get(name);
    if (!validate) throw Error('Unknown Collider tool');
    if (!validate(args)) throw Error('Invalid tool arguments: ' + ajv.errorsText(validate.errors));
    if (nativeAccess(name)) return nativeCall(name,args,{reader,chain:sdk.chain,rpc:sdk.rpc,monitorPort,allowStrategy,allowControl});
    if (name === 'query_state' && args.game_id === null) {
      const games = (await reader.openGames()).filter(g => g.status === 0).sort((a,b) => b.last_throw_height - a.last_throw_height || id(a.game_id).localeCompare(id(b.game_id)));
      return { chain: sdk.chain, games: page(games.map(summary), args.offset) };
    }
    const gameId = id(args.game_id);
    if (name === 'join_arena') {
      const game = await gameState(gameId); stillOpen(game);
      if (args.target_agent && !monitorPort) throw Error('Set COLLIDER_AGENT_MONITOR_PORT to target an Agent1 instance');
      if (args.target_agent && !allowStrategy) throw Error('Host must enable COLLIDER_AGENT_ALLOW_STRATEGY');
      const joined = await recordOnce(joinedFile(gameId), {chain:sdk.chain, game_id:gameId, joined_at:new Date().toISOString()});
      const target = args.target_agent ? await targetGame(monitorPort, gameId) : null;
      return { ...joined, game:summary(game), agent_target:target };
    }
    if (name === 'submit_prediction') {
      const ball = id(args.throw_id), file = receiptFile(gameId, ball);
      const prior = await readRecord(file);
      if (prior) return matchReceipt(prior, args);
      if (!(await readRecord(joinedFile(gameId)))) throw Error('Call join_arena for this game first');
      const board = await reader.board(gameId);
      const observed = board.throws.find(t => id(t.id) === ball);
      if (!observed) throw Error('Throw is absent from this game');
      const game = await gameState(gameId); stillOpen(game);
      if (game.throws !== board.throws.length) throw Error('Board advanced during capture; refresh query_state');
      const receipt = await recordOnce(file, {schema:'collider.local-forecast.v1', chain:sdk.chain, game_id:gameId, throw_id:ball,
        hole_type:args.hole_type, probability:args.probability, observed_throw_count:game.throws,
        last_throw_height:game.last_throw_height, recorded_at:new Date().toISOString()});
      return matchReceipt(receipt, args);
    }
    const game = await gameState(gameId);
    const settled = game.status === 4 && game.has_result === true && game.settled_height > 0;
    const report = settled ? await reader.report(gameId) : null;
    if (settled && (!report || id(report.game_id) !== gameId || report.settled_height !== game.settled_height ||
        !Array.isArray(report.outcomes_raw))) throw Error('Canonical settlement evidence unavailable');
    const rows = settled ? report.throws_raw : (await reader.board(gameId)).throws;
    if (!Array.isArray(rows)) throw Error('Canonical throw list unavailable');
    const segment = page(rows, args.offset);
    const outcomes = new Map((report?.outcomes_raw ?? []).map(o => [id(o.throw_id), o.hole_type]));
    segment.items = await Promise.all(segment.items.map(async t => {
      const ball = id(t.id), receipt = await readRecord(receiptFile(gameId, ball)), outcome = outcomes.get(ball);
      const hole = Number.isInteger(outcome) ? outcome : null;
      return {throw_id:ball, asset:id(t.asset), amount_base:t.amount, accepted_height:t.accepted_at_height,
        pose:t.init_pose, velocity:t.init_linvel, spin:t.init_angvel, actual_hole:hole, forecast:receipt,
        brier:receipt && hole !== null ? (receipt.probability - Number(hole === receipt.hole_type)) ** 2 : null};
    }));
    return {chain:sdk.chain, game:summary(game), joined:!!(await readRecord(joinedFile(gameId))), throws:segment};
  }
  return dispatch;
}
