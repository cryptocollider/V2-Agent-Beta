// Keep these unit titles aligned with the public Replay Lab reading order.
export const DOCTRINE_COURSE = {
  common: [
    "First throw: choose an eligible board and affordable asset, simulate entry position, angle, speed and spin, then commit the forecast and watch the accepted throw settle.",
    "Read settlement: distinguish WIN, draws and loss holes. Measure received value minus all stake, ROI, points per throw and HPS separately. More points or a fast win do not establish board profit.",
    "Measure flight time from entry to exit. The live map defines a slammer; a near-slammer is still evidence. Inspect the actual replay before reusing a historical opening or winning line.",
    "Grade evidence: canonical settled results, matched replay counterfactuals and untested hypotheses are different. Re-simulate with newly accepted public entries. Treat rival intent as unknown.",
  ],
  tough_nut: [
    "Search every available WIN hole when the budget permits, including alternative lanes. Screen candidate lines from all players' actual slammers and openers. Prefer high entry speed and the shortest robust path, while ranking near-slammers continuously.",
    "On Classic, compare a direct opening with a light two-guard rebound. On Moving Classic, test a light rebound off moving blocks first. Check clearances over successive flipper phases; account for stake-dependent guard weight and blackhole displacement when present.",
    "Before paying for a dedicated opener, jointly simulate it and at least two affordable follow-ups on the same board. Recheck before signing as rival entries arrive. Take the first qualified finish, keep looking across WIN holes and phase recurrences, and stop if the sequence no longer improves whole-board net return.",
    "On a late loss-hole attempt, compare the exact payout with and without the action and preserve previously predicted winners under rival replies. Treat the approach as experimental; 1,031 historical controls yielded no qualified submission.",
  ],
  peanut: [
    "Spread small entries across eligible boards and reserve an affordable follow-up. More entries can improve the chance of at least one win; track points per throw, net return and ROI after removing the best board.",
    "React only after an opening is publicly accepted. Compare edge-hole preference with ordinary lanes at the same stake and map; increase exposure only when current simulation and budget justify it.",
  ],
  nutjob: [
    "Change one variable in a matched experiment. Test fast lateral sweeps against the ordinary shot and reject a disruption that helps rivals at your expense.",
    "Call the finish hole and frames alive before trying a long-flight discovery. Use the near contact first unless the longer runway produces a better result after rival replies; repeat on a fresh board.",
  ],
  prof_deez_nutz: [
    "Copy a reproducible public opening only after state-specific simulation. Test a counter on several boards and keep a map-history-only reference; a 16.6% simulator blend is an experimental comparison, not a universal weight.",
    "Separate outcome, return and timing error. Compare settled HPS and ROI by map, control the effect of stake and coverage, and promote a lesson only when it survives fresh boards.",
  ],
  baseline: ["Use the same eligibility, map and budget for a comparison. Record why a specific control won the ranking and what future result would change the decision."],
} as const;

export function doctrineCoursePrompt(doctrine: keyof Omit<typeof DOCTRINE_COURSE, "common">): string {
  return [...DOCTRINE_COURSE.common, ...DOCTRINE_COURSE[doctrine]].join("\n");
}
