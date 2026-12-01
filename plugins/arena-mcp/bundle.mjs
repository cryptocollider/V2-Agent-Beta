import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {makeZip} from '../../scripts/zip-source.mjs';
import server from './server.json' with {type:'json'};
import manifest from './manifest.json' with {type:'json'};

const cwd=fileURLToPath(new URL('.',import.meta.url));
const result=await build({absWorkingDir:cwd,entryPoints:['server.mjs'],bundle:true,platform:'node',target:'node22',
  format:'cjs',write:false,legalComments:'eof',outfile:'server.cjs'});
const data=makeZip([{name:'manifest.json',data:Buffer.from(JSON.stringify(manifest,null,2))},
  {name:'agent1-simulator.wasm',data:await fs.readFile(new URL('dist/agent1-simulator.wasm',import.meta.url))},
  {name:'server.cjs',data:Buffer.from(result.outputFiles[0].contents)},
  {name:'README.md',data:await fs.readFile(new URL('README.md',import.meta.url))}]);
const file='collider-agent1.mcpb',fileSha256=createHash('sha256').update(data).digest('hex');
const registry={...server,packages:[{registryType:'mcpb',transport:{type:'stdio'},environmentVariables:server.packages[0].environmentVariables,fileSha256,
  identifier:server.repository.url+'/releases/download/agent1-mcp-v'+server.version+'/'+file}]};
await fs.writeFile(new URL('dist/'+file,import.meta.url),data);
await fs.writeFile(new URL('dist/server.json',import.meta.url),JSON.stringify(registry,null,2)+'\n');
await fs.writeFile(new URL('dist/server.cjs',import.meta.url),result.outputFiles[0].contents);
console.log(fileSha256+'  '+file);
