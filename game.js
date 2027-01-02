// The Assayer's Scales v0.5.0 — 3D assay-office balance puzzle.
// Three.js scene + ledger UI over the pure sim in physics.js.
// One verb: place / take back brass weights on the left pan, then
// assay against the merchant's ingot. Discrete taps only.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  VERSION, COMMISSIONS, SYSTEM_WAKES, systemsFor, createState, toggleWeight,
  assay as assaySim, panTotal, effectivePanTotal, parOf, panCapacity, tiltFor,
  commissionByIndex, useTouchstone, slideCounterpoise,
} from './physics.js?v=0.5.0';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const UNLOCK = params.get('unlock') === '1';

// ---------- settings & progress ----------
const settings = Object.assign(
  { muted: false, reducedMotion: false, volume: 70 },
  JSON.parse(localStorage.getItem('assayers-scales-settings') || '{}'));
const progress = Object.assign({ best: {} },
  JSON.parse(localStorage.getItem('assayers-scales-progress') || '{}'));
function saveSettings() { localStorage.setItem('assayers-scales-settings', JSON.stringify(settings)); }
function saveProgress() { localStorage.setItem('assayers-scales-progress', JSON.stringify(progress)); }

// ---------- renderer / scene ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x10282b);
scene.fog = new THREE.Fog(0x10282b, 16, 30);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
const CAM_POS = new THREE.Vector3(-0.95, 4.7, 11.4);
const CAM_LOOK = new THREE.Vector3(-0.95, 2.45, 0);
camera.position.copy(CAM_POS);
camera.lookAt(CAM_LOOK);
canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());

const hemi = new THREE.HemisphereLight(0xbfd8d4, 0x2a1c12, 0.55);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xffd9a3, 2.0);
key.position.set(-6.5, 8.5, 4.5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -8; key.shadow.camera.right = 8;
key.shadow.camera.top = 9; key.shadow.camera.bottom = -3;
key.shadow.bias = -0.0004;
scene.add(key);
const lampLight = new THREE.PointLight(0xffb45e, 26, 14, 1.9);
lampLight.position.set(-3.1, 5.9, 1.1);
scene.add(lampLight);
const fill = new THREE.PointLight(0x9fc4c8, 7, 18, 1.8);
fill.position.set(5.5, 4.5, 6);
scene.add(fill);

// ---------- canvas textures ----------
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const woodTex = canvasTexture(512, 256, (g, w, h) => {
  g.fillStyle = '#5a3d22'; g.fillRect(0, 0, w, h);
  for (let p = 0; p < 6; p++) {
    g.fillStyle = `hsl(${26 + p * 2}, 42%, ${20 + (p % 3) * 3}%)`;
    g.fillRect(0, p * h / 6, w, h / 6 - 2);
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = `rgba(30,18,8,${0.08 + (i % 5) * 0.03})`;
      g.beginPath();
      const y = p * h / 6 + (i * 37 % (h / 6));
      g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 3, w * .7, y - 3, w, y + 2); g.stroke();
    }
  }
});
woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
const velvetTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#5d1626'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = `rgba(${120 + (i * 13 % 70)},${28 + (i * 7 % 26)},${44 + (i * 11 % 30)},.25)`;
    g.fillRect((i * 67) % w, (i * 113) % h, 2, 2);
  }
  g.strokeStyle = 'rgba(201,162,77,.85)'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24);
  g.lineWidth = 1.6; g.strokeRect(24, 24, w - 48, h - 48);
});
const duskTex = canvasTexture(384, 576, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1d3a5f'); grad.addColorStop(.45, '#7a4a63');
  grad.addColorStop(.78, '#e08a4e'); grad.addColorStop(1, '#f2b26b');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.fillStyle = '#f6eed8'; g.beginPath(); g.arc(w * .72, h * .17, 26, 0, 7); g.fill();
  g.fillStyle = 'rgba(246,238,216,.85)';
  for (let i = 0; i < 60; i++) g.fillRect((i * 53) % w, (i * 97) % (h * .45), 2, 2);
  // Venetian rooftops + campanile silhouette
  g.fillStyle = '#241a2e';
  g.beginPath(); g.moveTo(0, h);
  const roofs = [[0, .80], [.14, .74], [.30, .79], [.44, .72], [.58, .78], [.74, .73], [.88, .79], [1, .75]];
  for (const [x, y] of roofs) { g.lineTo(x * w, y * h); g.lineTo((x + .07) * w, (y - .035) * h); }
  g.lineTo(w, h); g.closePath(); g.fill();
  g.fillRect(w * .60, h * .42, w * .075, h * .38);
  g.beginPath(); g.moveTo(w * .585, h * .42); g.lineTo(w * .637, h * .32); g.lineTo(w * .69, h * .42); g.fill();
  g.fillStyle = '#ffd98a';
  for (let i = 0; i < 34; i++) g.fillRect((i * 71) % w, h * (.78 + (i * 29 % 18) / 100), 4, 6);
});
function numeralTexture(text, fg = '#3a2a10', bg = '#c9a24d') {
  return canvasTexture(192, 192, (g, w, h) => {
    g.fillStyle = bg; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, 7); g.fill();
    g.strokeStyle = fg; g.lineWidth = 5;
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 10, 0, 7); g.stroke();
    g.lineWidth = 2; g.setLineDash([4, 5]);
    g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 22, 0, 7); g.stroke();
    g.setLineDash([]);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${text.length > 1 ? 84 : 104}px Georgia, serif`;
    g.fillText(text, w / 2, h / 2 + 4);
  });
}
const pageTex = canvasTexture(256, 256, (g, w, h) => {
  g.fillStyle = '#f0e3c5'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(107,83,34,.55)'; g.lineWidth = 1.4;
  for (let y = 34; y < h - 20; y += 22) { g.beginPath(); g.moveTo(24, y); g.lineTo(w - 24 - (y % 44), y); g.stroke(); }
  g.fillStyle = '#7d2233'; g.beginPath(); g.arc(w - 52, h - 48, 22, 0, 7); g.fill();
});

// M5 PEAK pass: authored wall/floor/panel art so no surface is a
// flat fill and no gold frame hangs empty.
const wallTex = canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#17494c'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const cx = x * 64 + 32, cy = y * 64 + 32;
    g.strokeStyle = 'rgba(201,162,77,.16)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, cy - 22); g.lineTo(cx + 16, cy);
    g.lineTo(cx, cy + 22); g.lineTo(cx - 16, cy); g.closePath(); g.stroke();
    g.fillStyle = 'rgba(246,238,216,.10)';
    g.beginPath(); g.arc(cx, cy, 3.5, 0, 7); g.fill();
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${10 + i % 30},${52 + i % 34},${54 + i % 30},.22)`;
    g.fillRect((i * 67) % w, (i * 113) % h, 3, 3);
  }
});
wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(3, 2);
const parquetTex = canvasTexture(512, 512, (g, w, h) => {
  g.fillStyle = '#4a3018'; g.fillRect(0, 0, w, h);
  const cell = 128;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    const horiz = (x + y) % 2 === 0;
    for (let p = 0; p < 4; p++) {
      g.fillStyle = `hsl(${25 + ((x * 7 + y * 3 + p) % 5)},44%,${19 + ((x + y + p) % 4) * 3}%)`;
      if (horiz) g.fillRect(x * cell + 2, y * cell + p * 32 + 2, cell - 4, 28);
      else g.fillRect(x * cell + p * 32 + 2, y * cell + 2, 28, cell - 4);
    }
    g.strokeStyle = 'rgba(20,12,5,.75)'; g.lineWidth = 3;
    g.strokeRect(x * cell + 1, y * cell + 1, cell - 2, cell - 2);
  }
});
parquetTex.wrapS = parquetTex.wrapT = THREE.RepeatWrapping; parquetTex.repeat.set(3, 2);
function panelArtTexture(kind) {
  return canvasTexture(384, 576, (g, w, h) => {
    if (kind === 'chart') { // lagoon chart, trade routes
      g.fillStyle = '#e8d9b0'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#7fa8a0';
      g.beginPath(); g.moveTo(0, h * .62);
      for (let x = 0; x <= 8; x++) g.lineTo(x * w / 8, h * (.58 + Math.sin(x * 1.7) * .07));
      g.lineTo(w, h); g.lineTo(0, h); g.fill();
      g.fillStyle = '#c9b078';
      for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse((i * 83) % w, h * (.66 + (i % 4) * .07), 34, 13, .3, 0, 7); g.fill(); }
      g.strokeStyle = '#7d2233'; g.lineWidth = 3; g.setLineDash([9, 7]);
      g.beginPath(); g.moveTo(w * .12, h * .88);
      g.bezierCurveTo(w * .4, h * .55, w * .55, h * .8, w * .86, h * .34); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#17393b'; g.textAlign = 'center';
      g.font = 'bold 34px Georgia, serif'; g.fillText('LAGUNA', w / 2, 58);
      g.font = 'italic 25px Georgia, serif'; g.fillText('routes of the Republic', w / 2, 96);
      g.strokeStyle = '#8a6a2f'; g.lineWidth = 2;
      g.beginPath(); g.arc(w * .8, h * .2, 42, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(w * .8, h * .2 - 52); g.lineTo(w * .8 + 12, h * .2); g.lineTo(w * .8, h * .2 + 52); g.lineTo(w * .8 - 12, h * .2); g.closePath();
      g.fillStyle = '#7d2233'; g.fill();
    } else if (kind === 'table') { // assay table of weights
      g.fillStyle = '#efe2c4'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#17393b'; g.textAlign = 'center';
      g.font = 'bold 33px Georgia, serif'; g.fillText('TABLE OF WEIGHTS', w / 2, 56);
      g.font = 'italic 24px Georgia, serif'; g.fillStyle = '#6b5322';
      g.fillText('true stamps of the office', w / 2, 92);
      const rows = [['I', '2 · 4 · 5'], ['II', '7 · 8 · 12'], ['III', '11 · 13 · 14'],
        ['IV', '16 · 18 · 19'], ['V', '20 · 22 · 24'], ['VI', '26 · 29 · 40']];
      rows.forEach(([r, v], i) => {
        const y = 150 + i * 62;
        g.strokeStyle = 'rgba(107,83,34,.55)'; g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(36, y + 16); g.lineTo(w - 36, y + 16); g.stroke();
        g.fillStyle = '#7d2233'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'left';
        g.fillText(r, 48, y);
        g.fillStyle = '#2b2118'; g.font = '29px Georgia, serif'; g.textAlign = 'right';
        g.fillText(v, w - 48, y);
      });
      g.fillStyle = '#7d2233'; g.beginPath(); g.arc(w / 2, h - 52, 30, 0, 7); g.fill();
      g.fillStyle = '#f6eed8'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center';
      g.fillText('§', w / 2, h - 42);
    } else if (kind === 'portrait') { // the Doge, silhouette portrait
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#2a4a52'); grad.addColorStop(1, '#12282c');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(201,162,77,.28)';
      g.beginPath(); g.arc(w / 2, h * .4, 118, 0, 7); g.fill();
      g.fillStyle = '#d9b48c';
      g.beginPath(); g.arc(w / 2, h * .38, 58, 0, 7); g.fill(); // face
      g.fillStyle = '#e8e2d4'; // white beard
      g.beginPath(); g.moveTo(w / 2 - 46, h * .4);
      g.quadraticCurveTo(w / 2, h * .62, w / 2 + 46, h * .4);
      g.quadraticCurveTo(w / 2, h * .5, w / 2 - 46, h * .4); g.fill();
      g.fillStyle = '#7d2233'; // ducal cap, burgundy with gold band
      g.beginPath(); g.moveTo(w / 2 - 60, h * .345);
      g.quadraticCurveTo(w / 2 + 26, h * .15, w / 2 + 78, h * .3);
      g.quadraticCurveTo(w / 2, h * .395, w / 2 - 60, h * .345); g.fill();
      g.strokeStyle = '#c9a24d'; g.lineWidth = 7;
      g.beginPath(); g.moveTo(w / 2 - 58, h * .35);
      g.quadraticCurveTo(w / 2, h * .4, w / 2 + 66, h * .315); g.stroke();
      g.beginPath(); g.moveTo(w * .18, h); // robes
      g.quadraticCurveTo(w / 2, h * .52, w * .82, h); g.closePath(); g.fill();
      g.fillStyle = '#7d2233';
      g.beginPath(); g.moveTo(w * .3, h); g.quadraticCurveTo(w / 2, h * .6, w * .7, h); g.closePath(); g.fill();
      g.strokeStyle = '#c9a24d'; g.lineWidth = 5;
      g.beginPath(); g.arc(w / 2, h * .72, 54, .25, Math.PI - .25); g.stroke();
      g.fillStyle = '#e8d9b0'; g.textAlign = 'center';
      g.font = 'italic 26px Georgia, serif';
      g.fillText('by grace of the Republic', w / 2, h - 34);
    } else { // ducat chart
      g.fillStyle = '#e8d9b0'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#17393b'; g.textAlign = 'center';
      g.font = 'bold 33px Georgia, serif'; g.fillText('THE DUCAT', w / 2, 56);
      g.font = 'italic 24px Georgia, serif'; g.fillStyle = '#6b5322';
      g.fillText('fineness · 993 of 1000', w / 2, 92);
      for (let i = 0; i < 6; i++) {
        const cx = w * (.28 + (i % 2) * .44), cy = 190 + Math.floor(i / 2) * 128, r = 52 - i * 3;
        g.fillStyle = '#c9a24d'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
        g.strokeStyle = '#8a6a2f'; g.lineWidth = 3;
        g.beginPath(); g.arc(cx, cy, r - 9, 0, 7); g.stroke();
        g.fillStyle = '#5d4210'; g.font = `bold ${r}px Georgia, serif`;
        g.fillText(['§', 'D', '✦', '§', 'D', '✦'][i], cx, cy + r * .36);
      }
    }
    g.strokeStyle = 'rgba(90,64,24,.8)'; g.lineWidth = 6; g.strokeRect(4, 4, w - 8, h - 8);
  });
}

