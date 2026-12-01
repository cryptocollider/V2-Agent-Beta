/** Tool declarations and dispatch share the same entries. Only these named SDK and monitor operations are reachable. */
const object = properties => ({type:'object', properties, required:Object.keys(properties), additionalProperties:false});
const integer = (minimum, maximum) => ({type:'integer', minimum, maximum});
const array = (items, maxItems) => ({type:'array', items, maxItems});
const nullable = schema => ({anyOf:[schema,{type:'null'}]});
const string = pattern => ({type:'string', pattern});
const identifier = string('^(0x)?[a-fA-F0-9]{64}$');
const amount = string('^(0|[1-9][0-9]{0,38})$');
const label = {type:'string',minLength:1,maxLength:96};
const number = {type:'number'};
const game = {game_id:identifier};
const user = {user_id:identifier};
const offset = integer(0,1000000);
const limit = integer(1,100);
const id = value => '0x' + value.replace(/^0x/i,'').toLowerCase();
const pick = (row, keys) => row == null ? null : Object.fromEntries(keys.split(' ').filter(k => Object.hasOwn(row,k)).map(k=>[k,row[k]]));
const page = (rows,start,count) => ({items:rows.slice(start,start+count),total:rows.length,next_offset:start+count < rows.length ? start+count : null});
const tools = new Map();
function add(name,description,properties,run,access='read') {
  tools.set(name,{schema:{type:'function',name,description,strict:true,parameters:object(properties)},run,access});
}
function read(name,description,properties,method,args) {
  add(name,description,properties,async(a,{reader,chain})=>({chain,result:await reader[method](...args(a))}));
}
const byGame = a=>[id(a.game_id)], byUser = a=>[id(a.user_id)], none=()=>[];
add('list_games','List native games by status mask (1 open, 16 settled, null all). Offset and limit page the current chain snapshot.',
  {status_mask:nullable(integer(0,255)),offset,limit},async(a,{reader,chain})=>({chain,...page(await reader.listGames(a.status_mask ?? undefined),a.offset,a.limit)}));
read('get_game','Read a native game, including its map, status, limits and settlement metadata.',game,'game',byGame);
read('get_sim_input','Read the full canonical board and physics input for independent simulation.',game,'board',byGame);
read('get_game_simulator','Read the artifact hash, arena schema and ABI bound to a game.',game,'getGameSimulator',byGame);
read('get_frozen_confirmation_input','Read a frozen confirmation round and encoded input when available.',game,'getFrozenConfirmationInput',byGame);
read('simulate_game','Run the bundled, hash-checked Agent1 WASM against this game’s current getSimInput snapshot. Returns computed outcomes and final hash.',game,'simulateGame',byGame);
read('replay_shot','Compare one accepted shot with alternative motion at identical stake, player and subsequent throws. Requires a settled board that reproduces the native final hash. Returns both wallet returns in base units.',
  {...game,throw_id:identifier,x:number,y:number,angleDeg:number,speedPct:{type:'number',minimum:0,maximum:100},spinPct:{type:'number',minimum:-100,maximum:100}},'replayShot',
  a=>[id(a.game_id),id(a.throw_id),pick(a,'x y angleDeg speedPct spinPct')]);
read('get_game_report','Read the native game report, including authoritative settled outcomes and accounting when available.',game,'report',byGame);
read('get_hole_rules','Read native hole rules used to interpret simulator outcomes.',{},'getHoleRules',none);
read('get_assets_meta','Read authoritative asset identifiers, physics metadata and decimals.',{},'getAssetsMeta',none);
read('list_oracle_feeds','Read current oracle feed prices, modes and usability as reported by the chain.',{},'listOracleFeeds',none);
read('resolve_user_id','Resolve a 20-byte EVM wallet address to its Collider native user identifier.',{address:string('^0x[a-fA-F0-9]{40}$')},'userIdFromEvmAddress',a=>[a.address]);
read('get_balances','Read the user’s native asset balances in integer base units.',user,'getBalances',byUser);
read('get_ladder_user','Read ladder points and throw counts for a native user.',user,'getLadderUser',byUser);
read('get_clc_redemption_quote','Quote conversion of an exact whole points amount into CLC base units.',{...user,points:amount},'getClcRedemptionQuote',a=>[id(a.user_id),a.points]);
read('get_bridge_deposit_credit','Read cumulative deposit credit for one asset and native user.',{...user,asset:identifier},'getBridgeDepositCredit',a=>[id(a.asset),id(a.user_id)]);
read('get_auth_context','Read public network, signing-domain and nonce context for a native user.',user,'getAuthContext',byUser);
add('get_block_events','Page through native events at a specified block height.',{height:integer(0,Number.MAX_SAFE_INTEGER),offset,limit},async(a,{reader,chain})=>({chain,...page(await reader.getBlockEventsAt(a.height),a.offset,a.limit)}));

