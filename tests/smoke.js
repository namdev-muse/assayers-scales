// The Assayer's Scales v0.5.0 — smoke tests for the pure sim.
import {
  VERSION, SYSTEMS, SYSTEM_WAKES, systemsFor, COMMISSIONS, commissionByIndex,
  createState, toggleWeight, assay, panTotal, solve, parOf, panCapacity,
  rankFor, greedy, tiltFor, trueValue, touchstone, patienceAfter,
  assaySettlement, moveCounterpoise, effectiveTotal,
  useTouchstone, slideCounterpoise, effectivePanTotal,
  PATIENCE_MISS_LIMIT, FIRST_ASSAY_TIP,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

check('version 0.5.0', VERSION === '0.5.0', VERSION);
check('twelve commissions shipped', COMMISSIONS.length === 12);
check('romans I..XII', COMMISSIONS.map((c) => c.roman).join(',') === 'I,II,III,IV,V,VI,VII,VIII,IX,X,XI,XII');
check('systems unsealed at M4',
  SYSTEMS.falseWeights === true && SYSTEMS.patience === true && SYSTEMS.counterpoise === true);
check('systemsFor: sealed I-VI, one taught VII/VIII/IX, combined X-XII',
  [1, 2, 3, 4, 5, 6].every((i) => !Object.values(systemsFor(i)).some(Boolean)) &&
  systemsFor(7).falseWeights && !systemsFor(7).patience && !systemsFor(7).counterpoise &&
  systemsFor(8).patience && !systemsFor(8).falseWeights && !systemsFor(8).counterpoise &&
  systemsFor(9).counterpoise && !systemsFor(9).falseWeights && !systemsFor(9).patience &&
  [10, 11, 12].every((i) => Object.values(systemsFor(i)).every(Boolean)));
check('system wakes VII/VIII/IX',
  SYSTEM_WAKES.falseWeights === 'VII' && SYSTEM_WAKES.patience === 'VIII' &&
  SYSTEM_WAKES.counterpoise === 'IX');

// --- depth helpers (unsealed at M4) ---
check('false weight contributes stamped-1',
  trueValue({ id: 'w1', value: 12 }, ['w1']) === 11 &&
  trueValue({ id: 'w1', value: 12 }, []) === 12 &&
  trueValue({ id: 'w2', value: 12 }, ['w1']) === 12);
check('touchstone verdicts',
  touchstone({ id: 'w1', value: 12 }, ['w1']).verdict === 'false' &&
  touchstone({ id: 'w1', value: 12 }, ['w1']).trueValue === 11 &&
  touchstone({ id: 'w2', value: 9 }, ['w1']).verdict === 'true');
check('patience fee rises, third miss leaves',
  patienceAfter(0).fee === 0 && patienceAfter(1).fee === 2 &&
  patienceAfter(2).fee === 4 && !patienceAfter(2).leaves &&
  patienceAfter(PATIENCE_MISS_LIMIT).leaves);
check('first-assay exact earns the tip',
  assaySettlement(0, true).tip === FIRST_ASSAY_TIP &&
  assaySettlement(1, true).tip === 0 &&
  assaySettlement(0, false).tip === 0 && assaySettlement(0, false).fee === 2);
check('counterpoise clamps -2..+2',
  moveCounterpoise(0, 1) === 1 && moveCounterpoise(2, 1) === 2 &&
  moveCounterpoise(-2, -1) === -2 && moveCounterpoise(1, -1) === 0);
check('counterpoise offsets the pan total',
  effectiveTotal(40, 2) === 42 && effectiveTotal(40, -2) === 38);

// --- commission shape & solver certification ---
const expected = [
  { target: 38, par: 3, greedyExact: true },
  { target: 40, par: 3, greedyExact: false },
  { target: 54, par: 4, greedyExact: false },
  { target: 46, par: 3, greedyExact: false },
  { target: 61, par: 4, greedyExact: false },
  { target: 86, par: 5, greedyExact: false },
  { target: 66, par: 4, greedyExact: false },
  { target: 73, par: 4, greedyExact: false },
  { target: 93, par: 5, greedyExact: false },
  { target: 95, par: 5, greedyExact: false },
  { target: 103, par: 5, greedyExact: false },
  { target: 128, par: 5, greedyExact: false },
];
COMMISSIONS.forEach((comm, i) => {
  const e = expected[i];
  check(`commission ${comm.roman} target ${e.target}`, comm.target === e.target);
  check(`commission ${comm.roman} par ${e.par}`, parOf(comm) === e.par, parOf(comm));
  check(`commission ${comm.roman} pan holds par+2`,
    panCapacity(comm) === e.par + 2, panCapacity(comm));
  const budget = [8, 10, 11, 12].includes(comm.index) ? 4 : 3;
  check(`commission ${comm.roman} attempt budget ${budget}`, comm.assayBudget === budget);
  const sol = solve(comm);
  check(`commission ${comm.roman} solver exact at par in 1 assay`,
    sol && sol.trueTotal + sol.counterpoise === comm.target &&
    sol.par === e.par && sol.assays === 1, JSON.stringify(sol));
  check(`commission ${comm.roman} weight ids unique`,
    new Set(comm.weights.map((w) => w.id)).size === comm.weights.length);
  check(`commission ${comm.roman} no single weight is the target`,
    comm.weights.every((w) => w.value < comm.target));
  const g = greedy(comm);
  check(`commission ${comm.roman} greedy ${e.greedyExact ? 'settles (teaching)' : 'fails (trap)'}`,
    g.exact === e.greedyExact, JSON.stringify(g));
});
check('commissionByIndex misses cleanly', commissionByIndex(13) === null && commissionByIndex(12).roman === 'XII');
// A/B settlements must exist on every commission (rank reachable,
// not just par): brute-force exact subsets by size.
for (const comm of COMMISSIONS) {
  const sizes = new Set();
  const ws = comm.weights;
  const sys = systemsFor(comm.index);
  for (let mask = 0; mask < (1 << ws.length); mask++) {
    let sum = 0, n = 0;
    for (let i = 0; i < ws.length; i++) if (mask & (1 << i)) {
      sum += sys.falseWeights ? trueValue(ws[i], comm.falseIds) : ws[i].value; n++;
    }
    const need = comm.target - sum;
    if (sys.counterpoise ? Math.abs(need) <= 2 : need === 0) sizes.add(n);
  }
  const par = parOf(comm);
  check(`commission ${comm.roman} A/B settlements reachable`,
    sizes.has(par + 1) && sizes.has(par + 2), [...sizes].join(','));
}

// --- ranks ---
check('rank S at par, A par+1, B par+2',
  rankFor(3, 3) === 'S' && rankFor(4, 3) === 'A' && rankFor(5, 3) === 'B');

// --- tilt is state: sign + saturation ---
check('tilt sign and saturation',
  tiltFor(0) === 0 && tiltFor(9) > 0 && tiltFor(-9) < 0 &&
  tiltFor(500) === 1 && tiltFor(-500) === -1);

// --- placing / removing / denials ---
{
  const comm = COMMISSIONS[0];
  const st = createState(comm);
  check('fresh state weighing, empty pan, 3 assays',
    st.status === 'weighing' && st.placed.length === 0 && st.assaysLeft === 3);
  let r = toggleWeight(comm, st, 'w3'); // 11
  check('place names value and total', r.ok && r.action === 'placed' && r.value === 11 && r.total === 11);
  r = toggleWeight(comm, st, 'w3');
  check('click again takes it back', r.ok && r.action === 'removed' && r.total === 0);
  r = toggleWeight(comm, st, 'nope');
  check('unknown weight denied by name, free',
    !r.ok && r.reason === 'unknown-weight' && st.placed.length === 0);
  for (const w of comm.weights.slice(0, panCapacity(comm))) toggleWeight(comm, st, w.id);
  const before = panTotal(comm, st);
  r = toggleWeight(comm, st, comm.weights[panCapacity(comm)].id);
  check('pan full denied by name, free',
    !r.ok && r.reason === 'pan-full' && panTotal(comm, st) === before &&
    st.placed.length === panCapacity(comm));
  r = toggleWeight(comm, st, comm.weights[0].id);
  check('removing from a full pan still works', r.ok && r.action === 'removed');
}

// --- assay outcomes ---
{
  const comm = COMMISSIONS[0];
  const st = createState(comm);
  let r = assay(comm, st);
  check('empty pan assay denied, free',
    !r.ok && r.reason === 'empty-pan' && st.assaysLeft === 3 && st.status === 'weighing');
  toggleWeight(comm, st, 'w0'); // 2, target 38
  r = assay(comm, st);
  check('too light by exact amount, assay spent',
    r.ok && r.verdict === 'too-light' && r.amount === 36 && r.diff === -36 &&
    st.assaysLeft === 2 && st.status === 'weighing', JSON.stringify(r));
  // load the pan heavy: 2+4+5+11+12 = 34... swap to exceed: remove small, place big
  for (const id of ['w1', 'w2', 'w3', 'w4']) toggleWeight(comm, st, id); // 34 total, pan full (5)
  toggleWeight(comm, st, 'w0'); toggleWeight(comm, st, 'w6'); // 34-2+14 = 46
  r = assay(comm, st);
  check('too heavy by exact amount',
    r.ok && r.verdict === 'too-heavy' && r.amount === 8 && st.assaysLeft === 1, JSON.stringify(r));
  r = assay(comm, st);
  check('last assay miss withdraws the commission',
    r.ok && st.status === 'withdrawn' && st.assaysLeft === 0);
  r = assay(comm, st);
  check('closed commission denies further assays', !r.ok && r.reason === 'commission-closed');
  r = toggleWeight(comm, st, 'w0');
  check('closed commission denies placing', !r.ok && r.reason === 'commission-closed');
}
{
  // solver line settles at par, rank S, one assay
  for (const comm of COMMISSIONS) {
    const st = createState(comm);
    const sol = solve(comm);
    for (const id of sol.ids) toggleWeight(comm, st, id);
    for (let i = 0; i < Math.abs(sol.counterpoise); i++)
      slideCounterpoise(comm, st, Math.sign(sol.counterpoise));
    const r = assay(comm, st);
    check(`commission ${comm.roman} solver line settles rank S`,
      r.verdict === 'exact' && st.status === 'settled' && st.rank === 'S' &&
      r.weightsUsed === parOf(comm) && r.assaysUsed === 1, JSON.stringify(r));
  }
  // a par+1 settlement ranks A (commission I: 2+11+12+13 = 38)
  const comm = COMMISSIONS[0];
  const st = createState(comm);
  for (const id of ['w0', 'w3', 'w4', 'w5']) toggleWeight(comm, st, id);
  const r = assay(comm, st);
  check('par+1 settlement ranks A', r.verdict === 'exact' && st.rank === 'A', JSON.stringify(r));
}

// --- M4 system behaviour ---
{
  // VII false weights: touchstone costs an attempt, marks the
  // weight, re-test is a free named denial; stamped-exact trap
  // misses by its false count (the deduction).
  const comm = commissionByIndex(7);
  const st = createState(comm);
  const falseId = comm.falseIds[0];
  const falseVal = comm.weights.find((w) => w.id === falseId).value;
  let r = useTouchstone(comm, st, falseId);
  check('VII touchstone marks false weight, costs an attempt',
    r.ok && r.verdict === 'false' && r.trueValue === falseVal - 1 &&
    st.known[falseId] === 'false' && st.assaysLeft === 2 && st.attemptsUsed === 1,
    JSON.stringify(r));
  r = useTouchstone(comm, st, falseId);
  check('VII re-test denied by name, free',
    !r.ok && r.reason === 'already-known' && st.assaysLeft === 2);
  const trap = solve(comm, { ignoreFalse: true });
  const tst = createState(comm);
  for (const id of trap.ids) toggleWeight(comm, tst, id);
  check('VII stamps promise exact on the trap line', panTotal(comm, tst) === comm.target);
  r = assay(comm, tst);
  check('VII trap misses light by its false count',
    r.verdict === 'too-light' && r.amount === trap.falseCount && trap.falseCount >= 1,
    JSON.stringify(r));
  // touchstone sealed where the system is not awake
  const sealed = useTouchstone(commissionByIndex(8), createState(commissionByIndex(8)), 'w0');
  check('VIII touchstone sealed denial', !sealed.ok && sealed.reason === 'touchstone-sealed');
}
{
  // VIII patience: fee per miss, third miss leaves with an
  // attempt still in hand, first-attempt exact earns the tip.
  const comm = commissionByIndex(8);
  const st = createState(comm);
  toggleWeight(comm, st, 'w0'); // 5, far light
  let r = assay(comm, st);
  check('VIII first miss fee 2', r.fee === 2 && st.status === 'weighing');
  assay(comm, st);
  r = assay(comm, st);
  check('VIII third miss leaves with attempt in hand',
    st.status === 'withdrawn' && st.failReason === 'patience' &&
    st.assaysLeft === 1 && r.fee === 6, JSON.stringify(r));
  const sol = solve(comm);
  const tst = createState(comm);
  for (const id of sol.ids) toggleWeight(comm, tst, id);
  r = assay(comm, tst);
  check('VIII first-attempt exact earns tip, no fee',
    r.verdict === 'exact' && r.tip === FIRST_ASSAY_TIP && r.fee === 0);
}
{
  // IX counterpoise: rider slides, clamps with named denial,
  // counts toward the pan; sealed elsewhere.
  const comm = commissionByIndex(9);
  const st = createState(comm);
  let r = slideCounterpoise(comm, st, 1);
  check('IX rider slides to +1', r.ok && st.counterpoise === 1);
  slideCounterpoise(comm, st, 1);
  r = slideCounterpoise(comm, st, 1);
  check('IX rider at-limit denial named, free',
    !r.ok && r.reason === 'rider-at-limit' && st.counterpoise === 2);
  toggleWeight(comm, st, 'w0'); // 3
  check('IX effective total counts the rider', effectivePanTotal(comm, st) === 5);
  const sealed = slideCounterpoise(commissionByIndex(7), createState(commissionByIndex(7)), 1);
  check('VII rider sealed denial', !sealed.ok && sealed.reason === 'counterpoise-sealed');
}
{
  // XII combined: solver line uses false weights and the rider;
  // a touchstone spend forfeits the first-attempt tip.
  const comm = commissionByIndex(12);
  const sol = solve(comm);
  check('XII solver line uses false weights + rider',
    sol.falseCount >= 1 && sol.counterpoise !== 0, JSON.stringify(sol));
  const st = createState(comm);
  useTouchstone(comm, st, comm.weights[0].id);
  for (const id of sol.ids) toggleWeight(comm, st, id);
  for (let i = 0; i < Math.abs(sol.counterpoise); i++)
    slideCounterpoise(comm, st, Math.sign(sol.counterpoise));
  const r = assay(comm, st);
  check('XII settles after touchstone, tip forfeit, attempts spent',
    r.verdict === 'exact' && r.tip === 0 && st.attemptsUsed === 2 &&
    st.assaysLeft === 2, JSON.stringify(r));
}

console.log(`smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