// ---------- materials ----------
const M = {
  tealWall: new THREE.MeshStandardMaterial({ map: wallTex, roughness: .92 }),
  tealDark: new THREE.MeshStandardMaterial({ color: 0x0f3438, roughness: .95 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x8a6a2f, roughness: .55, metalness: .55 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: .78 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x3d2817, roughness: .85 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb98a3e, roughness: .32, metalness: .9 }),
  brassBright: new THREE.MeshStandardMaterial({ color: 0xd9ae55, roughness: .22, metalness: .95 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xe3b34e, roughness: .26, metalness: .95 }),
  iron: new THREE.MeshStandardMaterial({ color: 0x33383c, roughness: .5, metalness: .8 }),
  velvet: new THREE.MeshStandardMaterial({ map: velvetTex, roughness: .98 }),
  parchment: new THREE.MeshStandardMaterial({ map: pageTex, roughness: .9 }),
  wax: new THREE.MeshStandardMaterial({ color: 0x7d2233, roughness: .45 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x9fc4c8, roughness: .12, metalness: .1, transparent: true, opacity: .4 }),
};
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 28) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

// ---------- the office ----------
const office = new THREE.Group();
scene.add(office);
{
  const wall = box(22, 17, .3, M.tealWall, 0, 6.2, -3.4); wall.castShadow = false; office.add(wall);
  // upper frieze + ceiling beams fill the tall (portrait) frame
  office.add(box(22, .5, .34, M.tealDark, 0, 9.35, -3.36));
  office.add(box(22, .12, .38, M.trim, 0, 9.05, -3.34));
  for (let i = 0; i < 9; i++) {
    const rosette = cyl(.17, .17, .08, M.trim, -8 + i * 2, 9.35, -3.16, 20);
    rosette.rotation.x = Math.PI / 2; office.add(rosette);
  }
  for (const bx of [-6.5, 6.5]) office.add(box(.42, .5, 6, M.woodDark, bx, 10.4, -.6));
  const wainscot = box(19, 1.7, .16, M.tealDark, 0, .85, -3.2); office.add(wainscot);
  office.add(box(19, .12, .2, M.trim, 0, 1.76, -3.18));
  // panel mouldings, each filled with authored office art (M5:
  // no gold frame hangs empty)
  const panelKinds = ['chart', 'table', 'portrait', 'ducat'];
  [-7.6, -1.9, 1.9, 7.6].forEach((px, pi) => {
    const panel = new THREE.Group();
    const art = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 3.66),
      new THREE.MeshStandardMaterial({ map: panelArtTexture(panelKinds[pi]), roughness: .88 }));
    art.position.z = -.015; art.receiveShadow = true;
    panel.add(art);
    panel.add(box(2.56, .1, .09, M.trim, 0, 1.9, 0), box(2.56, .1, .09, M.trim, 0, -1.9, 0),
      box(.1, 3.9, .09, M.trim, -1.25, 0, 0), box(.1, 3.9, .09, M.trim, 1.25, 0, 0));
    panel.position.set(px, 4.9, -3.22);
    office.add(panel);
  });
  // burgundy guild banners flanking the office
  for (const bx of [-6.35, 6.35]) {
    const bannerMesh = box(1.05, 2.7, .05, M.velvet, bx, 7.0, -3.18);
    office.add(bannerMesh);
    office.add(cyl(.035, .035, 1.35, M.brass, bx, 8.42, -3.14, 10)).children;
    const rod = office.children[office.children.length - 1];
    rod.rotation.z = Math.PI / 2;
    const crest = cyl(.3, .3, .07, M.brassBright, bx, 7.45, -3.12, 28);
    crest.rotation.x = Math.PI / 2; office.add(crest);
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 18),
    new THREE.MeshStandardMaterial({ map: parquetTex, roughness: .82 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = 3; floor.receiveShadow = true;
  office.add(floor);
  // great rug under the bench — foreground layer, not bare boards
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 5.6),
    new THREE.MeshStandardMaterial({ map: velvetTex, roughness: .98 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, .015, 2.4);
  rug.receiveShadow = true; office.add(rug);
  // foreground strongboxes + ingot crate at the frame edges
  for (const [fx, fz, ry] of [[-6.1, 3.2, .4], [6.2, 3.4, -.35]]) {
    const crate = new THREE.Group();
    crate.add(box(1.35, .8, .95, M.wood, 0, .4, 0));
    crate.add(box(1.42, .1, 1.02, M.woodDark, 0, .84, 0));
    crate.add(box(.16, .82, 1.0, M.iron, -.42, .41, 0));
    crate.add(box(.16, .82, 1.0, M.iron, .42, .41, 0));
    crate.add(box(.72, .3, .46, M.gold, -.1, 1.04, 0));
    crate.position.set(fx, 0, fz); crate.rotation.y = ry;
    office.add(crate);
  }

  // arched window, dusk over the rooftops
  const win = new THREE.Group();
  const archShape = new THREE.Shape();
  archShape.moveTo(-.95, -1.9); archShape.lineTo(-.95, .75);
  archShape.absarc(0, .75, .95, Math.PI, 0, true);
  archShape.lineTo(.95, -1.9); archShape.closePath();
  const sky = new THREE.Mesh(new THREE.ShapeGeometry(archShape),
    new THREE.MeshBasicMaterial({ map: duskTex }));
  win.add(sky);
  const framePts = archShape.getPoints(40);
  const frame = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(framePts.map((p) => new THREE.Vector3(p.x, p.y, .03))),
    new THREE.LineBasicMaterial({ color: 0xc9a24d }));
  win.add(frame);
  win.add(box(.07, 3.7, .07, M.woodDark, 0, -.15, .04));
  win.add(box(1.9, .07, .07, M.woodDark, 0, .75, .04));
  win.add(box(1.9, .07, .07, M.woodDark, 0, -.75, .04));
  win.add(box(2.25, .14, .34, M.woodDark, 0, -1.98, .1));
  win.position.set(-4.85, 4.55, -3.2);
  office.add(win);

  // shelves with jars, books, strongboxes
  const shelf = new THREE.Group();
  const jarCols = [0x2e6b5e, 0x7d4a2a, 0x33526e, 0x6d1a2b, 0x8a6a2f];
  for (let s = 0; s < 3; s++) {
    const y = s * 1.25;
    shelf.add(box(3.1, .1, .62, M.wood, 0, y, 0));
    for (let i = 0; i < 5; i++) {
      const x = -1.25 + i * .62, kind = (s * 5 + i) % 3;
      if (kind === 0) {
        const jarMat = new THREE.MeshStandardMaterial({ color: jarCols[(s + i) % 5], roughness: .35 });
        shelf.add(cyl(.17, .2, .52, jarMat, x, y + .31, 0));
        shelf.add(cyl(.13, .15, .1, M.brass, x, y + .62, 0));
      } else if (kind === 1) {
        for (let b = 0; b < 3; b++) {
          const bookMat = new THREE.MeshStandardMaterial({ color: jarCols[(s + i + b) % 5], roughness: .8 });
          const book = box(.13, .58 - b * .05, .42, bookMat, x - .15 + b * .16, y + .34, 0);
          book.rotation.z = b === 2 ? -.1 : 0;
          shelf.add(book);
        }
      } else {
        shelf.add(box(.46, .3, .4, M.woodDark, x, y + .2, 0));
        shelf.add(box(.48, .06, .42, M.brass, x, y + .38, 0));
        shelf.add(cyl(.05, .05, .05, M.brassBright, x, y + .2, .22));
      }
    }
  }
  shelf.position.set(4.95, 3.1, -3.0);
  office.add(shelf);

  // hanging lamp
  const lamp = new THREE.Group();
  lamp.add(cyl(.018, .018, 2.4, M.iron, 0, 1.55, 0, 8));
  const shade = new THREE.Mesh(new THREE.ConeGeometry(.62, .55, 32, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x8a6a2f, roughness: .4, metalness: .8, side: THREE.DoubleSide }));
  shade.position.y = .28; shade.castShadow = true; lamp.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.15, 20, 16),
    new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb45e, emissiveIntensity: 2.6 }));
  bulb.position.y = .05; lamp.add(bulb);
  lamp.position.set(-3.1, 5.85, 1.1);
  office.add(lamp);
  const haloTex = canvasTexture(128, 128, (g, w, h) => {
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,205,130,.85)');
    grad.addColorStop(.4, 'rgba(255,180,94,.28)');
    grad.addColorStop(1, 'rgba(255,180,94,0)');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.scale.set(2.6, 2.6, 1); halo.position.set(-3.1, 5.9, 1.1);
  office.add(halo);
  // dusk shaft from the arched window across the bench
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 6.4),
    new THREE.MeshBasicMaterial({ color: 0xf2a65e, transparent: true, opacity: .07,
      depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  shaft.position.set(-3.7, 3.4, -1.4); shaft.rotation.set(.5, .25, .42);
  office.add(shaft);

  // bench
  const bench = new THREE.Group();
  bench.add(box(9.6, .34, 3.6, M.wood, 0, .86, .25));
  bench.add(box(9.9, .12, 3.85, M.woodDark, 0, .66, .25));
  for (const [lx, lz] of [[-4.4, -1.2], [4.4, -1.2], [-4.4, 1.7], [4.4, 1.7]])
    bench.add(box(.34, .72, .34, M.woodDark, lx, .3, lz));
  const runner = box(7.9, .055, 2.25, M.velvet, 0, 1.055, -.05);
  bench.add(runner);
  office.add(bench);

  // ledger book, inkwell, coin stacks, gem dish on the bench
  const book = new THREE.Group();
  book.add(box(1.25, .09, .92, M.wax, 0, .045, 0));
  const pages = box(1.16, .07, .84, M.parchment, .02, .1, 0); book.add(pages);
  book.position.set(-4.18, 1.03, .08); book.rotation.y = .38;
  office.add(book);
  office.add(cyl(.13, .16, .2, M.iron, -3.15, 1.13, 1.25));
  office.add(cyl(.09, .09, .04, new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: .2 }), -3.15, 1.24, 1.25));
  for (let s = 0; s < 3; s++)
    for (let i = 0; i < 4 + s * 2; i++)
      office.add(cyl(.14, .14, .035, M.gold, 3.55 + s * .42, 1.05 + i * .037, -.95 + (s % 2) * .3));
  const dish = cyl(.42, .26, .12, M.brass, -3.8, 1.09, -.85);
  office.add(dish);
  const gemCols = [0x1d7a5a, 0x8e2438, 0x24508e];
  gemCols.forEach((c, i) => {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(.13),
      new THREE.MeshStandardMaterial({ color: c, roughness: .15, metalness: .2, emissive: c, emissiveIntensity: .25 }));
    gem.position.set(-3.95 + i * .17, 1.22, -.85 + (i % 2) * .14);
    gem.castShadow = true; office.add(gem);
  });
}

