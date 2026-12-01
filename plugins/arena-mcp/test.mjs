import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {readZip} from '../../scripts/zip-source.mjs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {createServer} from 'node:http';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import sdk from './dist/reader.cjs';
import {createArenaTools,openaiTools} from './tools.mjs';

const game='0x'+'aa'.repeat(32), ball='0x'+'bb'.repeat(32);
async function fixture(t) {
  const directory=await mkdtemp(path.join(tmpdir(),'collider-arena-test-'));
  t.after(()=>rm(directory,{recursive:true,force:true}));
  const state={game_id:game,map_id:game,status:0,throws:1,has_result:false,last_throw_height:100};
  const row={id:Array(32).fill(187),asset:game,accepted_at_height:100,amount:'4000000000000000000'};
  const report={game_id:game.slice(2),settled_height:104,throws_raw:[row],outcomes_raw:[{throw_id:row.id,hole_type:2}]};
  const reader={openGames:async()=>[state],game:async()=>state,board:async()=>({throws:[row]}),report:async()=>report};
  const options={reader,directory,monitorPort:''};
  return {call:createArenaTools(options),options,state,report};
}
const join={game_id:game,target_agent:false};
const forecast={game_id:game,throw_id:ball,hole_type:2,probability:0.8};
const lookup={game_id:game,offset:0};

test('discover, enroll, record, restart and score the same immutable forecast',async t=>{
  const {call,options,state,report}=await fixture(t);
  assert.equal((await call('query_state',{game_id:null,offset:0})).games.items[0].game_id,game);
  await assert.rejects(call('submit_prediction',forecast),/join_arena/);
  await call('join_arena',join);
  const [a,b]=await Promise.all([call('submit_prediction',forecast),call('submit_prediction',forecast)]);
  assert.deepEqual(a,b);
  assert.equal((await call('query_state',lookup)).throws.items[0].brier,null);
  await assert.rejects(call('submit_prediction',{...forecast,probability:0.9}),/different forecast/);
  Object.assign(state,{has_result:true,status:4,settled_height:104});
  const restored=createArenaTools(options);
  assert.deepEqual(await restored('submit_prediction',forecast),a);
  const settled=(await restored('query_state',lookup)).throws.items[0];
  assert.equal(settled.actual_hole,2);
  assert.ok(Math.abs(settled.brier-0.04)<1e-10);
  report.game_id=ball;
  await assert.rejects(restored('query_state',lookup),/settlement evidence/);
});

test('reject invalid game, stale board, late forecasts and unconfigured targeting',async t=>{
  const {call,state}=await fixture(t);
  await assert.rejects(call('query_state',{game_id:'../file',offset:0}),/Invalid tool arguments/);
  await assert.rejects(call('join_arena',{...join,target_agent:true}),/MONITOR_PORT/);
  await call('join_arena',join);
  await assert.rejects(call('submit_prediction',{...forecast,throw_id:game}),/absent/);
  await assert.rejects(call('submit_prediction',{...forecast,probability:1.01}),/Invalid tool/);
  state.throws=2;
  await assert.rejects(call('submit_prediction',forecast),/advanced/);
  state.status=4;
  await assert.rejects(call('submit_prediction',forecast),/closed/);
});

test('targeting verifies both routes and sends only a target preference',async t=>{
  const {options}=await fixture(t); let pinned=false;const mutations=[];
  const http=createServer(async(req,res)=>{
    res.setHeader('content-type','application/json');
    if(req.method==='GET'&&req.url==='/api/manager/state')res.end(JSON.stringify({settings:{rpc:sdk.rpc},runtime:{rpc:pinned?sdk.rpc:'different'}}));
    else if(req.method==='POST'&&req.url==='/api/manager/target-game'){
      let body='';for await(const chunk of req)body+=chunk;
      mutations.push(JSON.parse(body));res.end(JSON.stringify({ok:true,targetGameId:game,control:{state:'paused'}}));
    }else {res.statusCode=404;res.end('{}');}
  });
  await new Promise(r=>http.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>http.close(r)));
  const call=createArenaTools({...options,monitorPort:http.address().port});
  await assert.rejects(call('join_arena',{...join,target_agent:true}),/routing/);
  assert.deepEqual(mutations,[]);pinned=true;
  assert.equal((await call('join_arena',{...join,target_agent:true})).agent_target.state,'paused');
  assert.deepEqual(mutations,[{gameId:game}]);
});
test('official MCP client negotiates stdio, discovers the OpenAI catalog and receives tool errors',async t=>{
  const client=new Client({name:'protocol-check',version:'1.0.0'});
  const transport=new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('./server.mjs',import.meta.url))]});
  await client.connect(transport);t.after(()=>client.close());
  assert.ok(client.getServerCapabilities().tools);
  const entries=(await client.listTools()).tools;
  assert.deepEqual(entries.map(t=>[t.name,t.inputSchema]),openaiTools.map(t=>[t.name,t.parameters]));
  const rejected=await client.callTool({name:'submit_prediction',arguments:{game_id:'bad'}});
  assert.equal(rejected.isError,true);
});

test('registry bundle checksum matches and extracted entry point works without node_modules',async t=>{
  const bytes=await readFile(new URL('./dist/collider-agent1.mcpb',import.meta.url));
  const metadata=JSON.parse(await readFile(new URL('./dist/server.json',import.meta.url)));
  assert.equal(metadata.packages[0].fileSha256,createHash('sha256').update(bytes).digest('hex'));
  const entries=new Map(readZip(bytes).map(e=>[e.name,e.data]));
  const manifest=JSON.parse(entries.get('manifest.json'));
  assert.equal(metadata.version,manifest.version);
  const dir=await mkdtemp(path.join(tmpdir(),'collider-bundle-test-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const entry=path.join(dir,manifest.server.entry_point);
  await writeFile(entry,entries.get(manifest.server.entry_point));
  const client=new Client({name:'bundle-check',version:'1.0.0'});
  try{
    await client.connect(new StdioClientTransport({command:process.execPath,args:[entry],cwd:dir}));
    assert.deepEqual((await client.listTools()).tools.map(t=>t.name),openaiTools.map(t=>t.name));
  }finally{await client.close();}
});
