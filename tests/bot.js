// The Assayer's Scales v0.4.0 — bot certification.
// Per commission: the exact solver settles at par in one assay;
// the greedy largest-first assayer (one strategy, never reconsiders)
// fails II onward; 2000 seeded random subsets almost never balance;
// assaying an empty pan forever never settles.
import {
  COMMISSIONS, createState, toggleWeight, assay, solve, parOf, greedy,
  systemsFor, commissionByIndex, slideCounterpoise, useTouchstone,
} from '../physics.js';

let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

// deterministic seeded RNG (mulberry32) — the sim itself has none
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

for (const comm of COMMISSIONS) {
  // solver
  const sol = solve(comm);
  const st = createState(comm);
  for (const id of sol.ids) toggleWeight(comm, st, id);
  for (let i = 0; i < Math.abs(sol.counterpoise); i++)
    slideCounterpoise(comm, st, Math.sign(sol.counterpoise));
  const r = assay(comm, st);
  check(`${comm.roman} solver settles at par ${sol.par} rank S in 1 assay`,
    r.verdict === 'exact' && st.rank === 'S' && r.weightsUsed === parOf(comm),
    JSON.stringify(sol));
  console.log(`    ${comm.roman} solver line: ${sol.values.join(' + ')}` +
    ` (stamps ${sol.stampedTotal}, true ${sol.trueTotal}, rider ${sol.counterpoise}) = ${comm.target} (par ${sol.par})`);

  // greedy largest-first, one assay, no reconsidering
  const g = greedy(comm);
  const gst = createState(comm);
  for (const id of g.ids) toggleWeight(comm, gst, id);
  const gr = assay(comm, gst);
  if (comm.index === 1) {
    check(`${comm.roman} greedy settles (teaching commission)`,
      gr.verdict === 'exact', JSON.stringify(g));
  } else {
    check(`${comm.roman} greedy largest-first fails (stranded remainder ${g.remainder})`,
      gr.verdict !== 'exact' && g.remainder > 0, JSON.stringify(g));
  }
  console.log(`    ${comm.roman} greedy: ${g.values.join(' + ')} = ${g.total}` +
    (g.exact ? ' exact' : `, remainder ${g.remainder} unfillable`));

  // random subsets: each weight on the pan with p=1/2, assay once
  const rand = rng(0xA55A + comm.index * 7919);
  let wins = 0;
  const TRIALS = 2000;
  for (let i = 0; i < TRIALS; i++) {
    const rst = createState(comm);
    for (const w of comm.weights) {
      if (rand() < 0.5) toggleWeight(comm, rst, w.id);
    }
    if (rst.placed.length === 0) continue;
    if (assay(comm, rst).verdict === 'exact') wins++;
  }
  check(`${comm.roman} random subsets rarely balance (${wins}/${TRIALS} ≤ 5%)`,
    wins / TRIALS <= 0.05, wins);
  console.log(`    ${comm.roman} random exact: ${wins}/${TRIALS} (${(100 * wins / TRIALS).toFixed(2)}%)`);

  // never placing anything never settles (empty-pan denial is free,
  // so this bot stalls forever rather than spending assays)
  const est = createState(comm);
  let settled = false;
  for (let i = 0; i < 50; i++) if (assay(comm, est).verdict === 'exact') settled = true;
  check(`${comm.roman} empty-pan bot never settles`, !settled && est.status === 'weighing');
}

// --- M4 ablation: each system load-bearing ---
// False weights (VII, X-XII): the stamps-trusting solver's line
// misses in the real sim by its false count; the true solver
// line lays a false weight. Counterpoise (IX-XII): locking the
// rider at 0 raises par by a weight; the solver line slides it.
// Patience (VIII, X-XII): greedy's miss is priced, the third
// miss ends the commission with an attempt unspent, and the
// solver's first-attempt balance earns the tip.
for (const comm of COMMISSIONS) {
  const sys = systemsFor(comm.index);
  const sol = solve(comm);
  if (sys.falseWeights) {
    const trust = solve(comm, { ignoreFalse: true });
    const tst = createState(comm);
    for (const id of trust.ids) toggleWeight(comm, tst, id);
    for (let i = 0; i < Math.abs(trust.counterpoise); i++)
      slideCounterpoise(comm, tst, Math.sign(trust.counterpoise));
    const tr = assay(comm, tst);
    check(`${comm.roman} ablation false: stamps-trusting line misses, solver lays a false weight`,
      tr.verdict !== 'exact' && sol.falseCount >= 1,
      JSON.stringify({ trust, tr }));
    console.log(`    ${comm.roman} stamps-trusting ${trust.values.join(' + ')} misses ${tr.verdict} by ${tr.amount}`);
  }
  if (sys.counterpoise) {
    const locked = solve(comm, { riderOff: true });
    check(`${comm.roman} ablation rider: locked rider is dearer, solver slides it`,
      locked && locked.par > sol.par && sol.counterpoise !== 0,
      JSON.stringify({ locked: locked && locked.par, par: sol.par }));
    console.log(`    ${comm.roman} rider locked par ${locked.par} vs rider par ${sol.par} (notch ${sol.counterpoise})`);
  }
  if (sys.patience) {
    const gst = createState(comm);
    toggleWeight(comm, gst, comm.weights[0].id);
    let gr = assay(comm, gst);
    const feeAfterOne = gr.fee;
    assay(comm, gst); gr = assay(comm, gst);
    check(`${comm.roman} ablation patience: miss priced, third miss leaves with attempt in hand`,
      feeAfterOne === 2 && gst.status === 'withdrawn' &&
      gst.failReason === 'patience' && gst.assaysLeft === 1,
      JSON.stringify(gr));
    const sst = createState(comm);
    for (const id of sol.ids) toggleWeight(comm, sst, id);
    for (let i = 0; i < Math.abs(sol.counterpoise); i++)
      slideCounterpoise(comm, sst, Math.sign(sol.counterpoise));
    const sr = assay(comm, sst);
    check(`${comm.roman} ablation patience: first-attempt balance earns the tip`,
      sr.verdict === 'exact' && sr.tip === 5 && sr.fee === 0, JSON.stringify(sr));
  }
}
{
  // Touchstone tradeoff (VII): testing a suspect in the trap
  // line identifies the lie for one attempt, leaving enough
  // attempts to settle at par; guessing without it risks the
  // miss. Both lines fit the budget — the choice is real.
  const comm = commissionByIndex(7);
  const sol = solve(comm);
  const st = createState(comm);
  const suspect = sol.ids.find((id) => comm.falseIds.includes(id));
  const tr = useTouchstone(comm, st, suspect);
  for (const id of sol.ids) toggleWeight(comm, st, id);
  const r = assay(comm, st);
  check('VII touchstone-then-settle fits the budget at par',
    tr.verdict === 'false' && r.verdict === 'exact' && st.rank === 'S' &&
    st.attemptsUsed === 2 && st.assaysLeft === 1, JSON.stringify({ tr, r }));
}

console.log(`bot: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