// wax seal stamp (click to assay)
const sealProp = new THREE.Group();
{
  const waxDisc = cyl(.34, .38, .09, M.wax, 0, .045, 0, 36); sealProp.add(waxDisc);
  sealProp.add(cyl(.1, .14, .3, M.brass, 0, .24, 0));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.17, 22, 16), M.woodDark);
  knob.position.y = .48; knob.castShadow = true; sealProp.add(knob);
  sealProp.position.set(4.32, 1.03, .55);
  sealProp.traverse((o) => { o.userData.seal = true; });
  office.add(sealProp);
}

// ---------- the great balance ----------
const BENCH_Y = 1.03;
const balance = new THREE.Group();
office.add(balance);
let beamGroup, leftPan, rightPan, counterpoiseMesh, counterpoiseNotches, ingotStampMat;
{
  // stepped base + column + finial
  balance.add(cyl(.95, 1.15, .18, M.woodDark, 0, BENCH_Y + .09, -.1, 36));
  balance.add(cyl(.62, .8, .2, M.brass, 0, BENCH_Y + .27, -.1, 36));
  balance.add(cyl(.13, .2, 3.1, M.brass, 0, BENCH_Y + 1.9, -.1, 24));
  balance.add(cyl(.3, .3, .14, M.brassBright, 0, BENCH_Y + .55, -.1, 28));
  balance.add(cyl(.26, .26, .12, M.brassBright, 0, BENCH_Y + 3.1, -.1, 28));
  const finial = new THREE.Mesh(new THREE.SphereGeometry(.17, 22, 16), M.brassBright);
  finial.position.set(0, BENCH_Y + 3.78, -.1); finial.castShadow = true; balance.add(finial);

  beamGroup = new THREE.Group();
  beamGroup.position.set(0, BENCH_Y + 3.42, -.1);
  const beam = cyl(.055, .055, 5.9, M.brass, 0, 0, 0, 16);
  beam.rotation.z = Math.PI / 2; beamGroup.add(beam);
  beamGroup.add(cyl(.16, .16, .2, M.brassBright, 0, 0, 0, 24));
  for (const sx of [-2.95, 2.95]) {
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.11, 18, 14), M.brassBright);
    tip.position.set(sx, 0, 0); tip.castShadow = true; beamGroup.add(tip);
  }
  // pointer needle hanging below the pivot
  const needle = cyl(.012, .03, .95, M.iron, 0, -.5, .12, 8);
  beamGroup.add(needle);
  // graduated arc the needle reads against (state owned by the beam)
  const arc = new THREE.Mesh(new THREE.TorusGeometry(.98, .022, 8, 40, Math.PI * .62), M.brassBright);
  arc.position.set(0, 0, .12); arc.rotation.z = Math.PI * 1.19; // arc centred under the pivot beamGroup.add(arc);
  for (let i = -4; i <= 4; i++) {
    const a = -Math.PI / 2 + i * .16;
    beamGroup.add(box(.03, i === 0 ? .2 : .12, .03, i === 0 ? M.wax : M.brassBright,
      Math.cos(a) * .98, Math.sin(a) * .98, .12));
  }
  const needleTip = new THREE.Mesh(new THREE.ConeGeometry(.055, .16, 12), M.wax);
  needleTip.position.set(0, -1.02, .12); needleTip.rotation.x = Math.PI; beamGroup.add(needleTip);
  // counterpoise rider (sealed until IX — rides at centre). From
  // Commission VI it is dressed (burgundy enamel collar) and the
  // beam carries its −2..+2 scale notches, still inert.
  counterpoiseMesh = new THREE.Group();
  counterpoiseMesh.add(cyl(.13, .16, .3, M.iron, 0, -.05, 0, 20));
  const riderRing = new THREE.Mesh(new THREE.TorusGeometry(.1, .028, 10, 24), M.brassBright);
  riderRing.position.y = .16; counterpoiseMesh.add(riderRing);
  const riderCollar = cyl(.175, .175, .09, M.wax, 0, -.16, 0, 24);
  counterpoiseMesh.add(riderCollar);
  counterpoiseMesh.position.set(0, .02, 0);
  counterpoiseMesh.traverse((o) => { o.userData.seed = 'counterpoise'; });
  beamGroup.add(counterpoiseMesh);
  counterpoiseNotches = new THREE.Group();
  for (let step = -2; step <= 2; step++) {
    const tick = box(.035, step === 0 ? .3 : .2, .035,
      step === 0 ? M.wax : M.brassBright, step * .42, .14, 0);
    counterpoiseNotches.add(tick);
    const label = new THREE.Mesh(new THREE.CircleGeometry(.11, 20),
      new THREE.MeshStandardMaterial({
        map: numeralTexture(step > 0 ? '+' + step : String(step), '#f6eed8', '#17393b'),
        roughness: .6 }));
    label.position.set(step * .42, .46, step === 0 ? .24 : .02);
    counterpoiseNotches.add(label);
  }
  counterpoiseNotches.visible = false;
  beamGroup.add(counterpoiseNotches);
  balance.add(beamGroup);

  function buildPan(sideX) {
    const pan = new THREE.Group();
    pan.position.set(sideX, 0, 0);
    const dishY = -1.78;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + .5;
      const top = new THREE.Vector3(0, -.05, 0);
      const bot = new THREE.Vector3(Math.cos(a) * .82, dishY + .12, Math.sin(a) * .82);
      const len = top.distanceTo(bot);
      const chain = cyl(.016, .016, len, M.iron, 0, 0, 0, 6);
      chain.position.copy(top).add(bot).multiplyScalar(.5);
      chain.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
        bot.clone().sub(top).normalize());
      pan.add(chain);
      for (let l = 1; l < 6; l++) {
        const link = new THREE.Mesh(new THREE.TorusGeometry(.045, .013, 6, 12), M.brass);
        link.position.copy(top).lerp(bot, l / 6);
        link.rotation.y = a + l * .7;
        pan.add(link);
      }
    }
    const dishPts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      dishPts.push(new THREE.Vector2(.12 + t * .78, Math.pow(t, 2.2) * .3));
    }
    const dish = new THREE.Mesh(new THREE.LatheGeometry(dishPts, 40),
      new THREE.MeshStandardMaterial({ color: 0xc9a24d, roughness: .3, metalness: .92, side: THREE.DoubleSide }));
    dish.position.y = dishY; dish.castShadow = true; dish.receiveShadow = true;
    pan.add(dish);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.9, .035, 10, 44), M.brassBright);
    rim.rotation.x = Math.PI / 2; rim.position.y = dishY + .3; rim.castShadow = true;
    pan.add(rim);
    pan.userData.dishY = dishY;
    beamGroup.add(pan);
    return pan;
  }
  leftPan = buildPan(-2.72);
  rightPan = buildPan(2.72);

  // merchant's ingot on the right pan, stamped with the target
  const ingot = new THREE.Group();
  const body = box(1.05, .42, .62, M.gold, 0, .21, 0); ingot.add(body);
  const crown = box(.82, .2, .46, M.gold, 0, .5, 0); ingot.add(crown);
  ingotStampMat = new THREE.MeshStandardMaterial({ map: numeralTexture('38', '#5d4210', '#e3b34e'), roughness: .35, metalness: .6 });
  const stamp = new THREE.Mesh(new THREE.CircleGeometry(.27, 32), ingotStampMat);
  stamp.position.set(0, .24, .315); ingot.add(stamp);
  for (const hx of [-.38, .38]) {
    const mark = new THREE.Mesh(new THREE.CircleGeometry(.085, 20),
      new THREE.MeshStandardMaterial({ map: numeralTexture('§', '#5d4210', '#e3b34e'), roughness: .35, metalness: .6 }));
    mark.position.set(hx, .24, .315); ingot.add(mark);
  }
  const ingotTop = new THREE.Mesh(new THREE.CircleGeometry(.2, 28),
    new THREE.MeshStandardMaterial({ map: numeralTexture('§', '#5d4210', '#e3b34e'), roughness: .35, metalness: .6 }));
  ingotTop.rotation.x = -Math.PI / 2; ingotTop.position.y = .605; ingot.add(ingotTop);
  ingot.position.set(0, rightPan.userData.dishY + .1, 0);
  ingot.rotation.y = -.12;
  rightPan.add(ingot);
}

