# Devlog — The Assayer's Scales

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
