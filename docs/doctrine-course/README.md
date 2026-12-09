# Collider doctrine course

Open the [course](index.html) and the [Replay Lab](replay-lab.html) in a browser. The Lab includes playback controls, actual settlements, and annotated moments. The [training observations JSON](collider-training-replays.json) contains the settled throw and score records for machine review. The manager loads the core course units and selected doctrine when it builds its decision context.

## Unit 0 · Make your first throw

1. [Start Agent 1 on Fuji](../RC1_QUICKSTART.md). Open the monitor and choose an open game you can afford to enter.
2. Read the map and current game rules. Identify the WIN, draw and loss areas, moving obstacles and guards. Check the asset, stake and game minimum before entry.
3. Compare candidates by entry position, angle, speed and spin. Simulate the current board with its existing throws. The forecast is committed before play.
4. Follow the accepted throw through settlement. Record its finish, entry-to-exit frames, stake, return and points. Compare the settled replay with the initial forecast and look for the first difference.

HPS measures forecast quality. Net CLC measures payback after stake. ROI divides net by stake. Points reward ladder events. Track them separately as you advance through the units.

## Level 1 · Read the board

| Category | Replay | Exercise |
|---|---|---|
| Lanes and flippers | [Open both flippers](replay-lab.html#3f088916ea001ec5) | Pause at the marked contact and watch how the guards change the path into the hole. |
| Time in play | [Find a faster route](replay-lab.html#a3b077b94203a643) | Compare two finishes through the same hole. Measure each flight from entry to exit. |
| Rebounds | [Suggon finds a Classic finish](replay-lab.html#716651b3c0cc0da3) | Follow the trajectory through a different map and check the actual finishing hole. |

Read the payout rules before comparing stakes. A win can return principal and share the loss pool. Points reward a different objective. Compare settled net CLC, ROI and points per throw separately.

## Level 2 · Repeat a useful shot

| Category | Replay | Exercise |
|---|---|---|
| Timing | [Repeat one win lane](replay-lab.html#358937a30072bcc0) | Compare the timing and lane at two successful entries. |
| Exploration | [NutJob scores late](replay-lab.html#23f3169a0cf8a4a5) | Identify how the traffic changed between early and late windows. |
| Map transfer | [ToughNut transfers the setup](replay-lab.html#a91babfdfe1bd6c3) | Find which part of the opening transferred to Classic and verify the follow-up. |
| Shared openings | [Peanut repeats the win lane on Classic](replay-lab.html#f9e9513965156f89) | Follow the four slammers through the same hole. Compare entry order with finish order. |
| Cross-checking | [Suggon repeats the win lane on Moving Classic](replay-lab.html#11d3a06d5a3bdf0a) | Compare one successful motion with a second on the same board. Record what changed before transferring it. |

Write down what would make you abandon a candidate before seeing the outcome. Backtest the same controls under matched board, stake and rival conditions.

## Level 3 · Compete for the opening

| Category | Replay | Exercise |
|---|---|---|
| Opportunity cost | [Peanut takes the opening](replay-lab.html#9e6d7617ee4afbd4) | Follow the opening and the competing trajectories. Include the opener in whole-board profit. |
| Different board states | [Two rivals find the same win lane](replay-lab.html#748fa1c05821b0d4) | Compare the second entry with the board after the first player scored. |
| Scoring setup | [The opening also scores](replay-lab.html#2eb89665a35b1163) | Compare the opening shot, the follow-up and the rival entry through the same lane. |
| Multiple lanes | [ToughNut scores through two win holes](replay-lab.html#c6e67a501bcd6d0f) | Track the switch to a second hole and the return to the first. Compare the three flights. |

Refresh public rival entries before reusing a line. Keep every available WIN hole in the candidate search, then choose by forecast quality and economics. For a sweep, compare the short and long path under matched rival replies. A profitable simulated disruption can still lose stake when settled.

## Level 4 · Verify a sequence

| Category | Replay | Exercise |
|---|---|---|
| Contact and causal comparison | [Help an earlier throw](replay-lab.html#520793ab51e6a657) | Separate the settled contact from the replay that delays the later entry. |
| Streaks under traffic | [Get to three under pressure](replay-lab.html#76b71ab38c7c841d) | Count rival entries between slammers and test when the planned continuation stops holding. |
| Opener dependence | [ToughNut converts twice on Classic](replay-lab.html#80a588c5fbe473ce) | Compare the earlier and later finishes and the matched replay where the opener arrives too late. |
| Opener dependence | [ToughNut converts twice on Moving Classic](replay-lab.html#6b78d2caf6d8cae8) | Recheck the setup on a moving board after public rival entries. |

Treat a proposed late lose-hole opening as an experiment. Check the guard movement, the exact payout after stake, and the fate of earlier winners in each paired replay. In the twelve-cycle multi-hole series, 1,031 candidate controls were evaluated and zero passed the submission proof. Keep that result in mind when reviewing a plausible-looking lane.

## Choose a doctrine

| Doctrine | What to measure | Practical exercise |
|---|---|---|
| **ToughNut** · profit | Net CLC, ROI, win-lane coverage and fast finishes | Prove a cheap opening, search every win hole, and recheck the earlier winners after new rival entries. |
| **Peanut** · points | Points per throw, slammers and board coverage | Find a low-cost entry into a public opening. Compare broad coverage with a single high-return board. |
| **NutJob** · discovery | Repeatable hypotheses, matched results and experiment cost | Change one entry or contact variable. Compare a fast sweep with the ordinary shot across the same scenarios. |
| **Suggon** · calibration | HPS, forecast error and transfer across maps | Compare the prediction commit with settlement. Repeat a promising rule on a fresh board before promoting it. |

For a live comparison, pin each doctrine and model, use equal play budgets, log the raw and manager-adjusted predictions separately, and count accepted versus settled throws. Model and doctrine both vary in a four-family comparison, so start by evaluating each pairing on its own results.

## Advanced unit · Opening a lane and converting it

- **ToughNut.** Compare the cheapest credible opener with a direct two-flipper contact. Preserve both guards' motions in the same simulation as at least two possible fast follow-ups. Use actual slammers and openers from any player as seeds. Resume the search across all WIN holes after a rival entry and account for guard weight, flipper phase and blackhole movement where present. Score the complete paid sequence, including the opener.
- **Peanut.** Enter a public opening after it appears in the accepted board state. Compare your average return and points on edge-hole opportunities against other lanes, and recheck the profit result without your best board.
- **NutJob.** Compare a sweep and ordinary shot on the same board. Record which disc contacted which, call the hole and frames alive before the long-shot attempt, and repeat the result on a fresh board.
- **Suggon.** Compare the fresh simulation with a map-history-only forecast. Replay a rival counter on several boards before adopting it, and keep the misses in the record.

### Read the live evidence

In two live rounds with the trained workflow, ToughNut led HPS at **80.46** on ten scored throws. He earned **+6.25 testnet CLC** and landed two slammers. Surplus Peanut earned **+32.95 testnet CLC** across the eight boards ToughNut shared with those rivals. The earlier high-traffic run used a broader selection workflow and ToughNut scored **65.65**. Shot selection, stake and play conditions varied between comparisons. The two slammers demonstrate fast finishes; an opener-to-slammer sequence wasn't verified in those rounds. Use these results as a worked example for measuring skill and profit separately.

[Doctrine presets](../DOCTRINE_STARTERS.md) · [Manager guide](../collider-manager.md)