const moteTex = canvasTexture(64, 64, (g) => {
  const grad = g.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(.55, 'rgba(255,255,255,.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
});
// dust motes in the lamplight
let dust, dustPos;
{
  const N = 260;
  dustPos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    dustPos[i * 3] = -5 + (i * 37 % 100) / 10;
    dustPos[i * 3 + 1] = 1.2 + (i * 53 % 55) / 10;
    dustPos[i * 3 + 2] = -2 + (i * 29 % 45) / 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dust = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xffd98a, size: .05, map: moteTex, transparent: true, opacity: .5,
    depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);
}

// ---------- depth seeds (M2: visible, inert, labelled) ----------
// Touchstone from IV, merchant's purse + fee slate from V, dressed
// counterpoise + notches from VI. Clicking one names its seal; the
// systems themselves wake VII/VIII/IX at M4.
function slateTexture(title, lines) {
  return canvasTexture(384, 256, (g, w, h) => {
    g.fillStyle = '#f0e3c5'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a6a2f'; g.lineWidth = 4; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#17393b'; g.textAlign = 'center';
    g.font = 'bold 40px Georgia, serif';
    g.fillText(title, w / 2, 62);
    g.strokeStyle = 'rgba(107,83,34,.6)'; g.lineWidth = 1.6;
    lines.forEach((line, i) => {
      const y = 112 + i * 44;
      g.beginPath(); g.moveTo(36, y + 12); g.lineTo(w - 36, y + 12); g.stroke();
      g.fillStyle = '#5d4a26'; g.font = 'italic 30px Georgia, serif';
      g.fillText(line, w / 2, y);
    });
  });
}
const touchstoneProp = new THREE.Group();
let touchstoneFaceMat, feeSlateFaceMat;
{
  const slab = box(.92, .14, .6,
    new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: .32, metalness: .15 }),
    0, .07, 0);
  touchstoneProp.add(slab);
  const touchstoneFace = (sub) => canvasTexture(384, 256, (g, w, h) => {
        g.fillStyle = '#22262a'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 7; i++) { // gold test streaks
          g.strokeStyle = `rgba(217,174,85,${.95 - i * .11})`; g.lineWidth = 9 - i;
          g.beginPath(); g.moveTo(48, 52 + i * 17); g.lineTo(w - 48, 40 + i * 17); g.stroke();
        }
        g.fillStyle = '#f6eed8'; g.textAlign = 'center';
        g.font = 'bold 37px Georgia, serif';
        g.fillText('TOUCHSTONE', w / 2, h - 58);
        g.font = 'italic 31px Georgia, serif'; g.fillStyle = '#c9a24d';
        g.fillText(sub, w / 2, h - 18);
      });
  touchstoneFaceMat = new THREE.MeshStandardMaterial({
    map: touchstoneFace('sealed · wakes VII'), roughness: .35 });
  touchstoneFaceMat.userData = {
    sealed: touchstoneFaceMat.map,
    awake: touchstoneFace('test a weight · T'),
  };
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.86, .54), touchstoneFaceMat);
  face.rotation.x = -Math.PI / 2; face.position.y = .145;
  touchstoneProp.add(face);
  const hitPad = new THREE.Mesh(new THREE.BoxGeometry(1.25, .55, .95),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hitPad.position.y = .26;
  touchstoneProp.add(hitPad);
  touchstoneProp.position.set(-4.3, BENCH_Y, 1.02);
  touchstoneProp.rotation.y = .3;
  touchstoneProp.traverse((o) => { o.userData.seed = 'touchstone'; });
  touchstoneProp.visible = false;
  office.add(touchstoneProp);
}
const purseProp = new THREE.Group();
{
  const pouch = new THREE.Mesh(new THREE.SphereGeometry(.34, 26, 20), M.velvet);
  pouch.scale.set(1, .92, 1); pouch.position.y = .3;
  pouch.castShadow = true; pouch.receiveShadow = true;
  purseProp.add(pouch);
  purseProp.add(cyl(.13, .2, .2, M.velvet, 0, .62, 0, 20));
  const cord = new THREE.Mesh(new THREE.TorusGeometry(.15, .03, 8, 24), M.brassBright);
  cord.rotation.x = Math.PI / 2; cord.position.y = .55; purseProp.add(cord);
  for (let i = 0; i < 5; i++)
    purseProp.add(cyl(.11, .11, .03, M.gold, -.42 + (i % 3) * .2, .03 + Math.floor(i / 3) * .035, .3));
  purseProp.position.set(4.32, BENCH_Y, -.82);
  purseProp.traverse((o) => { o.userData.seed = 'purse'; });
  purseProp.visible = false;
  office.add(purseProp);
}
const feeSlateProp = new THREE.Group();
{
  const board = box(.86, .6, .05, M.woodDark, 0, .34, 0);
  feeSlateProp.add(board);
  feeSlateFaceMat = new THREE.MeshStandardMaterial({
    map: slateTexture('ASSAY FEE', ['miss · +2 ducats', 'sealed · wakes VIII']),
    roughness: .85 });
  feeSlateFaceMat.userData = {
    sealed: feeSlateFaceMat.map,
    awake: slateTexture('ASSAY FEE', ['miss · +2 ducats', 'third miss · he leaves']),
  };
  const face = new THREE.Mesh(new THREE.PlaneGeometry(.78, .52), feeSlateFaceMat);
  face.position.set(0, .34, .032);
  feeSlateProp.add(face);
  feeSlateProp.add(box(.7, .06, .3, M.woodDark, 0, .03, .05));
  feeSlateProp.scale.setScalar(1.28);
  feeSlateProp.position.set(4.52, BENCH_Y, 1.42);
  feeSlateProp.rotation.y = -.42;
  feeSlateProp.rotation.x = -.1;
  feeSlateProp.traverse((o) => { o.userData.seed = 'purse'; });
  feeSlateProp.visible = false;
  office.add(feeSlateProp);
}
function updateSeeds() {
  const sys = systemsFor(comm.index);
  touchstoneProp.visible = comm.index >= 4;
  purseProp.visible = comm.index >= 5;
  feeSlateProp.visible = comm.index >= 5;
  counterpoiseNotches.visible = comm.index >= 6;
  // The instruments' faces tell the truth about their rule:
  // sealed wording before the wake commission, working wording
  // wherever the system is awake on this bench.
  touchstoneFaceMat.map = sys.falseWeights
    ? touchstoneFaceMat.userData.awake : touchstoneFaceMat.userData.sealed;
  touchstoneFaceMat.needsUpdate = true;
  feeSlateFaceMat.map = sys.patience
    ? feeSlateFaceMat.userData.awake : feeSlateFaceMat.userData.sealed;
  feeSlateFaceMat.needsUpdate = true;
}
const SEED_LINES = {
  touchstone: 'The touchstone lies ready, its gold streaks bright — but the rule is ' +
    'sealed until Commission VII. For now every stamped numeral tells the truth.',
  purse: 'The merchant’s purse and the fee slate wait beside the seal — patience is ' +
    'sealed until Commission VIII. For now a miss costs an assay and nothing more.',
  counterpoise: 'The counterpoise rider sits dressed at the centre notch, its scale ' +
    'marked −2 to +2 — sealed until Commission IX. For now the beam answers to the pans alone.',
};
function inspectSeed(name) {
  if (screen !== 'play' || !SEED_LINES[name]) return;
  ensureAudio();
  const sys = systemsFor(comm.index);
  // Awake instruments do their work when clicked: the stone
  // tests the cursor weight, the rider is taken in hand, the
  // purse reports what patience has cost so far.
  if (name === 'touchstone' && sys.falseWeights) { doTouchstone(); return; }
  if (name === 'counterpoise' && sys.counterpoise) { toggleRiderHold(); return; }
  if (name === 'purse' && sys.patience) {
    sfx.tick();
    readout(`The purse: ${state.misses} miss${state.misses === 1 ? '' : 'es'} so far, ` +
      `fee ${state.fee} ducats` +
      (state.attemptsUsed === 0 ? '; an exact first attempt still earns the 5-ducat tip.' :
        state.misses >= 2 ? '; one more miss and he gathers his ingot and leaves.' : '.'));
    return;
  }
  sfx.tick();
  // A system awake elsewhere but not on this bench says so —
  // it never promises a wake that has already passed.
  const awakeElsewhere =
    (name === 'touchstone' && comm.index > 7) ||
    (name === 'purse' && comm.index > 8) ||
    (name === 'counterpoise' && comm.index > 9);
  readout(awakeElsewhere
    ? SEED_LINES[name].replace(/sealed until Commission \w+/, 'not in force on this bench')
    : SEED_LINES[name]);
}

