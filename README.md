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

## Commissions (v0.3.0)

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

The full book of twelve is entered. Three rules still wait sealed
in the ledger, their instruments already on show: the touchstone
for false weights (from IV), the merchant's purse and fee slate
for patience (from V), and the dressed, notched counterpoise
rider (from VI). Clicking one names its seal; none of them bites
yet — the benches of VII–XII are laid in anticipation of them.

![Commission I on the bench](docs/screenshots/commission1.png)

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
commission from II onward (each time stranding a remainder no
bench weight can fill), random subsets balance at most 3.3% of
the time, and rank A and B settlements exist on every commission.

## License

MIT — see [LICENSE](LICENSE).
