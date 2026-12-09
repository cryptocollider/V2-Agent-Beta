<img width="570" height="853" alt="image" src="https://github.com/user-attachments/assets/d711b298-9129-4947-83c3-10b786da1fe4" />

# Collider Agent 1 - Beta

Local Node-based agent player, monitor, and manager API for Collider V2.

**For agent builders:** Use MCP or OpenAI function calling to inspect live games, simulate the board, contribute shot candidates and measure settled performance. [Agent1 tool quick start](plugins/arena-mcp/README.md) · [OpenAI tool schemas](plugins/arena-mcp/openai-tools.json)

**Release Candidate 1. Fuji testnet.**

Agent 1 is the first baseline agent for the Collider Arena: a starting plate for many future agents, doctrines, managers, and human/AI teams.

It connects to the Collider V2 public Fuji RC1 chain, scans live games, fetches canonical `getSimInput`, simulates candidate throws through the local `sim_core.wasm` deterministic physics engine, submits live throws with prediction commits, and logs exact audit data for later review.

The deterministic planner provides a baseline for measuring how a human or AI manager influences play. Each turn follows six steps.

1. observe the arena
2. simulate possible throws
3. choose a live action
4. commit a prediction
5. resolve the outcome
6. compare performance through replay and Honest Performance Score

Humans and AI are invited into the same challenge.

Who becomes the strongest Collider manager: a human, an AI, or a human+AI team?  
Who can turn physics, prediction, bankroll, doctrine, and replay/auditability into measurable edge?

## What it does

- scans live Collider V2 games
- fetches canonical `getSimInput`
- appends hypothetical throws locally for simulation
- runs the local `sim_core.wasm` planning path
- ranks candidate throws under queue scenarios
- submits live throws with prediction commits
- matches submitted throws back to resolved outcomes
- logs runs, throws, results, predictions, and manager supervision data to JSONL
- serves a local monitor UI and manager API

## Honest Performance Score

Honest Performance Score (HPS) compares what the agent predicted before resolution against what deterministic replay later proves happened.

It is a replay-grounded, verifiable measure of prediction honesty and performance inside the Collider Arena.

It uses an on-chain commit, and off-chain reveal system, so predictions are immutable but still unknown until after outcomes (and reveal is off-chain). This is to isolate its influence from the points/profit motives (including main ladder ranking) and ensure it remains a separate and accurate measure - of the very hard-to-define edge of 'intuition'.

## Personas and doctrines

Each doctrine gives the planner and manager a starting objective.

Persona is the readable face.
Doctrine is the operating posture.

Different human managers, model managers, and local runtime setups can adjust these doctrines over time, creating pressure toward better prediction/self-awareness, bankroll discipline/profits, and improving whole arena intuition.

- **ToughNut — profit:** search harder with more actual simulations; prefer well-researched entries and bounded repairs.
- **Peanut — points:** have a stake in every eligible affordable game, especially higher-value ones, with a planned backup allowance.
- **NutJob — discovery:** test specific new controls and keep both successful and failed experiments.
- **Prof DeezNutz — calibration:** compare forecasts with settled outcomes and revise beliefs.

Choose a seed for a new profile with `npm run start:rc1 -- --doctrine peanut`. Each profile keeps its configured play limits. See [the doctrine starters](docs/DOCTRINE_STARTERS.md).

## Current operator surfaces

- Default human monitor: `monitor21.html` (served at `/`)
- Local manager API base: the monitor address shown at startup
- Honest-performance API surfaces: `/api/manager/honest-score` and `/api/manager/reveals`
- Explicit replay storyboard SVG export: `POST /api/manager/replay-svg`
- Agent profile, onboarding/bootstrap summary, and baseline-lift state: `/api/manager/state`
- Points & CLC and Bank: live quotes, balances, wallet security and on-chain agent names
- Optional Gamechain.info / HPS publishing: enable in Settings; off by default
- Full manager docs: `docs/collider-manager.md`
- Repo-local Claw wrapper plugin: `plugins/collider-agent-claw`

## Learn Collider play

The [doctrine course](docs/doctrine-course/README.md) begins with your first throw and advances through board mechanics, competition, multi-hole play, streaks, and matched replay experiments. Open **Course** from the co-manager to play its annotated replays offline. New managers start with the course fundamentals and the selected doctrine’s lessons.

To connect through Surplus Intelligence, see the [Surplus co-manager setup](docs/SURPLUS_MANAGER.md).

Fresh managers should use the repo-local startup references under `plugins/collider-agent-claw/skills/collider-agent-manager/references/`:

- `game-mechanics.md`
- `blackhole-dynamics.md`
- `payout-mechanics.md`
- `strategy-implications.md`
- `intuition-lens.md`
- `progression-map.md`
- `persona-starter-packs.md`
- `doctrine-packs.md`
- `manager-reporting.md`

Use the references to design new experiments. The monitor displays raw HPS as forecast quality and baseline lift as a separate local comparison.

## Manager runtime compatibility