// ---------- bench weights ----------
const weightsGroup = new THREE.Group();
scene.add(weightsGroup);
let weightMeshes = new Map(); // id -> {group, benchPos, anim}
// Pan layouts by count, ordered back -> front: the heaviest placed
// weights take the back slots, the lightest the front, so no small
// numeral hides behind a great weight (M1 occlusion watch-item).
const PAN_LAYOUTS = {
  1: [[0, 0]],
  2: [[-.4, -.22], [.4, .18]],
  3: [[-.45, -.28], [.45, -.28], [0, .38]],
  4: [[-.46, -.3], [.46, -.3], [-.48, .3], [.48, .3]],
  5: [[-.64, -.4], [.64, -.4], [0, -.68], [-.34, .44], [.34, .44]],
  6: [[-.64, -.38], [.64, -.38], [0, -.68], [-.62, .36], [.62, .36], [0, .6]],
  7: [[-.66, -.34], [.66, -.34], [0, -.7], [-.66, .34], [.66, .34], [-.32, .6], [.32, .6]],
};
function buildWeightMesh(w) {
  const g = new THREE.Group();
  const r = .20 + Math.min(w.value, 34) * .0062, h = .28 + Math.min(w.value, 34) * .011;
  const body = cyl(r * .82, r, h, M.brass, 0, h / 2, 0, 30); g.add(body);
  g.add(cyl(r * .88, r * .88, .05, M.brassBright, 0, h + .02, 0, 30));
  const face = new THREE.Mesh(new THREE.CircleGeometry(r * .8, 30),
    new THREE.MeshStandardMaterial({ map: numeralTexture(String(w.value)), roughness: .4, metalness: .55 }));
  face.rotation.x = -Math.PI / 2; face.position.y = h + .048; g.add(face);
  for (const gy of [.34, .68]) {
    const groove = new THREE.Mesh(new THREE.TorusGeometry(r * (1 - gy * .16), .016, 8, 36), M.brassBright);
    groove.rotation.x = Math.PI / 2; groove.position.y = h * gy; g.add(groove);
  }
  const front = new THREE.Mesh(new THREE.CircleGeometry(r * .74, 30),
    new THREE.MeshStandardMaterial({ map: numeralTexture(String(w.value)), roughness: .4, metalness: .55 }));
  front.position.set(0, h * .52, r * .96); front.rotation.x = -.16; g.add(front);
  g.add(cyl(.045, .06, .16, M.brass, 0, h + .12, 0, 12));
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.1, 18, 14), M.brassBright);
  knob.position.y = h + .26; knob.scale.y = .82; knob.castShadow = true; g.add(knob);
  // Touchstone verdict marker: a burgundy ring under a known
  // false weight, a teal ring under a known true one — the
  // verdict is owned by the weight itself, wherever it travels.
  const marker = new THREE.Mesh(new THREE.TorusGeometry(r + .09, .032, 10, 40),
    new THREE.MeshStandardMaterial({ color: 0x7d2233, emissive: 0x7d2233,
      emissiveIntensity: .55, roughness: .4 }));
  marker.rotation.x = Math.PI / 2; marker.position.y = .035;
  marker.visible = false;
  g.add(marker);
  g.traverse((o) => { o.userData.weightId = w.id; });
  g.userData.height = h + .36;
  g.userData.marker = marker;
  return g;
}
function layoutWeights(comm) {
  weightsGroup.clear();
  weightMeshes = new Map();
  const n = comm.weights.length;
  comm.weights.forEach((w, i) => {
    const mesh = buildWeightMesh(w);
    if (n > 11) mesh.scale.setScalar(.9);
    const x = n === 1 ? 0 : -3.8 + (7.6 * i) / (n - 1);
    const benchPos = new THREE.Vector3(x, BENCH_Y, 1.42);
    mesh.position.copy(benchPos);
    weightsGroup.add(mesh);
    weightMeshes.set(w.id, { mesh, benchPos, anim: null, marker: mesh.userData.marker });
  });
}
const cursorRing = new THREE.Mesh(new THREE.TorusGeometry(.52, .045, 10, 44),
  new THREE.MeshStandardMaterial({ color: 0xd9ae55, emissive: 0x8a6a2f, emissiveIntensity: .7, roughness: .3, metalness: .8 }));
cursorRing.rotation.x = Math.PI / 2;
scene.add(cursorRing);
// Floating cursor marker: a brass lozenge bobbing above the cursor
// weight — or above its empty bench slot when that weight is on
// the pan — so the cursor is never hidden behind a great weight.
const cursorMarker = new THREE.Mesh(new THREE.OctahedronGeometry(.13),
  new THREE.MeshStandardMaterial({ color: 0xd9ae55, emissive: 0x8a6a2f,
    emissiveIntensity: .9, roughness: .3, metalness: .8 }));
cursorMarker.scale.y = 1.7; cursorMarker.castShadow = true;
scene.add(cursorMarker);

// ---------- settle VFX: gold-dust burst (pooled) ----------
const BURST_N = 160;
const burstPos = new Float32Array(BURST_N * 3);
const burstVel = new Float32Array(BURST_N * 3);
let burstLife = 0;
const burstGeo = new THREE.BufferGeometry();
burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
const burst = new THREE.Points(burstGeo, new THREE.PointsMaterial({
  color: 0xffd98a, size: .11, map: moteTex, transparent: true, opacity: 0,
  depthWrite: false, blending: THREE.AdditiveBlending }));
burst.visible = false; burst.frustumCulled = false;
scene.add(burst);
function fireBurst(origin, color = 0xffd98a, spread = 1) {
  if (settings.reducedMotion) return;
  burst.material.color.setHex(color);
  for (let i = 0; i < BURST_N; i++) {
    burstPos[i * 3] = origin.x; burstPos[i * 3 + 1] = origin.y; burstPos[i * 3 + 2] = origin.z;
    const a = (i / BURST_N) * Math.PI * 2 + (i % 7) * .31;
    const sp = (0.7 + (i % 11) / 9) * spread;
    burstVel[i * 3] = Math.cos(a) * sp;
    burstVel[i * 3 + 1] = 1.5 + (i % 13) / 6;
    burstVel[i * 3 + 2] = Math.sin(a) * sp * .7;
  }
  burstGeo.attributes.position.needsUpdate = true;
  burstLife = 1; burst.visible = true; burst.material.opacity = .95;
}

// ---------- audio ----------
let audioCtx = null, masterGain = null;
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = settings.muted ? 0 : settings.volume / 100 * .8;
    masterGain.connect(audioCtx.destination);
  } catch { audioCtx = null; }
}
function tone(freq, dur, type = 'sine', vol = .3, slideTo = null, delay = 0) {
  if (!audioCtx || settings.muted) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  osc.connect(gain); gain.connect(masterGain);
  osc.start(t0); osc.stop(t0 + dur + .02);
}
function noiseBurst(dur, vol, freq, delay = 0) {
  if (!audioCtx || settings.muted) return;
  const t0 = audioCtx.currentTime + delay;
  const len = Math.max(1, audioCtx.sampleRate * dur);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = audioCtx.createBufferSource(); src.buffer = buf;
  const filter = audioCtx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = audioCtx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(masterGain);
  src.start(t0);
}
const sfx = {
  clink: () => { tone(2100, .18, 'triangle', .22, 1500); tone(3200, .1, 'sine', .1); noiseBurst(.05, .12, 4200); },
  lift: () => { tone(1400, .12, 'triangle', .14, 1900); },
  thud: () => { tone(110, .22, 'sine', .4, 60); noiseBurst(.09, .2, 300); },
  creak: () => tone(90, .5, 'sawtooth', .045, 130),
  stamp: () => { tone(80, .3, 'sine', .5, 45); noiseBurst(.12, .3, 500); },
  exact: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, .5, 'triangle', .2, null, i * .11)); sfx.stamp(); },
  miss: () => { tone(196, .4, 'triangle', .22, 147); },
  tick: () => tone(880, .05, 'sine', .06),
};

// ---------- game state / UI ----------
let screen = 'menu'; // menu | play | end
let comm = COMMISSIONS[0];
let state = createState(comm);
let cursor = 0;
let riderHeld = false;
let restartArmed = false;
let beamAngle = 0, beamVel = 0, lastCreak = 0;
let endTimer = null;

