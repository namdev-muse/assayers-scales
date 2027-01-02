// The Assayer's Scales v0.5.0 — headless render check.
// Serves the game locally, drives it through the public keyboard
// input and the __game hook, and captures menu / commission / mid /
// settled / portrait / wide screenshots for the eye-check.
// Asserts no console errors and real state changes.
import path from 'node:path';
import { launchGame, makeChecker, GAME_DIR } from './browser-harness.js';

const SHOTS = path.join(GAME_DIR, 'docs', 'screenshots');
const { check, summary } = makeChecker('render-check');

async function settle(page) {
  await page.waitForFunction(() => !window.__game.state().animating,
    null, { timeout: 15000 });
  await page.waitForTimeout(60);
}
// Move the bench cursor to an index (wrapping right) and press Space.
async function placeIndex(page, index) {
  const st = await page.evaluate(() => window.__game.state());
  let steps = index - st.cursor;
  while (steps > 0) { await page.keyboard.press('ArrowRight'); steps--; }
  while (steps < 0) { await page.keyboard.press('ArrowLeft'); steps++; }
  await page.keyboard.press('Space');
  await settle(page);
}

let failed = 0;
{
  const { page, errors, goto, shot, close } = await launchGame({ width: 1600, height: 900 });
  await goto();
  let st = await page.evaluate(() => window.__game.state());
  check('menu over live assay office', st.screen === 'menu', st.screen);
  check('version hook 0.5.0', await page.evaluate(() => window.__game.version) === '0.5.0');
  check('ledger lists 12 commissions',
    await page.evaluate(() => document.querySelectorAll('.commission-entry').length) === 12);
  check('no sealed entries (full book)', await page.evaluate(() =>
    document.querySelectorAll('.commission-entry.sealed').length) === 0);
  check('settings wired', await page.evaluate(() =>
    !!document.getElementById('set-mute') && !!document.getElementById('set-motion') &&
    !!document.getElementById('set-volume')));
  await page.waitForTimeout(900);
  await shot(path.join(SHOTS, 'menu.png'));

  // Commission I by keyboard: weights 2,4,5,11,12,13,14; solver
  // line 11+13+14 = 38 (indices 3,5,6), par 3.
  await page.evaluate(() => window.__game.start(1));
  await page.waitForTimeout(500);
  st = await page.evaluate(() => window.__game.state());
  check('commission I starts weighing',
    st.screen === 'play' && st.status === 'weighing' && st.total === 0 && st.target === 38);
  check('HUD shows par 3', await page.evaluate(() =>
    document.getElementById('weights-note').textContent.includes('par 3')));
  check('sealed chips shown', await page.evaluate(() =>
    document.getElementById('rule-chips').textContent.includes('false weights') &&
    document.getElementById('rule-chips').textContent.includes('counterpoise')));
  await shot(path.join(SHOTS, 'commission1.png'));

  // Empty-pan assay is a named, free denial.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
  st = await page.evaluate(() => window.__game.state());
  check('empty-pan assay free', st.assaysLeft === 3 && st.status === 'weighing');
  check('empty-pan denial named', await page.evaluate(() =>
    /empty/.test(document.getElementById('readout').textContent)));

  // Place the 2 and assay: too light by 36, one assay spent.
  await placeIndex(page, 0);
  st = await page.evaluate(() => window.__game.state());
  check('Space places cursor weight', st.total === 2 && st.weightsUsed === 1, JSON.stringify(st));
  await shot(path.join(SHOTS, 'mid.png'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__game.state());
  check('miss spends an assay', st.assaysLeft === 2 && st.status === 'weighing');
  check('miss named by exact amount', await page.evaluate(() =>
    /too light by 36/.test(document.getElementById('readout').textContent)));

  // Take it back, then fill the pan (capacity 5) and prove the
  // pan-full denial is named and free.
  await placeIndex(page, 0);
  st = await page.evaluate(() => window.__game.state());
  check('Space again takes it back', st.total === 0 && st.weightsUsed === 0);
  for (const i of [0, 1, 2, 3, 4]) await placeIndex(page, i);
  st = await page.evaluate(() => window.__game.state());
  check('pan holds capacity 5', st.weightsUsed === 5 && st.panCapacity === 5);
  await placeIndex(page, 5);
  st = await page.evaluate(() => window.__game.state());
  check('pan-full denial free', st.weightsUsed === 5);
  check('pan-full named in readout', await page.evaluate(() =>
    /pan is full/.test(document.getElementById('readout').textContent)));

  // Restart via Shift+R twice, then the solver line settles rank S.
  await page.keyboard.press('Shift+R');
  await page.waitForTimeout(200);
  await page.keyboard.press('Shift+R');
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__game.state());
  check('Shift+R twice restarts', st.total === 0 && st.assaysLeft === 3 && st.status === 'weighing');
  for (const i of [3, 5, 6]) await placeIndex(page, i);
  st = await page.evaluate(() => window.__game.state());
  check('solver weights on pan total 38', st.total === 38 && st.weightsUsed === 3, JSON.stringify(st));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1700);
  st = await page.evaluate(() => window.__game.state());
  check('commission I settled at par, rank S',
    st.status === 'settled' && st.rank === 'S' && st.assaysUsed === 1, JSON.stringify(st));
  check('endcard with wax seal shown', await page.evaluate(() =>
    !document.getElementById('endcard').classList.contains('hidden') &&
    document.getElementById('rank-letter').textContent === 'S'));
  await shot(path.join(SHOTS, 'settled.png'));

  // Commission III (hardest at M1) via hook start.
  await page.evaluate(() => window.__game.start(3));
  await page.waitForTimeout(600);
  st = await page.evaluate(() => window.__game.state());
  check('commission III target 54 par 4',
    st.roman === 'III' && st.target === 54 && st.par === 4, JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission3.png'));
  // Greedy line on III (24+22+7=53, indices 8,7,2) misses by 1.
  for (const i of [8, 7, 2]) await placeIndex(page, i);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  check('greedy line on III too light by 1', await page.evaluate(() =>
    /too light by 1/.test(document.getElementById('readout').textContent)));

  // Commission VI (hardest at M2, par 5, 11 bench weights) + seeds.
  await page.evaluate(() => window.__game.start(6));
  await page.waitForTimeout(600);
  st = await page.evaluate(() => window.__game.state());
  check('commission VI target 86 par 5',
    st.roman === 'VI' && st.target === 86 && st.par === 5, JSON.stringify(st));
  check('all three depth seeds on show at VI',
    st.seeds.touchstone && st.seeds.purse && st.seeds.counterpoiseNotches,
    JSON.stringify(st.seeds));
  await page.evaluate(() => window.__game.inspectSeed('touchstone'));
  check('touchstone seed is inert-labelled', await page.evaluate(() =>
    /sealed until Commission VII/.test(document.getElementById('readout').textContent)));
  await shot(path.join(SHOTS, 'commission6.png'));
  // Greedy line on VI (26+23+19+17=85, indices 10,9,8,7) misses by 1.
  for (const i of [10, 9, 8, 7]) await placeIndex(page, i);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  check('greedy line on VI too light by 1', await page.evaluate(() =>
    /too light by 1/.test(document.getElementById('readout').textContent)));
  await shot(path.join(SHOTS, 'commission6-greedy.png'));
  // Solver line (26+23+15+14+8, indices 10,9,6,5,3) settles rank S:
  // take back 19 and 17, lay 15, 14, 8.
  for (const i of [8, 7, 6, 5, 3]) await placeIndex(page, i);
  st = await page.evaluate(() => window.__game.state());
  check('solver weights on pan total 86, five weights',
    st.total === 86 && st.weightsUsed === 5, JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission6-pan.png'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1700);
  st = await page.evaluate(() => window.__game.state());
  check('commission VI settled at par, rank S',
    st.status === 'settled' && st.rank === 'S', JSON.stringify(st));

  // Commission IV: touchstone seed only (purse/notches not yet).
  await page.evaluate(() => window.__game.start(4));
  await page.waitForTimeout(500);
  st = await page.evaluate(() => window.__game.state());
  check('commission IV target 46 par 3, touchstone seed only',
    st.roman === 'IV' && st.target === 46 && st.par === 3 &&
    st.seeds.touchstone && !st.seeds.purse && !st.seeds.counterpoiseNotches,
    JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission4.png'));

  // Commission XII (M4 combined climax: 3 false weights,
  // patience, rider; stamp 128, par 5, 12 bench weights
  // 6,8,9,10,11,12,18,19,20,22,29,40; false stamps 20/29/40).
  await page.evaluate(() => window.__game.start(12));
  await page.waitForTimeout(600);
  st = await page.evaluate(() => window.__game.state());
  check('commission XII target 128 par 5, four attempts, all systems awake',
    st.roman === 'XII' && st.target === 128 && st.par === 5 &&
    st.assaysLeft === 4 && st.systems.falseWeights && st.systems.patience &&
    st.systems.counterpoise, JSON.stringify(st));
  check('live rule chips at XII (nothing sealed)',
    await page.evaluate(() => {
      const t = document.getElementById('rule-chips').textContent;
      return t.includes('false weights') && t.includes('patience') &&
        t.includes('counterpoise') && !t.includes('sealed');
    }));
  check('cursor marker visible in play (M5)', st.cursorMarkerVisible === true);
  check('touchstone + rider controls shown at XII', await page.evaluate(() =>
    !document.getElementById('touchstone-btn').classList.contains('hidden') &&
    !document.getElementById('rider-plus-btn').classList.contains('hidden')));
  await shot(path.join(SHOTS, 'commission12.png'));
  // Greedy line on XII (40+29+22+20+12 stamps 123, true 120 with
  // three false weights aboard, indices 11,10,9,8,5) misses by 8
  // and the fee rises.
  for (const i of [11, 10, 9, 8, 5]) await placeIndex(page, i);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__game.state());
  check('greedy line on XII too light by 8, fee 2',
    st.fee === 2 && st.misses === 1 && await page.evaluate(() =>
      /too light by 8/.test(document.getElementById('readout').textContent)),
    JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission12-greedy.png'));
  // Solver line (40+29+22+20+19 stamps 130, true 127, rider +1):
  // take back 12, lay 19, slide the rider with E.
  for (const i of [5, 7]) await placeIndex(page, i);
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__game.state());
  check('solver weights + rider effective 128, five weights',
    st.total === 130 && st.effectiveTotal === 128 && st.counterpoise === 1 &&
    st.weightsUsed === 5, JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission12-pan.png'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1700);
  st = await page.evaluate(() => window.__game.state());
  check('commission XII settled at par, rank S',
    st.status === 'settled' && st.rank === 'S', JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission12-settled.png'));

  // Commission VIII: patience alone — four attempts, fee priced.
  await page.evaluate(() => window.__game.start(8));
  await page.waitForTimeout(600);
  st = await page.evaluate(() => window.__game.state());
  check('commission VIII patience awake, four attempts',
    st.systems.patience && !st.systems.falseWeights && st.assaysLeft === 4,
    JSON.stringify(st));
  await placeIndex(page, 0); // the 5
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__game.state());
  check('VIII miss raises fee to 2', st.fee === 2 && st.misses === 1 &&
    await page.evaluate(() =>
      /fee rises to 2 ducats/.test(document.getElementById('readout').textContent)),
    JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission8.png'));

  // Commission IX: counterpoise alone — C takes hold, arrows
  // slide. Solver 32+20+15+14+13 stamps 94, rider -1 (indices
  // 10,9,8,7,6).
  await page.evaluate(() => window.__game.start(9));
  await page.waitForTimeout(600);
  st = await page.evaluate(() => window.__game.state());
  check('commission IX counterpoise awake',
    st.systems.counterpoise && !st.systems.falseWeights && st.par === 5,
    JSON.stringify(st));
  for (const i of [10, 9, 8, 7, 6]) await placeIndex(page, i);
  await page.keyboard.press('KeyC');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__game.state());
  check('IX rider held and slid to -1, effective 93',
    st.riderHeld && st.counterpoise === -1 && st.effectiveTotal === 93,
    JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission9.png'));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1700);
  st = await page.evaluate(() => window.__game.state());
  check('commission IX settled at par, rank S',
    st.status === 'settled' && st.rank === 'S', JSON.stringify(st));

  // Commission VII: false weights alone. Bench
  // 4,5,6,8,9,12,15,22,23,27; false stamps 22/27. Test the 27
  // (cursor index 9) on the touchstone with T, then settle the
  // solver line 27+23+9+8 (stamps 67, true 66).
  await page.evaluate(() => window.__game.start(7));
  await page.waitForTimeout(600);
  st = await page.evaluate(() => window.__game.state());
  check('commission VII target 66 par 4, false weights awake',
    st.roman === 'VII' && st.target === 66 && st.par === 4 &&
    st.systems.falseWeights && !st.systems.counterpoise, JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission7.png'));
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('KeyT');
  await page.waitForTimeout(400);
  st = await page.evaluate(() => window.__game.state());
  check('VII touchstone marks the 27 false, costs an attempt',
    st.knownValues[27] === 'false' && st.assaysLeft === 2 &&
    await page.evaluate(() =>
      /27 is FALSE/.test(document.getElementById('readout').textContent)),
    JSON.stringify(st));
  await shot(path.join(SHOTS, 'commission7-touchstone.png'));
  for (const i of [9, 8, 4, 3]) await placeIndex(page, i);
  st = await page.evaluate(() => window.__game.state());
  check('VII solver pan stamps 67, effective 66',
    st.total === 67 && st.effectiveTotal === 66 && st.weightsUsed === 4,
    JSON.stringify(st));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1700);
  st = await page.evaluate(() => window.__game.state());
  check('commission VII settled at par, rank S',
    st.status === 'settled' && st.rank === 'S', JSON.stringify(st));

  check('no console errors (1600x900)', errors.length === 0, errors.join(' | '));
  await close();
}
{
  const { page, errors, goto, shot, close } = await launchGame({ width: 1280, height: 720 });
  await goto();
  await page.waitForTimeout(700);
  await shot(path.join(SHOTS, 'menu-1280.png'));
  await goto('?level=2');
  await page.waitForTimeout(600);
  let st = await page.evaluate(() => window.__game.state());
  check('deep link ?level=2 opens commission II', st.roman === 'II' && st.screen === 'play');
  await shot(path.join(SHOTS, 'commission2-1280.png'));
  // 1280 HUD / left-pan overlap watch-item: hardest bench at 1280.
  await goto('?level=6');
  await page.waitForTimeout(600);
  st = await page.evaluate(() => window.__game.state());
  check('deep link ?level=6 opens commission VI at 1280',
    st.roman === 'VI' && st.screen === 'play');
  await shot(path.join(SHOTS, 'commission6-1280.png'));
  await goto('?level=12');
  await page.waitForTimeout(600);
  st = await page.evaluate(() => window.__game.state());
  check('deep link ?level=12 opens commission XII at 1280',
    st.roman === 'XII' && st.screen === 'play');
  await shot(path.join(SHOTS, 'commission12-1280.png'));
  check('no console errors (1280x720)', errors.length === 0, errors.join(' | '));
  await close();
}
{
  const { page, errors, goto, shot, close } = await launchGame({ width: 2560, height: 1080 });
  await goto('?level=3');
  await page.waitForTimeout(600);
  await shot(path.join(SHOTS, 'wide.png'));
  check('no console errors (2560x1080)', errors.length === 0, errors.join(' | '));
  await close();
}
{
  const { page, errors, goto, shot, close } = await launchGame({ width: 1080, height: 2340 });
  await goto();
  await page.waitForTimeout(600);
  await shot(path.join(SHOTS, 'portrait-menu.png'));
  await page.evaluate(() => window.__game.start(12));
  await page.waitForTimeout(600);
  await shot(path.join(SHOTS, 'portrait.png'));
  check('no console errors (portrait)', errors.length === 0, errors.join(' | '));
  await close();
}
failed = summary();
process.exit(failed ? 1 : 0);
