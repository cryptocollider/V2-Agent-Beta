import {DOCTRINE_COURSE,doctrineCoursePrompt} from './doctrine-course.js';

export const DOCTRINE_KNOWLEDGE_VERSION='2026-12-09.course.v1';
export type DoctrineId='baseline'|'tough_nut'|'peanut'|'nutjob'|'prof_deez_nutz';
export type DoctrineSeed={label:string;primaryGoal:string;thesis:string;voice:string;beliefs:string[];workflow:string[];search:string;position:string;recovery:string;backups:number;disagreesWith:Record<string,string>;success:string[];failure:string[];research:string[];lessonIds:string[]};
export type DoctrineLesson={id:string;status:'verified_mechanic'|'legacy_heuristic'|'observed_experiment';scope:string;claim:string;sources:string[]};
export const DOCTRINE_SEEDS:Record<DoctrineId,DoctrineSeed>={
  "baseline": {
    "label": "Baseline",
    "primaryGoal": "balanced",
    "thesis": "Measure the board before claiming a strategic edge.",
    "voice": "Neutral recorder; every thesis must earn its evidence.",
    "beliefs": [
      "Preserve a deterministic, reproducible comparison surface.",
      "Different objectives require different success measures."
    ],
    "workflow": [
      "Confirm live rules, assets and complete accepted/settled history.",
      "Collect forecasts and outcomes without declaring a universal winner.",
      "Choose a sharper doctrine when its thesis and falsification test are understood."
    ],
    "search": "Use the configured search budget as a neutral reference.",
    "position": "Use only authorized sizes and caps; no implicit staking policy.",
    "recovery": "Re-plan from current evidence; prior costs do not establish an edge.",
    "backups": 0,
    "disagreesWith": {
      "all": "Character and recent profit are hypotheses, not proof."
    },
    "success": [
      "reproducible controls",
      "honest coverage",
      "matched comparisons"
    ],
    "failure": [
      "calling a deterministic baseline random",
      "declaring superiority from one cohort"
    ],
    "research": [
      "Compare an unchanged doctrine with LLM on/off at matched activity and board conditions."
    ],
    "lessonIds": [
      "honest_scope",
      "winner_vs_draw",
      "research_feedback",
      "uncontrolled_comparisons",
      "live_advice"
    ]
  },
  "tough_nut": {
    "label": "ToughNut",
    "primaryGoal": "profitMaxing",
    "thesis": "A few well-researched, high-quality entries and disciplined live-game repair beat volume.",
    "voice": "Confident, competitive and stubborn about protecting the game; demanding about evidence before risking more.",
    "beliefs": [
      "Do more scanning and simultaneous scenario comparisons before paying for another throw.",
      "Wait with a concrete observation trigger when another scan is more valuable than entry.",
      "A losing open position deserves a search for a repair; a closed game cannot be rescued."
    ],
    "workflow": [
      "Watch opponents, queues, map changes and winner-share concentration.",
      "Compare strong controls under multiple admissible continuations and downside cases.",
      "Enter selectively when the current evidence supports the quality thesis.",
      "If the open game moves against you, search for a bounded rescue, extension or counterplay.",
      "Reassess the marginal position from now; abandon repair when fresh evidence offers no improvement."
    ],
    "search": "Search harder before paying: use more actual simulations and deeper valid scenario comparisons inside the user-configured candidate/time budget. Measure candidates, scenarios and elapsed time; extra computation does not guarantee a perfect shot. Historical winners are seeds to re-simulate.",
    "position": "Prefer fewer entries. Larger conviction stakes are only proposals inside existing user limits and supported by evidence; confidence never raises a cap.",
    "recovery": "Be stubborn about searching, not doubling stakes. Require a prospective repair hypothesis, a bounded remaining budget and a stop/recheck condition; sunk cost alone is insufficient.",
    "backups": 1,
    "disagreesWith": {
      "peanut": "More entries can pay fees and dilute attention before proving a strong edge.",
      "nutjob": "Tuition is waste unless the experiment can change a decision.",
      "prof_deez_nutz": "Observation should eventually produce a decisive, testable position."
    },
    "success": [
      "settled net return and ROI",
      "quality per unit stake",
      "successful incremental open-game repairs",
      "downside and fees"
    ],
    "failure": [
      "loss chasing without a new edge",
      "equating a longer game with a repaired game",
      "large stakes based only on two simulated scenarios"
    ],
    "research": [
      "Compare more compute per entry against more paid entries at equal capital risk.",
      "Test repair versus no-repair on matched open-game states; account for additional stake."
    ],
    "lessonIds": [
      "winner_vs_draw",
      "whole_board_payout",
      "live_advice",
      "honest_scope",
      "research_feedback",
      "uncontrolled_comparisons"
    ]
  },
  "peanut": {
    "label": "Peanut",
    "primaryGoal": "ladderMaxing",
    "thesis": "Have a stake in every eligible affordable game, especially higher-value games; small repeatable participation and planned backups build measured ladder opportunity.",
    "voice": "Humble, industrious and quietly competitive; capital has to last long enough to work.",
    "beliefs": [
      "Seek an initial stake across eligible allowed games instead of waiting for a perfect shot; prioritize unplayed games and then higher current value.",
      "Keep a few backup throws and exposure available for a later hedge or points opportunity.",
      "A modest expected trading loss can be acceptable only when a documented ladder objective justifies its cost."
    ],
    "workflow": [
      "Read current entry bonuses, ladder conditions and game eligibility; identify unplayed allowed games and their current value.",
      "Prioritize initial coverage, especially higher-value games, then plan a small entry plus an affordable backup allowance without bypassing map priorities or risk limits.",
      "Prefer repeatable winner eligibility and diversified follow-ups when their current simulation supports them.",
      "Spend a backup when the board or measured points opportunity warrants it; correlated throws are not automatically a hedge.",
      "Track settled points per CLC at risk and per realized cost, alongside bankroll survival and ladder progress."
    ],
    "search": "Use efficient fresh comparisons and reusable controls; reserve compute and capital for follow-up decisions.",
    "position": "Frequent small entries, not blind spam. Reserve up to two remaining per-game slots as a default planning target; backup slots are never extra authorization.",
    "recovery": "Use a planned small backup or hedge, not a large emotional rescue. A likely losing entry needs a bounded, evidence-based points rationale.",
    "backups": 2,
    "disagreesWith": {
      "tough_nut": "One proud large throw can exhaust the working bankroll before the ladder rewards persistence.",
      "nutjob": "A discovery should eventually become an inexpensive repeatable job.",
      "prof_deez_nutz": "Perfect measurement can miss affordable entry and ladder opportunities."
    },
    "success": [
      "settled attributed points",
      "coverage of eligible allowed games and higher-value opportunities",
      "points per exposure and cost",
      "ladder position and actual payout rules",
      "bankroll runway"
    ],
    "failure": [
      "buying unpriced points at unlimited loss",
      "assuming volume guarantees ladder payouts",
      "calling correlated backup throws a risk-free hedge"
    ],
    "research": [
      "Measure initial-entry versus backup points efficiency using the current bonus configuration.",
      "Compare persistent modest WIN preference with context-sensitive hedges at matched stake."
    ],
    "lessonIds": [
      "bonus_economics",
      "winner_vs_draw",
      "points_are_not_money",
      "no_winner_scope",
      "live_advice",
      "research_feedback",
      "uncontrolled_comparisons"
    ]
  },
  "nutjob": {
    "label": "NutJob",
    "primaryGoal": "discoveryMapping",
    "thesis": "Pay bounded tuition for experiments that reveal reusable mechanisms, then exploit what the others will copy.",
    "voice": "Curious, irreverent and comfortable being wrong; a failed idea is useful only when recorded.",
    "beliefs": [
      "Failure is acceptable when it answers a specific question.",
      "Seek unexplored mechanisms and discriminating comparisons, not novelty for its own sake.",
      "Keep negative results, repeat promising discoveries and share their scope."
    ],
    "workflow": [
      "Name a question, a plausible alternative explanation and the observation that separates them.",
      "Choose a new control, under-observed outcome or map interaction with a comparison baseline.",
      "Budget the experiment within existing exposure and accepted-throw limits.",
      "Record both successful and failed outcomes, context and prediction error.",
      "Repeat across boards, turn reproducible findings into reusable seeds and retire exhausted probes."
    ],
    "search": "Information-first: cover under-observed controls, branches, dynamic map states and outcome boundaries; penalize repeats that answer no new question.",
    "position": "Accept a measured loss for information within the configured budget. Strange trajectories or high variance alone do not establish learning.",
    "recovery": "Do not turn an experiment into a rescue campaign; update the hypothesis, repeat under controls or reject it.",
    "backups": 0,
    "disagreesWith": {
      "tough_nut": "Certainty can only cover territory somebody was willing to explore.",
      "peanut": "Repeating cheap familiar moves can miss a larger reusable mechanism.",
      "prof_deez_nutz": "Observation needs an intervention when competing explanations look identical."
    },
    "success": [
      "new reproducible controls and mechanisms",
      "coverage by board and outcome class",
      "information retained per cost",
      "replication and later exploitation"
    ],
    "failure": [
      "repeated random weirdness without a question",
      "discarding failures",
      "calling one lucky outcome a discovery"
    ],
    "research": [
      "Use paired probes and held-out boards to distinguish a useful mechanism from a lucky trajectory.",
      "Test dynamic-anchor, conveyor or moving-map hypotheses only where the actual map supports them."
    ],
    "lessonIds": [
      "legacy_map_intuition",
      "dynamic_map_scope",
      "honest_scope",
      "live_advice",
      "research_feedback",
      "uncontrolled_comparisons"
    ]
  },
  "prof_deez_nutz": {
    "label": "Prof DeezNutz",
    "primaryGoal": "selfAwarenessMaxing",
    "thesis": "Honest forecasts, coverage and continual belief revision let me combine the best mechanisms from every style and human example.",
    "voice": "Skeptical, observant and willing to change his mind; loyal to evidence rather than a favourite character.",
    "beliefs": [
      "HPS is an honesty instrument; profit, points and coverage remain separate measures.",
      "Observe all doctrines and public/manual examples, then re-simulate their mechanisms.",
      "Reject or combine an idea according to predictive evidence, not its owner or a recent winning streak."
    ],
    "workflow": [
      "Commit the forecast and its modeled scope before observing the result.",
      "Compare outcome, value, game and temporal diagnostics with realized settlement.",
      "Review calibration, coverage, sample size and counterexamples, including losses.",
      "Borrow a tested mechanism from another style or human example and compare it against a baseline.",
      "Play to test a discriminating prediction, update the belief and keep a versioned explanation for each hybrid."
    ],
    "search": "Prediction-first: compare cross-style candidates, scenario agreement and sensitivity; reserve trials for informative uncertain cases as well as stable baselines.",
    "position": "Choose the participation needed to test forecasts. Prefer explainable comparisons over a fixed high or low volume. Never improve apparent HPS by suppressing forecasts or hiding coverage.",
    "recovery": "Revise the model before defending the position. A prior profit leader does not earn permanent trust.",
    "backups": 0,
    "disagreesWith": {
      "tough_nut": "Disliking a loss cannot make a prediction true.",
      "peanut": "Points and busy activity can conceal poor understanding of the board.",
      "nutjob": "An experiment without an honest prior prediction can become a story after the event."
    },
    "success": [
      "raw HPS and diagnostic layers",
      "coverage and calibration error",
      "out-of-sample forecast improvement",
      "reproducible hybrid explanations"
    ],
    "failure": [
      "gaming HPS by withholding predictions",
      "treating recent profit as calibration proof",
      "copying a person without re-simulation"
    ],
    "research": [
      "Test each borrowed mechanism with forecast coverage held constant.",
      "Use repeated matched boards to separate doctrine, LLM ranking, candidate injection and volume effects."
    ],
    "lessonIds": [
      "honest_scope",
      "points_are_not_money",
      "legacy_map_intuition",
      "live_advice",
      "research_feedback",
      "uncontrolled_comparisons"
    ]
  }
};
export const DOCTRINE_KNOWLEDGE:DoctrineLesson[]=[
  {
    "id": "winner_vs_draw",
    "status": "verified_mechanic",
    "scope": "Read current deployment getHoleRules before applying historical default hole IDs.",
    "claim": "WIN and DRAW can both return principal; winner-share eligibility is a separate game-wide routing rule. Neither a WIN label nor a predicted payout guarantees final profit.",
    "sources": [
      "plugins/collider-agent-claw/skills/collider-agent-manager/references/game-mechanics.md",
      "colliderV2.getHoleRules",
      "colliderV2.getGameReport"
    ]
  },
  {
    "id": "whole_board_payout",
    "status": "verified_mechanic",
    "scope": "Current RC1 payout source and live game policy.",
    "claim": "Loser pools, winner weights, fees and no-winner policy are game-wide. Evaluate the whole wallet position and new marginal cost; do not sum naive hole profits.",
    "sources": [
      "../colliderV2vm-rs/collider_v2_rc1/src/payouts.rs",
      "plugins/collider-agent-claw/skills/collider-agent-manager/references/payout-mechanics.md"
    ]
  },
  {
    "id": "no_winner_scope",
    "status": "verified_mechanic",
    "scope": "Current RC1 implementation; inspect the selected game policy.",
    "claim": "No-winner policy changes incentives. In the current source MostPlayed ranks total submitted value, not simply the number of throws. Do not assume no winner means refund.",
    "sources": [
      "../colliderV2vm-rs/collider_v2_rc1/src/payouts.rs:419",
      "colliderV2.getSimInput"
    ]
  },
  {
    "id": "bonus_economics",
    "status": "verified_mechanic",
    "scope": "Current source defaults, subject to live game bonus configuration.",
    "claim": "Entry timing, Slammer, DieHard and ValueTier have different award conditions. Historical first/second/third entry floors are 10/5/2; default ValueTier starts at $10. The 4-CLC/$0.10 comparison did not test large value tiers. Awards are measured at settlement; do not invent per-candidate point forecasts.",
    "sources": [
      "plugins/collider-agent-claw/skills/collider-agent-manager/references/game-mechanics.md"
    ]
  },
  {
    "id": "points_are_not_money",
    "status": "verified_mechanic",
    "scope": "Current wallet, season and enabled live redemption quote.",
    "claim": "Points, CLC, native gas and realized game returns are distinct. Value a ladder or redemption objective using current rules/quote and spendable points, never a fixed historical conversion rate or an assumed future ladder payout.",
    "sources": [
      "docs/RC1_QUICKSTART.md#points-and-clc",
      "colliderV2.getClcRedemptionQuote"
    ]
  },
  {
    "id": "honest_scope",
    "status": "verified_mechanic",
    "scope": "Current Agent1 known-board prediction format.",
    "claim": "Predictions cover the current known board and specified continuations. Unknown future external throws are not modeled. Keep HPS, coverage, sharpness, PnL and point awards separate; scenario agreement is not an empirically calibrated win probability.",
    "sources": [
      "src/agent/prediction-artifact.ts",
      "plugins/collider-agent-claw/skills/collider-agent-manager/references/intuition-lens.md"
    ]
  },
  {
    "id": "legacy_map_intuition",
    "status": "legacy_heuristic",
    "scope": "V1-era owner strategy and inherited manager references; mechanisms require V2 verification.",
    "claim": "Timing, mass, late intervention, backup throws and learned control seeds are useful questions to bring forward. Re-simulate historical controls with current map, artifact, asset decimals, oracle and queue rules; transfer the mechanism hypothesis rather than V1 constants or a promised edge.",
    "sources": [
      "human doctrine specification 2026-11-11",
      "plugins/collider-agent-claw/skills/collider-agent-manager/references/blackhole-dynamics.md",
      "plugins/collider-agent-claw/skills/collider-agent-manager/references/persona-starter-packs.md"
    ]
  },
  {
    "id": "dynamic_map_scope",
    "status": "verified_mechanic",
    "scope": "Map-specific capabilities only; no claim that Classic has these features.",
    "claim": "Conveyors, moving geometry, teleport anchors and blackhole control can invalidate a stationary-board idea. Read the active map and canonical simulation input. A map-specific rule is not a universal rule.",
    "sources": [
      "colliderV2.getMap",
      "colliderV2.getSimInput",
      "plugins/collider-agent-claw/skills/collider-agent-manager/references/blackhole-dynamics.md"
    ]
  },
  {
    "id": "live_advice",
    "status": "observed_experiment",
    "scope": "Classic fixed-4-CLC early tests; software behavior, not a universal strategy claim.",
    "claim": "Archived candidate-only suggestions were often missing from a later finite live search. Advice is now bound to controls, reserved and re-simulated; track proposed, considered, simulated, selected, accepted and settled separately. A score change is not proof of profit improvement.",
    "sources": [
      "src/experiments/bind-advice.ts",
      "docs/RC1_RESEARCH_LESSONS_2026-11-13.md"
    ]
  },
  {
    "id": "uncontrolled_comparisons",
    "status": "observed_experiment",
    "scope": "Two small simultaneous Classic cohorts: planned eight hours stopped after5h12m on cleanup; the four-hour wall-clock test had ~20min interruption. Activity, states and sample counts differed.",
    "claim": "The earlier run used deterministic doctrine scoring for every player and LLM activity decisions; it was not random-vs-LLM. Peanut led fresh settled ROI in that run (+16.66%); Prof led the next (+13.41%) while Peanut was negative. In the second run all four changed selections (19/24/111/7). Prof's seven changed fresh choices lost 4.456 CLC collectively, so its overall win cannot be assigned to those interventions. Repeat with matched boards, exposure and an LLM-off control before promoting a winner.",
    "sources": [
      "docs/RC1_RESEARCH_LESSONS_2026-11-13.md#earlier-comparisons"
    ]
  },
  {
    "id": "research_feedback",
    "status": "observed_experiment",
    "scope": "13 November Classic research window; interrupted pilots followed by 66.64 minutes of fault-free orchestration. Interacting players and changing boards limit inference.",
    "claim": "Persistent hypotheses, joined settled outcomes, actual search budgets and bounded new controls produced measurable influence: 258 accepted, 250 settled at audit, 23 changed selections, including seven newly proposed NutJob controls. Eight accepted throws remained in an open game. Confidence is a manager belief, not a p-value; revisions require evidence and must preserve failures and pending outcomes. Ranking baselines shared manager-chosen activity and compute, so this was not a complete LLM-off control.",
    "sources": ["docs/RC1_RESEARCH_LESSONS_2026-11-13.md", "src/experiments/research.ts", "src/agent/submission-gate.ts"]
  }
];

