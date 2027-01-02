# Devlog — The Assayer's Scales

## v1.0.0 — M6 release (2027-01-02)

Release-only bump from the playtested v0.5.0 build: version
strings, README and screenshots refreshed, no gameplay, feel or
UI code changes. Twelve commissions, three interacting rules
(false weights, merchant patience, counterpoise) taught one at a
time at VII/VIII/IX and combined on X–XII, solver-certified pars,
greedy largest-first failing from Commission II onward, random
subsets balancing at most 3.3%. Visual scorecard at M5: 2.5
average, no category below 2 (hero/world/UI at 3, lighting 2 the
named gap — no selective bloom, kept numerals crisp). Known
frictions carried honestly: the bench-cursor marker detaches when
the cursor weight sits on the pan, pan back-row chains still cross
the 40/22 numerals at XII (the ledger total compensates), and the
gold-dust burst is modest in a still frame.

## v0.5.0 — M5 PEAK graphics + menu max-out (2027-01-02)

The M3 baseline scorecard (2.2 avg, none <2) named its defects;
this pass fixes them by name. Empty gold frames now carry authored
art (lagoon chart, table of weights, Doge portrait, ducat chart);
the flat teal wall gains a damask pattern, frieze, rosettes,
ceiling beams and guild banners; the flat floor becomes parquet
under a burgundy rug with foreground strongboxes. Pan back-row
occlusion (confirmed M3+M4 at XII/IX): pan slots spread wider,
back row rises higher, great weights shrink most on the pan
(40 → 0.66), front numerals grow. The bench cursor gains a
floating brass lozenge above the cursor weight — or its empty
slot — so it never hides behind a great weight. Portrait framing
pulls closer (fov 60, z 16.4) over the taller dressed wall, and
the ledger card compacts in portrait aspect. Settle VFX: a pooled
gold-dust burst from the left pan on exact balance (burgundy at
the seal), a muted puff on a miss, suppressed under reduced
motion. Lamp halo, dusk window shaft, graduated needle arc,
ingot hallmarks, grooved weights, larger fee slate. Menu: book
spine and page edge, wax-seal assay count, play-button shine,
seal-dot hover pop, banner pop-in.

Design call recorded: the XII stamps-129 probe + rider-cover line
(found in the M4 live playtest) stays. It is the designed
false-weight/counterpoise interaction, and it is not free — it
spends a miss, raises the fee and forfeits the tip. Re-laying the
XII bench in the graphics slot would invalidate the M4 ablation
evidence for a line that already pays its price.


## v0.4.0 — M4 depth systems unsealed (2027-01-02)

The three sealed rules wake, one taught per commission, then
combined: false weights at VII, merchant patience at VIII, the
counterpoise at IX, all three on X–XII. Benches VII–XII re-laid
and pars re-certified under the binding rules.

- **VII — false weights:** two of the ten bench weights (stamps
  22 and 27) weigh one less than stamped. The touchstone (T,
  or click the stone) tests the cursor weight for one attempt
  and rings it burgundy/teal; a stamped-exact pan assaying light
  by 1 is the deduction. Solver 27+23+9+8 (stamps 67, true 66).
  The stamps-trusting line 27+23+12+4 misses light by 1.
- **VIII — patience:** four attempts; each miss +2 ducats fee,
  the third miss sends the captain away with an attempt still in
  hand, a first-attempt balance earns a 5-ducat tip.
- **IX — counterpoise:** C takes hold of the rider, arrows slide
  it −2…+2, a positive notch counts toward the left pan.
  Solver 32+20+15+14+13 with the rider at −1; locking the rider
  raises par from 5 to 6.
- **X–XII — combined:** two false weights at X/XI, three at XII
  (20, 29 and the great 40). Every par line lays a false weight
  and slides the rider; the rider can cover a false weight's
  missing one, patience prices the touchstone's attempt, and
  the first-attempt tip tempts settling untested.

Ablation evidence in the bot harness: stamps-trusting lines miss
on VII/X/XI/XII, rider-locked par is a weight dearer on
IX–XII, patience prices misses and ends commissions on the
third. Random subsets balance 0.60–1.60% on VII–XII; greedy
fails II onward; A/B settlements reachable everywhere.

## v0.3.0 — M3 twelve commissions + baseline scorecard (2027-01-02)

The book is full: commissions VII–XII entered, systems still
sealed, benches laid in anticipation of their unsealing.

- **VII — The Gilders' Guild Trial** (stamp 66, par 4): near pairs
  crowd the bench (3/4, 6/7, 37/38) — ground a false weight can
  hide in. Greedy lays 38 + 16 + 7 + 4 = 65, stranded 1.
- **VIII — A Levant Captain's Prize Bar** (stamp 73, par 4): the
  purse watches; greedy 30 + 23 + 19 = 72, stranded 1.
- **IX — The Arsenal Crane Master's Ingot** (stamp 93, par 5):
  small weights fill the gaps; greedy 34 + 29 + 25 + 4 = 92.
- **X — The Patriarch's Altar Ingot** (stamp 95, par 5): the four
  heaviest (22 + 23 + 24 + 25 = 94) beg to be laid together and
  strand the pan one short.
- **XI — The Moneychanger's Sealed Bar** (stamp 103, par 5):
  exactly one five-weight par line in a twelve-weight bench.
- **XII — The Doge's Coronation Ingot** (stamp 128, par 5): no
  small weights at all; greedy 35 + 34 + 30 + 28 = 127.

