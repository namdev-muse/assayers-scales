# The Assayer's Scales

A 3D Venetian assay-office balance puzzle, built with Three.js.
A merchant lays his ingot on the right pan of the great balance,
its weight stamped for all to read. Lay brass weights on the left
pan until the beam hangs true — exact balance, in as few weights
as you can — then assay and seal the commission before your
assays run out.

**Play:** https://namdev-muse.github.io/assayers-scales/

![The commission book over the assay office](docs/screenshots/menu.png)

## How to play

- **Click a bench weight** to lay it on the left pan; click it
  again to take it back. Or move the bench cursor with the
  **arrow keys** and press **Space** to place / remove.
- The beam tilts with the difference between the pans; the ledger
  card shows the left-pan total against the ingot's stamp.
- Press **Enter** (or click the wax seal on the bench, or the
  *Assay & seal* button) to assay. Exact balance settles the
  commission; a miss is named by its exact amount — too light or
  too heavy — and spends one of your **3 assays**. Spend them all
  and the merchant withdraws his ingot.
- **Par** is the fewest weights that can balance the ingot: rank
  **S** at par, **A** at par+1, **B** at par+2 (the pan holds at
  most par+2 weights). Beware the heaviest weights — greedy
  largest-first strands a remainder nothing on the bench can fill.
- **Shift+R twice** begins the commission anew, **M** toggles
  sound, **Esc** returns to the commission book.

### The three rules (from Commission VII)

- **False weights (VII, then X–XII):** some bench weights weigh
  one less than their stamp — the ledger tells you how many lie
  on the bench, never which. Press **T** (or click the
  touchstone) to test the cursor weight: the verdict ring marks
  it burgundy for false, teal for true, and the test costs one
  attempt. Or deduce: a stamped-exact pan that assays light by
  1 carries exactly one false weight.
- **Merchant patience (VIII, then X–XII):** every miss raises
  the assay fee by 2 ducats against the purse, a third miss
  sends the merchant away with his ingot even if attempts
  remain, and an exact balance on your very first attempt earns
  a 5-ducat tip. Patience commissions carry four attempts.
- **The counterpoise (IX, then X–XII):** press **C** to take
  hold of the rider on the beam, then **←** / **→** slide it
  −2 to +2 notches (or **Q** / **E**, or the Rider buttons). A
  positive notch counts toward the left pan, so the rider can
  cover a false weight's missing one — or strand another line.

## Commissions (v0.5.0)

| # | Commission | Stamp | Par |
|---|------------|-------|-----|
| I | The Widow's Dowry Ingot | 38 | 3 |
| II | A Factor's First Casting | 40 | 3 |
| III | The Arsenal Payroll Bar | 54 | 4 |
| IV | A Murano Glassmaster's Fee | 46 | 3 |
| V | The Spice Merchant's Strongbox Bar | 61 | 4 |
| VI | The Doge's Mint Trial Ingot | 86 | 5 |
| VII | The Gilders' Guild Trial | 66 | 4 |
| VIII | A Levant Captain's Prize Bar | 73 | 4 |
| IX | The Arsenal Crane Master's Ingot | 93 | 5 |
| X | The Patriarch's Altar Ingot | 95 | 5 |
| XI | The Moneychanger's Sealed Bar | 103 | 5 |
| XII | The Doge's Coronation Ingot | 128 | 5 |

The full book of twelve is entered, and the three rules are
awake: false weights taught at VII, patience at VIII, the
counterpoise at IX, all three combined on X–XII. The benches of
VII–XII are re-laid under the binding rules and re-certified —
every par line uses the awake systems, locking the rider raises
par by a weight, and the stamps-trusting line misses by its
false count (the bot harness proves each ablation).

![Commission XII, the coronation bench](docs/screenshots/commission12-pan.png)

The office at v0.5.0: every gold frame on the panelled teal wall
carries its own art — lagoon chart, table of weights, the Doge's
portrait, the ducat — over a parquet floor and burgundy rug, with
guild banners, a graduated arc for the beam needle, hallmarked
ingot, grooved brass weights, a floating cursor lozenge that never
hides behind a great weight, and a gold-dust burst when the seal
comes down on exact balance.

## Development

Static files, no build step. Three.js 0.160.0 loads from the
unpkg import map in `index.html`. The simulation (`physics.js`)
is pure — no DOM, no randomness — so every commission is
certified headlessly:

```sh
npm test              # smoke + bot + tail-check
npm run render-check  # headless Chromium playthrough + screenshots
npm run serve         # http://localhost:8999
```

The bot harness proves the solver settles each commission at par
in one assay, the greedy largest-first assayer fails every
commission from II onward, random subsets balance at most 3.3%
of the time, rank A and B settlements exist on every commission,
and each depth system is load-bearing by ablation (see above).

## License

MIT — see [LICENSE](LICENSE).
