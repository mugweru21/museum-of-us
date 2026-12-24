// The 3D museum: hall, pictures, Bubuu bear, Christmas tree, and walking around in it.
import * as THREE from './lib/three.module.min.js';
import { PICTURES, CHAPTERS, TREE_PHOTOS } from './content.js';

const W = 6, H = 4.5, VAULT = 0.65;          // half width, wall height, vault squash
const ROOM = 24, END = -96, FRONT = 6;       // rooms run down -z
const DIVIDERS = [-24, -48, -72];
const CENTRES = [-12, -36, -60];
const TREE = new THREE.Vector3(0, 0, -87);
const TREE_TRIGGER = -78.6;
const NIGHT = 0x0b1730;

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = THREE.MathUtils.clamp;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/* ---------- small helpers ---------- */
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function merge(list) {
  const pos = [], nor = [], uv = [];
  for (let g of list) {
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    if (g.attributes.uv) uv.push(...g.attributes.uv.array); else uv.push(...new Array(g.attributes.position.count * 2).fill(0));
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return o;
}
const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const _d = new THREE.Object3D(), _c = new THREE.Color();
class Batch {
  constructor(geo, mat) { this.geo = geo; this.mat = mat; this.items = []; }
  add(x, y, z, s, color, rx = rr(0, 6.3), ry = rr(0, 6.3), rz = rr(0, 6.3)) {
    this.items.push([x, y, z, s, color, rx, ry, rz]);
  }
  build(parent) {
    if (!this.items.length) return null;
    const m = new THREE.InstancedMesh(this.geo, this.mat, this.items.length);
    this.items.forEach(([x, y, z, s, c, rx, ry, rz], i) => {
      _d.position.set(x, y, z); _d.rotation.set(rx, ry, rz);
      Array.isArray(s) ? _d.scale.set(...s) : _d.scale.setScalar(s);
      _d.updateMatrix(); m.setMatrixAt(i, _d.matrix); m.setColorAt(i, _c.set(c));
    });
    m.computeBoundingSphere(); parent.add(m); return m;
  }
}

/* ---------- petals, leaves, roses ---------- */
function leafGeo() {
  const g = new THREE.BufferGeometry();
  const q = (x, k) => [0, 0, 0, .46 * k, .15, .3, .34 * k, .1, .86, 0, 0, 0, .34 * k, .1, .86, 0, 0, 1.3];
  const p = [...q(0, 1), ...q(0, -1)];
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}
function blossomGeo() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .42, .2, .62, 0, .28, 1, 0, 0, 0, 0, .28, 1, -.42, .2, .62], 3));
    g.computeVertexNormals(); g.rotateY(i * Math.PI * 2 / 5); parts.push(g);
  }
  return merge(parts);
}
function roseGeo() {
  // cupped petals in opening rings, darker towards the heart of the flower
  const pos = [], col = [], U = 4, V = 3;
  const rings = [[3, .16, .62, .06, .5], [4, .3, .66, .2, .66], [5, .46, .6, .46, .84], [6, .6, .48, .85, 1]];
  rings.forEach(([n, rad, h, open, tone], k) => {
    for (let i = 0; i < n; i++) {
      const mid = i / n * 6.283 + k * .7, half = 6.283 / n * .68, P = (u, v) => {
        const a = (u / U * 2 - 1), q = v / V, w = Math.sin(Math.min(1, .35 + q * .8) * Math.PI * .62), an = mid + a * half * w;
        const rr2 = rad * (.45 + .55 * Math.sqrt(q)) + open * q * q * .5 + (i % 2) * .025 + a * .02, y = h * (q - .32 * q * q * (1 + open)) * (1 - .16 * a * a * q) - k * .035;
        return [[Math.cos(an) * rr2, y, Math.sin(an) * rr2], tone * (.62 + .38 * q)];
      };
      for (let u = 0; u < U; u++) for (let v = 0; v < V; v++) for (const [x, y] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) { const [q, c] = P(u + x, v + y); pos.push(...q); col.push(c, c, c); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); g.scale(1.15, 1.25, 1.15); return g;
}
const GREENS = [0x3f7a43, 0x2f6438, 0x568f4d, 0x24552f, 0x6ba05a];
const ROSES = [0xb3122e, 0xd22f4b, 0x8f0f27, 0xf2a3b3, 0xf7ded8, 0xe8687f];

/* ---------- Bubuu bear ---------- */
function makeBear(m) {
  const g = new THREE.Group();
  const s = (r, mat, x, y, z, sx = 1, sy = 1, sz = 1, parent = g) => {
    const o = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), mat);
    o.position.set(x, y, z); o.scale.set(sx, sy, sz); parent.add(o); return o;
  };
  s(.36, m.fur, 0, .4, 0, 1, 1.02, .9);
  s(.28, m.cream, 0, .4, .13, .95, 1, .8);
  const legL = s(.14, m.fur, -.18, .11, .12, 1, .85, 1.3), legR = s(.14, m.fur, .18, .11, .12, 1, .85, 1.3);
  const armL = s(.11, m.fur, -.35, .46, .1, .85, 1.5, .9), armR = s(.11, m.fur, .35, .46, .1, .85, 1.5, .9);
  armL.rotation.z = -.5; armR.rotation.z = .5;
  const head = new THREE.Group(); head.position.y = .92; g.add(head);
  s(.4, m.fur, 0, 0, 0, 1.14, .92, .95, head);
  s(.33, m.cream, 0, -.09, .13, 1.12, .74, .9, head);
  for (const x of [-1, 1]) {
    s(.13, m.fur, x * .34, .29, -.02, 1, 1, .7, head); s(.08, m.blush, x * .34, .29, .06, 1, 1, .5, head);
    s(.065, m.blush, x * .27, -.1, .37, 1, .65, .4, head);
    const eye = new THREE.Mesh(new THREE.TorusGeometry(.055, .012, 6, 16, Math.PI), m.dark);
    eye.position.set(x * .16, .02, .395); eye.rotation.z = Math.PI; eye.rotation.y = x * .3; head.add(eye);
  }
  s(.04, m.dark, 0, -.04, .43, 1.25, .8, .8, head);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(.27, .075, 10, 28), m.scarf);
  scarf.rotation.x = Math.PI / 2; scarf.position.y = .66; scarf.scale.set(1.08, 1, .9); g.add(scarf);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(.13, .28, .05), m.scarf); tail.position.set(.13, .52, .32); tail.rotation.set(-.12, 0, .12); g.add(tail);
  if (m.hat) {
    const hat = new THREE.Group(); hat.position.set(.03, .3, -.02); hat.rotation.z = -.22; head.add(hat);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.25, .42, 24), m.hat); cone.position.y = .22; hat.add(cone);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(.245, .06, 10, 28), m.white); brim.rotation.x = Math.PI / 2; brim.position.y = .02; hat.add(brim);
    s(.075, m.white, 0, .45, 0, 1, 1, 1, hat);
  }
  g.userData = { head, legL, legR, armL, armR };
  return g;
}

/* =======================================================================
   createMuseum
   ======================================================================= */