function readout(text, cls = '') {
  const el = $('readout');
  el.textContent = text;
  el.className = cls;
}
function banner(text) {
  const el = $('banner');
  el.textContent = text;
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 2100);
}
function signed(n) { return n > 0 ? '+' + n : String(n); }
function updateHud() {
  const sys = systemsFor(comm.index);
  $('commission-name').textContent = comm.name;
  $('commission-sub').textContent = `Commission ${comm.roman} · for ${comm.merchant}`;
  $('assay-count').textContent = state.assaysLeft;
  $('assay-sub').textContent = sys.falseWeights ? 'attempts left' : 'assays left';
  // On a false-weight bench the card shows what the stamps
  // promise, labelled as stamps — the true total is the
  // player's deduction, never a readout that gives the lie away.
  $('pan-note').firstChild.textContent = sys.falseWeights ? 'pan stamps ' : 'left pan ';
  $('pan-total').textContent = panTotal(comm, state);
  $('target-total').textContent = comm.target;
  $('rider-note').classList.toggle('hidden', !sys.counterpoise);
  $('rider-step').textContent = signed(state.counterpoise);
  $('weights-note').textContent =
    `weights ${state.placed.length} · par ${parOf(comm)} · pan holds ${panCapacity(comm)}`;
  $('hint').textContent = comm.hint;
  $('touchstone-btn').classList.toggle('hidden', !sys.falseWeights);
  $('rider-minus-btn').classList.toggle('hidden', !sys.counterpoise);
  $('rider-plus-btn').classList.toggle('hidden', !sys.counterpoise);
  const knownList = Object.entries(state.known)
    .map(([id, v]) => `${comm.weights.find((w) => w.id === id).value} ${v}`).join(', ');
  const chips = [];
  if (sys.falseWeights) {
    chips.push(`<span class="chip live"><b>§</b> false weights · ${comm.falseIds.length} on this bench` +
      (knownList ? ` · known: ${knownList}` : ' · none tested yet') + '</span>');
  } else if (comm.index < 7) {
    chips.push(`<span class="chip"><b>?</b> ${comm.index >= 4 ? 'touchstone' : 'false weights'} · wakes ${SYSTEM_WAKES.falseWeights}</span>`);
  }
  if (sys.patience) {
    chips.push(`<span class="chip live"><b>§</b> patience · fee ${state.fee} ducats · misses ${state.misses}/3` +
      (state.attemptsUsed === 0 ? ' · tip 5 for a first-attempt balance' : '') + '</span>');
  } else if (comm.index < 8) {
    chips.push(`<span class="chip"><b>?</b> ${comm.index >= 5 ? 'purse & fee slate' : 'patience'} · wakes ${SYSTEM_WAKES.patience}</span>`);
  }
  if (sys.counterpoise) {
    chips.push(`<span class="chip live"><b>§</b> counterpoise · rider at ${signed(state.counterpoise)}` +
      (riderHeld ? ' · in hand — ← → slide, C release' : ' · C takes hold') + '</span>');
  } else if (comm.index < 9) {
    chips.push(`<span class="chip"><b>?</b> ${comm.index >= 6 ? 'rider −2…+2' : 'counterpoise'} · wakes ${SYSTEM_WAKES.counterpoise}</span>`);
  }
  $('rule-chips').innerHTML = chips.join('');
  // verdict markers follow their weights
  for (const [id, rec] of weightMeshes) {
    const verdict = state.known[id];
    rec.marker.visible = !!verdict;
    if (verdict) {
      const col = verdict === 'false' ? 0x7d2233 : 0x1d6b5a;
      rec.marker.material.color.setHex(col);
      rec.marker.material.emissive.setHex(col);
    }
  }
}
function buildMenu() {
  const list = $('commission-list');
  list.innerHTML = '';
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  for (let i = 1; i <= 12; i++) {
    const c = commissionByIndex(i);
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.className = 'commission-entry' + (c ? '' : ' sealed');
    btn.disabled = !c;
    const best = progress.best[i];
    btn.innerHTML = `<span class="roman">${romans[i - 1]}</span>` +
      `<span class="cname">${c ? c.name : 'Sealed commission'}</span>` +
      `<span class="cmeta">${c ? `stamp ${c.target} · par ${parOf(c)}` : 'not yet entered'}</span>` +
      `<span class="seal-dot">${best || (c ? '·' : '?')}</span>`;
    if (c) btn.addEventListener('click', () => { ensureAudio(); sfx.tick(); startCommission(i); });
    li.appendChild(btn);
    list.appendChild(li);
  }
  const next = COMMISSIONS.find((c) => !progress.best[c.index]) || COMMISSIONS[0];
  $('play-label').textContent = `Open Commission ${next.roman}`;
  $('play-btn').onclick = () => { ensureAudio(); sfx.tick(); startCommission(next.index); };
}
function showMenu() {
  screen = 'menu';
  buildMenu();
  $('menu').classList.remove('hidden');
  $('hud').classList.add('hidden');
  $('endcard').classList.add('hidden');
}
function startCommission(index) {
  const c = commissionByIndex(index);
  if (!c) return;
  comm = c;
  state = createState(comm);
  cursor = 0;
  riderHeld = false;
  restartArmed = false;
  clearTimeout(endTimer);
  layoutWeights(comm);
  updateSeeds();
  ingotStampMat.map = numeralTexture(String(comm.target), '#5d4210', '#e3b34e');
  ingotStampMat.needsUpdate = true;
  screen = 'play';
  $('menu').classList.add('hidden');
  $('endcard').classList.add('hidden');
  $('hud').classList.remove('hidden');
  updateHud();
  readout(`The merchant lays his ingot on the right pan — stamp ${comm.target}. ` +
    `Lay your weights on the left, assayer; you have ${state.assaysLeft} ` +
    `${systemsFor(comm.index).falseWeights ? 'attempts' : 'assays'}.`);
}
function panSlotWorld(id) {
  const p = new THREE.Vector3();
  leftPan.getWorldPosition(p);
  const placed = [...state.placed].sort((a, b) =>
    comm.weights.find((w) => w.id === b).value -
    comm.weights.find((w) => w.id === a).value);
  const layout = PAN_LAYOUTS[Math.min(placed.length, 7)] || PAN_LAYOUTS[7];
  const [sx, sz] = layout[Math.max(0, placed.indexOf(id)) % layout.length];
  const lift = .1 + (sx * sx + sz * sz) * .22 + Math.max(0, -sz) * .62 + Math.max(0, sz) * .1; // dish curve + strong back-row rise (M5 occlusion fix)
  return new THREE.Vector3(p.x + sx, p.y + leftPan.userData.dishY + lift, p.z + sz);
}
function animateWeight(id, toPan) {
  const rec = weightMeshes.get(id);
  if (!rec) return;
  if (settings.reducedMotion) { rec.anim = null; return; }
  rec.anim = { t: 0, dur: .55, from: rec.mesh.position.clone(), toPan, id };
}
function doToggle(id) {
  if (screen !== 'play') return;
  ensureAudio();
  const res = toggleWeight(comm, state, id);
  restartArmed = false;
  if (!res.ok) {
    sfx.thud();
    if (res.reason === 'pan-full')
      readout(`The pan is full — it holds ${panCapacity(comm)} weights and no more. ` +
        `Take one back before laying another.`, 'denied');
    else readout('That commission is already closed in the book.', 'denied');
    return;
  }
  animateWeight(id, res.action === 'placed');
  const sys = systemsFor(comm.index);
  const knownNote = state.known[id] === 'false'
    ? ` (known false — it truly weighs ${res.value - 1})`
    : state.known[id] === 'true' ? ' (tested true)' : '';
  const totalWord = sys.falseWeights ? 'Pan stamps' : 'Pan total';
  if (res.action === 'placed') {
    sfx.clink();
    readout(`The ${res.value}${knownNote} settles on the left pan. ${totalWord} ${res.total} against the stamp ${comm.target}.`);
  } else {
    sfx.lift();
    readout(`The ${res.value}${knownNote} returns to the bench. ${totalWord} ${res.total} against the stamp ${comm.target}.`);
  }
  updateHud();
}
function doTouchstone() {
  if (screen !== 'play') return;
  ensureAudio();
  const w = comm.weights[cursor];
  const res = useTouchstone(comm, state, w.id);
  restartArmed = false;
  if (!res.ok) {
    sfx.thud();
    if (res.reason === 'already-known')
      readout(`The ${w.value} is already known ${res.verdict} — the stone would only repeat itself, free of charge.`, 'denied');
    else if (res.reason === 'touchstone-sealed')
      readout('The touchstone rule is sealed on this bench; every stamp tells the truth here.', 'denied');
    else readout('That commission is already closed in the book.', 'denied');
    return;
  }
  sfx.tick(); sfx.clink();
  updateHud();
  if (state.status === 'withdrawn') {
    readout(`The streak tells: the ${res.value} is ${res.verdict}` +
      (res.verdict === 'false' ? `, truly weighing ${res.trueValue}` : '') +
      ` — but that test spent the last attempt. The merchant gathers his ingot and leaves.`, 'denied');
    screen = 'end';
    endTimer = setTimeout(() => showEndcard({ verdict: 'withdrawn', amount: 0 }),
      settings.reducedMotion ? 250 : 1300);
  } else {
    readout(res.verdict === 'false'
      ? `The gold streak pales: the ${res.value} is FALSE — it truly weighs ${res.trueValue}. ` +
        `The burgundy ring marks it. ${res.assaysLeft} attempt${res.assaysLeft === 1 ? '' : 's'} left.`
      : `The streak holds bright: the ${res.value} is true to its stamp. ` +
        `The teal ring marks it. ${res.assaysLeft} attempt${res.assaysLeft === 1 ? '' : 's'} left.`,
      res.verdict === 'false' ? 'denied' : 'good');
  }
}
function toggleRiderHold() {
  if (screen !== 'play') return;
  ensureAudio();
  if (!systemsFor(comm.index).counterpoise) {
    sfx.thud();
    readout('The rider is sealed on this bench — the beam answers to the pans alone.', 'denied');
    return;
  }
  riderHeld = !riderHeld;
  sfx.tick();
  readout(riderHeld
    ? `You take hold of the counterpoise rider at notch ${signed(state.counterpoise)}. ` +
      '← and → slide it; a positive notch counts toward the left pan. C releases it.'
    : `The rider rests at notch ${signed(state.counterpoise)}. The bench cursor is yours again.`);
  updateHud();
}
function doRider(dir) {
  if (screen !== 'play') return;
  ensureAudio();
  const res = slideCounterpoise(comm, state, dir);
  restartArmed = false;
  if (!res.ok) {
    sfx.thud();
    readout(res.reason === 'rider-at-limit'
      ? `The rider is at its last notch, ${signed(res.counterpoise)} — the beam is notched no further.`
      : res.reason === 'counterpoise-sealed'
        ? 'The rider is sealed on this bench — the beam answers to the pans alone.'
        : 'That commission is already closed in the book.', 'denied');
    return;
  }
  sfx.tick(); sfx.creak();
  readout(`The rider slides to notch ${signed(res.counterpoise)}` +
    (res.counterpoise === 0 ? ' — the beam answers to the pans alone.'
      : res.counterpoise > 0
        ? ` — counting ${res.counterpoise} toward the left pan.`
        : ` — counting ${-res.counterpoise} toward the ingot.`));
  updateHud();
}
function doAssay() {
  if (screen !== 'play') return;
  ensureAudio();
  const res = assaySim(comm, state);
  restartArmed = false;
  if (!res.ok) {
    sfx.thud();
    readout(res.reason === 'empty-pan'
      ? 'The left pan is empty — there is nothing to assay. Lay a weight first.'
      : 'That commission is already closed in the book.', 'denied');
    return;
  }
  updateHud();
  if (res.verdict === 'exact') {
    sfx.exact();
    const panW = new THREE.Vector3(); leftPan.getWorldPosition(panW);
    fireBurst(new THREE.Vector3(panW.x, panW.y + leftPan.userData.dishY + .7, panW.z), 0xffd98a, 1.25);
    setTimeout(() => fireBurst(new THREE.Vector3(4.32, BENCH_Y + .65, .55), 0xa83a4e, .55), 260);
    banner('Exact balance');
    const purse = systemsFor(comm.index).patience
      ? (res.tip ? ` The merchant adds a ${res.tip}-ducat tip for the first-attempt balance.` : '') +
        (res.fee ? ` The assay fee of ${res.fee} ducats is entered against the purse.` : '')
      : '';
    readout(`Exact balance — ${res.total} against the stamp, in ${res.weightsUsed} ` +
      `weight${res.weightsUsed === 1 ? '' : 's'} (par ${parOf(comm)}). The seal comes down: rank ${res.rank}.${purse}`, 'good');
    const prev = progress.best[comm.index];
    if (!prev || 'SAB'.indexOf(res.rank) < 'SAB'.indexOf(prev)) {
      progress.best[comm.index] = res.rank; saveProgress();
    }
    screen = 'end';
    endTimer = setTimeout(() => showEndcard(res), settings.reducedMotion ? 250 : 1300);
  } else {
    sfx.miss(); sfx.creak();
    const panW2 = new THREE.Vector3(); leftPan.getWorldPosition(panW2);
    fireBurst(new THREE.Vector3(panW2.x, panW2.y + leftPan.userData.dishY + .55, panW2.z), 0x9a7a8a, .45);
    const dir = res.verdict === 'too-light' ? 'too light' : 'too heavy';
    const sys = systemsFor(comm.index);
    const deduction = sys.falseWeights && res.stampedTotal === comm.target && res.verdict === 'too-light'
      ? ` The stamps promised exact — so ${res.amount} false weight${res.amount === 1 ? '' : 's'} ` +
        `${res.amount === 1 ? 'lies' : 'lie'} on the pan.` : '';
    const feeNote = sys.patience
      ? ` The fee rises to ${res.fee} ducats (miss ${res.misses} of 3).` : '';
    if (state.status === 'withdrawn') {
      readout(state.failReason === 'patience'
        ? `Too ${res.verdict === 'too-light' ? 'light' : 'heavy'} by ${res.amount} — the third miss. ` +
          `The merchant gathers his ingot and leaves, fee of ${res.fee} ducats unpaid, ` +
          `with ${res.assaysLeft} attempt${res.assaysLeft === 1 ? '' : 's'} still in hand.${deduction}`
        : `Too ${res.verdict === 'too-light' ? 'light' : 'heavy'} by ${res.amount} — and that was the last attempt. ` +
          `The merchant gathers his ingot and leaves.${deduction}${feeNote}`, 'denied');
      screen = 'end';
      endTimer = setTimeout(() => showEndcard(res), settings.reducedMotion ? 250 : 1300);
    } else {
      readout(`The beam settles ${dir} by ${res.amount} — pan ${res.total} against the stamp ${comm.target}.` +
        `${deduction}${feeNote} ${res.assaysLeft} ${sys.falseWeights ? 'attempt' : 'assay'}` +
        `${res.assaysLeft === 1 ? '' : 's'} left; adjust the weights.`, 'denied');
    }
  }
}
function showEndcard(res) {
  const settled = state.status === 'settled';
  $('end-kicker').textContent = `Commission ${comm.roman} · entered in the assay book`;
  $('end-title').textContent = settled ? 'Exact balance' : 'The merchant withdraws';
  $('rank-letter').textContent = settled ? state.rank : '✕';
  $('rank-seal').classList.toggle('withdrawn', !settled);
  const purseLine = systemsFor(comm.index).patience
    ? (state.tip ? ` A ${state.tip}-ducat tip for the first-attempt balance.` : '') +
      (state.fee ? ` Assay fees of ${state.fee} ducats entered against the purse.` : '')
    : '';
  $('end-body').textContent = settled
    ? `${comm.name} settled at ${res.total} against the stamp ${comm.target}, in ` +
      `${res.weightsUsed} weights (par ${parOf(comm)}) and ${res.assaysUsed} ` +
      `assay${res.assaysUsed === 1 ? '' : 's'}. Rank ${state.rank}, sealed in wax.${purseLine}`
    : state.failReason === 'patience'
      ? `Three misses — the merchant's patience ran out with the pan ` +
        `${res.verdict === 'too-light' ? 'light' : 'heavy'} by ${res.amount}, ` +
        `and he took his ingot home. Weigh the commission again.${purseLine}`
      : res.verdict === 'withdrawn'
        ? `The last attempt was spent on the touchstone, and the ingot left ` +
          `unsealed. Weigh the commission again.${purseLine}`
        : `The attempts ran out with the pan ${res.verdict === 'too-light' ? 'light' : 'heavy'} ` +
          `by ${res.amount}. The ingot leaves unsealed — weigh the commission again.${purseLine}`;
  const next = commissionByIndex(comm.index + 1);
  $('end-next').querySelector('span').textContent =
    settled && next ? 'Next commission' : settled ? 'Back to the ledger' : 'Weigh it again';
  $('endcard').classList.remove('hidden');
}
function restartCommission() {
  if (!restartArmed) {
    restartArmed = true;
    readout('Begin the commission anew? Press Shift+R again to clear the pan and restore your assays.', 'denied');
    sfx.tick();
    return;
  }
  restartArmed = false;
  startCommission(comm.index);
  readout('The pan is cleared, the assays restored. Weigh it anew, assayer.');
}

