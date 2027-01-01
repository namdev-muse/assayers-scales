// The Assayer's Scales v0.3.0 — pure simulation.
// No DOM, no rendering, no randomness: the commissions, the
// balance arithmetic, ranks and the exact subset solver live here
// so the smoke and bot harnesses can certify every commission
// headlessly.
//
// One readable verb: PLACE a bench weight on the left pan (click
// it, or move the bench cursor and press Space; click / Space
// again to take it back). Press Enter, or click the wax seal, to
// ASSAY: the pan total is weighed against the merchant's ingot on
// the right pan, whose stamped numeral is the target. Exact
// balance settles the commission; a miss is named by its exact
// amount (too light / too heavy) and spends one assay from the
// budget. Par is the solver-optimal fewest weights (one assay);
// rank S at par weights, A at par+1, B at par+2 (the pan holds at
// most par+2). There is no oracle: the beam tilt and the left-pan
// total show the state of the scales, never which weights to pick.

export const VERSION = '0.3.0';

// Depth systems, sealed at M1 (binding rules in the sprint
// GOAL.md): false weights wake commission VII, merchant patience
// VIII, the counterpoise IX, all three combined X–XII. The pure
// helpers below are bound and smoke-tested now; the flags stay
// false until M4 unseals them one commission at a time.
export const SYSTEMS = { falseWeights: false, patience: false, counterpoise: false };
export const SYSTEM_WAKES = { falseWeights: 'VII', patience: 'VIII', counterpoise: 'IX' };
export function systemsFor(_index) {
  // M1: every system sealed on every shipped commission. M4
  // rewrites this to wake one system per teaching commission
  // (VII false weights, VIII patience, IX counterpoise) and all
  // three on X–XII.
  return { falseWeights: false, patience: false, counterpoise: false };
}

// --- False weights (VII): some bench weights are secretly light
// by 1 — the stamped numeral lies. A false weight contributes
// stamped-1 to the pan. The touchstone (T) tests one selected
// bench weight and marks it true or false for the rest of the
// commission; the test costs one assay attempt. Solver state then
// includes the known-false set (and the unknown weights are a
// deduction problem, not a guess: the assay miss amount is exact).
export function trueValue(weight, falseIds) {
  return falseIds && falseIds.includes(weight.id) ? weight.value - 1 : weight.value;
}
export function touchstone(weight, falseIds) {
  const false_ = !!(falseIds && falseIds.includes(weight.id));
  return { id: weight.id, verdict: false_ ? 'false' : 'true', trueValue: trueValue(weight, falseIds) };
}

// --- Merchant patience / price drift (VIII): every assay that
// misses raises the assay fee by 2 ducats, charged against the
// commission's purse; on the third miss the merchant gathers his
// ingot and leaves (the commission fails, whatever assays remain).
// Exact balance on the first assay earns a 5-ducat tip. The fee
// and tip are score only — they never change the target, the pan
// or the rank arithmetic.
export const PATIENCE_MISS_LIMIT = 3;
export const PATIENCE_FEE_PER_MISS = 2;
export const FIRST_ASSAY_TIP = 5;
export function patienceAfter(misses) {
  return {
    misses,
    fee: misses * PATIENCE_FEE_PER_MISS,
    leaves: misses >= PATIENCE_MISS_LIMIT,
  };
}
export function assaySettlement(missesBefore, exact) {
  if (!exact) return { ...patienceAfter(missesBefore + 1), tip: 0, settled: false };
  return {
    misses: missesBefore,
    fee: missesBefore * PATIENCE_FEE_PER_MISS,
    leaves: false,
    tip: missesBefore === 0 ? FIRST_ASSAY_TIP : 0,
    settled: true,
  };
}

// --- The counterpoise (IX): a sliding weight on the beam offsets
// the balance by -2..+2 in whole steps (arrow keys while it is
// selected, one move per step). A positive offset counts toward
// the left pan, so the effective total is pan total + offset; it
// enables exact balances the bench weights alone cannot make.
// Solver state then includes the counterpoise step.
export const COUNTERPOISE_MIN = -2;
export const COUNTERPOISE_MAX = 2;
export function moveCounterpoise(step, dir) {
  const next = step + Math.sign(dir);
  return Math.max(COUNTERPOISE_MIN, Math.min(COUNTERPOISE_MAX, next));
}
export function effectiveTotal(panTotalValue, counterpoiseStep) {
  return panTotalValue + counterpoiseStep;
}

// --- Commissions I–XII (M1–M3). Bench weights are stamped numerals;
// the ingot's stamp is the target. Each commission is certified
// by tests/bot.js: the exact solver settles at par in one assay,
// the greedy largest-first assayer fails II onward outright (the
// classic subset-sum trap — the big weight strands a remainder no
// bench weight can fill), and random subsets almost never balance.
function commission(index, roman, name, merchant, target, values, hint) {
  return {
    index, roman, name, merchant, target, hint,
    weights: values.map((value, i) => ({ id: 'w' + i, value })),
    assayBudget: 3,
  };
}

