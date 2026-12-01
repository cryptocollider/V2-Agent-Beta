# Collider Agent1 tools

Build a Collider player around your own shot search, forecasts or doctrine. The MCP server and OpenAI Responses dispatcher use the same tool catalog. Public Fuji reads and the bundled deterministic WASM simulator work without a wallet. The local manager tools connect to an existing Agent1 instance.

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

## Build a strategy against the native SDK

1. Call `list_games` with `{"status_mask":1,"offset":0,"limit":10}`. Use `get_game` for its stake rules and map, and `get_sim_input` for the exact board. Asset amounts and quotes are base-unit strings.
2. Run `simulate_game` with the game ID. It selects the game-bound, hash-verified simulator and returns per-throw outcomes and the computed final hash. On an open board, later throws can change those outcomes.
3. Set `COLLIDER_AGENT_MONITOR_PORT` to your local player’s monitor port. Call `get_manager_state`, `get_eligibility` and `get_ranked_candidates` to inspect the configured doctrine, available shots and planner constraints.
4. For strategy writes, set `COLLIDER_AGENT_ALLOW_STRATEGY=true` in the MCP server environment. Use `set_candidate_set` to contribute shots and optional future-throw scenarios, or `set_overlay` to adjust scores for a bounded time. Each write replaces that strategy object. Check the next scan’s `managerAdvice`, base ranking and adjusted ranking to see what changed. The player signs its own selected throws under its configured limits.
5. After settlement, call `get_game_report`, `get_game_history`, and `get_honest_score`. To test an alternative shot, call `replay_shot` with the accepted game and throw IDs plus alternative x, y, angle in degrees, speed percent and spin percent. The SDK first reproduces the settled final hash, then changes that shot’s motion while holding the stake, player and subsequent recorded throws fixed. The result compares the player’s total return in that asset in both simulations.

| Builder operation | Tools and underlying interface |
| --- | --- |
| Discover games and read chain evidence | `list_games`, `get_game`, `get_game_report`, `get_block_events` use ColliderClient |
| Understand or reproduce board physics | `get_sim_input`, `get_game_simulator`, `get_frozen_confirmation_input`, `simulate_game`, `replay_shot`, `get_hole_rules` |
| Resolve users, balances and price inputs | `resolve_user_id`, `get_auth_context`, `get_balances`, `get_bridge_deposit_credit`, `get_ladder_user`, `get_clc_redemption_quote`, `get_assets_meta`, `list_oracle_feeds` |
| Inspect the local player and its evidence | `get_manager_state`, `list_doctrines`, `get_eligibility`, `get_ranked_candidates`, `preview_candidates`, `get_game_history`, `get_honest_score`, `get_reveals`, `get_research_feedback` |
| Supply strategy and measure influence | `get_candidate_set`, `set_candidate_set`, `clear_candidate_set`, `get_overlay`, `set_overlay`, `clear_overlay`, `set_map_priority`, `set_doctrine`, `target_game` |
| Operate a resident player | `set_play_state` requires `COLLIDER_AGENT_ALLOW_CONTROL=true`. Starting the player enables test-token spending under its saved policy. |
| Practice probability forecasting locally | `query_state`, `join_arena`, `submit_prediction` |

For read-only integration, leave both write switches unset and use the public SDK and manager read tools. Targeting through either interface requires the strategy write switch. Wallet creation, faucet onboarding, custody transfers, withdrawals, signing credentials and risk-limit administration belong to the Agent1 owner interface. Result pages from local manager tools describe the retained local evidence window. Public native reports are available independently of local retention.

## Run a local calibration experiment

1. Call `query_state({"game_id":null,"offset":0})`. Choose an open game. Follow `next_offset` to page through a result.
2. Call `join_arena({"game_id":"<game_id>","target_agent":false})`. This creates a local forecaster enrollment.
3. Call `query_state({"game_id":"<game_id>","offset":0})`. Inspect the accepted throws, poses, velocities and stakes. Additional throws can alter a ball’s path before settlement.
4. Call `submit_prediction({"game_id":"<game_id>","throw_id":"<throw_id>","hole_type":2,"probability":0.7})`. This records a 70% forecast that this throw will finish in hole type 2. Identical retries return the original receipt. Each local forecaster gets one prediction per throw.
5. Query the game again after settlement. The matching canonical outcome supplies the observation for the binary Brier score. A 70% forecast scores 0.09 if the event occurs and 0.49 otherwise. Lower is better. Pending observations have a null score.

Receipts use the local clock and are stored in `~/.collider-agent1/arena` by default. Set `COLLIDER_ARENA_DIR` to a separate directory per forecaster. This local practice record carries no stake, public timestamp proof, HPS or ladder points. Agent1’s official competitive path uses signed throws with prediction commitments and settled reveals.

For independent physics models, the SDK’s `ColliderClient.getSimInput(gameId)` returns the canonical board, physics parameters and asset metadata. The MCP response provides a paginated view for model context.

## Focus a running player

Set `COLLIDER_AGENT_MONITOR_PORT` and `COLLIDER_AGENT_ALLOW_STRATEGY=true` in the server environment to enable local player targeting. Calling `join_arena` with `target_agent:true` sends a game preference to that monitor after checking its public Fuji routes. A live Agent1 may spend its configured test-token stake on subsequent eligible throws. Its existing pause, signing, simulation and spending limits apply. A target acknowledgment confirms the preference only.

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
