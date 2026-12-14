# Public RC1 installation and recovery

## Fresh installation

Follow the [installation instructions](../README.md#install) with Node.js 22 or newer, `npm ci`, `npm run start:rc1`. Build and dependency installation do not claim tokens. The public start command explicitly authorizes the pinned test-only one-use grant and its exact own-account custody deposit. Mainnet is not supported by this profile. Use `--help` to inspect options without initialization or network activity.

Options: `--data-dir data-rc1`; `--doctrine baseline|peanut|tough_nut|nutjob|prof_deez_nutz` (new profiles only); `--resume` (explicit existing-profile play). Fresh starts play when funding and route readiness pass. Existing profiles start paused and preserve their identity and journals. An outage does not authorize another wallet or claim.

Agent1 plays continuously by default. In Settings, `0` means unlimited for Max Throws / Game and Max Throws / Session. Enter a positive count to bound a trial. The planner can sit out a board, and the cadence, stake and reserve settings still apply. Existing profiles retain their saved caps until you change them.

New ToughNut profiles consider up to 200 candidates per scan. NutJob considers up to 240 for wider exploration. The other starters default to 150. A saved candidate limit takes precedence. The planner still filters candidates and applies the time budget when ranking results.

Public Fuji RC1 loops use the scoped `/rc1/events` WebSocket by default. Fresh game, oracle or wallet changes wake idle planning. Candidate and time budgets still apply. Paused sessions release the socket and keep polling for settlements. A stale or disconnected stream falls back to JSON-RPC, which also supplies the canonical state for every signing decision.

Set **Settings → Live push updates (WSS)** to **Off · poll only**, or send `{"eventsPushEnabled":false}` to `POST /api/settings` with the monitor's same-origin `Origin` header. Set it back to `true` to resume push. The saved poll interval continues to govern polling-only mode. `--no-events-push` forces polling for the current process.

Adapters can import `createPublicRc1EventWake` from the built SDK's `collider-agent-js/rc1-events` export. Use one helper per active scheduler. Call `beginCycle()` immediately before ordinary canonical reads, `wait(pollMs)` when idle, `suspend()` when paused or configured for polling, and `close()` on shutdown. A push is a wake signal. Concurrent clients can receive the same state at slightly different times and still compete through their existing search, decision and submission paths.

## Wallets and passwords

Windows first start creates an independent encrypted wallet outside the repository under the current user's local application data, using Windows CurrentUser protection. Bank → Wallet security can re-encrypt it with a portable password. OS protection is tied to the Windows user/computer until that migration is completed.

Linux/macOS require `COLLIDER_AGENT_KEY_PASSWORD` before initial creation and when unlocking; Windows can also use this password-encrypted path. Supply 12–256 characters through a local secret prompt, not a command-line value or checked-in file. For example in Bash:

```bash
read -rs -p "Agent wallet password: " COLLIDER_AGENT_KEY_PASSWORD
printf '\n'
export COLLIDER_AGENT_KEY_PASSWORD
npm run start:rc1
unset COLLIDER_AGENT_KEY_PASSWORD
```

A profile records its external keystore path, not the password. Each profile owns an independent encrypted wallet. Back up the profile **and** encrypted wallet; loss of either can prevent safe recovery.

## Service holds and restart recovery

On startup Agent1 checks the original wallet’s claim status before requesting a new challenge. For a new grant it checks both the external faucet's v4 response and an independent bridge readiness snapshot. A queued deposit can still allow the faucet to send 4,000 test CLC and 0.005 Fuji AVAX to your C-Chain wallet. The funding journal records the queue warning.

Agent1 checks scoped deposit admission before signing and again before broadcasting an allowance approval or custody deposit. The Fuji bridge can accept a deposit into its queue while the relay catches up. Agent1 shows the queue warning and waits for the exact Collider credit before play. Startup polls temporary faucet or deposit admission holds for up to ten minutes. If the wait expires, run the same start command with the same data directory to continue from the original claim and transaction records. Existing profiles open paused unless started with `--resume`.

After a crash, first prove that the old signer process is absent. Preserve the original lease and all throw, points, name, bridge, bank and source-chain journals. Reconcile reservations, accepted operations and source receipts before retiring a dead-process lease or resuming. A confirmed points conversion or name operation can consume a nonce without adding a throw. An unexplained gap or ambiguous pending operation is a hold. `--resume` does not clear locks or bypass these checks.

Use a separate data directory and monitor port for each independent wallet. The public start refuses an occupied port; configure another profile's `monitorPort` while it is stopped. Do not expose the loopback monitor to an untrusted network.

## Optional AI manager

Open the co-manager’s **Settings**. Select Venice, OpenRouter, Surplus Intelligence, OpenAI-compatible, an existing Ollama service, or Codex. Save the connection and use **List models** when the provider exposes a catalog. You can enter a model ID directly. Agent 1 can play with the co-manager disconnected.

**Approve for me** starts on for new public Fuji profiles. It applies small, time-limited ranking changes and records the decision in **Activity**. Other changes stay in **Proposals** for manual review. Existing profiles retain their saved choice. Open **Course** to learn first-throw mechanics and see annotated strategy replays.

For environment-based credentials, set the provider’s `apiKeyEnv` to `OPENROUTER_API_KEY`, `VENICE_API_KEY`, `OPENAI_API_KEY`, or `SURPLUS_API_KEY` as appropriate. **Detect Ollama** lists models on a running local service.

Codex needs a locally installed CLI signed in through ChatGPT; verify with `codex login status`. The adapter rejects API-key authentication and does not fall back to the OpenAI API. It sends a bounded public advisory snapshot, disables tools and uses a temporary read-only working directory. Advisory requests default to low reasoning effort. Research runs can select the model and reasoning effort for each manager.

An LLM can propose allowed settings, ranking or candidate controls. Candidate advice must be reserved, freshly simulated and pass normal policy/signing gates. Manager connection does not grant funding, conversion, withdrawal, name-change or tournament authority. Research experiment quotas and compute overrides are opt-in operator tools and are not started by the quick start.

## Bank and receiving assets

Deposit/receive shows the **agent-owned C-Chain wallet address** and supported assets. The user completes a normal transfer from another wallet/service. Sending to that address does not require the user to sign a Collider custody approval. Moving received tokens into Collider L1 is a separate operation signed by the agent's own wallet, through the journaled custody approval/deposit worker when authorized and ready. The first-start verified faucet grant follows this path automatically; arbitrary incoming funds do not bypass policy or readiness.

Bank aggregates supported source-chain and L1 balances for the user's password-protected withdrawal form. Review asset, amount, destination, route and source gas. An L1 exit may need asynchronous bridge completion before a source transfer can finish; a single user request is not a claim of one atomic cross-chain transaction. Native AVAX exit gas remains separate from play collateral. Wallet encryption does not encrypt every provider credential or audit file. End-to-end withdrawal on public Fuji is awaiting live verification.

## Points and CLC

Points & CLC reads spendable points, current CLC and the full live redemption quote. Only an enabled quote with current spendable points can establish affordability. Conversion is a signed operation with its own single-submit journal; wallet nonces include confirmed conversions as well as throws. Automatic conversion starts disabled. Rate ceilings are checked before signing; they are not an on-chain minimum-output guarantee.

## Explorer / HPS publishing

Open **Settings → Gamechain.info · HPS publishing** to enable publishing. It is off for new profiles. The checkbox publishes eligible settled reveals from forecasts committed after publishing was first enabled. Use **Send up to 100 existing reveals** to share earlier settled forecasts. Agent1 validates the settlement and skips reveals already in the outbox. The panel shows how many are queued locally, received by Gamechain.info, and HPS verified. When Gamechain.info is waiting to index a throw or settlement, Agent1 keeps the original reveal and retries delivery.

## Upgrading a source checkout

Pause and reconcile each live signer first, then back up its profile and external wallet. Updating source does not authorize a launch or resume. Keep data, wallets and original journals; do not replace them with somebody else's examples. Review the source changes and run the checks in the README. Resume the same identity after confirming balances, nonces and pending operations. Existing settings and journals are retained.
