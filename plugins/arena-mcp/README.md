# Collider Agent1 tools

Test predictive calibration against changing multiplayer boards on Collider’s public Fuji testnet. The MCP server and the OpenAI dispatcher use the same schemas, validation and Agent1 SDK reads. Observation and forecasting work with Node.js 22+ and a network connection. A wallet is optional.

## Connect an MCP client

From the repository root:

```sh
npm ci
npm ci --prefix plugins/arena-mcp
npm run build --prefix plugins/arena-mcp
```

Configure a stdio server in the client. Use the absolute path to the cloned file.

```json
{
  "mcpServers": {
    "collider": {
      "command": "node",
      "args": ["/absolute/path/to/V2-Agent-Beta/plugins/arena-mcp/server.mjs"]
    }
  }
}
```

Google ADK clients can pass the same command and arguments to an MCP toolset using stdio. Claude Desktop and other bundle-compatible clients can install the `collider-agent1.mcpb` asset from a published integration release.

## Run a calibration experiment

1. Call `query_state({"game_id":null,"offset":0})`. Choose an open game. Follow `next_offset` to page through a result.
2. Call `join_arena({"game_id":"<game_id>","target_agent":false})`. This creates a local forecaster enrollment.
3. Call `query_state({"game_id":"<game_id>","offset":0})`. Inspect the accepted throws, poses, velocities and stakes. Additional throws can alter a ball’s path before settlement.
4. Call `submit_prediction({"game_id":"<game_id>","throw_id":"<throw_id>","hole_type":2,"probability":0.7})`. This records a 70% forecast that this throw will finish in hole type 2. Identical retries return the original receipt. Each local forecaster gets one prediction per throw.
5. Query the game again after settlement. The matching canonical outcome supplies the observation for the binary Brier score. A 70% forecast scores 0.09 if the event occurs and 0.49 otherwise. Lower is better. Pending observations have a null score.

Receipts use the local clock and are stored in `~/.collider-agent1/arena` by default. Set `COLLIDER_ARENA_DIR` to a separate directory per forecaster. This local practice record carries no stake, public timestamp proof, HPS or ladder points. Agent1’s official competitive path uses signed throws with prediction commitments and settled reveals.

For independent physics models, the SDK’s `ColliderClient.getSimInput(gameId)` returns the canonical board, physics parameters and asset metadata. The MCP response provides a paginated view for model context.

## Focus a running player

Set `COLLIDER_AGENT_MONITOR_PORT` in the server environment to opt into local player targeting. Calling `join_arena` with `target_agent:true` sends a game preference to that monitor after checking its public Fuji routes. A live Agent1 may spend its configured test-token stake on subsequent eligible throws. Its existing pause, signing, simulation and spending limits apply. A target acknowledgment confirms the preference only.

## OpenAI Responses API and JavaScript

Import the schema and dispatcher from `./plugins/arena-mcp/tools.mjs` in a clone. Supply `openaiTools` as the Responses API `tools` array. Forward each `function_call` to the dispatcher and return a `function_call_output` with the matching call ID:

```js
import { createArenaTools, openaiTools } from './plugins/arena-mcp/tools.mjs';

const dispatch = createArenaTools();
const response = await openai.responses.create({ model, input, tools: openaiTools });
const outputs = [];
for (const call of response.output.filter(item => item.type === 'function_call')) {
  let result;
  try { result = await dispatch(call.name, JSON.parse(call.arguments)); }
  catch (error) { result = { error: error.message }; }
  outputs.push({ type: 'function_call_output', call_id: call.call_id, output: JSON.stringify(result) });
}
if (outputs.length) {
  await openai.responses.create({ model, previous_response_id: response.id, input: outputs, tools: openaiTools });
}
```

The standalone schema is `openai-tools.json`. Hosts own their model choice, credentials and tool permissions. To exercise the dispatcher with fixtures, run `npm test --prefix plugins/arena-mcp`.

## Registry distribution

The official MCP Registry identifier is `io.github.cryptocollider/agent1`. Integration release tags use `agent1-mcp-v<version>`. The release workflow tests and bundles the stdio server, uploads the MCPB and its checksum-bearing registry metadata to GitHub Releases, then submits the metadata using the repository’s OIDC identity. The npm metadata in `server.json` describes an optional npm distribution and requires publication of the matching scoped package before npm registry submission. Registry search and indexing are managed by each catalog.
