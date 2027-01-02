// The Assayer's Scales v1.0.0 — tail check: shipped files,
// version strings, identity hygiene.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0, failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log('  PASS ' + name); }
  else { failed++; console.error('  FAIL ' + name + (extra !== undefined ? ' — ' + extra : '')); }
}

for (const f of ['index.html', 'style.css', 'game.js', 'physics.js', 'README.md',
  'docs/DEVLOG.md', 'favicon.svg', 'LICENSE', 'package.json']) {
  check('ships ' + f, fs.existsSync(path.join(ROOT, f)));
}
const pkg = JSON.parse(read('package.json'));
check('package version 1.0.0', pkg.version === '1.0.0', pkg.version);
check('package name assayers-scales', pkg.name === 'assayers-scales');
const index = read('index.html');
check('style cache-bust 1.0.0', index.includes('style.css?v=1.0.0'));
check('game cache-bust 1.0.0', index.includes('game.js?v=1.0.0'));
check('title present', index.includes("The Assayer's Scales"));
check('unpkg three 0.160.0 import map',
  index.includes('https://unpkg.com/three@0.160.0/build/three.module.js'));
check('settings wired in markup',
  index.includes('set-mute') && index.includes('set-motion') &&
  index.includes('set-volume'));
check('ledger-book UI shipped',
  index.includes('id="ledger-book"') && index.includes('id="commission-list"') &&
  index.includes('id="ledger-card"'));
check('rule chips + assay button in HUD',
  index.includes('id="rule-chips"') && index.includes('id="assay-btn"'));
check('touchstone + rider controls in HUD',
  index.includes('id="touchstone-btn"') && index.includes('id="rider-minus-btn"') &&
  index.includes('id="rider-plus-btn"') && index.includes('id="rider-note"'));
const game = read('game.js');
check('game.js header version 1.0.0', game.includes("The Assayer's Scales v1.0.0"));
check('physics import cache-bust 1.0.0', game.includes('physics.js?v=1.0.0'));
check('test hook window.__game', game.includes('window.__game'));
check('DPR capped at 1.5', game.includes('Math.min(window.devicePixelRatio || 1, 1.5)'));
check('deep links supported', game.includes("params.get('level')") &&
  game.includes("params.get('unlock')"));
check('ACES tone mapping', game.includes('ACESFilmicToneMapping'));
check('authored balance/office shipped',
  game.includes('buildPan') && game.includes('buildWeightMesh') &&
  game.includes('counterpoiseMesh') && game.includes('sealProp'));
check('settings persisted', game.includes('assayers-scales-settings'));
check('no neon identity', !/neon/i.test(game) && !/neon/i.test(index));
check('no curfew/buoy leftovers',
  !/curfew|buoy|watchman/i.test(game) && !/curfew|buoy/i.test(index));
const physics = read('physics.js');
check('physics header version 1.0.0', physics.includes("The Assayer's Scales v1.0.0"));
check('physics VERSION 1.0.0', physics.includes("VERSION = '1.0.0'"));
check('commissions I-XII in sim',
  /Dowry Ingot/.test(physics) && /First Casting/.test(physics) &&
  /Arsenal Payroll/.test(physics) && /Glassmaster/.test(physics) &&
  /Strongbox Bar/.test(physics) && /Mint Trial Ingot/.test(physics) &&
  /Guild Trial/.test(physics) && /Prize Bar/.test(physics) &&
  /Crane Master/.test(physics) && /Altar Ingot/.test(physics) &&
  /Sealed Bar/.test(physics) && /Coronation Ingot/.test(physics));
check('depth seeds dressed in game',
  game.includes('touchstoneProp') && game.includes('purseProp') &&
  game.includes('feeSlateProp') && game.includes('counterpoiseNotches'));
check('sim has no DOM', !physics.includes('document.') && !physics.includes('window.'));
check('sim has no Math.random', !physics.includes('Math.random'));
check('depth systems unsealed in sim',
  physics.includes('falseWeights: true, patience: true, counterpoise: true') &&
  physics.includes('useTouchstone') && physics.includes('slideCounterpoise'));
check('system helpers bound',
  physics.includes('touchstone') && physics.includes('patienceAfter') &&
  physics.includes('moveCounterpoise'));
const readme = read('README.md');
check('README play link', readme.includes('https://namdev-muse.github.io/assayers-scales/'));
check('README lists commissions',
  /Dowry Ingot/.test(readme) && /First Casting/.test(readme) &&
  /Arsenal Payroll/.test(readme) && /Glassmaster/.test(readme) &&
  /Strongbox Bar/.test(readme) && /Mint Trial Ingot/.test(readme) &&
  /Guild Trial/.test(readme) && /Prize Bar/.test(readme) &&
  /Crane Master/.test(readme) && /Altar Ingot/.test(readme) &&
  /Sealed Bar/.test(readme) && /Coronation Ingot/.test(readme));
check('README controls', /Shift\+R/.test(readme) && /Space/.test(readme));
check('README depth systems', /touchstone/i.test(readme) &&
  /counterpoise/i.test(readme) && /patience/i.test(readme));

console.log('tail-check: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
