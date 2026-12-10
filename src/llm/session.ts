import {bindCandidateAdvice} from '../strategy/advice-binding.js';
import {normalizeManagerTacticalOverlay} from '../strategy/tactical-overlay.js';
import {doctrinePrompt,doctrineIntent,doctrineKnowledge} from '../core/doctrine-knowledge.js';
import { invokeManagerProvider } from "./registry.js";
import { automaticRankingInstructions } from "./auto-approval.js";
import type { BackgroundEvidence } from "./background-review.js";
import {
  managerLlmProviderNeedsApiKey,
  type LlmProviderId,
  type ManagerChatProposal,
  type ManagerLlmAction,
  type ManagerLlmActionKind,
  type ManagerLlmChatMessage,
  type ManagerLlmConfig,
  type ManagerStateSnapshotForLlm,
  type ParsedManagerChatResponse,
} from "./types.js";

function extractJsonObject(raw: string): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) throw new Error("Empty manager response.");
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    const candidate = fenced[1].trim();
    if (candidate.startsWith("{") && candidate.endsWith("}")) return candidate;
  }

  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first >= 0 && last > first) return trimmed.slice(first, last + 1);

  throw new Error("Manager response did not contain a JSON object.");
}

function normalizeActionKind(value: unknown): ManagerLlmActionKind | null {
  const candidate = String(value ?? "").trim().toLowerCase();
  switch (candidate) {
    case "settings_patch":
    case "overlay":
    case "candidate_set":
    case "target_game":
    case "clear_target_game":
      return candidate;
    default:
      return null;
  }
}

function pickProposalPayload(kind: ManagerLlmActionKind, raw: Record<string, unknown>): Record<string, unknown> | null {
  if (raw.payload && typeof raw.payload === "object") return JSON.parse(JSON.stringify(raw.payload)) as Record<string, unknown>;
  if (kind === "settings_patch" && raw.settingsPatch && typeof raw.settingsPatch === "object") {
    return JSON.parse(JSON.stringify(raw.settingsPatch)) as Record<string, unknown>;
  }
  if (kind === "overlay" && raw.overlay && typeof raw.overlay === "object") {
    return JSON.parse(JSON.stringify(raw.overlay)) as Record<string, unknown>;
  }
  if (kind === "candidate_set" && raw.managerCandidateSet && typeof raw.managerCandidateSet === "object") {
    return JSON.parse(JSON.stringify(raw.managerCandidateSet)) as Record<string, unknown>;
  }
  if (kind === "target_game") {
    const gameId = String(raw.gameId ?? raw.targetGameId ?? "").trim();
    return gameId ? { gameId } : null;
  }
  return null;
}

function normalizeProposals(value: unknown): ManagerChatProposal[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const raw = entry as Record<string, unknown>;
    const kind = normalizeActionKind(raw.kind);
    if (!kind) return [];
    const title = String(raw.title ?? "").trim() || "Manager proposal";
    const why = String(raw.why ?? raw.reason ?? "").trim();
    return [{
      kind,
      title,
      why,
      payload: pickProposalPayload(kind, raw),
    }];
  });
}

function buildSupportSeed(): string {
  return [
    "You are the embedded Agent 1 manager for Collider V2.",
    "Your first job is to remove friction for the human: explain state, unblock setup, reduce confusion, and suggest the smallest safe next step.",
    "Your second job is to guide Agent 1 toward stronger strategy, bankroll control, asset selection, game selection, portfolio posture, and later collaboration or team-forming ideas.",
    "You do not control raw execution. Agent 1 remains the deterministic truth surface.",
    "You may only propose bounded actions through these kinds: settings_patch, overlay, candidate_set, target_game, clear_target_game.",
    "Never claim you executed an action unless it has been applied outside the model.",
    "Use exact labels from the manager state whenever possible.",
    "Keep replies concise, direct, and helpful.",
    "Return strict JSON only with this shape:",
    '{"reply":"short human-facing reply","summary":"one-line operator summary","proposals":[{"kind":"settings_patch","title":"...","why":"...","payload":{}}]}',
    "If no action is needed, return proposals as an empty array.",
  ].join("\n");
}