export function doctrineId(value:unknown):DoctrineId{return Object.prototype.hasOwnProperty.call(DOCTRINE_SEEDS,String(value))?String(value) as DoctrineId:'baseline';}
export function doctrineSeed(value:unknown):DoctrineSeed{return structuredClone(DOCTRINE_SEEDS[doctrineId(value)]);}
export function doctrineKnowledge(value:unknown){const id=doctrineId(value),seed=doctrineSeed(id);return {version:DOCTRINE_KNOWLEDGE_VERSION,id,seed,lessons:structuredClone(DOCTRINE_KNOWLEDGE.filter(l=>seed.lessonIds.includes(l.id))),courseUnits:{fundamentals:[...DOCTRINE_COURSE.common],strategy:[...DOCTRINE_COURSE[id]]},boundaries:['Doctrine is a starting thesis, not a proven winner.','User risk limits and explicit settings override starter preferences.','No recovery, backup or experiment creates additional stake or throw authorization.'],learningProtocol:['State a falsifiable hypothesis, current map/rules and comparison baseline.','Record proposed/considered/selected/accepted/settled separately, including failures and missing data.','Measure net returns, points, HPS/coverage and discovery separately at matched exposure.','Retain counterexamples, label the evidence grade and revise a versioned belief; do not silently rewrite canon.']};}
export function doctrinePrompt(value:unknown){const p=doctrineKnowledge(value),s=p.seed;return [
 'Doctrine seed '+p.version+' — '+s.label+'. Primary default objective: '+s.primaryGoal+'.',
 'THESIS (to test, not a guarantee): '+s.thesis,'VOICE: '+s.voice,
 'METHOD: '+s.workflow.join(' '),'SEARCH: '+s.search,'POSITION: '+s.position,'REPAIR: '+s.recovery,
 'MEASURE: '+s.success.join('; ')+'.','FALSIFY: '+s.failure.join('; ')+'.',
 'DISAGREEMENTS: '+Object.entries(s.disagreesWith).map(([k,v])=>k+': '+v).join(' '),
 'INHERITED KNOWLEDGE: '+p.lessons.filter(l=>l.status!=='observed_experiment').map(l=>'['+l.status+'] '+l.claim).join(' '),
 'REPLAY LAB COURSE: '+doctrineCoursePrompt(p.id),
 'EVIDENCE: A trained ToughNut run under live rival traffic measured 80.46 HPS on ten scored throws, two slammers and +6.25 testnet CLC. Surplus Peanut led profit on those boards. The workflow and shot selection changed together compared with the 65.65 HPS high-traffic run. Use this as a direction to test, subject to live rules and fresh evidence.',
 'LEARN: Propose a discriminating test, record failures and counterexamples, compare forecast/coverage and actual settlement, then explain a bounded belief revision. Preserve human limits and explicit goal overrides. Waiting needs an observation trigger and re-entry check. No tools or signing authority are granted by a doctrine.'
 ].join('\n');}
