export type SmallBigRatioPolicy = {
  smallCount: number;
  bigCount: number;
  bigThresholdUsd: number;
};

export type RiskMode = "defensive" | "balanced" | "aggressive";

export function parseThrowLimit(value:unknown, name:string):number {
  const count=typeof value==="string"&&/^\d+$/.test(value)?Number(value):value;
  if(typeof count!=="number"||!Number.isSafeInteger(count)||count<0)throw Error(`${name} must be a nonnegative whole number (0 for unlimited)`);
  return count;
}

export function effectiveThrowLimit(count?:number):number {
  return count===0||count==null ? Infinity : count;
}

export type AgentPolicy = {
  enabled: boolean;

  minGameStakeUsd?: number;
  maxSingleThrowUsd?: number;
  maxGameExposureUsd?: number;
  minThrowUsd?: number;
  maxThrowUsd?: number;
  maxSingleThrowBase?: string;

  smallBigRatio?: SmallBigRatioPolicy;
  avoidAllIn?: boolean;
  riskMode?: RiskMode;

  customStrategy?: string;
  copySlammerWhenSameHoleType?: boolean;
  learnFromManualThrows?: boolean;
  learnOwnManualThrows?: boolean;
  humanLearningAddresses?: string[];
  humanLearningMaxSeeds?: number;

  allowedAssets?: string[];
  mapPriorities?: Record<string, number>;
  blockedAssets?: string[];
  keepAssets?: string[];
  disposeAssets?: string[];

  maxThrowsPerGame?: number;
  maxThrowsPerSession?: number;
  minMillisBetweenLiveThrows?: number;
  reserveBalanceBase?: string;
  targetBalanceUsd?: number;
  targetProfitUsd?: number;

  notes?: string[];
};

export const DEFAULT_POLICY = {
  enabled: true,
  avoidAllIn: true,
  maxThrowsPerGame: 0,
  maxThrowsPerSession: 0,
  minMillisBetweenLiveThrows: 20000,
  maxSingleThrowBase: "0",
  notes: [],
} satisfies AgentPolicy;
