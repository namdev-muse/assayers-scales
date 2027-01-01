// The Assayer's Scales v0.1.0 — headless render check.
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
  check('version hook 0.1.0', await page.evaluate(() => window.__game.version) === '0.1.0');
  check('ledger lists 12 commissions',
    await page.evaluate(() => document.querySelectorAll('.commission-entry').length) === 12);
  check('9 sealed entries at M1', await page.evaluate(() =>
    document.querySelectorAll('.commission-entry.sealed').length) === 9);
  check('settings wired', await page.evaluate(() =>
    !!document.getElementById('set-mute') && !!document.getElementById('set-motion') &&
    !!document.getElementById('set-volume')));
  await page.waitForTimeout(900);
  await shot(path.join(SHOTS, 'menu.png'));

  // Commission I by keyboard: weights 2,3,5,11,12,13,14; solver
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
  const st = await page.evaluate(() => window.__game.state());
  check('deep link ?level=2 opens commission II', st.roman === 'II' && st.screen === 'play');
  await shot(path.join(SHOTS, 'commission2-1280.png'));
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
  await page.evaluate(() => window.__game.start(3));
  await page.waitForTimeout(600);
  await shot(path.join(SHOTS, 'portrait.png'));
  check('no console errors (portrait)', errors.length === 0, errors.join(' | '));
  await close();
}
failed = summary();
process.exit(failed ? 1 : 0);
