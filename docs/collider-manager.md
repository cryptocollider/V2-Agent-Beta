# Agent1 RC1 manager API and supervision

The loopback monitor serves monitor21.html at /, normally http://127.0.0.1:8787. Use the [public quick start](RC1_QUICKSTART.md) for installation, wallet recovery and providers.

## UI and connection

The co-manager keeps the composer at the bottom while **Chat**, **Proposals**, **Activity** and **Settings** have their own views. **Course** links to the training units and annotated Replay Lab. The manager prompt embeds the core exercises and the selected doctrine’s lessons.

Choose Venice, OpenRouter, Surplus Intelligence, OpenAI-compatible, a running Ollama service, or Codex. Save the connection, then use **List models** or enter a model ID. Credentials stay in local configuration or the provider’s environment reference.

**Approve for me** starts on for new public Fuji profiles and preserves existing choices. It can approve one small change to source or hole ranking per manager response. The ranking expires after 20 minutes and is marked **Auto-applied**, with an audit snapshot saved under **Activity**. With the toggle on, automatic runtime reviews suggest ranking changes within the saved limits. Settings changes, exact candidates and target-game changes suggested during chat require manual approval. Controlled experiments keep their own approval policy.

### Background reviews and inference usage

In the co-manager’s **Settings**, enable **Background reviews** to let the selected model review fresh settled evidence while Agent1 is playing, even when the monitor is closed. Agent1 checks for new results locally. It batches ordinary reviews and can review earlier after several low HPS outcomes. The deterministic planner continues choosing and simulating throws between reviews, including while a provider is out of credit.

The default ceiling is 12 background attempts per profile in a rolling 24-hour window. Failed attempts count toward the ceiling. The monitor shows the input and output tokens reported by the provider. The ceiling controls background calls rather than dollar spend, and excludes interactive chat and controlled experiments. Use the provider’s credit controls for a currency limit. New profiles leave background reviews off until enabled.

For Codex, sign in through ChatGPT and check `codex login status`. Select a model available to the account. Advisory calls default to low reasoning effort. Research runs can use low, medium or high effort. The adapter sends a bounded public snapshot, disables tools and validates the response schema. API-based providers use their own credentials and billing.

## Read first

Read current state, effective settings, control, eligible game supply, durable accepted/settled history, pending-operation flags and live asset/oracle readiness before proposing activity. A wallet nonce includes confirmed signed operations such as conversions and names, not just accepted throws. Unknown history/coverage is unknown, not zero. Canonical VM input, physics and exact receipt amounts outrank a model explanation.

| Surface | Purpose |
| --- | --- |
| GET /api/manager/state | Public manager/profile, effective doctrine and live candidate context |
| GET /api/settings | Effective saved/runtime play settings |
| GET /api/control/status | Live/paused state and current control boundary |
| GET /api/history/summary | Durable counts and recent game rows |
| GET /api/history/game?gameId=… | Related history for one displayed game |
| GET /api/doctrines | Read-only generated doctrine cards and evidence grades |
| GET /api/manager/candidates | Current ranked candidate context |
| POST /api/manager/preview | Keyless planning preview; no throw or wallet action |
| GET /api/manager/research | Local scientific notebook and joined outcome summary |
| GET /api/manager/llm | Redacted provider/conversation/proposal state |
| POST /api/manager/llm/models | Model IDs from the saved connection |
| GET /api/manager/llm/audit | Persisted proposal decisions |
| GET /api/points/ledger | Spendable ladder points and balance context |
| GET /api/points/quote | Live redemption quote |
| GET /api/bank/wallet | Public receiving address and wallet protection status |
| GET /api/bank/balances | Source-chain and Collider L1 balance context |
| GET /api/publisher/status | Outbox/delivery/HPS/retention state |
| GET /api/manager/honest-score | HPS, coverage and diagnostics |

Read routes are not authority to sign. Mutation requests require the local control header and the relevant schema/authorization. Prefer the UI for forms involving credentials, financial actions or explicit confirmation; never send keys/passwords through chat. Server implementations define exact field names and validation.

## Proposals and influence

Settings patches, tactical overlays and candidate sets remain validated, auditable proposals. /api/manager/overlay and /api/manager/candidate-set accept bounded structures; /api/manager/llm/chat produces advice and proposals, while /api/manager/llm/apply applies an explicitly chosen proposal. The normal runtime then evaluates valid controls through its own signing gates. A manager response is not a receipt.