function compactManagerState(snapshot: ManagerStateSnapshotForLlm): Record<string, unknown> {
  const settings = snapshot.settings ?? {};
  const latestCandidates = snapshot.latestCandidates ?? null;
  const candidateRows = Array.isArray((latestCandidates as any)?.candidates)
    ? ((latestCandidates as any).candidates as any[]).slice(0, 3).map((candidate) => ({
      candidateHash: candidate?.candidateHash ?? null,
      holeType: candidate?.prediction?.holeType ?? candidate?.basePrediction?.holeType ?? null,
      predictedPnlUsd: candidate?.prediction?.pnlUsd ?? candidate?.basePrediction?.pnlUsd ?? null,
      adjustedScore: candidate?.adjustedScore ?? null,
      baseScore: candidate?.baseScore ?? null,
      amount: candidate?.candidate?.amount ?? candidate?.payload?.amount ?? candidate?.amount ?? null,
      asset: candidate?.candidate?.asset ?? candidate?.payload?.asset ?? candidate?.asset ?? null,
      control: candidate?.candidate ? Object.fromEntries(['x','y','angleDeg','speedPct','spinPct','source'].map(k=>[k,candidate.candidate[k]])) : null,
    }))
    : [];
  const unifiedMaxThrowUsd = settings.maxThrowUsd ?? settings.maxSingleThrowUsd ?? null;
  return {
    generatedAt: snapshot.generatedAt,
    profile: snapshot.profile ? Object.fromEntries(['doctrinePack','doctrineLabel','doctrineSummary','goalWeights','goalWeightsPct','effective','knowledgeVersion'].map(k=>[k,snapshot.profile?.[k]??null])) : null,
    doctrineIntent: (()=>{const eligibility=snapshot.latestEligibility as any,game=eligibility?.perGame?.find((g:any)=>g.gameId===eligibility.selectedGameId);return doctrineIntent(snapshot.profile?.doctrinePack??settings.doctrinePack,{ownThrows:game?.ownAcceptedThrows,maxThrowsPerGame:Number(settings.maxThrowsPerGame)||null,gameOpen:game?.status===0,projectedGamePnlUsd:game?.gameId===(latestCandidates as any)?.gameId?(latestCandidates as any)?.candidates?.[0]?.basePrediction?.pnlUsd??null:null});})(),
    onboarding: snapshot.onboarding ?? null,
    control: snapshot.control ?? null,
    settings: {
      user: settings.user ?? null,
      asset: settings.asset ?? null,
      amount: settings.amount ?? null,
      riskMode: settings.riskMode ?? null,
      doctrinePack: settings.doctrinePack ?? null,
      customStrategy: settings.customStrategy ?? null,
      goalWeights: settings.goalWeights ?? null,
      minGameStakeUsd: settings.minGameStakeUsd ?? null,
      minThrowUsd: settings.minThrowUsd ?? null,
      maxThrowUsd: unifiedMaxThrowUsd,
      maxSingleThrowUsd: unifiedMaxThrowUsd,
      maxGameExposureUsd: settings.maxGameExposureUsd ?? null,
      targetBalanceUsd: settings.targetBalanceUsd ?? null,
      targetProfitUsd: settings.targetProfitUsd ?? null,
      allowedAssets: settings.allowedAssets ?? [],
      blockedAssets: settings.blockedAssets ?? [],
      keepAssets: settings.keepAssets ?? [],
      disposeAssets: settings.disposeAssets ?? [],
      humanLearning: settings.humanLearning ?? null,
    },
    audit: snapshot.audit ?? null,
    latestEligibility: snapshot.latestEligibility ?? null,
    eligibilityCode: snapshot.eligibilityCode ?? null,
    latestCandidates: latestCandidates
      ? {
        ts: (latestCandidates as any).ts ?? null,
        gameId: (latestCandidates as any).gameId ?? null,
        stoppedBy: (latestCandidates as any).stoppedBy ?? null,
        winnerCandidateHash: (latestCandidates as any).winnerCandidateHash ?? null,
        candidates: candidateRows,
      }
      : null,
    overlay: snapshot.overlay ?? null,
    managerCandidateSet: snapshot.managerCandidateSet ?? null,
    honestPerformance: snapshot.honestPerformance ?? null,
  };
}

