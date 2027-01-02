// The Assayer's Scales v0.5.0 — pure simulation.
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

export const VERSION = '0.5.0';

// Depth systems, unsealed at M4 (binding rules in the sprint
// GOAL.md): false weights wake commission VII, merchant patience
// VIII, the counterpoise IX — one system taught per commission —
// and all three combine on X–XII. Commissions I–VI keep every
// system sealed, exactly as shipped.
export const SYSTEMS = { falseWeights: true, patience: true, counterpoise: true };
export const SYSTEM_WAKES = { falseWeights: 'VII', patience: 'VIII', counterpoise: 'IX' };
export function systemsFor(index) {
  if (index === 7) return { falseWeights: true, patience: false, counterpoise: false };
  if (index === 8) return { falseWeights: false, patience: true, counterpoise: false };
  if (index === 9) return { falseWeights: false, patience: false, counterpoise: true };
  if (index >= 10) return { falseWeights: true, patience: true, counterpoise: true };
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
function commission(index, roman, name, merchant, target, values, hint, opts = {}) {
  const weights = values.map((value, i) => ({ id: 'w' + i, value }));
  return {
    index, roman, name, merchant, target, hint, weights,
    // False weights are named by stamped value in the table below
    // and resolved to ids here; the player is told how many lie
    // on the bench, never which (the touchstone / deduction
    // finds them).
    falseIds: (opts.falseValues || []).map(
      (v) => weights.find((w) => w.value === v).id),
    // Patience commissions carry a fourth attempt so the third
    // miss can end the commission with an assay still in hand —
    // that is what makes the merchant's patience a real limit
    // rather than a restatement of the assay budget.
    assayBudget: opts.assayBudget || 3,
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
  // M4: the systems wake. VII teaches false weights alone,
  // VIII patience alone, IX the counterpoise alone; X–XII
  // combine all three. Benches re-laid and re-certified under
  // the binding rules (tests/bot.js ablation): every par line
  // uses the awake systems, locking the rider raises par by a
  // weight, and the stamps-trusting line misses by its false
  // count. False counts are told to the player; identities are
  // the touchstone's / deduction's to find.
  commission(7, 'VII', 'The Gilders’ Guild Trial', 'Guildmaster Tron', 66,
    [4, 5, 6, 8, 9, 12, 15, 22, 23, 27],
    'Two weights on this bench are false — each weighs one less than its stamp. Press T to test the cursor weight on the touchstone (it costs an attempt), or assay and read the miss: a stamped-exact pan light by 1 carries exactly one false weight.',
    { falseValues: [22, 27] }),
  commission(8, 'VIII', 'A Levant Captain’s Prize Bar', 'Captain Soranzo, off Corfu', 73,
    [5, 6, 8, 11, 13, 14, 17, 19, 23, 30],
    'The captain’s patience is awake: each miss raises the assay fee by 2 ducats, a third miss sends him away with his ingot, and an exact balance on your first attempt earns a 5-ducat tip. You have four attempts — spend them like coin.',
    { assayBudget: 4 }),
  commission(9, 'IX', 'The Arsenal Crane Master’s Ingot', 'Crane master Vianello', 93,
    [3, 4, 5, 8, 10, 11, 13, 14, 15, 20, 32],
    'The counterpoise rider is awake: press C to take hold of it, then ← and → slide it −2 to +2 along the beam. A positive notch counts toward the left pan — five weights and the rider settle this ingot; the bench alone cannot do it in five.'),
  commission(10, 'X', 'The Patriarch’s Altar Ingot', 'the Patriarch’s sacristan', 95,
    [5, 7, 8, 9, 10, 13, 15, 20, 21, 22, 28],
    'All three rules together now: two false weights hide on the bench, the sacristan’s patience prices every miss, and the rider can cover a false weight’s missing one — if you dare spend the notch there. Four attempts.',
    { falseValues: [21, 22], assayBudget: 4 }),
  commission(11, 'XI', 'The Moneychanger’s Sealed Bar', 'Moneychanger Querini', 103,
    [5, 6, 8, 9, 10, 15, 16, 18, 20, 23, 24, 25],
    'Querini counts his ducats while you weigh: two false weights, a fee for every miss, the rider on the beam. Test a suspect, cover a lie with the notch, or trust a deduction — but the third miss ends it. Four attempts.',
    { falseValues: [20, 24], assayBudget: 4 }),
  commission(12, 'XII', 'The Doge’s Coronation Ingot', 'the Doge’s chamberlain', 128,
    [6, 8, 9, 10, 11, 12, 18, 19, 20, 22, 29, 40],
    'Three false weights on the coronation bench, the chamberlain’s patience short, the rider waiting. Every par line lays the great 40 and slides the notch — find which stamps lie before the third miss. Four attempts.',
    { falseValues: [20, 29, 40], assayBudget: 4 }),
];

export function commissionByIndex(index) {
  return COMMISSIONS.find((c) => c.index === index) || null;
}

// Exact subset solver: fewest weights whose TRUE total, plus the
// counterpoise offset where that system is awake, balances the
// target. Among par lines it prefers one that uses the awake
// systems (a false weight on the pan, a rider off centre) so the
// certified line proves the systems load-bearing; remaining ties
// break toward the heavier weights first so the line is stable.
// Ablation options for the bot harness: { riderOff: true } locks
// the rider at 0, { ignoreFalse: true } trusts the stamps.
export function solve(comm, opts = {}) {
  const sys = systemsFor(comm.index);
  const useFalse = sys.falseWeights && !opts.ignoreFalse;
  const useRider = sys.counterpoise && !opts.riderOff;
  const ws = [...comm.weights].sort((a, b) => b.value - a.value);
  let best = null;
  const n = ws.length;
  for (let mask = 0; mask < (1 << n); mask++) {
    let stamped = 0, trueSum = 0, falseCount = 0; const picked = [];
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) {
        picked.push(ws[i]);
        stamped += ws[i].value;
        const isFalse = comm.falseIds.includes(ws[i].id);
        if (isFalse) falseCount++;
        trueSum += useFalse && isFalse ? ws[i].value - 1 : ws[i].value;
      }
    }
    const rider = comm.target - trueSum;
    if (useRider ? Math.abs(rider) > COUNTERPOISE_MAX : rider !== 0) continue;
    const uses = (sys.falseWeights && falseCount > 0 ? 1 : 0) +
      (sys.counterpoise && rider !== 0 ? 1 : 0);
    if (!best || picked.length < best.picked.length ||
        (picked.length === best.picked.length && uses > best.uses)) {
      best = { picked, stamped, trueSum, falseCount, rider: useRider ? rider : 0, uses };
    }
  }
  if (!best) return null;
  return {
    par: best.picked.length,
    ids: best.picked.map((w) => w.id),
    values: best.picked.map((w) => w.value),
    stampedTotal: best.stamped,
    trueTotal: best.trueSum,
    falseCount: best.falseCount,
    counterpoise: best.rider,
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
    attemptsUsed: 0,       // assays + touchstone tests
    touchstonesUsed: 0,
    misses: 0,
    fee: 0,                // patience: ducats owed for misses
    tip: 0,                // patience: first-attempt exact tip
    counterpoise: 0,       // rider step -2..+2 (IX, X–XII)
    known: {},             // id -> 'true' | 'false' (touchstone)
    status: 'weighing',    // weighing | settled | withdrawn
    failReason: null,      // 'assays' | 'patience'
    rank: null,
    lastAssay: null,       // { total, diff, verdict }
  };
}

