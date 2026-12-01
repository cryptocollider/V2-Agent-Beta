# Agent1 runtime guide

Agent1 reads the canonical game input from Collider, simulates candidate throws locally and records a prediction when it submits a throw. The monitor follows that throw through acceptance, settlement and Honest Performance Score.

| Task | Guide |
| --- | --- |
| Install, choose a profile or recover a wallet | [Public Fuji quick start](docs/RC1_QUICKSTART.md) |
| Choose a doctrine and understand its goals | [Doctrine starters](docs/DOCTRINE_STARTERS.md) |
| Inspect candidates, proposals, decisions and replays | [Manager API](docs/collider-manager.md) |
| Interpret measured search effort and settled results | [Research observations](docs/RC1_RESEARCH_LESSONS_2026-11-13.md) |

The planner uses `src/sim/` for deterministic physics and `src/strategy/` for candidate generation and ranking. The execution loop in `src/agent/` checks eligibility and the active risk settings before submission. The manager can suggest candidates and adjust their ranking. Every proposed shot passes through the simulator and the same submission checks.