export const COMMISSIONS = [
  commission(1, 'I', 'The Widow’s Dowry Ingot', 'Widow Barbarigo', 38,
    [2, 4, 5, 11, 12, 13, 14],
    'Click a weight to lay it on the left pan; click it again to take it back. Balance the ingot exactly, then press Enter to assay.'),
  commission(2, 'II', 'A Factor’s First Casting', 'Factor Morosini', 40,
    [4, 5, 7, 8, 12, 16, 18, 19],
    'The heaviest weights are not always the honest road — a great weight can strand a remainder nothing on the bench can fill.'),
  commission(3, 'III', 'The Arsenal Payroll Bar', 'the Arsenal paymaster', 54,
    [4, 5, 7, 9, 11, 18, 20, 22, 24],
    'Four weights settle this bar at par. Count the pan total against the stamp before you spend an assay.'),
  // M2 sawtooth: IV rest beat (par 3, two par lines), V spike
  // (par 4 among near-miss decoys 32/33), VI combined pressure
  // (par 5, eleven weights; greedy 26+23+19+17 = 85 strands 1).
  // Each still fails greedy and keeps A/B settlements reachable.
  commission(4, 'IV', 'A Murano Glassmaster’s Fee', 'Glassmaster Loredan of Murano', 46,
    [3, 7, 9, 11, 12, 15, 20, 30],
    'A black touchstone now lies on the bench, sealed until Commission VII — for now it only watches. Three weights settle this fee at par.'),
  commission(5, 'V', 'The Spice Merchant’s Strongbox Bar', 'Spice merchant Contarini', 61,
    [4, 5, 6, 9, 11, 21, 26, 32, 33, 39],
    'The merchant sets his purse and the fee slate beside the seal, sealed until Commission VIII. Beware the near weights: 32 and 33 both look honest.'),
  commission(6, 'VI', 'The Doge’s Mint Trial Ingot', 'the Mint warden', 86,
    [5, 6, 7, 8, 11, 14, 15, 17, 19, 23, 26],
    'The counterpoise rider is dressed and its beam notched −2 to +2, sealed until Commission IX. Five weights settle the trial ingot at par.'),
  // M3: the full book, systems still sealed. Benches anticipate
  // the M4 unsealing: VII is crowded with near pairs (3/4, 6/7,
  // 37/38) a false weight can hide among; VIII's greedy line
  // strands 1 with the purse watching; IX carries par-size
  // subsets at stamp ±1/±2 for the rider to answer; X's four
  // heaviest (22+23+24+25) strand 1; XI has a single par line;
  // XII has no small weights at all — five great weights or none.
  // Sawtooth: VII/VIII par 4, IX–XII par 5, XII the climax.
  commission(7, 'VII', 'The Gilders’ Guild Trial', 'Guildmaster Tron', 66,
    [3, 4, 6, 7, 14, 16, 30, 34, 37, 38],
    'Near pairs crowd this bench — 3 beside 4, 37 beside 38. The touchstone’s rule is still sealed in the ledger; for now trust the stamps, but count them twice.'),
  commission(8, 'VIII', 'A Levant Captain’s Prize Bar', 'Captain Soranzo, off Corfu', 73,
    [5, 6, 8, 11, 13, 14, 17, 19, 23, 30],
    'The captain’s purse sits by the seal, its fee rule still sealed. Settle on the first assay if you can — a miss should never be spent carelessly.'),
  commission(9, 'IX', 'The Arsenal Crane Master’s Ingot', 'Crane master Vianello', 93,
    [3, 4, 6, 7, 8, 9, 12, 14, 25, 29, 34],
    'The rider waits at the centre notch, its rule still sealed. Small weights fill the gaps here — five settle the ingot at par.'),
  commission(10, 'X', 'The Patriarch’s Altar Ingot', 'the Patriarch’s sacristan', 95,
    [4, 5, 6, 8, 9, 13, 16, 22, 23, 24, 25],
    'Four great weights — 22, 23, 24, 25 — beg to be laid together and strand the pan one short. Five weights settle the altar ingot at par.'),
  commission(11, 'XI', 'The Moneychanger’s Sealed Bar', 'Moneychanger Querini', 103,
    [4, 5, 6, 7, 10, 11, 13, 14, 15, 18, 29, 33],
    'Querini swears only one five-weight line in this bench is honest. Find it before the assays run out.'),
  commission(12, 'XII', 'The Doge’s Coronation Ingot', 'the Doge’s chamberlain', 128,
    [8, 10, 12, 13, 14, 16, 20, 24, 28, 30, 34, 35],
    'No small weights for the coronation ingot — five great weights, exact, or the chamberlain takes it back to the Mint.'),
];

export function commissionByIndex(index) {
  return COMMISSIONS.find((c) => c.index === index) || null;
}