export function weightById(comm, id) {
  return comm.weights.find((w) => w.id === id) || null;
}

// The pan total the stamps promise. This is what the ledger card
// shows: on a false-weight bench the true total is the player's
// deduction to make, never a readout that gives the lie away.
export function panTotal(comm, state) {
  return state.placed.reduce((sum, id) => sum + weightById(comm, id).value, 0);
}

// What the pan truly weighs (false weights light by 1), and the
// effective total the beam answers to once the rider is counted.
export function truePanTotal(comm, state) {
  const sys = systemsFor(comm.index);
  return state.placed.reduce((sum, id) => {
    const w = weightById(comm, id);
    return sum + (sys.falseWeights ? trueValue(w, comm.falseIds) : w.value);
  }, 0);
}
export function effectivePanTotal(comm, state) {
  const sys = systemsFor(comm.index);
  return effectiveTotal(truePanTotal(comm, state),
    sys.counterpoise ? state.counterpoise : 0);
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
// rank; a miss names the exact amount and direction — on a
// false-weight bench that amount is the deduction (a stamped-
// exact pan light by 1 carries exactly one false weight). A miss
// that spends the last assay withdraws the commission; where
// patience is awake each miss also raises the fee by 2 ducats,
// the third miss sends the merchant away with attempts still in
// hand, and an exact balance on the very first attempt (no prior
// assay, no touchstone test) earns the 5-ducat tip.
export function assay(comm, state) {
  if (state.status !== 'weighing') {
    return { ok: false, action: 'denied', reason: 'commission-closed', total: panTotal(comm, state) };
  }
  if (state.placed.length === 0) {
    return { ok: false, action: 'denied', reason: 'empty-pan', total: 0 };
  }
  const sys = systemsFor(comm.index);
  const stampedTotal = panTotal(comm, state);
  const total = effectivePanTotal(comm, state);
  const diff = total - comm.target;
  const firstAttempt = state.attemptsUsed === 0;
  state.assaysUsed += 1;
  state.assaysLeft -= 1;
  state.attemptsUsed += 1;
  let verdict;
  if (diff === 0) {
    verdict = 'exact';
    state.status = 'settled';
    state.rank = rankFor(state.placed.length, parOf(comm));
    if (sys.patience && firstAttempt) state.tip = FIRST_ASSAY_TIP;
  } else {
    verdict = diff < 0 ? 'too-light' : 'too-heavy';
    state.misses += 1;
    if (sys.patience) state.fee = patienceAfter(state.misses).fee;
    if (sys.patience && state.misses >= PATIENCE_MISS_LIMIT) {
      state.status = 'withdrawn';
      state.failReason = 'patience';
    } else if (state.assaysLeft <= 0) {
      state.status = 'withdrawn';
      state.failReason = 'assays';
    }
  }
  state.lastAssay = { total, stampedTotal, diff, verdict, amount: Math.abs(diff) };
  return {
    ok: true, action: 'assayed', verdict, total, stampedTotal, diff,
    amount: Math.abs(diff),
    counterpoise: sys.counterpoise ? state.counterpoise : 0,
    weightsUsed: state.placed.length,
    assaysUsed: state.assaysUsed, assaysLeft: state.assaysLeft,
    misses: state.misses, fee: state.fee, tip: state.tip,
    status: state.status, failReason: state.failReason, rank: state.rank,
  };
}

// Test one weight on the touchstone (VII, X–XII): marks it true
// or false for the rest of the commission and costs one attempt
// from the same purse as assays — so certainty is bought with
// the attempts a deduction would have spent, and the first-
// attempt tip is forfeit. Re-testing a known weight, testing
// where the rule is sealed, and testing a closed commission are
// named, free denials.
export function useTouchstone(comm, state, id) {
  const sys = systemsFor(comm.index);
  if (state.status !== 'weighing') {
    return { ok: false, action: 'denied', reason: 'commission-closed' };
  }
  if (!sys.falseWeights) {
    return { ok: false, action: 'denied', reason: 'touchstone-sealed' };
  }
  const w = weightById(comm, id);
  if (!w) return { ok: false, action: 'denied', reason: 'unknown-weight' };
  if (state.known[id]) {
    return { ok: false, action: 'denied', reason: 'already-known', id, verdict: state.known[id] };
  }
  const verdict = touchstone(w, comm.falseIds);
  state.known[id] = verdict.verdict;
  state.touchstonesUsed += 1;
  state.attemptsUsed += 1;
  state.assaysLeft -= 1;
  if (state.assaysLeft <= 0) {
    state.status = 'withdrawn';
    state.failReason = 'assays';
  }
  return {
    ok: true, action: 'touchstone', id, value: w.value,
    verdict: verdict.verdict, trueValue: verdict.trueValue,
    assaysLeft: state.assaysLeft, status: state.status,
    failReason: state.failReason,
  };
}

// Slide the counterpoise rider one notch (IX, X–XII). The rider
// counts toward the left pan: effective total = true pan total
// + rider step. Sliding where the rule is sealed, on a closed
// commission, or past the end notch are named, free denials.
export function slideCounterpoise(comm, state, dir) {
  const sys = systemsFor(comm.index);
  if (state.status !== 'weighing') {
    return { ok: false, action: 'denied', reason: 'commission-closed' };
  }
  if (!sys.counterpoise) {
    return { ok: false, action: 'denied', reason: 'counterpoise-sealed' };
  }
  const next = moveCounterpoise(state.counterpoise, dir);
  if (next === state.counterpoise) {
    return { ok: false, action: 'denied', reason: 'rider-at-limit', counterpoise: next };
  }
  state.counterpoise = next;
  return { ok: true, action: 'rider', counterpoise: next };
}