const publicNames=new Set(tools.keys());
const caps='user riskMode doctrinePack goalWeights allowedGameIds mapPriorities allowedAssets blockedAssets reserveBalanceBase maxThrowsPerGame maxThrowsPerSession minMillisBetweenLiveThrows minThrowUsd maxThrowUsd maxSingleThrowUsd maxGameExposureUsd maxCandidates maxMs';
const control='state mode lastAction throwsTarget exclusive targetGameId';
add('get_manager_state','Read live player control, active doctrine, limits, eligibility code and SDK route.',{},async(a,{state,chain})=>({chain,control:pick(state.control,control),runtime:pick(state.runtime,caps),eligibilityCode:state.eligibilityCode}));
add('get_eligibility','Inspect per-game and asset eligibility, balances, reserves and rejected-candidate reasons for the latest scan.',{},async(a,{state})=>({eligibilityCode:state.eligibilityCode,snapshot:state.latestEligibility}));
add('get_ranked_candidates','Read ranked planner candidates, base and adjusted scores, predictions and which manager policy affected the choice.',{offset,limit},async(a,{state})=>{
  const ctx=state.latestCandidates;
  return {scan:pick(ctx,'ts gameId stoppedBy winnerCandidateHash managerAdvice'),candidates:ctx ? page(ctx.candidates,a.offset,a.limit) : null};
});
add('preview_candidates','Run the local keyless planning preview and inspect fresh simulated candidates. Availability depends on the running Agent1 profile.',{},async(a,{request})=>({context:(await request('/api/manager/preview','POST',{})).context}),'preview');
add('list_doctrines','Read doctrine seeds, goal weights and research lessons from the installed manager.',{},async(a,{request})=>request('/api/doctrines'));
function scoreRow(row) {
  return row == null ? null : {...pick(row,'ts decisionId gameId botUser honestScore actual expected'),
    predictionCommit:pick(row.predictionCommit,'sha256Hex cid bytes'),predictionReveal:pick(row.predictionReveal,'sha256Hex cid bytes')};
}
add('get_honest_score','Read scored forecast performance, baseline and recent scored/reveal records from the local evidence window.',{limit},async(a,{request})=>{
  const r=await request('/api/manager/honest-score?limit='+a.limit);
  return {...pick(r,'counts baseline dataWindow'),latestScored:scoreRow(r.latestScored),recent:r.recent.map(scoreRow)};
});
add('get_reveals','List local prediction commitments and reveals with scores and CIDs, optionally filtered by game.',{game_id:nullable(identifier),limit},async(a,{request})=>{
  const r=await request('/api/manager/reveals?limit='+a.limit+(a.game_id?'&gameId='+id(a.game_id):''));
  return {...pick(r,'count returned dataWindow'),rows:r.rows.map(scoreRow)};
});
add('get_research_feedback','Read the manager’s doctrine hypotheses, control/treatment experiments, and a page of observed decisions with settled feedback.',{offset,limit},async(a,{request})=>{
  const r=await request('/api/manager/research');
  return {available:r.available,updated_at:r.notebook?.updatedAt,hypotheses:r.notebook?.hypotheses??[],experiments:r.feedback?.experiments??[],
    cases:r.feedback ? page(r.feedback.cases,a.offset,a.limit) : null};
});
add('set_doctrine','Select an installed doctrine pack on the resident player. Existing explicit settings can override doctrine defaults.',{doctrine:{type:'string',enum:['baseline','nutjob','tough_nut','peanut','prof_deez_nutz']}},async(a,{request})=>{
  const r=await request('/api/settings','POST',{doctrinePack:a.doctrine});
  return {saved:r.settings?.doctrinePack,runtime:r.runtime?.doctrinePack??null,...pick(r,'runtimeSyncPending runtimeSyncError')};
},'strategy');
add('get_game_history','Page through this player’s retained local scans, submitted throws or results for a game. Includes manager influence and accepted nonce evidence when recorded.',
  {...game,kind:{type:'string',enum:['runs','throws','results']},offset,limit},async(a,{request})=>{
    const history=await request('/api/history/game?gameId='+id(a.game_id));
    const segment=page(history[a.kind],a.offset,a.limit);
    segment.items=segment.items.map(row=>({...pick(row,'ts gameId decisionId mode submitted dryRun stoppedBy eligibilityCode managerAdvice candidateHash baseScore adjustedScore honestScore'),
      signedIntent:pick(row.signedIntent,'status nonce throwId acceptedAtHeight')}));
    return {game_id:id(a.game_id),kind:a.kind,...segment};
  });
add('set_map_priority','Set a map’s selection priority on the resident player (1 to 10, default 5). Returns saved value and runtime synchronization status.',{map_id:identifier,priority:integer(1,10)},async(a,{request})=>{
  const r=await request('/api/settings/map-priority','POST',{mapId:id(a.map_id),priority:a.priority});
  return pick(r,'ok mapId priority runtimeSyncPending runtimeSyncError');
},'strategy');
add('get_overlay','Read the player’s current tactical score overlay and expiration.',{},async(a,{state})=>({overlay:state.overlay}));
add('get_candidate_set','Read the player’s current contributed shots and future scenarios.',{},async(a,{state})=>({candidateSet:state.managerCandidateSet}));