A candidate hash alone can vanish from a later finite search. Bind useful advice to controls, reserve it for the next search and freshly simulate the actual current board. Never reuse a frozen expected_hash or alter canonical confirmation input. Record proposed, eligible, simulated, score-affected, selected, accepted and settled separately. Keeping the optimizer winner is valid when it already meets the goal; disagreement is not a success metric.

Risk caps, per-game exposure, fixed stake, protected source gas and wallet single-submit journals remain authoritative. More search cannot increase stake authorization. A backup slot is a plan inside existing limits, not another grant of throws. A losing position is not a reason to double stakes. A purposeful wait needs a trigger and re-entry check.

## Doctrine knowledge and research

Read [DOCTRINE_STARTERS.md](DOCTRINE_STARTERS.md). The JSON source export and skill reference are generated by npm run build from src/core/doctrine-knowledge.ts. Current version is2026-11-13.research.v2. Existing explicit settings take precedence; old audit records retain their original version. Mechanics, inherited heuristics and observed experiments have separate evidence grades.

The research tools are optional operator experiments, not a new automatic play mode. They maintain manager-research-notebook.json plus an append-only local notebook audit, with hypothesis IDs, baseline/treatment episodes, quota/search decisions and linked accepted/settled evidence. Candidate/time budgets, bounded perturbations and the hard run deadline are explicit. Full evidence is retained while prompts use compact recent summaries. A pair shares activity/compute; baseline removes tactical LLM ranking and novel controls. Changing boards, correlated forecasts and interacting players prevent a simple causal win claim.

Keep at least several comparable episodes before revising a hypothesis; the tested harness uses6–12 windows and holds confidence updates until4 settled throws per arm. Confidence remains a belief, not a statistical result. Preserve late/pending outcomes and review old hypotheses when evidence matures. Unknown future throws are outside a current-known-board forecast. Per-candidate point forecasts are not implemented. Use actual matched awards, current live conversion quotes and exact returned amounts.

The controller's window quota is enforced in runtime limits and checked before signed preparation, with a separate remaining process allowance. Fresh runtime/control epochs must still match after planning. Deadline cleanup restores temporary settings and pauses; no background restart or signed retry follows a failure. Comparison pages must read durable outcomes after stop, not freeze the final live minute event. See [recent lessons](RC1_RESEARCH_LESSONS_2026-11-13.md).

## Reporting and privacy

Report current identity/chain, accepted versus settled/scored, explained wallet nonce, pending flags, actual balances and source gas, eligibility/oracle/game supply, and what changed versus the deterministic choice. Then explain a hypothesis, evidence and limitations. Do not read or expose private keys, raw signed transactions, salts or credentials to infer health. Never present local HPS as independently verified explorer HPS.

Publishing is default-off. Enabling newly eligible reveals and explicitly exporting up to100 existing reveals are separate user actions. Use durable outbox identities and preserve the activation watermark. Delivery ACK, HPS verification and IPFS retention remain separate. A publishing or temporary cleanup problem does not authorize another throw, replay, wallet action or funding claim.
# Evaluating a manager choice

Run the following command from the release checkout to compare changed selections against settled public Fuji games. The evaluator reads the supplied history and public RPC. It runs the pinned simulator locally without loading a wallet or contacting a model.

```bash
npm run evaluate:manager -- --runs ./data-rc1/runs.jsonl --results ./data-rc1/results.jsonl --limit 10 --out ./manager-evaluation.json
```

Use `--prefix` to select a manager policy cohort. The report counts distinct accepted throws and evaluates the first changed selections in file order, up to the limit. For rotated history, pass the applicable run file and results file. Each invocation covers only the specified files. The output path must be new.

For new choices the agent records the observed board, common simulated candidate pool, manager and baseline choices, and search budget under `manager-evaluations/` inside the profile. Earlier logs can supply a baseline control from their retained shortlist. Missing evidence appears as unavailable. The baseline uses the normal doctrine score over the same candidates, including any controls proposed by the manager.

The factual replay must match the VM settlement hash. The second replay changes only the chosen shot’s motion, holding its slot, stake, identity and all subsequent moves fixed. The wallet-return difference measures the effect of that substitution under the payout rules used by the evaluator. Several decisions can affect the same game. Adding those differences does not give a tournament profit. Points, HPS and observed wallet PnL come only from matching settlement records. Opponents might have responded differently to an alternative play.