export function createMuseum(canvas, hooks) {
  const lite = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  let ratio = Math.min(devicePixelRatio || 1, lite ? 1.5 : 1.75);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9dcc6);
  scene.fog = new THREE.Fog(0xe9dcc6, 60, 260);
  const camera = new THREE.PerspectiveCamera(60, 1, .08, 220);
  camera.rotation.order = 'YXZ';

  scene.add(new THREE.HemisphereLight(0xffecd2, 0x9c7a58, 1.12));
  const sun = new THREE.DirectionalLight(0xffd9a8, 1.0); sun.position.set(3, 9, 7); scene.add(sun);
  const treeLight = new THREE.PointLight(0xffc37a, 60, 17, 1.8); treeLight.position.set(0, 3.2, TREE.z + 3.6); scene.add(treeLight);

  // soft studio reflections for gold and glass
  {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: 0x8a6f52, side: THREE.BackSide })));
    for (const [x, y, z, c] of [[0, 5.8, 0, 0xfff1d8], [-9.8, 1, 3, 0xffd9a0], [9.8, 2, -3, 0xffe7c4], [0, 1, 9.8, 0xffffff]]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(x ? .2 : 7, y > 5 ? .2 : 5, z > 9 ? .2 : 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(4) }));
      p.position.set(x, y, z); s.add(p);
    }
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(s, .04).texture; scene.environmentIntensity = .38; pm.dispose();
  }

  const std = (color, roughness = .85, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const M = {
    stone: std(0xcbb592), pale: std(0xe9dcc6, .55), trim: std(0xe2d2b6, .7),
    gold: std(0xd9a857, .28, 1), walnut: std(0x3a2116, .45), brass: std(0xc99648, .35, 1),
    green: std(0x1f4034, .9), greenTrim: std(0x2d5746, .7), velvet: std(0x8e1029, .95),
    leaf: new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0x0f2410 }), bloom: new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, emissive: 0x5a4c40 }),
    rose: new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true, emissive: 0x24060a }), petal: new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }),
    trunk: std(0x5b3a22), candle: std(0xfff2d8, .5, 0, { emissive: 0xffb45c, emissiveIntensity: .35 }),
  };
  const G = { leaf: leafGeo(), blossom: blossomGeo(), rose: roseGeo() };

  /* ---------- painted textures ---------- */
  const wallTex = canvasTex(512, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#d9c8ac'); g.addColorStop(.18, '#e5d6bd'); g.addColorStop(.7, '#e9dcc6'); g.addColorStop(1, '#cdb998');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '255,250,235' : '120,95,60'},.025)`; x.fillRect(rnd() * w, rnd() * h, rr(1, 26), rr(1, 6)); }
    const r = (a, b, c, d, s, l) => { x.lineWidth = l; x.strokeStyle = s; x.strokeRect(a, b, c, d); };
    r(28, 34, w - 56, 330, 'rgba(120,92,58,.28)', 4); r(31, 38, w - 62, 324, 'rgba(255,250,238,.6)', 3);
    r(28, 400, w - 56, 84, 'rgba(120,92,58,.28)', 4); r(31, 404, w - 62, 78, 'rgba(255,250,238,.6)', 3);
  }, [1, 1]);
  const cofferTex = night => canvasTex(256, 256, (x, w) => {
    x.fillStyle = night ? '#1c3b48' : '#e3d4bb'; x.fillRect(0, 0, w, w);
    const sq = (i, top, side, low, mid) => {
      const a = i, b = w - i, k = i + 26;
      const poly = (f, ...p) => { x.fillStyle = f; x.beginPath(); p.forEach((q, n) => n ? x.lineTo(...q) : x.moveTo(...q)); x.fill(); };
      poly(top, [a, a], [b, a], [w - k, k], [k, k]); poly(low, [a, b], [b, b], [w - k, w - k], [k, w - k]);
      poly(side, [a, a], [k, k], [k, w - k], [a, b]); poly(side, [b, a], [w - k, k], [w - k, w - k], [b, b]);
      x.fillStyle = mid; x.fillRect(k, k, w - 2 * k, w - 2 * k);
    };
    night ? sq(22, '#0d222e', '#132d3a', '#2a5260', '#10283a') : sq(22, '#b09a78', '#c6b290', '#f5ead6', '#d3c2a3');
    x.translate(w / 2, w / 2);
    for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); x.fillStyle = night ? '#e2b765' : '#efe2ca'; x.beginPath(); x.ellipse(0, -25, 9, 22, 0, 0, 7); x.fill(); x.strokeStyle = 'rgba(110,84,50,.4)'; x.lineWidth = 2; x.stroke(); }
    x.fillStyle = night ? '#f6d792' : '#c9a567'; x.beginPath(); x.arc(0, 0, 11, 0, 7); x.fill();
  }, [10, 1]);
  const floorTex = canvasTex(1024, 1024, (x, w) => {
    x.fillStyle = '#efe4d2'; x.fillRect(0, 0, w, w);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = `rgba(${pick(['190,160,120', '255,252,245'])},${rr(.03, .13)})`; x.fillRect(i * 256, j * 256, 256, 256); }
    for (let i = 0; i < 46; i++) {
      x.strokeStyle = `rgba(150,118,80,${rr(.04, .16)})`; x.lineWidth = rr(.6, 2.4); x.beginPath(); let a = rnd() * w, b = rnd() * w; x.moveTo(a, b);
      for (let k = 0; k < 9; k++) { a += rr(-20, 60); b += rr(-46, 46); x.lineTo(a, b); } x.stroke();
    }
    x.strokeStyle = 'rgba(140,108,70,.34)'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 256, 0); x.lineTo(i * 256, w); x.moveTo(0, i * 256); x.lineTo(w, i * 256); x.stroke(); }
  }, [2, 4]);
  const glowTex = canvasTex(128, 128, (x, w) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.18, 'rgba(255,240,205,.75)'); g.addColorStop(.5, 'rgba(255,190,110,.2)'); g.addColorStop(1, 'rgba(255,170,80,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
  const washTex = canvasTex(256, 256, (x, w) => {
    const g = x.createRadialGradient(128, 96, 10, 128, 118, 128);
    g.addColorStop(0, 'rgba(255,150,62,.85)'); g.addColorStop(.45, 'rgba(240,130,50,.36)'); g.addColorStop(1, 'rgba(240,130,50,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
  const shadeTex = canvasTex(128, 128, (x, w) => {
    const g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, 'rgba(70,45,22,.6)'); g.addColorStop(.6, 'rgba(70,45,22,.24)'); g.addColorStop(1, 'rgba(70,45,22,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
  const flakeTex = canvasTex(64, 64, (x, w) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.4, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, w);
  });
  const washMat = new THREE.MeshBasicMaterial({ map: washTex, transparent: true, depthWrite: false, opacity: 1, blending: THREE.AdditiveBlending });
  const shadeMat = new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false });

  /* ---------- groups ---------- */
  const rooms0 = [0, 1, 2, 3];
  const museum = new THREE.Group(); scene.add(museum);      // everything that will fade away
  const reflect = new THREE.Group();                         // copied upside down under the polished floor
  museum.add(reflect);
  const plants = new THREE.Group(); museum.add(plants);
  const far = rooms0.map(() => { const g = new THREE.Group(); plants.add(g); return g; });
  const clickable = [], glows = [];

  const shade = (x, z, w, d, y = .012) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), shadeMat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 2; museum.add(m);
  };
  function glowPoints(list, size, color, parent = museum) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flat(), 3));
    const m = new THREE.PointsMaterial({ map: glowTex, size, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const p = new THREE.Points(g, m); p.renderOrder = 4; parent.add(p); glows.push({ m, o: 1, ph: rnd() * 6, parent }); return p;
  }

  /* ---------- hall shell ---------- */
  const rooms = [[FRONT, -24], [-24, -48], [-48, -72], [-72, END]];
  rooms.forEach(([a, b], r) => {
    const len = a - b, mid = (a + b) / 2, night = r === 3;
    const wt = wallTex.clone(); wt.repeat.set(len / 4, 1); wt.needsUpdate = true;
    const wm = std(night ? 0x2a6f68 : 0xe6d2b2, .92, 0, { map: wt });
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wm); w.position.set(s * W, H / 2, mid); w.rotation.y = -s * Math.PI / 2; reflect.add(w);
      const trim = new THREE.Mesh(merge([box(.34, .16, len, -s * .17, H, 0), box(.2, .16, len, -s * .1, H - .15, 0), box(.1, .34, len, -s * .05, .17, 0), box(.07, .07, len, -s * .035, 1.02, 0)]), night ? M.greenTrim : M.trim);
      trim.position.set(s * W, 0, mid); reflect.add(trim);
    }
    const vg = new THREE.CylinderGeometry(W, W, len, 44, 1, true, -Math.PI / 2, Math.PI); vg.rotateX(-Math.PI / 2); vg.scale(1, VAULT, 1);
    const ct = cofferTex(night); ct.repeat.set(10, Math.round(len / 1.6));
    const v = new THREE.Mesh(vg, std(0xffffff, .95, 0, { map: ct, side: THREE.BackSide })); v.position.set(0, H, mid); reflect.add(v);
    const ft = floorTex.clone(); ft.repeat.set(2, len / 6); ft.needsUpdate = true;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, len), new THREE.MeshStandardMaterial({ map: ft, color: night ? 0x9fb4b0 : 0xf0dfc4, roughness: .3, transparent: true, opacity: .74 }));
    f.rotation.x = -Math.PI / 2; f.position.set(0, 0, mid); f.renderOrder = 1; museum.add(f);
    // soft darkening where the walls meet the floor
    for (const s of [-1, 1]) shade(s * W, mid, 1.9, len * 1.15);
  });
  const underfloor = new THREE.Mesh(new THREE.PlaneGeometry(60, 140), new THREE.MeshBasicMaterial({ color: 0xcbb591 }));
  underfloor.rotation.x = -Math.PI / 2; underfloor.position.set(0, -9.2, -45); museum.add(underfloor);

  const profile = open => {
    const s = new THREE.Shape(); s.moveTo(-W, 0);
    if (open) for (const [c, r, sp] of [[-4.2, 1.1, 2.3], [0, 2, 3], [4.2, 1.1, 2.3]]) {
      s.lineTo(c - r, 0); s.lineTo(c - r, sp); s.absarc(c, sp, r, Math.PI, 0, true); s.lineTo(c + r, 0);
    }
    s.lineTo(W, 0); s.lineTo(W, H); s.absellipse(0, H, W, W * VAULT, 0, Math.PI, false); s.lineTo(-W, 0); return s;
  };
  // entrance wall behind her
  const back = new THREE.Mesh(new THREE.ShapeGeometry(profile(false), 32), std(0xe3d5bd)); back.position.z = FRONT; back.rotation.y = Math.PI; reflect.add(back);
  // snowy night at the far end
  const nightTex = canvasTex(1024, 720, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#081226'); g.addColorStop(.6, '#1b3157'); g.addColorStop(.86, '#4a5f86'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,250,230,${rr(.2, .95)})`; x.beginPath(); x.arc(rnd() * w, rnd() * h * .7, rr(.5, 2), 0, 7); x.fill(); }
    const mg = x.createRadialGradient(770, 150, 20, 770, 150, 130); mg.addColorStop(0, 'rgba(255,246,218,.6)'); mg.addColorStop(1, 'rgba(255,246,218,0)'); x.fillStyle = mg; x.fillRect(600, 0, 400, 320);
    x.fillStyle = '#fff6dc'; x.beginPath(); x.arc(770, 150, 34, 0, 7); x.fill();
    for (const [y, c, amp, f] of [[560, '#5b7096', 46, .006], [610, '#8ea3c4', 28, .011], [655, '#dfe9f7', 16, .008]]) {
      x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 8) x.lineTo(i, y - Math.sin(i * f + y) * amp - Math.sin(i * f * 2.7) * amp * .3); x.lineTo(w, h); x.fill();
      for (let k = 0; k < 22; k++) { const a = rnd() * w, t = rr(22, 54), b = y + 14 - Math.sin(a * f + y) * amp; x.fillStyle = y < 600 ? '#1c3150' : '#23415a'; for (let q = 0; q < 3; q++) { x.beginPath(); x.moveTo(a, b - t - q * -t * .24); x.lineTo(a - t * (.16 + q * .08), b - t * .5 + q * t * .25); x.lineTo(a + t * (.16 + q * .08), b - t * .5 + q * t * .25); x.fill(); } }
    }
  });
  const ng = new THREE.ShapeGeometry(profile(false), 32);
  { const p = ng.attributes.position, u = ng.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (p.getX(i) + W) / (2 * W), p.getY(i) / 8.4); }
  const nightWall = new THREE.Mesh(ng, new THREE.MeshBasicMaterial({ map: nightTex, toneMapped: false })); nightWall.position.z = END + .05; museum.add(nightWall);

  /* ---------- arches between rooms ---------- */
  const archGeo = new THREE.ExtrudeGeometry(profile(true), { depth: .7, bevelEnabled: false, curveSegments: 24 }); archGeo.translate(0, 0, -.35);
  const arches = DIVIDERS.map((z, i) => {
    const a = new THREE.Mesh(archGeo, M.stone); a.position.z = z; reflect.add(a); return a;
  });
  // raised mouldings around each opening
  for (const z of DIVIDERS) for (const side of [-1, 1]) for (const [c, r, sp] of [[-4.2, 1.1, 2.3], [0, 2, 3], [4.2, 1.1, 2.3]]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r + .09, .07, 8, 40, Math.PI), M.trim); t.position.set(c, sp, z + side * .36); reflect.add(t);
    const j = new THREE.Mesh(merge([box(.16, sp, .1, -r - .09, sp / 2), box(.16, sp, .1, r + .09, sp / 2), box(.3, .1, .16, -r - .09, sp), box(.3, .1, .16, r + .09, sp)]), M.trim); j.position.set(c, 0, z + side * .36); reflect.add(j);
  }
  // carved chapter signs
  const sign = (over, title, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({
    roughness: .8, map: canvasTex(1024, Math.round(1024 * h / w), (x, W2, H2) => {
      x.fillStyle = '#f6eedf'; x.fillRect(0, 0, W2, H2); x.strokeStyle = '#b98d4c'; x.lineWidth = 6; x.strokeRect(16, 16, W2 - 32, H2 - 32); x.lineWidth = 2; x.strokeRect(28, 28, W2 - 56, H2 - 56);
      x.textAlign = 'center'; x.fillStyle = '#9b7038'; x.font = `600 ${H2 * .17}px Cormorant`; x.fillText(over, W2 / 2, H2 * .33);
      x.fillStyle = '#4b2a22'; x.font = `600 ${H2 * .42}px Cormorant`; x.fillText(title, W2 / 2, H2 * .74);
    })
  }));
  DIVIDERS.forEach((z, i) => { const s = sign(i < 2 ? `Chapter ${['Two', 'Three'][i]}` : 'And then', CHAPTERS[i + 1], 3.3, .95); s.position.set(0, 6.05, z + .37); reflect.add(s); });
  { const s = sign('Now showing, forever', 'The Museum of Us', 4.2, 1.2); s.position.set(0, 3.1, FRONT - .03); s.rotation.y = Math.PI; reflect.add(s); }

  /* ---------- ivy, hedges, topiary ---------- */
  const dens = lite ? .55 : 1;
  const balGeo = new THREE.LatheGeometry([[.09, 0], [.09, .06], [.05, .1], [.085, .28], [.045, .55], [.075, .66], [.075, .72]].map(p => new THREE.Vector2(...p)), 10);
  const candleFlames = [];
  const candles = new Batch(new THREE.CylinderGeometry(.05, .05, 1, 12).translate(0, .5, 0), M.candle);
  function candle(x, y, z, h = rr(.12, .3)) { candles.add(x, y, z, [1, h, 1], 0xffffff, 0, 0, 0); candleFlames.push([x, y + h + .06, z]); }

  rooms.forEach(([a, b], r) => {
    const leaf = new Batch(G.leaf, M.leaf), bloom = new Batch(G.blossom, M.bloom);
    const sprig = (x, y, z, spread, n, white = .2) => {
      for (let i = 0; i < n; i++) {
        const p = [x + rr(-spread, spread), y + rr(-spread, spread), z + rr(-spread, spread)];
        rnd() < white ? bloom.add(...p, rr(.05, .085), pick([0xffffff, 0xfff4ec, 0xffe6e6])) : leaf.add(...p, rr(.08, .15), pick(GREENS));
      }
    };
    // garlands draped along the cornice
    for (const s of [-1, 1]) for (let z = a - .6; z - 3.4 > b; z -= 3.4) {
      const n = Math.round(24 * dens);
      for (let i = 0; i <= n; i++) { const t = i / n, sag = Math.sin(t * Math.PI) * .55; sprig(s * (W - .3), H - .12 - sag, z - t * 3.4, .1, 3, .3); }
      const drop = rr(.5, 1.25), m = Math.round(drop * 16 * dens);
      for (let i = 0; i < m; i++) sprig(s * (W - .26), H - .2 - i / m * drop, z, .09 * (1.3 - i / m), 2, .35);
    }
    if (r < 3) {
      const z = DIVIDERS[r];
      for (const [c, rad, sp] of [[-4.2, 1.1, 2.3], [0, 2, 3], [4.2, 1.1, 2.3]]) for (const side of [1, -1]) {
        const arc = Math.PI * rad, total = arc + sp * 1.5, n = Math.round(total * 19 * dens * (side > 0 ? 1 : .6));
        for (let i = 0; i < n; i++) {
          const d = i / n * total - sp * .75; let x, y;
          if (d < 0) { x = c - rad; y = sp + d; } else if (d > arc) { x = c + rad; y = sp - (d - arc); } else { const an = Math.PI - d / rad; x = c + Math.cos(an) * rad; y = sp + Math.sin(an) * rad; }
          sprig(x, y, z + side * .42, .13, 3, .3);
        }
      }
      // balustrades with hedges in the side arches
      const bal = new Batch(balGeo, M.pale);
      for (const c of [-4.2, 4.2]) {
        for (let i = 0; i < 6; i++) bal.add(c - .9 + i * .36, .08, z, 1, 0xffffff, 0, 0, 0);
        const rail = new THREE.Mesh(merge([box(2.2, .09, .3, 0, .84), box(2.2, .09, .3, 0, .045)]), M.pale); rail.position.set(c, 0, z); reflect.add(rail);
        for (let i = 0; i < 95 * dens; i++) sprig(c + rr(-1.05, 1.05), rr(.92, 1.16), z + rr(-.15, .15), .08, 2, .12);
        for (let k = 0; k < 4; k++) { const x = c + rr(-.9, .9); for (let i = 0; i < 9; i++) sprig(x, .9 - i * .06, z + .2, .06, 1, .3); }
      }
      bal.build(reflect);
      // double-ball topiary either side of the way through
      for (const s of [-1, 1]) {
        const x = s * 2.75, tz = z + 1.05;
        const pot = new THREE.Mesh(merge([new THREE.CylinderGeometry(.34, .22, .55, 20).translate(0, .3, 0), new THREE.TorusGeometry(.34, .05, 8, 24).rotateX(Math.PI / 2).translate(0, .57, 0), new THREE.CylinderGeometry(.28, .3, .06, 20).translate(0, .03, 0)]), M.pale); pot.position.set(x, 0, tz); reflect.add(pot);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, 1.5, 8), M.trunk); tr.position.set(x, 1.2, tz); reflect.add(tr);
        shade(x, tz, 1.5, 1.5);
        for (const [cy, cr, n] of [[1.22, .36, 210], [1.95, .3, 160]]) {
          const core = new THREE.Mesh(new THREE.SphereGeometry(cr * .86, 14, 10), std(0x24502c, 1)); core.position.set(x, cy, tz); reflect.add(core);
          for (let i = 0; i < n * dens * 1.2; i++) { const u = rr(-1, 1), th = rr(0, 6.3), q = Math.sqrt(1 - u * u); (rnd() < .06 ? bloom : leaf).add(x + q * Math.cos(th) * cr, cy + u * cr, tz + q * Math.sin(th) * cr, rr(.07, .12), rnd() < .5 ? pick(GREENS) : 0x376f3b); }
        }
      }
    }
    leaf.build(far[r]); bloom.build(far[r]);
  });

  /* ---------- the pictures ---------- */
  const texLoader = new THREE.TextureLoader();
  const loads = [];
  const load = url => new Promise(res => { const t = texLoader.load(url, () => res(t), undefined, () => res(t)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; });
  const LANDSCAPE = new Set([1, 6, 7, 9]);
  const pictures = PICTURES.map((pic, i) => {
    const s = i % 2 === 0 ? -1 : 1, room = Math.floor(i / 5), z = -room * ROOM - [5, 8.5, 12, 15.5, 19][i % 5];
    const land = LANDSCAPE.has(i + 1), w = land ? 2.9 : 1.95, h = land ? 2.175 : 2.6, y = land ? 2.5 : 2.55;
    const g = new THREE.Group(); g.position.set(s * (W - .02), 0, z); g.rotation.y = -s * Math.PI / 2; reflect.add(g);
    const wash = new THREE.Mesh(new THREE.PlaneGeometry(w + 2.7, h + 2.2), washMat); wash.position.set(0, y + .25, .012); g.add(wash);
    const fr = (a, d, zz) => merge([box(w + 2 * a, a, d, 0, h / 2 + a / 2, zz), box(w + 2 * a, a, d, 0, -h / 2 - a / 2, zz), box(a, h, d, -w / 2 - a / 2, 0, zz), box(a, h, d, w / 2 + a / 2, 0, zz)]);
    const f1 = new THREE.Mesh(fr(.13, .12, .07), M.walnut), f2 = new THREE.Mesh(fr(.035, .15, .085), M.gold);
    f1.position.y = f2.position.y = y; g.add(f1, f2);
    loads.push(load(`photos/wall/${i + 1}.jpg`).then(t => { photo.material.map = t; photo.material.color.set(0xffffff); photo.material.needsUpdate = true; }));
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x6b5140, toneMapped: false }));
    photo.position.set(0, y, .085); photo.userData.open = i; g.add(photo); clickable.push(photo);
    // brass picture light
    const lamp = new THREE.Mesh(merge([new THREE.CylinderGeometry(.035, .035, w * .55, 12).rotateZ(Math.PI / 2).translate(0, y + h / 2 + .34, .3), box(.03, .03, .3, 0, y + h / 2 + .34, .15)]), M.brass); g.add(lamp);
    // plinth with roses and candles
    const plinth = new THREE.Mesh(merge([box(w + 1.5, .74, .52, 0, .37, .26), box(w + 1.62, .09, .6, 0, .78, .3), box(w + 1.6, .12, .58, 0, .06, .29)]), M.pale); g.add(plinth);
    // the note beside it
    const px = w / 2 + .98;
    const note = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 1.68), new THREE.MeshBasicMaterial({ color: 0xf4ebdc, toneMapped: false, map: noteTex(i, pic) }));
    note.position.set(px, 2.2, .06); note.rotation.z = rr(-.025, .025); note.userData.open = i; g.add(note); clickable.push(note);
    const nb = new THREE.Mesh(box(1.32, 1.76, .04), M.gold); nb.position.set(px, 2.2, .03); nb.rotation.z = note.rotation.z; g.add(nb);
    // world-space things for batches
    const toWorld = (lx, lz) => [s * (W - .02) - s * lz, z + s * lx];
    shade(s * (W - .7), z, 1.5, w + 2.6);
    for (const k of [-.12, .1, .34]) { const [cx, cz] = toWorld(w / 2 - .1 + k * 1.5, rr(.22, .42)); candle(cx, .825, cz); }
    const [bx, bz] = toWorld(-w / 2 + .05, .3); bouquet(bx, .86, bz, .34, 17);
    const dist = 3; return { i, s, z, w, h, y, x: s * W, group: g, photo, dist };
  });
  function noteTex(i, pic) {
    return canvasTex(512, 694, (x, w, h) => {
      x.fillStyle = '#fffaf0'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#a97b40'; x.font = '600 30px Cormorant'; x.textAlign = 'center'; x.fillText(`No. ${i + 1}`, w / 2, 62);
      x.fillStyle = '#4b2a22'; let ts = 46; x.font = `600 ${ts}px Cormorant`; while (x.measureText(pic.title).width > w - 60) x.font = `600 ${--ts}px Cormorant`; x.fillText(pic.title, w / 2, 116);
      x.fillStyle = '#c99a55'; x.fillRect(w / 2 - 40, 138, 80, 2);
      let size = 40, lines; const words = pic.text.split(/\s+/);
      do { x.font = `600 ${size}px Caveat`; lines = ['']; for (const word of words) { const t = (lines.at(-1) + ' ' + word).trim(); if (x.measureText(t).width > w - 76) lines.push(word); else lines[lines.length - 1] = t; } size--; } while (lines.length * size * 1.08 > h - 200);
      x.fillStyle = '#5a4038'; x.textAlign = 'left'; lines.forEach((l, k) => x.fillText(l, 38, 188 + k * size * 1.1));
    });
  }

  /* ---------- roses ---------- */
  var roseSets; // hoisted: bouquets are requested while the pictures are placed
  function bouquet(x, y, z, r, n) {
    const q0 = z > -24 ? 0 : z > -48 ? 1 : 2; roseSets ||= [0, 1, 2].map(() => [new Batch(G.rose, M.rose), new Batch(G.leaf, M.leaf)]); const [roseBatch, roseLeaves] = roseSets[q0];
    for (let i = 0; i < n; i++) { const a = rr(0, 6.3), q = Math.sqrt(rnd()) * r; roseBatch.add(x + Math.cos(a) * q, y + (1 - q / r) * r * .5 + rr(-.02, .02), z + Math.sin(a) * q, rr(.1, .145), pick(ROSES), rr(-.4, .4), rr(0, 6.3), rr(-.4, .4)); }
    for (let i = 0; i < n * 1.6; i++) { const a = rr(0, 6.3), q = r * rr(.6, 1.15); roseLeaves.add(x + Math.cos(a) * q, y - .02 + rr(-.03, .06), z + Math.sin(a) * q, rr(.1, .16), pick(GREENS), rr(-.4, .3), rr(0, 6.3), 0); }
  }

  /* ---------- centrepieces ---------- */
  const heartCurve = s => new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const t = i / 48 * Math.PI * 2; return new THREE.Vector3(16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t), 0).multiplyScalar(s); }), true);
  const spinners = [];
  CENTRES.forEach((z, i) => {
    const g = new THREE.Group(); g.position.z = z; reflect.add(g);
    g.add(new THREE.Mesh(merge([
      new THREE.CylinderGeometry(1.55, 1.55, .13, 48).translate(0, .52, 0), new THREE.CylinderGeometry(1.3, 1.42, .4, 48).translate(0, .26, 0), new THREE.CylinderGeometry(1.5, 1.5, .08, 48).translate(0, .04, 0),
      box(.72, .85, .72, 0, 1.0, 0), box(.86, .08, .86, 0, 1.45, 0), box(.84, .1, .84, 0, .63, 0)]), M.pale));
    const cloth = new THREE.Mesh(merge([box(.62, .02, 1.0, 0, .6, 1.08), box(.62, .5, .02, 0, .36, 1.58)]), M.velvet); g.add(cloth);
    shade(0, z, 4.6, 4.6);
    for (const [r, t] of [[2.15, .05], [2.32, .018]]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + t, 72), M.gold); ring.rotation.x = -Math.PI / 2; ring.position.set(0, .008, z); ring.renderOrder = 2; museum.add(ring); }
    for (let k = 0; k < 13; k++) { const a = k / 13 * 6.283 + .24; if (Math.abs(Math.sin(a) - 1) < .08) continue; bouquet(Math.cos(a) * 1.04, .62, z + Math.sin(a) * 1.04, .22, lite ? 6 : 9); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + .5; candle(Math.cos(a) * 1.42, .585, z + Math.sin(a) * 1.42, rr(.08, .2)); }
    const top = new THREE.Group(); top.position.y = 1.5; g.add(top); spinners.push(top);
    if (i === 0) {
      for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TubeGeometry(heartCurve(.031), 90, .075, 12, true), std(0xfaf5ec, .32)); h.position.set(s * .27, .62, s * .05); h.rotation.set(0, s * .16, s * -.13); top.add(h); }
    } else if (i === 1) {
      const m = std(0xfaf5ec, .38), b = makeBear({ fur: m, cream: m, blush: m, dark: std(0xc9b89c, .5), scarf: M.gold }); b.scale.setScalar(.95); top.add(b);
    } else {
      const sh = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? .27 : .62; sh[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      const st = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .12, bevelEnabled: true, bevelSize: .06, bevelThickness: .08, bevelSegments: 4 }).translate(0, .66, -.06), M.gold); top.add(st);
    }
  });

  // petals someone scattered on the floor
  const petals = new Batch(new THREE.CircleGeometry(1, 6).scale(.7, 1, 1), M.petal);
  for (let i = 0; i < 260 * dens; i++) petals.add(rr(-5, 5), .02 + rnd() * .012, rr(-71, 4), rr(.03, .055), pick(ROSES), -Math.PI / 2 + rr(-.25, .25), 0, rr(0, 6.3));
  petals.build(plants);
  roseSets.forEach((q, i) => q.forEach(b => b.build(far[i])));
  candles.build(reflect);
  glowPoints(candleFlames, .42, 0xffc67a);

  /* ---------- Christmas tree ---------- */
  const tree = new THREE.Group(); tree.position.copy(TREE); scene.add(tree);
  const treeSpin = new THREE.Group(); tree.add(treeSpin);
  const noFog = m => { m.fog = false; return m; };
  const treeLights = [], photoBaubles = [];
  {
    const TH = 6.3, base = .75, R = 2.35;
    const radiusAt = t => (R * Math.pow(1 - t, .88)) * (1 + .1 * Math.sin(t * 42)) + .05;
    const core = new THREE.Mesh(new THREE.ConeGeometry(R * .74, TH * .96, 24).translate(0, base + TH * .48, 0), noFog(std(0x12361f, 1))); treeSpin.add(core);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.22, .27, 1, 12).translate(0, .5, 0), noFog(M.trunk.clone())); treeSpin.add(trunk);
    // each branch tip is a small spray of needles
    const spray = []; for (let i = 0; i < 9; i++) { const a = (i - 4) * .27, g = new THREE.ConeGeometry(.05, .75 - Math.abs(i - 4) * .06, 3).translate(0, .34, 0); g.rotateX(Math.PI / 2 + (i % 2 ? .22 : -.14)); g.rotateY(a); spray.push(g); }
    const needles = new Batch(merge(spray), noFog(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })));
    const n = lite ? 1250 : 2300;
    for (let i = 0; i < n; i++) {
      const t = 1 - Math.sqrt(1 - i / n * .995), a = i * 2.39996, r = radiusAt(t) * rr(.68, .93);
      needles.add(Math.cos(a) * r, base + t * TH, Math.sin(a) * r, rr(.7, 1.02) * (1 - t * .5), pick([0x1f5a30, 0x2a6e3a, 0x17492a, 0x34804a, 0x2c6a45, 0x5b9a78]), rr(.2, .5), Math.PI / 2 - a, 0);
    }
    const im = needles.build(treeSpin); const e = new THREE.Euler(0, 0, 0, 'YXZ');
    needles.items.forEach(([x, y, z, s, , rx, ry], i) => { _d.position.set(x, y, z); _d.quaternion.setFromEuler(e.set(rx, ry, 0)); _d.scale.setScalar(s); _d.updateMatrix(); im.setMatrixAt(i, _d.matrix); }); im.instanceMatrix.needsUpdate = true;
    const orn = new Batch(new THREE.SphereGeometry(1, 20, 14), noFog(std(0xffffff, .18, .75)));
    for (let i = 0; i < 74; i++) { const t = 1 - Math.sqrt(1 - (i + .5) / 74 * .93), a = i * 2.39996 + 1, r = radiusAt(t) * 1.03; orn.add(Math.cos(a) * r, base + t * TH - .05, Math.sin(a) * r, rr(.075, .125), pick([0xc4152f, 0xe0ad4f, 0xf0d9c8, 0xe58c9c, 0xb00d28]), 0, 0, 0); }
    orn.build(treeSpin);
    // gold ribbon and warm lights wound around
    const rib = []; for (let i = 0; i <= 260; i++) { const t = i / 260 * .94, a = t * 6.283 * 5.5, r = radiusAt(t) * 1.0 + .05; rib.push(new THREE.Vector3(Math.cos(a) * r, base + t * TH + .02, Math.sin(a) * r)); }
    const rg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib), 420, .028, 5); treeSpin.add(new THREE.Mesh(rg, noFog(std(0xe7bd6a, .3, .9))));
    for (let k = 0; k < 3; k++) { const l = []; for (let i = k; i < 330; i += 3) { const t = 1 - Math.sqrt(1 - i / 330 * .96), a = i * 2.39996 * 1.01, r = radiusAt(t) * 1.04 + .03; l.push([Math.cos(a) * r, base + t * TH + rr(-.08, .08), Math.sin(a) * r]); } treeLights.push(glowPoints(l, .46, [0xffd18a, 0xffe3b0, 0xffb070][k], treeSpin)); }
    // unnumbered photos as round ornaments
    for (let i = 0; i < TREE_PHOTOS; i++) {
      const t = .1 + (i % 5) * .105 + (i >= 5 ? .045 : 0), a = i * 2.39996 + .7, r = radiusAt(t) + .24, o = new THREE.Group();
      o.position.set(Math.cos(a) * r, base + t * TH, Math.sin(a) * r); o.rotation.y = Math.PI / 2 - a; treeSpin.add(o);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(.37, .035, 10, 40), noFog(M.gold.clone())), backing = new THREE.Mesh(new THREE.CircleGeometry(.37, 36).rotateY(Math.PI), rim.material);
      const face = new THREE.Mesh(new THREE.CircleGeometry(.37, 40), noFog(new THREE.MeshBasicMaterial({ color: 0x5a4030, toneMapped: false })));
      face.userData.bauble = i; const hook = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .08, 10).translate(0, .43, 0), rim.material);
      o.add(rim, backing, face, hook); photoBaubles.push(face); clickable.push(face);
      loads.push(load(`photos/u${i + 1}.jpg`).then(tx => { const asp = tx.image ? tx.image.width / tx.image.height : 1; if (asp < 1) { tx.repeat.set(1, asp); tx.offset.y = (1 - asp) * .62; } else { tx.repeat.set(1 / asp, 1); tx.offset.x = (1 - 1 / asp) / 2; } face.material.map = tx; face.material.color.set(0xffffff); face.material.needsUpdate = true; }));
    }
    const sh = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k * Math.PI / 5, r = k % 2 ? .16 : .38; sh[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: true, bevelSize: .03, bevelThickness: .05, bevelSegments: 2 }).translate(0, 0, -.03), noFog(std(0xffd06a, .3, .5, { emissive: 0xffa83a, emissiveIntensity: .7 }))); star.position.y = base + TH + .3; tree.add(star); // always faces her
    glowPoints([[0, base + TH + .3, 0]], 2.6, 0xffd58a, tree);
    // snowy skirt and gifts
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.9, .08, 56).translate(0, .05, 0), noFog(std(0xf4f7fb, .95))); tree.add(skirt);
    const gifts = [[-1.55, 1.35, .7, .5, 0xb3122e], [-.7, 1.95, .5, .42, 0xf3e7d6], [.35, 1.85, .72, .36, 0x1f5a45], [1.35, 1.5, .58, .66, 0xb3122e], [2.0, .7, .5, .4, 0xe8b7bd], [-2.1, .55, .5, .38, 0xd9a857]];
    for (const [x, z, w, h, c] of gifts) {
      const g = new THREE.Group(); g.position.set(x, .09, z); g.rotation.y = rr(-.5, .5); tree.add(g);
      const rb = noFog(std(c === 0xd9a857 || c === 0xf3e7d6 ? 0xb3122e : 0xe6bd6c, .35, .5));
      g.add(new THREE.Mesh(box(w, h, w, 0, h / 2), noFog(std(c, .6))), new THREE.Mesh(merge([box(w * 1.02, h * 1.01, .08, 0, h / 2), box(.08, h * 1.01, w * 1.02, 0, h / 2)]), rb));
      for (const q of [-1, 1]) { const bow = new THREE.Mesh(new THREE.TorusGeometry(.085, .025, 8, 18), rb); bow.position.set(q * .085, h + .07, 0); bow.rotation.set(.3, 0, q * .5); g.add(bow); }
    }
    const hit = new THREE.Mesh(new THREE.ConeGeometry(R, TH + 1, 10).translate(0, TH / 2 + .5, 0), new THREE.MeshBasicMaterial({ visible: false })); hit.userData.tree = true; tree.add(hit); clickable.push(hit);
  }
  // fairy lights across the Christmas room
  { const l = []; for (let k = 0; k < 6; k++) { const z = -74 - k * 3.6; for (let i = 0; i <= 22; i++) { const t = i / 22; l.push([-W + .4 + t * (2 * W - .8), 5.6 - Math.sin(t * Math.PI) * .7 + (k % 2) * .3, z]); } } glowPoints(l, .3, 0xffd9a0); }

  /* ---------- snow ---------- */
  const snowN = lite ? 500 : 1000, snowPos = new Float32Array(snowN * 3), snowV = [];
  for (let i = 0; i < snowN; i++) { snowPos.set([rr(-9, 9), rr(0, 10), rr(-95, -73)], i * 3); snowV.push([rr(.25, .7), rr(0, 6.3)]); }
  const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: flakeTex, size: .085, transparent: true, depthWrite: false, opacity: .9, fog: false })); snow.frustumCulled = false; scene.add(snow);

  /* ---------- floor reflection ---------- */
  // first join still meshes that share a material, so phones have far fewer things to draw
  reflect.updateMatrixWorld(true);
  {
    const buckets = new Map(), moving = new Set(); spinners.forEach(q => q.traverse(o => moving.add(o)));
    const gone = [];
    reflect.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || moving.has(o) || clickable.includes(o) || arches.includes(o) || o.material.map) return;
      const e = o.matrixWorld.elements, r = Math.min(3, Math.max(0, Math.floor(-e[14] / ROOM))), key = o.material.uuid + r;
      if (!buckets.has(key)) buckets.set(key, { mat: o.material, r, list: [] });
      buckets.get(key).list.push((o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld)); gone.push(o);
    });
    gone.forEach(o => o.removeFromParent());
    buckets.forEach(({ mat, list }) => reflect.add(new THREE.Mesh(merge(list), mat)));
  }
  const mirror = reflect.clone(); mirror.scale.y = -1; mirror.position.y = -.002; const mirrorParts = [];
  mirror.traverse(o => { if (o.material?.transparent) o.renderOrder = -1; }); museum.add(mirror); mirror.updateMatrixWorld(true);
  mirror.traverse(o => { if (!o.isMesh) return; const b = o.isInstancedMesh ? o.boundingSphere : (o.geometry.computeBoundingSphere(), o.geometry.boundingSphere), c = b.center.clone().applyMatrix4(o.matrixWorld); mirrorParts.push([o, c.z, b.radius]); });
  const mirrorSpin = spinners.map((q, i) => { let hit; const path0 = []; for (let n = q; n !== reflect; n = n.parent) path0.unshift(n.parent.children.indexOf(n)); hit = mirror; for (const k of path0) hit = hit.children[k]; return hit; });

  /* ---------- Bubuu bear who walks along ---------- */
  const bear = makeBear({ fur: std(0xc89058, .95), cream: std(0xfbeeda, .95), blush: std(0xf2a7a0, .95), dark: std(0x4a2a1c, .6), scarf: std(0xe99bb0, .95), hat: std(0xb3122e, .9), white: std(0xffffff, 1) });
  bear.scale.setScalar(.62); bear.position.set(1.2, 0, .8); scene.add(bear); // stays by the tree when the museum fades
  const bearFog = v => bear.traverse(o => { if (o.material && o.material !== shadeMat) { o.material.fog = v; o.material.needsUpdate = true; } });
  const bearHit = new THREE.Mesh(new THREE.SphereGeometry(.65, 8, 6), new THREE.MeshBasicMaterial({ visible: false })); bearHit.position.y = .7; bearHit.userData.bear = true; bear.add(bearHit); clickable.push(bearHit);
  const bearShade = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), shadeMat); bearShade.rotation.x = -Math.PI / 2; bearShade.position.y = .03; bearShade.renderOrder = 2; bear.add(bearShade);
  let bearHop = 0, bearWalk = 0;

  // where she tapped
  const marker = new THREE.Mesh(new THREE.RingGeometry(.2, .26, 40), new THREE.MeshBasicMaterial({ color: 0xb3122e, transparent: true, opacity: 0, depthWrite: false })); marker.rotation.x = -Math.PI / 2; marker.position.y = .03; marker.renderOrder = 3; museum.add(marker);

  /* =====================================================================
     walking
     ===================================================================== */
  const START = { x: 0, z: 4.4 };
  const me = { x: START.x, z: START.z, yaw: 0, pitch: .02, tyaw: 0, tpitch: .02, bob: 0, speed: 0 };
  let mode = 'idle', path = [], onArrive = null, faceAt = null, stuck = 0, chapter = -1, near = -1, endT = 0, endFrom = null;
  const keys = new Set(), stick = { x: 0, y: 0 };
  const blockers = [...CENTRES.map(z => [0, z, 2.0]), ...DIVIDERS.flatMap(z => [[-2.75, z + 1.05, .75], [2.75, z + 1.05, .75]])];

  function collide(px, pz) {
    me.x = clamp(me.x, -4.85, 4.85); me.z = clamp(me.z, TREE_TRIGGER - .5, FRONT - 1.1);
    for (const [bx, bz, r] of blockers) {
      const dx = me.x - bx, dz = me.z - bz, d = Math.hypot(dx, dz);
      if (d < r) { const k = d > .001 ? r / d : 1; me.x = bx + (d > .001 ? dx * k : r); me.z = bz + dz * k; }
    }
    for (const z of DIVIDERS) if (Math.abs(me.z - z) < .75) {
      if (Math.abs(px) <= 1.62) me.x = clamp(me.x, -1.6, 1.6); else if (Math.abs(me.x) > 1.6) me.z = z + Math.sign(pz - z || 1) * .75;
    }
  }
  // corners to turn at so she never walks through a wall or a statue
  function plan(tx, tz) {
    const dir = Math.sign(tz - me.z) || -1, anchors = DIVIDERS.filter(z => (z - me.z) * dir > -.3 && (tz - z) * dir > 0).sort((a, b) => (a - b) * dir).flatMap(z => [[0, z - dir * 1.3], [0, z + dir * 1.3]]);
    anchors.push([tx, tz]);
    const out = []; let [ax, az] = [me.x, me.z];
    for (const [bx, bz] of anchors) {
      const c = CENTRES.find(z => {
        const l2 = (bx - ax) ** 2 + (bz - az) ** 2; if (l2 < .01) return false;
        const t = clamp((-ax * (bx - ax) + (z - az) * (bz - az)) / l2, 0, 1); return t > 0 && t < 1 && Math.hypot(ax + t * (bx - ax), az + t * (bz - az) - z) < 2.15;
      });
      if (c !== undefined) { const s = Math.sign(Math.abs(bx) > .5 ? bx : ax) || 1; if (Math.abs(ax - s * 2.9) > 1.2 || Math.abs(az - c) > 2.4) out.push([s * 2.75, c - dir * 1.5]); out.push([s * 2.9, c]); }
      out.push([bx, bz]); [ax, az] = [bx, bz];
    }
    return out;
  }
  function walkTo(x, z, face, done) { path = plan(x, z); faceAt = face; onArrive = done; stuck = 0; hooks.onWalk?.(true); }
  function stopWalk() { if (path.length || onArrive) { path = []; onArrive = null; faceAt = null; hooks.onWalk?.(false); } }
  function spot(i) {
    const p = pictures[i], hf = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect), wide = camera.aspect > 1.1;
    const half = wide ? p.w / 2 + 1.1 : p.w / 2 + .25, d = clamp(half / Math.tan(hf), 3.0, p.i % 5 === 2 ? 3.8 : 4.9);
    // on wide screens stand between the picture and its note
    return { x: p.s * (W - d), z: p.z + (wide ? p.s * .55 : 0), look: { x: p.x, y: p.y - .28, z: p.z + (wide ? p.s * .55 : 0) } };
  }
  function goTo(i, open) { const s = spot(i); walkTo(s.x, s.z, s.look, () => open && hooks.onOpen(i)); }
  function goTree() { walkTo(0, TREE_TRIGGER - .3, { x: 0, y: 2.6, z: TREE.z }, null); }

  /* ---------- pointer ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let drag = null;
  const occluders = arches;
  const cast = e => {
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects([...clickable, ...occluders], false); const face = hits.find(h => h.object.userData.bauble !== undefined);
    if (face && hits[0].object.userData.tree) return face; return hits[0];
  };
  canvas.addEventListener('pointerdown', e => { if (mode !== 'walk' && mode !== 'end') return; drag = { x: e.clientX, y: e.clientY, yaw: me.tyaw, pitch: me.tpitch, moved: false, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch { } });
  canvas.addEventListener('pointermove', e => {
    if (!drag) { if (e.pointerType === 'mouse' && (mode === 'walk' || mode === 'end')) { const h = cast(e), u = h?.object.userData; canvas.style.cursor = u && (u.open !== undefined || (u.bauble !== undefined) || (mode === 'walk' && (u.tree || u.bear))) ? 'pointer' : mode === 'end' ? 'default' : 'grab'; } return; }
    if (e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 9) { drag.moved = true; faceAt = null; canvas.style.cursor = 'grabbing'; }
    if (drag.moved && mode === 'walk') { const k = 2.6 / Math.min(innerWidth, innerHeight * 1.2); me.tyaw = drag.yaw + dx * k; me.tpitch = clamp(drag.pitch + dy * k * .8, -.75, .85); }
  });
  const up = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; canvas.style.cursor = 'grab'; if (d.moved || e.type === 'pointercancel') return;
    const h = cast(e), u = h?.object.userData;
    if (u?.bauble !== undefined && (mode === 'end' || h.distance < 14)) return hooks.onBauble(u.bauble);
    if (u?.bear && mode === 'end') { bearHop = 1; return; }
    if (mode !== 'walk') return;
    if (u?.bear) { bearHop = 1; return hooks.onBear?.(); }
    if (u?.tree) return goTree();
    if (u?.open !== undefined) return h.distance < 6.2 ? (stopWalk(), hooks.onOpen(u.open)) : goTo(u.open, true);
    const t = -ray.ray.origin.y / ray.ray.direction.y;
    if (t > 0 && t < 26 && !(h && h.distance < t)) {
      const x = clamp(ray.ray.origin.x + ray.ray.direction.x * t, -4.6, 4.6), z = clamp(ray.ray.origin.z + ray.ray.direction.z * t, TREE_TRIGGER - .3, FRONT - 1.3);
      marker.position.x = x; marker.position.z = z; marker.material.opacity = 1; walkTo(x, z, null, null);
    }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const MOVE = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' };
  addEventListener('keydown', e => { if (mode !== 'walk' || !MOVE[e.code] || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); keys.add(MOVE[e.code]); stopWalk(); });
  addEventListener('keyup', e => keys.delete(MOVE[e.code])); addEventListener('blur', () => { keys.clear(); stick.x = stick.y = 0; });

  /* ---------- frame ---------- */
  function resize() {
    const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 74 : 60;
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.updateProjectionMatrix(); if (mode === 'end') frameEnd(endT);
  }
  function frameEnd(k) {
    const w = innerWidth, h = innerHeight, tall = w < h * 1.05;
    camera.setViewOffset(w, h, tall ? 0 : -w * .2 * k, tall ? -h * .135 * k : 0, w, h);
  }
  const angle = (a, b) => { let d = (b - a) % 6.28319; if (d > Math.PI) d -= 6.28319; if (d < -Math.PI) d += 6.28319; return d; };
  const warm = new THREE.Color(0xe9dcc6), cold = new THREE.Color(NIGHT), fogC = new THREE.Color();

  function walkStep(dt) {
    const px = me.x, pz = me.z; let vx = 0, vz = 0;
    const f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0) - stick.y, s = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0) + stick.x * .6;
    me.tyaw += ((keys.has('tl') ? 1 : 0) - (keys.has('tr') ? 1 : 0)) * dt * 1.7 - stick.x * dt * .9;
    if (f || s) {
      const l = Math.max(1, Math.hypot(f, s)); me.speed += (3.9 - me.speed) * Math.min(1, dt * 6);
      vx = (-Math.sin(me.yaw) * f + Math.cos(me.yaw) * s) / l * me.speed; vz = (-Math.cos(me.yaw) * f - Math.sin(me.yaw) * s) / l * me.speed;
    } else if (path.length) {
      const [tx, tz] = path[0], dx = tx - me.x, dz = tz - me.z, d = Math.hypot(dx, dz), last = path.length === 1;
      const want = last ? Math.min(3.7, .5 + d * 1.8) : 3.7; me.speed += (want - me.speed) * Math.min(1, dt * 4);
      if (d < (last ? .08 : .55) || stuck > 1.2) { path.shift(); stuck = 0; if (!path.length) { const cb = onArrive; onArrive = null; hooks.onWalk?.(false); cb && setTimeout(() => mode === 'walk' && cb(), 380); } }
      else {
        const v = Math.min(me.speed, d / Math.max(dt, .001)); vx = dx / d * v; vz = dz / d * v;
        if (!drag?.moved) { if (last && faceAt && d < 3.2) aim(faceAt); else if (d > .7) { me.tyaw = me.yaw + angle(me.yaw, Math.atan2(-dx, -dz)); me.tpitch += (.02 - me.tpitch) * Math.min(1, dt * 3); } }
      }
    } else { me.speed *= Math.max(0, 1 - dt * 8); if (faceAt && !drag?.moved) aim(faceAt); }
    me.x += vx * dt; me.z += vz * dt; collide(px, pz);
    const moved = Math.hypot(me.x - px, me.z - pz) / Math.max(dt, .001); if (path.length) stuck = moved < .4 ? stuck + dt : 0;
    me.bob += moved * dt * 2.1; me.moving = Math.min(1, moved / 3);
    const c = me.z > -24 ? 0 : me.z > -48 ? 1 : me.z > -72 ? 2 : 3; if (c !== chapter) hooks.onChapter(chapter = c);
    let best = -1, bd = 5.4; pictures.forEach(p => { const d = Math.hypot(p.x - me.x, p.z - me.z); const facing = Math.cos(angle(me.yaw, Math.atan2(-(p.x - me.x), -(p.z - me.z)))); if (d < bd && facing > .72) { bd = d; best = p.i; } }); if (best !== near) hooks.onNear(near = best);
    if (me.z < TREE_TRIGGER) beginEnd();
  }
  function aim(p) { const dx = p.x - me.x, dz = p.z - me.z; me.tyaw = me.yaw + angle(me.yaw, Math.atan2(-dx, -dz)); me.tpitch = Math.atan2(p.y - 1.62, Math.hypot(dx, dz)); }
  function beginEnd() { if (mode === 'end') return; stopWalk(); keys.clear(); drag = null; mode = 'end'; endT = 0; bearFog(false); endFrom = { x: me.x, y: camera.position.y, z: me.z, yaw: me.yaw, pitch: me.pitch }; canvas.style.cursor = 'default'; hooks.onNear(near = -1); hooks.onTree(); }

  function bearStep(dt, now) {
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), side = camera.aspect > 1 ? 1.7 : .72, ahead = path.length > 1 ? 4.2 : 3.5;
    let tx = clamp(me.x + fx * ahead - fz * side, -4.7, 4.7), tz = me.z + fz * ahead + fx * side;
    if (mode === 'end') { tx = innerWidth < innerHeight * 1.05 ? -1.55 : -2.9; tz = TREE.z + (innerWidth < innerHeight * 1.05 ? 3.3 : 2.1); }
    for (const [bx, bz, r] of blockers) { const d = Math.hypot(tx - bx, tz - bz), q = r - .1; if (d < q) { const k = q / (d || .01); tx = bx + (tx - bx) * k; tz = bz + (tz - bz) * k; } }
    for (const z of DIVIDERS) if (Math.abs(tz - z) < .8) tx = clamp(tx, -1.5, 1.5);
    const dx = tx - bear.position.x, dz = tz - bear.position.z, d = Math.hypot(dx, dz), v = d > .12 ? Math.min(6.2, d * 2.4) : 0;
    if (v) { bear.position.x += dx / d * v * dt; bear.position.z += dz / d * v * dt; }
    const go = Math.min(1, v / 1.2); bearWalk += dt * (4 + v * 2.2) * go;
    const face = v > .5 ? Math.atan2(dx, dz) : Math.atan2(camera.position.x - bear.position.x, camera.position.z - bear.position.z); bear.rotation.y += angle(bear.rotation.y, face) * Math.min(1, dt * 6);
    bearHop = Math.max(0, bearHop - dt * 1.4); const u = bear.userData, s = Math.sin(bearWalk);
    bear.position.y = Math.abs(s) * .05 * go + Math.abs(Math.sin(bearHop * Math.PI * 2)) * .42; bear.rotation.z = s * .09 * go; u.legL.position.z = .12 + s * .1 * go; u.legR.position.z = .12 - s * .1 * go;
    u.head.rotation.z = Math.sin(now * 1.3) * .06; u.armL.rotation.x = -s * .5 * go; u.armR.rotation.x = s * .5 * go; u.armR.rotation.z = .5 + bearHop * 1.8; u.armL.rotation.z = -.5 - bearHop * 1.8;
  }
  function endStep(dt) {
    endT = Math.min(1, endT + dt / 6.5); const k = ease(Math.min(1, endT * 1.25)), tall = innerWidth < innerHeight * 1.05, d = tall ? Math.max(10.6, 5.9 / (Math.tan(camera.fov * Math.PI / 360) * camera.aspect * 2)) : 9.7;
    const fade = clamp((endT - .08) / .62, 0, 1); fogC.copy(warm).lerp(cold, Math.min(1, fade * 2.4)); scene.fog.color.copy(fogC); scene.background.copy(fogC);
    const q = Math.pow(1 - fade, 2.2); scene.fog.near = 60 * q; scene.fog.far = .5 + 95 * q;
    if (fade >= 1) museum.visible = false;
    glows.forEach(g => { if (g.parent === museum) g.o = 1 - Math.min(1, fade * 1.6); });
    shadeMat.opacity = washMat.opacity = 1 - Math.min(1, fade * 1.8);
    camera.position.set(endFrom.x * (1 - k), THREE.MathUtils.lerp(endFrom.y, 3.0, k), THREE.MathUtils.lerp(endFrom.z, TREE.z + d, k));
    const pit = Math.atan2(3.5 - camera.position.y, TREE.z * -1 + camera.position.z); camera.rotation.set(THREE.MathUtils.lerp(endFrom.pitch, pit, k), endFrom.yaw + angle(endFrom.yaw, 0) * k, 0); frameEnd(k);
    snow.position.z = 0;
  }
  function restart() {
    camera.clearViewOffset(); bearFog(true); museum.visible = true; scene.fog.near = 60; scene.fog.far = 260; scene.fog.color.copy(warm); scene.background.copy(warm); shadeMat.opacity = 1; washMat.opacity = 1; glows.forEach(g => g.o = 1);
    Object.assign(me, { x: START.x, z: START.z, yaw: 0, tyaw: 0, pitch: .02, tpitch: .02, speed: 0 }); faceAt = null; chapter = -1; endT = 0; bear.position.set(1.2, 0, .8); mode = 'walk';
  }

  let settle = Infinity, last = performance.now(), slow = 0, frames = 0, paused = false;
  function frame(t) {
    requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; if (paused) return; step(Math.min(.05, Math.max(0, raw)), t / 1000);
    // ease off on slower phones
    if (mode !== 'idle' && raw < .5 && t > settle) { frames++; slow += raw; if (frames === 70) { const avg = slow / frames; if (avg > .042) { if (ratio > 1) { ratio = Math.max(1, ratio - .35); resize(); } else if (mirror.visible) mirror.visible = false; } frames = slow = 0; } }
  }
  function step(dt, now) {
    if (mode === 'walk') walkStep(dt);
    if (mode === 'end') endStep(dt); else {
      const k = 1 - Math.exp(-dt * (drag?.moved ? 16 : 5)); me.yaw += (me.tyaw - me.yaw) * k; me.pitch += (me.tpitch - me.pitch) * k;
      const idle = mode === 'idle' ? Math.sin(now * .35) * .05 : 0; camera.position.set(me.x, 1.62 + Math.sin(me.bob * 2) * .022 * (me.moving || 0), me.z); camera.rotation.set(me.pitch, me.yaw + idle, 0);
    }
    bearStep(dt, now);
    treeSpin.rotation.y += dt * .13; spinners.forEach((s, i) => { s.rotation.y = mirrorSpin[i].rotation.y = Math.sin(now * .35 + i) * .5; });
    if (museum.visible) { far.forEach((g, i) => { g.visible = Math.abs(i - Math.max(0, chapter)) < 2; }); for (const [o, z, r] of mirrorParts) o.visible = Math.abs(z - me.z) < 20 + r; }
    glows.forEach(g => { g.m.opacity = g.o * (.82 + .18 * Math.sin(now * 2.6 + g.ph * 3)); });
    marker.material.opacity = Math.max(0, marker.material.opacity - dt * .9); marker.scale.setScalar(1.5 - marker.material.opacity * .5);
    if (me.z < -44 || mode === 'end') { snow.visible = true; for (let i = 0; i < snowN; i++) { let y = snowPos[i * 3 + 1] - snowV[i][0] * dt; if (y < 0) y = 10; snowPos[i * 3 + 1] = y; snowPos[i * 3] += Math.sin(now * .7 + snowV[i][1]) * dt * .12; } snowGeo.attributes.position.needsUpdate = true; } else snow.visible = false;
    renderer.render(scene, camera);
  }
  addEventListener('resize', resize); resize();
  requestAnimationFrame(frame);

  return {
    ready: Promise.all(loads).then(() => { renderer.compile(scene, camera); }),
    start() { mode = 'walk'; settle = performance.now() + 9000; }, restart, goTo, goTree, stopWalk,
    setStick(x, y) { stick.x = x; stick.y = y; if (x || y) stopWalk(); }, clearKeys() { keys.clear(); },
    pause(v) { paused = v; }, get walking() { return path.length > 0; }, get mode() { return mode; },
    _debug: { get ratio() { return ratio; }, mirror, me, step, camera, renderer, scene, pictures, spot, plan },
  };
}