const preference={id:label,lifetime_seconds:integer(1,86400)};
function header(a){return {id:a.id,expiresAt:new Date(Date.now()+1000*a.lifetime_seconds).toISOString()};}
const delta=(key)=>array(object({key,delta:number}),128);
const deltas = rows => {
  const pairs=rows.map(r=>[String(r.key).replace(/^0x/i,'').toLowerCase(),r.delta]);
  if(new Set(pairs.map(p=>p[0])).size!==pairs.length)throw Error('Duplicate score adjustment');
  return Object.fromEntries(pairs);
};
add('set_overlay','Replace the tactical overlay for a bounded lifetime. Deltas adjust eligible simulated candidates by hash, source, hole or asset.',{
  ...preference,candidate_deltas:delta(string('^(0x)?[a-fA-F0-9]{1,64}$')),source_deltas:delta({type:'string',enum:['grid','copy-seed','history','manager','manual']}),
  hole_deltas:delta(integer(0,255)),asset_deltas:delta(identifier)
},async(a,{request})=>request('/api/manager/overlay','POST',{...header(a),candidateScoreDeltas:deltas(a.candidate_deltas),
  candidateSourceScoreDeltas:deltas(a.source_deltas),holeTypeScoreDeltas:deltas(a.hole_deltas),assetScoreDeltas:deltas(a.asset_deltas)}),'strategy');
const shot={id:label,x:number,y:number,angleDeg:number,speedPct:number,spinPct:number,asset:identifier,amount:string('^[1-9][0-9]{0,38}$')};
const future=object({...shot,enterFrameOffset:integer(0,1000000),acceptedAtHeightOffset:integer(0,1000000)});
const scenario=object({id:label,weight:{type:'number',exclusiveMinimum:0},futureThrows:array(future,16)});
add('set_candidate_set','Replace contributed shot candidates. Each stake is in asset base units. Future scenarios model later throws. The resident planner simulates and filters proposals before choosing.',{
  ...preference,candidates:{...array(object({...shot,futureScenarios:array(scenario,8)}),32),minItems:1}
},async(a,{request})=>request('/api/manager/candidate-set','POST',{...header(a),candidates:a.candidates}),'strategy');
for(const [name,route] of [['clear_candidate_set','candidate-set'],['clear_overlay','overlay']])
  add(name,'Clear the local manager '+route+'.',{},async(a,{request})=>request('/api/manager/'+route,'DELETE'),'strategy');
add('target_game','Set or clear the player’s game preference. A live player may spend its configured stake on subsequent eligible throws.',{game_id:nullable(identifier)},async(a,{request})=>{
  const r=await request('/api/manager/target-game','POST',a.game_id ? {gameId:id(a.game_id)} : {clear:true});
  if((r.targetGameId ? id(r.targetGameId) : null)!==(a.game_id ? id(a.game_id) : null))throw Error('Agent1 target acknowledgment mismatch');
  return {target_game_id:r.targetGameId,state:r.control?.state};
},'strategy');
add('set_play_state','Start or stop the configured resident player. Starting enables real testnet throws under its existing controls and budget.',{action:{type:'string',enum:['start','stop']}},async(a,{request})=>{
  const r=await request('/api/control/action','POST',{action:a.action});
  return {ok:r.ok,control:pick(r,control)};
},'control');

export const nativeSchema=[...tools.values()].map(t=>t.schema);
export const nativeAccess=name=>tools.get(name)?.access;
export async function nativeCall(name,args,options){
  const tool=tools.get(name);
  if(!tool)return undefined;
  const {reader,chain,rpc,monitorPort,allowStrategy,allowControl}=options;
  if(tool.access==='strategy'&&!allowStrategy)throw Error('Host must enable COLLIDER_AGENT_ALLOW_STRATEGY');
  if(tool.access==='control'&&!allowControl)throw Error('Host must enable COLLIDER_AGENT_ALLOW_CONTROL');
  if(publicNames.has(name))return tool.run(args,{reader,chain});
  if(!/^\d{1,5}$/.test(String(monitorPort))||+monitorPort<1||+monitorPort>65535)throw Error('Configure COLLIDER_AGENT_MONITOR_PORT');
  const base='http://127.0.0.1:'+monitorPort;
  async function request(route,method='GET',body){
    const response=await fetch(base+route,{method,redirect:'error',signal:AbortSignal.timeout(route.endsWith('/preview')?60000:15000),
      headers:{origin:base,'content-type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
    if(!response.ok)throw Error('Local Agent1 '+route.split('?')[0]+' returned HTTP '+response.status);
    const result=await response.json();
    if(result?.ok===false)throw Error('Local Agent1 did not acknowledge '+route.split('?')[0]);
    return result;
  }
  const state=await request('/api/manager/state');
  if(state.settings?.rpc!==rpc||state.runtime?.rpc!==rpc)throw Error('Agent1 public Fuji routing could not be verified');
  return tool.run(args,{state,request,chain});
}