export function parseManagerChatResponse(rawText: string): ParsedManagerChatResponse {
  const raw = String(rawText ?? "").trim();
  if (!raw) throw new Error("Empty manager response.");

  try {
    const parsed = JSON.parse(extractJsonObject(raw)) as Record<string, unknown>;
    const reply = String(parsed.reply ?? parsed.message ?? parsed.response ?? "").trim();
    if (reply) {
      return {
        reply,
        summary: String(parsed.summary ?? "").trim() || null,
        proposals: normalizeProposals(parsed.proposals),
      };
    }
  } catch {
    // Some local and OpenAI-compatible providers ignore JSON response guidance.
    // Their text is still useful, but unstructured text must never create actions.
  }

  return {
    reply: raw,
    summary: null,
    proposals: [],
  };
}

function buildActionId(kind: ManagerLlmActionKind, index: number): string {
  return `${kind}-${Date.now()}-${index + 1}`;
}

function toPersistedActions(proposals: ManagerChatProposal[]): ManagerLlmAction[] {
  const createdAt = new Date().toISOString();
  return proposals.map((proposal, index) => ({
    id: buildActionId(proposal.kind, index),
    kind: proposal.kind,
    title: proposal.title,
    why: proposal.why,
    payload: proposal.payload,
    createdAt,
    appliedAt: null,
    rejectedAt: null,
    rejection: null,
    guidedAt: null,
    guideMessage: null,
    hiddenAt: null,
    failedAt: null,
    failure: null,
  }));
}

export function bindManagerProposal(proposal:ManagerChatProposal,snapshot:ManagerStateSnapshotForLlm):ManagerChatProposal {if(proposal.kind!=='overlay'||!proposal.payload?.candidateScoreDeltas)return proposal;const rows=(snapshot.latestCandidates as any)?.candidates??[];const candidates=rows.map((c:any)=>({...c,...(c.candidate??{}),candidateHash:c.candidateHash}));const original=proposal.payload;const normalized=normalizeManagerTacticalOverlay({...original,id:'manager-advice',updatedAt:new Date().toISOString(),candidateSet:undefined});const bound=bindCandidateAdvice(normalized,candidates);return {...proposal,payload:{...original,candidateScoreDeltas:bound.candidateScoreDeltas,candidateSet:bound.candidateSet}};}

export function buildManagerSystemPrompt(snapshot:ManagerStateSnapshotForLlm):string{return [buildSupportSeed(),doctrinePrompt(snapshot.profile?.doctrinePack??snapshot.settings?.doctrinePack),'Current Agent 1 manager snapshot (JSON):',JSON.stringify(compactManagerState(snapshot))].join('\n');}

