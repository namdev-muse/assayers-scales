// The Assayer's Scales v0.1.0 — bot certification.
// Per commission: the exact solver settles at par in one assay;
// the greedy largest-first assayer (one strategy, never reconsiders)
// fails II and III; 2000 seeded random subsets almost never balance;
// assaying an empty pan forever never settles.
import {
  COMMISSIONS, createState, toggleWeight, assay, solve, parOf, greedy,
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
  const r = assay(comm, st);
  check(`${comm.roman} solver settles at par ${sol.par} rank S in 1 assay`,
    r.verdict === 'exact' && st.rank === 'S' && r.weightsUsed === parOf(comm),
    JSON.stringify(sol));
  console.log(`    ${comm.roman} solver line: ${sol.values.join(' + ')} = ${comm.target} (par ${sol.par})`);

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

console.log(`bot: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