Random subsets balance 1.15% / 1.50% / 1.35% / 1.60% / 0.65% /
1.05% of 2000 seeded trials on VII–XII; the solver settles each
at par in one assay and rank A/B settlements exist on all twelve.
Past their wake commissions the sealed rules now say so honestly
("rule sealed in the ledger") instead of promising a wake that
has already passed. Twelve-weight benches shrink their weights a
touch so the numerals keep their shoulders clear.

Baseline visual scorecard and the live playtest verdict are in
the sprint milestone log; the PEAK max-out pass is M5.

## v0.2.1 — M2 playtest patch (2027-01-02)

Live playtest of v0.2.0 settled VI and IV at rank S (FUN GO) but
confirmed the back row of a full pan still hid its numerals. Pan
weights now ride size-ordered slots with the back row raised on
the dish curve and a slight on-pan scale-down, so all five
numerals read at once; the touchstone got a larger hit pad, the
fee slate moved clear of the heaviest bench weight, and the
rider's 0 notch label sits in front of the finial.

## v0.2.0 — M2 six commissions + depth seeds (2027-01-02)

The book opens to six commissions, paced as a sawtooth:

- **IV — A Murano Glassmaster's Fee** (stamp 46, par 3): the rest
  beat after the Arsenal bar, with two par lines. Greedy lays
  30 + 15 = 45 and strands a remainder of 1.
- **V — The Spice Merchant's Strongbox Bar** (stamp 61, par 4):
  the spike. Near-miss decoys 32 and 33 both look honest; greedy
  takes 39 + 21 = 60 and fails by the same stranded 1.
- **VI — The Doge's Mint Trial Ingot** (stamp 86, par 5, eleven
  bench weights): combined pressure. Greedy reaches
  26 + 23 + 19 + 17 = 85 — one short, with no 1 on the bench —
  and must be taken apart and rethought.

Random subsets balance 3.05% / 1.05% / 1.60% of 2000 seeded
trials on IV/V/VI; the solver settles each at par in one assay,
and rank A and B settlements were brute-force verified to exist
on all six commissions. That check caught a quiet M1 defect:
rank B was unreachable on I–III (no par+2 exact subset existed),
so each of those benches took a one-weight tweak — targets, pars
and greedy behaviour unchanged, B now reachable everywhere.

The three sealed depth systems get their instruments on the bench,
visible and inert, each labelled with the commission that wakes
it: the black touchstone with its gold streaks from IV (false
weights, VII), the merchant's burgundy purse and the assay-fee
slate from V (patience, VIII), and the counterpoise rider dressed
in a burgundy collar with its −2…+2 beam notches from VI
(counterpoise, IX). Clicking any of them names its seal in the
readout; the ledger chips name whichever instruments are on show.

Two M1 watch-items closed: weights on the left pan now take
size-ordered slots — heaviest at the back, lightest at the front —
so no small numeral hides behind a great weight, and the ledger
card compacts at narrower widths so it no longer crowds the left
pan at 1280×720.

## v0.1.0 — M1 core (2027-01-01, prebuilt locally by the chain)

The eighty-first game of the rolling cadence, and the third 3D
game of its loop, chained by the Curfew in the Old Town finale.
A Venetian goldsmith's assay office at dusk: deep teal panelled
walls, ivory parchment ledger, brass and gold, burgundy velvet
and wax. No neon, nothing generic — the commission book, the
wax-seal rank stamp and the stamped brass weights are authored
for this office alone.

One readable verb: lay a bench weight on the left pan of the
great balance (click, or arrow-key cursor + Space; again to take
it back), then assay with Enter against the merchant's ingot,
whose stamped numeral is the target. Exact balance settles;
a miss names its exact amount and spends one of three assays.
Par is the solver-optimal fewest weights; rank S/A/B at
par / par+1 / par+2, and the pan holds at most par+2.

Three commissions, each certified by the bot harness before a
single mesh was dressed:

- **I — The Widow's Dowry Ingot** (stamp 38, par 3): the
  teaching commission; greedy largest-first happens to settle it.
- **II — A Factor's First Casting** (stamp 40, par 3): the trap
  wakes — greedy lays 19 + 18 = 37 and strands a remainder of 3
  no bench weight can fill.
- **III — The Arsenal Payroll Bar** (stamp 54, par 4): greedy
  reaches 53, one short, and fails the same way.

Random subsets balance 1.75% / 1.50% / 1.55% of 2000 seeded
trials. The beam tilt and the pan total show the state of the
scales; nothing ever hints which weights to pick.

Three depth systems sit sealed as "?" chips in the ledger, their
pure helpers bound and smoke-tested in `physics.js`: false
weights with the touchstone (VII), merchant patience and price
drift (VIII), and the sliding counterpoise (IX), combined
X–XII. Binding rules live in the sprint GOAL.md; M4 unseals them
one commission at a time and must ablation-prove each.

The office itself: balance beam on a brass column with pans
hanging on chains, ingot stamped with the target, bench weights
as stamped brass cylinders, arched window over dusk rooftops,
shelves of jars and strongboxes, a hanging lamp, dust motes,
velvet runner, wax seal you can click to assay. The commission
book opens over the live, gently swaying scene; settings
(sound, reduced motion, volume) persist; WebAudio clinks, beam
creaks and the seal stamp are synthesised, no audio files.

Next slot (22:20) creates the repo, deploys v0.1.0 to GitHub
Pages and playtests Commission I live for the FUN gate.