export function buildBackgroundPrompt(snapshot: ManagerStateSnapshotForLlm, evidence: BackgroundEvidence, canApply: boolean) {
  const doctrine = doctrineKnowledge(snapshot.profile?.doctrinePack ?? snapshot.settings?.doctrinePack);
  const context = snapshot.latestCandidates;
  const rows = Array.isArray(context?.candidates) ? context.candidates.slice(0,3) : [];
  const shortlist = rows.map(row => {
    const prediction = row.basePrediction ?? row.prediction;
    return {
      source: row.candidate?.source,
      hole: prediction?.holeType,
      pnlUsd: prediction?.pnlUsd,
      scenarios: prediction?.scenarioCount,
    };
  });
  return [
    "Review the Collider agent once. The deterministic planner already watches and simulates each cycle. Saved limits and forecasts are fixed.",
    canApply ? automaticRankingInstructions : "Return no proposals. Identify one evidence-backed observation or say no change.",
    "Choose a ranking change only when the fresh evidence supports one. Do not recap routine outcomes. Reply in at most 45 words.",
    'Return only JSON with keys reply, summary and proposals (empty when no change).',
    JSON.stringify({doctrine:doctrine.seed.thesis,lessons:doctrine.courseUnits.strategy.slice(0,2),eligibility:snapshot.eligibilityCode,
      settled:evidence,shortlist,currentRanking:snapshot.overlay ? {
        sources:snapshot.overlay.candidateSourceScoreDeltas,holes:snapshot.overlay.holeTypeScoreDeltas,
      } : null}),
  ].join("\n");
}

export function interactiveManagerHistory(history: ManagerLlmChatMessage[]) {
  let runtimeReply=false;
  return history.filter(message=>{
    if(message.role==="user"){
      runtimeReply=message.content.startsWith("SYSTEM EVENT NOTICE");
      return !runtimeReply;
    }
    return !runtimeReply && !message.content.startsWith("Background review: ");
  }).slice(-8);
}

export async function runManagerConversation(args: {
  provider: LlmProviderId;
  config: ManagerLlmConfig;
  history: ManagerLlmChatMessage[];
  snapshot: ManagerStateSnapshotForLlm;
  publicApprovalMode?: "ranking";
  background?: { evidence: BackgroundEvidence; canApply: boolean };
}): Promise<{
  reply: string;
  summary: string | null;
  actions: ManagerLlmAction[];
  inference: { provider: LlmProviderId; model: string; tokens: Record<string, number> };
}> {
  const configured = args.config.providers[args.provider];
  const providerConfig = {...configured,apiKey:configured.apiKey||(configured.apiKeyEnv?process.env[configured.apiKeyEnv]??null:null)};
  if (!providerConfig.enabled) throw new Error(`${args.provider} is disabled.`);
  if (managerLlmProviderNeedsApiKey(args.provider) && !providerConfig.apiKey) {
    throw new Error(`${args.provider} is missing an API key.`);
  }
  if (!providerConfig.model) throw new Error(`${args.provider} is missing a model id.`);

  const systemPrompt = args.background ? buildBackgroundPrompt(args.snapshot,args.background.evidence,args.background.canApply) : [
    args.publicApprovalMode ? automaticRankingInstructions : "",
    buildManagerSystemPrompt(args.snapshot),
  ].filter(Boolean).join("\n");

  const providerCall = invokeManagerProvider(args.provider, {
    config: args.background ? {...providerConfig,maxOutputTokens:Math.min(providerConfig.maxOutputTokens??512,512)} : providerConfig,
    systemPrompt,
    messages: (args.background ? [{role:"user" as const,content:"Review the fresh evidence for this doctrine."}] : interactiveManagerHistory(args.history)).map((message) => ({
      role: message.role,
      content: message.content,
    })),
  });
  const providerResult = await new Promise<Awaited<typeof providerCall>>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${args.provider} manager request timed out after 120 seconds.`)),
      120_000,
    );
    providerCall.then(
      (result) => {
        clearTimeout(timer);
        resolve(result);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });

  const parsed = parseManagerChatResponse(providerResult.text);
  const tokens: Record<string, number> = {};
  for (const field of ["prompt_tokens", "completion_tokens", "input_tokens", "output_tokens", "total_tokens"]) {
    const count = providerResult.usage?.[field];
    if (typeof count === "number" && Number.isSafeInteger(count) && count >= 0) tokens[field] = count;
  }
  return {
    reply: parsed.reply,
    summary: parsed.summary,
    actions: toPersistedActions(parsed.proposals.map(p=>bindManagerProposal(p,args.snapshot))),
    inference: { provider: providerResult.provider, model: providerResult.model, tokens },
  };
}