// ---------- input ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function pickAt(clientX, clientY) {
  pointer.x = (clientX / innerWidth) * 2 - 1;
  pointer.y = -(clientY / innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(
    [weightsGroup, sealProp, touchstoneProp, purseProp, feeSlateProp, counterpoiseMesh], true);
  return hits.length ? hits[0].object.userData : null;
}
canvas.addEventListener('pointerdown', (e) => {
  if (screen !== 'play') return;
  const hit = pickAt(e.clientX, e.clientY);
  if (!hit) return;
  if (hit.seal) { doAssay(); return; }
  if (hit.seed) { inspectSeed(hit.seed); return; }
  if (hit.weightId) {
    cursor = comm.weights.findIndex((w) => w.id === hit.weightId);
    doToggle(hit.weightId);
  }
});
canvas.addEventListener('pointermove', (e) => {
  if (screen !== 'play') { canvas.style.cursor = ''; return; }
  canvas.style.cursor = pickAt(e.clientX, e.clientY) ? 'pointer' : '';
});
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (screen === 'menu') {
    if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); $('play-btn').click(); }
    return;
  }
  if (screen === 'end') {
    if (e.code === 'Enter') { e.preventDefault(); $('end-next').click(); }
    else if (e.code === 'Escape') showMenu();
    else if (e.code === 'KeyR' && e.shiftKey) { restartArmed = true; restartCommission(); }
    return;
  }
  // play
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    if (riderHeld) doRider(-1);
    else { cursor = (cursor + comm.weights.length - 1) % comm.weights.length; sfx.tick(); }
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    if (riderHeld) doRider(1);
    else { cursor = (cursor + 1) % comm.weights.length; sfx.tick(); }
  } else if (e.code === 'KeyT') {
    doTouchstone();
  } else if (e.code === 'KeyC') {
    toggleRiderHold();
  } else if (e.code === 'KeyQ') {
    doRider(-1);
  } else if (e.code === 'KeyE') {
    doRider(1);
  } else if (e.code === 'Space') {
    e.preventDefault(); doToggle(comm.weights[cursor].id);
  } else if (e.code === 'Enter') {
    e.preventDefault(); doAssay();
  } else if (e.code === 'KeyR' && e.shiftKey) {
    restartCommission();
  } else if (e.code === 'Escape') {
    showMenu();
  }
});
function toggleMute() {
  settings.muted = !settings.muted;
  $('set-mute').checked = settings.muted;
  if (masterGain) masterGain.gain.value = settings.muted ? 0 : settings.volume / 100 * .8;
  saveSettings();
  if (screen === 'play') readout(settings.muted ? 'The office falls quiet.' : 'Sound returns to the office.');
}
$('assay-btn').addEventListener('click', doAssay);
$('touchstone-btn').addEventListener('click', doTouchstone);
$('rider-minus-btn').addEventListener('click', () => doRider(-1));
$('rider-plus-btn').addEventListener('click', () => doRider(1));
$('restart-btn').addEventListener('click', () => { ensureAudio(); restartCommission(); });
$('mute-btn').addEventListener('click', () => { ensureAudio(); toggleMute(); });
$('menu-btn').addEventListener('click', showMenu);
$('end-next').addEventListener('click', () => {
  const next = commissionByIndex(comm.index + 1);
  if (next && state.status === 'settled') startCommission(next.index);
  else if (next) startCommission(comm.index);
  else showMenu();
});
$('end-replay').addEventListener('click', () => startCommission(comm.index));
$('end-menu').addEventListener('click', showMenu);
$('set-mute').checked = settings.muted;
$('set-motion').checked = settings.reducedMotion;
$('set-volume').value = settings.volume;
$('set-mute').addEventListener('change', (e) => { settings.muted = e.target.checked; saveSettings(); ensureAudio(); toggleMuteSync(); });
function toggleMuteSync() {
  if (masterGain) masterGain.gain.value = settings.muted ? 0 : settings.volume / 100 * .8;
}
$('set-motion').addEventListener('change', (e) => { settings.reducedMotion = e.target.checked; saveSettings(); });
$('set-volume').addEventListener('change', (e) => {
  settings.volume = Number(e.target.value); saveSettings(); ensureAudio(); toggleMuteSync(); sfx.clink();
});