// Exact subset solver: fewest weights summing to the target.
// Ties break toward the heavier weights first (lexicographically
// largest descending list) so the certified line is stable.
export function solve(comm) {
  const ws = [...comm.weights].sort((a, b) => b.value - a.value);
  let best = null;
  const n = ws.length;
  for (let mask = 0; mask < (1 << n); mask++) {
    let sum = 0; const picked = [];
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) { sum += ws[i].value; picked.push(ws[i]); }
    }
    if (sum !== comm.target) continue;
    if (!best || picked.length < best.length) best = picked;
  }
  if (!best) return null;
  return {
    par: best.length,
    ids: best.map((w) => w.id),
    values: best.map((w) => w.value),
    assays: 1,
  };
}

export function parOf(comm) {
  const s = solve(comm);
  return s ? s.par : null;
}

// The pan holds par+2 weights at most: rank B is the heaviest
// honest settlement, and "pan full" is a named, free denial.
export function panCapacity(comm) {
  return parOf(comm) + 2;
}

export function rankFor(weightsUsed, par) {
  if (weightsUsed <= par) return 'S';
  if (weightsUsed === par + 1) return 'A';
  if (weightsUsed === par + 2) return 'B';
  return 'C';
}

// Greedy largest-first assayer: take every weight that still fits
// under the target, heaviest first, then assay once. The bot
// harness proves this one-strategy player fails II onward.
export function greedy(comm) {
  let remaining = comm.target;
  const picked = [];
  for (const w of [...comm.weights].sort((a, b) => b.value - a.value)) {
    if (w.value <= remaining) { picked.push(w); remaining -= w.value; }
  }
  return {
    ids: picked.map((w) => w.id),
    values: picked.map((w) => w.value),
    total: comm.target - remaining,
    remainder: remaining,
    exact: remaining === 0,
  };
}

// Beam tilt as a pure function of the difference (left - target):
// sign is direction, magnitude saturates. State, not a hint.
export function tiltFor(diff) {
  return Math.max(-1, Math.min(1, diff / 18));
}

export function createState(comm) {
  return {
    commissionIndex: comm.index,
    placed: [],            // weight ids on the left pan, in order
    assaysUsed: 0,
    assaysLeft: comm.assayBudget,
    misses: 0,
    status: 'weighing',    // weighing | settled | withdrawn
    rank: null,
    lastAssay: null,       // { total, diff, verdict }
  };
}

export function weightById(comm, id) {
  return comm.weights.find((w) => w.id === id) || null;
}

export function panTotal(comm, state) {
  return state.placed.reduce((sum, id) => sum + weightById(comm, id).value, 0);
}

// Place or take back one weight. Denials are named and free:
// unknown weight, pan full, commission already closed.
export function toggleWeight(comm, state, id) {
  if (state.status !== 'weighing') {
    return { ok: false, action: 'denied', reason: 'commission-closed', total: panTotal(comm, state) };
  }
  const w = weightById(comm, id);
  if (!w) return { ok: false, action: 'denied', reason: 'unknown-weight', total: panTotal(comm, state) };
  const at = state.placed.indexOf(id);
  if (at >= 0) {
    state.placed.splice(at, 1);
    return { ok: true, action: 'removed', id, value: w.value, total: panTotal(comm, state) };
  }
  if (state.placed.length >= panCapacity(comm)) {
    return { ok: false, action: 'denied', reason: 'pan-full', total: panTotal(comm, state) };
  }
  state.placed.push(id);
  return { ok: true, action: 'placed', id, value: w.value, total: panTotal(comm, state) };
}

// Assay the pan against the ingot. An empty pan is a named, free
// denial. Otherwise one assay is spent: exact settles with a
// rank; a miss names the exact amount and direction; a miss that
// spends the last assay withdraws the commission.
export function assay(comm, state) {
  if (state.status !== 'weighing') {
    return { ok: false, action: 'denied', reason: 'commission-closed', total: panTotal(comm, state) };
  }
  if (state.placed.length === 0) {
    return { ok: false, action: 'denied', reason: 'empty-pan', total: 0 };
  }
  const total = panTotal(comm, state);
  const diff = total - comm.target;
  state.assaysUsed += 1;
  state.assaysLeft -= 1;
  let verdict;
  if (diff === 0) {
    verdict = 'exact';
    state.status = 'settled';
    state.rank = rankFor(state.placed.length, parOf(comm));
  } else {
    verdict = diff < 0 ? 'too-light' : 'too-heavy';
    state.misses += 1;
    if (state.assaysLeft <= 0) state.status = 'withdrawn';
  }
  state.lastAssay = { total, diff, verdict, amount: Math.abs(diff) };
  return {
    ok: true, action: 'assayed', verdict, total, diff,
    amount: Math.abs(diff),
    weightsUsed: state.placed.length,
    assaysUsed: state.assaysUsed, assaysLeft: state.assaysLeft,
    status: state.status, rank: state.rank,
  };
}