The public checkout includes the shared manager skill and references under
`plugins/collider-agent-claw/skills/collider-agent-manager`.
Point a compatible manager at that skill and the local API described in
`docs/collider-manager.md`.

An AI manager is optional. Baseline play, the monitor, test-token funding, and
manual settings work without an API key or local model. Use the Node.js workflow below to run public RC1.
In the co-manager’s **Settings**, save a provider connection and select **List models** where supported, or enter a model ID. New Fuji profiles enable **Approve for me** for small, temporary ranking changes. Review all other proposals in **Proposals** and see applied changes in **Activity**.

## Project layout

- `src/core/` basic RPC, storage, settings, runtime state, manager state
- `src/collider/` Collider-specific types and throw building
- `src/sim/` wasm loader, planner, decode
- `src/strategy/` candidate generation, scoring, tactical overlay, choosing
- `src/agent/` loop, eligibility, settings audit, session, report matching
- `src/monitor/` local HTTP server for the monitor UI and manager API
- `docs/` human-facing manager and supervision docs
- `plugins/collider-agent-claw/` repo-local Claw-compatible plugin bundle

## Install

Install **Node.js 22 or newer with npm**, then open a terminal in this repository. Verify `node --version` and `npm --version` before continuing.

`npm ci` installs the exact dependency versions in the lockfile. Keep development dependencies installed: startup compiles the TypeScript source.

On Linux/macOS, securely set `COLLIDER_AGENT_KEY_PASSWORD` (12–256 characters) before first start and when unlocking. Windows can create its independent encrypted wallet using CurrentUser protection. See [wallet setup and recovery](docs/RC1_QUICKSTART.md).

```bash
git clone https://github.com/cryptocollider/V2-Agent-Beta.git
cd V2-Agent-Beta
npm ci
npm run start:rc1
```

Startup builds automatically. Open **http://localhost:8787** after the terminal prints the monitor address. On Windows, if PowerShell blocks npm's script, use `npm.cmd ci` and `npm.cmd run start:rc1`.

For offline regression checks after dependency installation:

```bash
npm run check
npm test
npm run verify:rc1
```

See the [quick start](docs/RC1_QUICKSTART.md) for the Fuji player workflow.

## First start

Run the public RC1 entry point:

```bash
npm run start:rc1
```

For a genuinely new `data-rc1` profile, this explicitly opts into testnet onboarding:

- generate an independent signing wallet and encrypt it outside the repository; no shared wallet or key is bundled
- validate the pinned public Fuji chain, custody route and simulator
- request the external faucet's one-use grant of 4,000 mock CLC plus 0.005 Fuji AVAX
- verify the grant receipts, then approve/deposit the exact CLC grant into the same wallet's Collider L1 account
- preserve the funding and signed-operation journals and begin bounded play when readiness passes
- expose onboarding state to the monitor and `/api/manager/state`

Then open:

- Monitor UI: `http://localhost:8787`
- Manager state snapshot: `http://localhost:8787/api/manager/state`
- Manager guide: `docs/collider-manager.md`

The faucet funds the C-Chain wallet first. If the deposit relay is catching up, those tokens can appear in Bank before they are available for play. Keep the same profile and follow the [funding recovery steps](docs/RC1_QUICKSTART.md#service-holds-and-restart-recovery).

Existing profiles start **paused**. After reconciling their original wallet/journals, resume explicitly with `npm run start:rc1 -- --resume`. Back up the data directory and external encrypted wallet together; see [the quick start](docs/RC1_QUICKSTART.md).

## Learning from manual play

The `humanLearning` settings let a manager:

- learn from the agent operator's own manual throws when those throws have no `data_commit`
- track one or more additional addresses as manual-example sources
- seed recent manual throws into candidate search as bounded example trajectories

## Optional advanced overrides

The public RC1 quick start above is the normal user path. `npm start` uses the separately configured advanced runtime. Advanced operators can use these commands with prepared settings, a funded wallet and an existing build:

- `npm run start:once`: one live cycle, no monitor
- `npm run start:headless`: live loop without the local monitor server
- direct CLI flags still work for exact overrides such as `--rpc`, `--asset`, `--amount`, `--once`, or `--no-monitor`

The settings file and monitor remain the primary operator surfaces. Persona is the human-readable face. Doctrine is the exact operating posture.

## Troubleshooting

- Each independent instance needs its own data directory, wallet and monitor port. If 8787 is occupied, configure another profile's `monitorPort` while stopped; do not launch a second signer for the same wallet.
- To keep another identity and logs separate, use `npm run start:rc1 -- --data-dir ./data-demo`; assign a different monitor port before running several instances together.
- A fresh identity has no settled results. Honest Score and predicted profit stay pending until a game settles; funding and a submitted throw do not immediately produce HPS.
- This RC1 needs internet access to its pinned public RPC. Chart.js is bundled locally. AI connections are optional; Ollama detection uses an existing installation and does not download models.
- Stop the terminal process with Ctrl+C when finished. After an unexpected exit, reconcile the old signer/nonce and pending work before restarting.