// ---------- loop ----------
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  // Desktop-first framing; portrait pulls back and widens so both
  // pans and the whole bench row stay in frame.
  if (camera.aspect < 1.1) {
    camera.fov = 60;
    camera.position.set(0, 6.1, 16.4);
    camera.lookAt(0, 3.35, 0);
  } else {
    camera.fov = 42;
    camera.position.copy(CAM_POS);
    camera.lookAt(CAM_LOOK);
  }
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

layoutWeights(comm);
updateHud();
const deepLevel = Number(params.get('level'));
if (deepLevel && commissionByIndex(deepLevel)) startCommission(deepLevel);
else showMenu();
void UNLOCK; // all twelve commissions are open in the book (M3)

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = (now - last) / 1000;
  const dt = Math.min(.05, rawDt);
  last = now;
  const t = now / 1000;

  // beam: damped spring toward the tilt the pan difference demands
  const diff = effectivePanTotal(comm, state) - comm.target;
  let target = tiltFor(diff) * .17;
  if (screen === 'menu' && !settings.reducedMotion) target += Math.sin(t * .8) * .012;
  beamVel += (target - beamAngle) * 14 * dt;
  beamVel *= Math.exp(-2.6 * dt);
  beamAngle += beamVel * dt;
  beamGroup.rotation.z = beamAngle;
  leftPan.rotation.z = -beamAngle;
  rightPan.rotation.z = -beamAngle;
  if (Math.abs(beamVel) > .12 && now - lastCreak > 1400 && screen === 'play') {
    lastCreak = now; sfx.creak();
  }
  lampLight.intensity = 26 + (settings.reducedMotion ? 0 : Math.sin(t * 7.3) * 1.6 + Math.sin(t * 13.7) * .9);

  // weights: follow pan slots, animate bench <-> pan with an arc
  for (const [id, rec] of weightMeshes) {
    const placedAt = state.placed.indexOf(id);
    const wVal = comm.weights.find((w) => w.id === id).value;
    // Great weights shrink most on the pan so back-row numerals
    // clear the front row (M5 occlusion fix).
    const targetScale = placedAt >= 0
      ? (wVal >= 29 ? .66 : wVal >= 20 ? .74 : .84) : 1;
    const curScale = rec.mesh.scale.x;
    rec.mesh.scale.setScalar(settings.reducedMotion ? targetScale
      : curScale + (targetScale - curScale) * (1 - Math.exp(-8 * dt)));
    if (rec.anim) {
      rec.anim.t += Math.min(.25, rawDt) / rec.anim.dur;
      const k = Math.min(1, rec.anim.t);
      const ease = 1 - Math.pow(1 - k, 3);
      const dest = rec.anim.toPan ? panSlotWorld(rec.anim.id) : rec.benchPos;
      rec.mesh.position.lerpVectors(rec.anim.from, dest, ease);
      rec.mesh.position.y += Math.sin(k * Math.PI) * .85;
      rec.mesh.rotation.y = ease * .6;
      if (k >= 1) { rec.anim = null; rec.mesh.rotation.y = 0; }
    } else if (placedAt >= 0) {
      // glide to the size-ordered slot (re-sorts as weights come/go)
      const dest = panSlotWorld(id);
      if (settings.reducedMotion) rec.mesh.position.copy(dest);
      else rec.mesh.position.lerp(dest, 1 - Math.exp(-9 * dt));
    } else {
      const isCursor = screen === 'play' && comm.weights[cursor].id === id;
      const lift = isCursor && !settings.reducedMotion ? .07 + Math.sin(t * 3.2) * .025 : 0;
      rec.mesh.position.set(rec.benchPos.x, rec.benchPos.y + lift, rec.benchPos.z);
    }
  }
  // bench cursor ring
  const cursorRec = weightMeshes.get(comm.weights[cursor].id);
  cursorRing.visible = screen === 'play' && state.status === 'weighing';
  cursorRing.material.color.setHex(riderHeld ? 0xa83a4e : 0xd9ae55);
  cursorRing.material.emissive.setHex(riderHeld ? 0x7d2233 : 0x8a6a2f);
  if (cursorRec) {
    const onPan = state.placed.includes(comm.weights[cursor].id);
    const base = onPan ? cursorRec.mesh.position : cursorRec.benchPos;
    cursorRing.position.set(base.x, base.y + .07, base.z);
    const s = settings.reducedMotion ? 1 : 1 + Math.sin(t * 3.2) * .05;
    cursorRing.scale.set(s, s, 1);
  }
  cursorMarker.visible = cursorRing.visible;
  if (cursorRec) {
    const onPanM = state.placed.includes(comm.weights[cursor].id);
    const baseM = onPanM ? cursorRec.mesh.position : cursorRec.benchPos;
    const bob = settings.reducedMotion ? 0 : Math.sin(t * 3.2) * .07;
    cursorMarker.position.set(baseM.x,
      baseM.y + cursorRec.mesh.userData.height * cursorRec.mesh.scale.x + .34 + bob, baseM.z);
    cursorMarker.rotation.y = settings.reducedMotion ? .4 : t * 1.6;
    cursorMarker.material.color.setHex(riderHeld ? 0xa83a4e : 0xd9ae55);
  }
  // gold-dust burst: anticipation is the assay, impact the burst,
  // aftermath the slow settle of the motes
  if (burstLife > 0) {
    burstLife -= dt / 1.35;
    for (let i = 0; i < BURST_N; i++) {
      burstVel[i * 3 + 1] -= 2.1 * dt;
      burstPos[i * 3] += burstVel[i * 3] * dt;
      burstPos[i * 3 + 1] += burstVel[i * 3 + 1] * dt;
      burstPos[i * 3 + 2] += burstVel[i * 3 + 2] * dt;
    }
    burstGeo.attributes.position.needsUpdate = true;
    burst.material.opacity = Math.max(0, Math.min(.95, burstLife * 1.2));
    if (burstLife <= 0) burst.visible = false;
  }
  sealProp.rotation.y = settings.reducedMotion ? 0 : Math.sin(t * .9) * .08;
  // rider glides to its notch (0.42 units per step, as notched)
  const riderX = state.counterpoise * .42;
  counterpoiseMesh.position.x = settings.reducedMotion ? riderX
    : counterpoiseMesh.position.x +
      (riderX - counterpoiseMesh.position.x) * (1 - Math.exp(-9 * dt));

  // dust drift
  if (!settings.reducedMotion) {
    for (let i = 0; i < dustPos.length / 3; i++) {
      dustPos[i * 3 + 1] += Math.sin(t * .4 + i) * .0006;
      dustPos[i * 3] += .0007;
      if (dustPos[i * 3] > 5.2) dustPos[i * 3] = -5;
    }
    dust.geometry.attributes.position.needsUpdate = true;
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// test hook (render-check / playtests)
window.__game = {
  version: VERSION,
  start: (n) => startCommission(n),
  toggle: (id) => doToggle(id),
  assay: () => doAssay(),
  inspectSeed: (name) => inspectSeed(name),
  touchstone: () => doTouchstone(),
  rider: (dir) => doRider(dir),
  riderHold: () => toggleRiderHold(),
  state: () => ({
    screen,
    commission: comm.index,
    roman: comm.roman,
    target: comm.target,
    total: panTotal(comm, state),
    placed: [...state.placed],
    placedValues: state.placed.map((id) => comm.weights.find((w) => w.id === id).value),
    weightsUsed: state.placed.length,
    par: parOf(comm),
    panCapacity: panCapacity(comm),
    assaysLeft: state.assaysLeft,
    assaysUsed: state.assaysUsed,
    status: state.status,
    rank: state.rank,
    cursor,
    cursorValue: comm.weights[cursor].value,
    systems: systemsFor(comm.index),
    counterpoise: state.counterpoise,
    riderHeld,
    known: { ...state.known },
    knownValues: Object.fromEntries(Object.entries(state.known)
      .map(([id, v]) => [comm.weights.find((w) => w.id === id).value, v])),
    misses: state.misses,
    fee: state.fee,
    tip: state.tip,
    attemptsUsed: state.attemptsUsed,
    failReason: state.failReason,
    effectiveTotal: effectivePanTotal(comm, state),
    animating: [...weightMeshes.values()].some((r) => r.anim),
    vfxActive: burstLife > 0,
    cursorMarkerVisible: cursorMarker.visible,
    seeds: {
      touchstone: touchstoneProp.visible,
      purse: purseProp.visible && feeSlateProp.visible,
      counterpoiseNotches: counterpoiseNotches.visible,
    },
  }),
};