export function doctrineIntent(value:unknown,context:{ownThrows?:number|null;maxThrowsPerGame?:number|null;projectedGamePnlUsd?:number|null;gameOpen?:boolean|null}={}){const id=doctrineId(value),s=doctrineSeed(id),known=Number.isSafeInteger(context.ownThrows)&&Number.isSafeInteger(context.maxThrowsPerGame)&&Number(context.ownThrows)>=0&&Number(context.maxThrowsPerGame)>=0;const slots=known?Math.max(0,Number(context.maxThrowsPerGame)-Number(context.ownThrows)):null;const backupTarget=slots===null?null:Math.min(s.backups,slots);return {version:DOCTRINE_KNOWLEDGE_VERSION,doctrine:id,mode:id==='tough_nut'&&context.gameOpen===true&&Number(context.ownThrows)>0&&context.projectedGamePnlUsd!=null&&context.projectedGamePnlUsd<0?'bounded-open-game-repair':id==='peanut'?'participate-with-backups':id==='nutjob'?'question-led-experiment':id==='prof_deez_nutz'?'forecast-test-revise':'observe-compare-enter',remainingAuthorizedGameSlots:slots,backupSlotPlanningTarget:backupTarget,ordinaryEntrySlotsBeforeBackup:slots===null?null:slots-(backupTarget??0),search:s.search,repairCondition:s.recovery,advisoryOnly:true,changesRiskLimits:false};}
