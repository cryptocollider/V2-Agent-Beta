#!/usr/bin/env node
import {Server} from '@modelcontextprotocol/sdk/server/index.js';
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js';
import {ListToolsRequestSchema, CallToolRequestSchema} from '@modelcontextprotocol/sdk/types.js';
import {createArenaTools,openaiTools,nativeAccess} from './tools.mjs';
import pkg from './package.json' with {type:'json'};

const call = createArenaTools();
const server = new Server({name:pkg.mcpName,version:pkg.version}, {capabilities:{tools:{}}});
server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools:openaiTools.map(({name,description,parameters}) => ({name,description,inputSchema:parameters,
    annotations:{readOnlyHint:name === 'query_state' || ['read','preview'].includes(nativeAccess(name)), destructiveHint:['control','strategy'].includes(nativeAccess(name)) || name === 'join_arena', openWorldHint:true}})),
}));
server.setRequestHandler(CallToolRequestSchema, async ({params}) => {
  try {
    const result = await call(params.name,params.arguments);
    return {structuredContent:result,content:[{type:'text',text:JSON.stringify(result)}]};
  } catch (error) {
    return {isError:true,content:[{type:'text',text:error.message}]};
  }
});
server.connect(new StdioServerTransport()).catch(error => { console.error(error.message); process.exitCode=1; });
