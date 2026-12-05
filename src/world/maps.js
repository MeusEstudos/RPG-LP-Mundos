// Os 3 mapas low-poly: geometria visual (Three.js) + corpos físicos (cannon-es).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { makePine, makeRock, makeGlow } from './props.js';

export { MAPS } from '../data/maps.js';

export function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function skyDome(top, bottom) {
  const geo = new THREE.SphereGeometry(400, 24, 12);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, bottom: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = normalize(vP).y*.5+.5; gl_FragColor = vec4(mix(bottom, top, smoothstep(.35,.9,h)),1.); }',
  });
  const s = new THREE.Mesh(geo, m);
  s.renderOrder = -1;
  return s;
}

function stars(count, radius, color = '#ffffff', rand = Math.random) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = rand() * Math.PI * 2;
    const v = rand() * 0.9 + 0.05;
    pos.set([Math.cos(u) * Math.sin(Math.acos(v)) * radius, v * radius * 0.6 + 20, Math.sin(u) * Math.sin(Math.acos(v)) * radius], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size: 1.4, sizeAttenuation: true, fog: false }));
}

/** Terreno em grade com faces facetadas + Trimesh físico. */
function makeTerrain(size, seg, heightFn, colorFn) {
  const step = size / seg;
  const verts = [];
  const idx = [];
  for (let j = 0; j <= seg; j++) {
    for (let i = 0; i <= seg; i++) {
      const x = -size / 2 + i * step;
      const z = -size / 2 + j * step;
      verts.push(x, heightFn(x, z), z);
    }
  }
  const id = (i, j) => j * (seg + 1) + i;
  for (let j = 0; j < seg; j++) {
    for (let i = 0; i < seg; i++) {
      const a = id(i, j), b = id(i, j + 1), c = id(i + 1, j), d = id(i + 1, j + 1);
      idx.push(a, b, c, c, b, d);
    }
  }
  // Geometria não indexada para cor por face (estética low-poly)
  const pos = new Float32Array(idx.length * 3);
  const col = new Float32Array(idx.length * 3);
  const tmp = new THREE.Color();
  for (let t = 0; t < idx.length; t += 3) {
    let cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) {
      const v = idx[t + k];
      pos.set([verts[v * 3], verts[v * 3 + 1], verts[v * 3 + 2]], (t + k) * 3);
      cx += verts[v * 3] / 3; cy += verts[v * 3 + 1] / 3; cz += verts[v * 3 + 2] / 3;
    }
    tmp.set(colorFn(cx, cy, cz));
    const jitter = 0.94 + ((t * 7919) % 13) / 100;
    for (let k = 0; k < 3; k++) col.set([tmp.r * jitter, tmp.g * jitter, tmp.b * jitter], (t + k) * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC });
  body.addShape(new CANNON.Trimesh(verts, idx));
  return { mesh, body };
}

function addBox(ctx, { pos, size, color, mesh = true, emissive, quat, opacity }) {
  const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC });
  body.addShape(new CANNON.Box(new CANNON.Vec3(size[0] / 2, size[1] / 2, size[2] / 2)));
  body.position.set(...pos);
  if (quat) body.quaternion.set(quat.x, quat.y, quat.z, quat.w);
  ctx.world.addBody(body);
  if (!mesh) return { body };
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.7, emissive: emissive || '#000', emissiveIntensity: emissive ? 0.8 : 0, transparent: opacity != null, opacity: opacity ?? 1 })
  );
  m.position.set(...pos);
  if (quat) m.quaternion.copy(quat);
  m.castShadow = m.receiveShadow = true;
  ctx.scene.add(m);
  return { body, mesh: m };
}

function addWalls(ctx, half) {
  const h = 40;
  [[0, -half], [0, half], [-half, 0], [half, 0]].forEach(([x, z]) => {
    const along = x === 0;
    addBox(ctx, { pos: [x, h / 2 - 5, z], size: along ? [half * 2, h, 1] : [1, h, half * 2], mesh: false });
  });
}

function addTreeBody(ctx, x, y, z, s) {
  const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC });
  body.addShape(new CANNON.Cylinder(0.35 * s, 0.35 * s, 3 * s, 6));
  body.position.set(x, y + 1.5 * s, z);
  ctx.world.addBody(body);
}

// ───────────────────────── Floresta da Sintaxe ─────────────────────────
function buildForest(ctx) {
  const rand = mulberry32(42);
  const pathZ = (x) => 16 * Math.sin(x / 14);
  const base = (x, z) => 1.6 * Math.sin(x * 0.12) * Math.cos(z * 0.1) + 0.9 * Math.sin(x * 0.31 + z * 0.17) + 0.6 * Math.cos(z * 0.27 - x * 0.08);
  const H = (x, z) => {
    const dPath = Math.abs(z - pathZ(x));
    const flat = smooth(2.5, 9, dPath);
    let h = base(x, z) * (0.2 + 0.8 * flat) + flat * 1.2;
    const edge = Math.max(Math.abs(x), Math.abs(z)) / 60;
    if (edge > 0.68) h += Math.pow((edge - 0.68) * 10, 2) * 4.5;
    return h;
  };
  const color = (x, y, z) => {
    const dPath = Math.abs(z - pathZ(x));
    if (dPath < 2.4 && Math.max(Math.abs(x), Math.abs(z)) < 50) return '#a49cb8';
    if (y > 18) return '#f3f1ff';
    if (y > 10) return '#7d7896';
    if (y > 4) return '#2f7d5a';
    return y > 1.5 ? '#3f9d5f' : '#54b06a';
  };
  const { mesh, body } = makeTerrain(120, 64, H, color);
  ctx.scene.add(mesh);
  ctx.world.addBody(body);
  addWalls(ctx, 52);

  const encX = [-22, -4, 14, 30];
  const encounterSlots = encX.map((x) => new THREE.Vector3(x, H(x, pathZ(x)), pathZ(x)));
  const spawn = new THREE.Vector3(-37, H(-37, pathZ(-37)) + 2, pathZ(-37));
  const portal = new THREE.Vector3(40, H(40, pathZ(40)), pathZ(40));

  // pinheiros facetados
  const avoid = [...encounterSlots, spawn, portal];
  let placed = 0;
  for (let tries = 0; tries < 900 && placed < 170; tries++) {
    const x = (rand() - 0.5) * 108;
    const z = (rand() - 0.5) * 108;
    if (Math.abs(z - pathZ(x)) < 4.5) continue;
    if (avoid.some((p) => Math.hypot(p.x - x, p.z - z) < 6)) continue;
    const y = H(x, z);
    if (y > 16) continue;
    const s = 0.8 + rand() * 0.9;
    const pal = rand() > 0.5 ? ['#1f8a68', '#156b50', '#26a07a'] : ['#2e9e6b', '#1d7a52', '#43b37c'];
    const tree = makePine(s, pal);
    tree.position.set(x, y - 0.2, z);
    ctx.scene.add(tree);
    if (Math.max(Math.abs(x), Math.abs(z)) < 52) addTreeBody(ctx, x, y, z, s);
    placed++;
  }
  // pedras da trilha
  for (let i = 0; i < 40; i++) {
    const x = -48 + rand() * 96;
    const z = pathZ(x) + (rand() > 0.5 ? 1 : -1) * (2.6 + rand() * 1.2);
    const r = makeRock(0.4 + rand() * 0.5);
    r.position.set(x, H(x, z), z);
    ctx.scene.add(r);
  }
  const cubeSlots = [];
  for (let i = 0; i < 8; i++) {
    const x = -34 + i * 9 + rand() * 4;
    const z = pathZ(x) + (rand() - 0.5) * 9;
    cubeSlots.push(new THREE.Vector3(x, H(x, z) + 1.6, z));
  }
  ctx.scene.add(skyDome('#5b8fd6', '#ffd9b0'));
  return {
    spawn,
    encounterSlots,
    cubeSlots,
    portal,
    gravityZones: [],
    checkpoints: [],
    killY: -30,
    fog: ['#cfe0f0', 40, 140],
    light: { hemiSky: '#dff3ff', hemiGround: '#3c5a3a', sun: '#fff1d6', sunPos: [40, 60, 20], intensity: 2.2 },
    cubeColors: ['#7cf7d4', '#ffd36b', '#ffb3e6'],
    groundHeight: H,
  };
}

// ───────────────────────── Arquipélago Assíncrono ─────────────────────────
function buildArchipelago(ctx) {
  const rand = mulberry32(7);
  const islands = [
    { x: 0, y: 0, z: 0, r: 7 },
    { x: 17, y: 1, z: -4, r: 5 },
    { x: 31, y: 2.4, z: 7, r: 5.5 },
    { x: 25, y: 3.6, z: 23, r: 5 },
    { x: 7, y: 4.6, z: 31, r: 5.5 },
    { x: -12, y: 5.6, z: 23, r: 5 },
    { x: -21, y: 6.4, z: 5, r: 6.5 },
  ];
  const islandMat = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9 });
  islands.forEach((is, i) => {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(is.r, is.r * 0.92, 1.2, 9), islandMat(i % 2 ? '#5fb97a' : '#6cc489'));
    top.position.y = -0.6;
    const rock = new THREE.Mesh(new THREE.ConeGeometry(is.r * 0.92, is.r * 1.6, 9), islandMat('#6d5a8c'));
    rock.rotation.x = Math.PI;
    rock.position.y = -1.2 - is.r * 0.8;
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), new THREE.MeshStandardMaterial({ color: '#7cf7d4', emissive: '#7cf7d4', emissiveIntensity: 0.8, flatShading: true }));
    crystal.position.y = -1.2 - is.r * 1.6 - 0.4;
    g.add(top, rock, crystal);
    g.position.set(is.x, is.y, is.z);
    g.traverse((o) => o.isMesh && (o.receiveShadow = o.castShadow = true));
    ctx.scene.add(g);
    const body = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC });
    body.addShape(new CANNON.Cylinder(is.r, is.r * 0.92, 1.2, 9));
    body.position.set(is.x, is.y - 0.6, is.z);
    ctx.world.addBody(body);
    // decoração
    const n = Math.floor(is.r / 2);
    for (let k = 0; k < n; k++) {
      const a = rand() * Math.PI * 2;
      const d = is.r * (0.65 + rand() * 0.2);
      const px = is.x + Math.cos(a) * d, pz = is.z + Math.sin(a) * d;
      if (k % 2 === 0) {
        const t = makePine(0.6 + rand() * 0.3, ['#3fb8ff', '#2a8fd0', '#7cd2ff']);
        t.position.set(px, is.y, pz);
        ctx.scene.add(t);
        addTreeBody(ctx, px, is.y, pz, 0.7);
      } else {
        const r = makeRock(0.5, '#a99bd0');
        r.position.set(px, is.y, pz);
        ctx.scene.add(r);
      }
    }
  });

  // pontes de energia (a 4ª tem um vão que exige salto preciso)
  const bridgeMat = new THREE.MeshStandardMaterial({ color: '#7cf7d4', emissive: '#3fe0c0', emissiveIntensity: 0.9, transparent: true, opacity: 0.8, flatShading: true });
  const bridges = [];
  const link = (a, b, gap = 0) => {
    const A = new THREE.Vector3(a.x, a.y, a.z), B = new THREE.Vector3(b.x, b.y, b.z);
    const dir = B.clone().sub(A);
    const flat = new THREE.Vector3(dir.x, 0, dir.z).normalize();
    const start = A.clone().add(flat.clone().multiplyScalar(a.r - 0.6));
    const end = B.clone().sub(flat.clone().multiplyScalar(b.r - 0.6));
    const seg = end.clone().sub(start);
    const len = seg.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), seg.clone().normalize());
    const parts = gap ? [[0, (len - gap) / 2], [(len + gap) / 2, len]] : [[0, len]];
    parts.forEach(([s0, s1]) => {
      const mid = start.clone().add(seg.clone().normalize().multiplyScalar((s0 + s1) / 2));
      mid.y -= 0.15;
      const { mesh } = addBox(ctx, { pos: [mid.x, mid.y, mid.z], size: [s1 - s0, 0.3, 1.8], color: '#7cf7d4', quat: q });
      mesh.material = bridgeMat;
      bridges.push(mesh);
    });
  };
  for (let i = 0; i < islands.length - 1; i++) link(islands[i], islands[i + 1], i === 3 ? 2.2 : 0);

  // ilhotas decorativas distantes e nuvens
  for (let i = 0; i < 26; i++) {
    const a = rand() * Math.PI * 2, d = 60 + rand() * 80;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(2 + rand() * 4, 0), islandMat(rand() > 0.5 ? '#6d5a8c' : '#5a4a7a'));
    m.position.set(Math.cos(a) * d, -10 + rand() * 40, Math.sin(a) * d);
    ctx.scene.add(m);
  }
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 30; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(4 + rand() * 6, 0), cloudMat);
    m.position.set((rand() - 0.5) * 220, -28 - rand() * 10, (rand() - 0.5) * 220);
    m.scale.y = 0.4;
    ctx.scene.add(m);
  }
  ctx.scene.add(skyDome('#2a2a7a', '#d58ad8'));
  ctx.scene.add(stars(500, 300, '#ffffff', rand));

  const top = (is) => new THREE.Vector3(is.x, is.y, is.z);
  const cubeSlots = [];
  islands.forEach((is, i) => {
    cubeSlots.push(new THREE.Vector3(is.x + is.r * 0.4, is.y + 1.5, is.z - is.r * 0.3));
    if (i < islands.length - 1) {
      const n = islands[i + 1];
      cubeSlots.push(new THREE.Vector3((is.x + n.x) / 2, (is.y + n.y) / 2 + 2.2, (is.z + n.z) / 2));
    }
  });
  return {
    spawn: top(islands[0]).add(new THREE.Vector3(-2, 2, 0)),
    encounterSlots: islands.slice(1, 6).map(top),
    cubeSlots,
    portal: top(islands[6]).add(new THREE.Vector3(-2, 0, 0)),
    gravityZones: [],
    checkpoints: islands.map((is) => ({ pos: top(is), r: is.r })),
    killY: -22,
    fog: ['#b48ad6', 60, 200],
    light: { hemiSky: '#ffd6f0', hemiGround: '#3a2a6a', sun: '#ffe2c4', sunPos: [-30, 50, 40], intensity: 2.0 },
    cubeColors: ['#ffb3e6', '#7cf7d4', '#ffd36b'],
    update: (t) => bridges.forEach((b, i) => (b.material.emissiveIntensity = 0.6 + Math.sin(t * 3 + i) * 0.3)),
  };
}

// ───────────────────────── Cidadela do Kernel & Memória ─────────────────────────
function buildCitadel(ctx) {
  const rand = mulberry32(1337);
  // piso
  addBox(ctx, { pos: [0, -0.5, 0], size: [100, 1, 100], color: '#2a2452' });
  const grid = new THREE.GridHelper(100, 50, '#9b6bff', '#3a2f6e');
  grid.position.y = 0.02;
  ctx.scene.add(grid);
  addWalls(ctx, 48);

  // relevo geométrico: degraus e blocos
  for (let i = 0; i < 40; i++) {
    const x = (rand() - 0.5) * 86, z = (rand() - 0.5) * 86;
    if (Math.hypot(x, z - 30) < 8 || Math.hypot(x, z) < 6) continue;
    const h = 0.4 + rand() * 0.8;
    const w = 2 + rand() * 5;
    addBox(ctx, { pos: [x, h / 2, z], size: [w, h, w * (0.6 + rand())], color: rand() > 0.5 ? '#2d2560' : '#3a2f7a' });
  }
  // monolitos de dados (com faixas luminosas)
  const monoliths = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rand() * 0.2;
    const d = 34 + rand() * 9;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const h = 6 + rand() * 10;
    const { mesh } = addBox(ctx, { pos: [x, h / 2, z], size: [1.6, h, 1.6], color: '#141029' });
    for (let k = 0; k < 3; k++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.15, 1.65), new THREE.MeshBasicMaterial({ color: k % 2 ? '#f74c00' : '#9b6bff' }));
      stripe.position.y = -h / 2 + (h / 4) * (k + 1);
      mesh.add(stripe);
      monoliths.push(stripe);
    }
  }
  // plataformas elevadas + zonas de gravidade alterada
  const platforms = [
    { x: 24, y: 7, z: -18, s: 10 },
    { x: -24, y: 7, z: -18, s: 10 },
    { x: 0, y: 10, z: -34, s: 11 },
  ];
  platforms.forEach((p) => {
    addBox(ctx, { pos: [p.x, p.y - 0.5, p.z], size: [p.s, 1, p.s], color: '#3a2f7a', emissive: '#1b1250' });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.4, p.y - 1, 6), new THREE.MeshStandardMaterial({ color: '#241d4d', flatShading: true }));
    pillar.position.set(p.x, (p.y - 1) / 2, p.z);
    ctx.scene.add(pillar);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(p.s, 1, p.s)), new THREE.LineBasicMaterial({ color: '#f74c00' }));
    edge.position.set(p.x, p.y - 0.5, p.z);
    ctx.scene.add(edge);
  });
  const zones = [
    { x: 24, z: -10.6, r: 2.2, top: 9.5, push: { x: 0, z: -1 } },
    { x: -24, z: -10.6, r: 2.2, top: 9.5, push: { x: 0, z: -1 } },
    { x: 0, z: -26.2, r: 2.2, top: 12.5, push: { x: 0, z: -1 } },
  ];
  const zoneRings = [];
  zones.forEach((zn) => {
    for (let k = 0; k < 5; k++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(zn.r, 0.08, 4, 16), new THREE.MeshBasicMaterial({ color: '#3fb8ff', transparent: true, opacity: 0.8 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(zn.x, k * 2, zn.z);
      ring.userData.offset = k * 2;
      ring.userData.top = zn.top;
      ctx.scene.add(ring);
      zoneRings.push(ring);
    }
    const g = makeGlow('#3fb8ff', 6);
    g.position.set(zn.x, 1, zn.z);
    ctx.scene.add(g);
  });

  ctx.scene.add(skyDome('#0d0b1e', '#4a1f5c'));
  ctx.scene.add(stars(700, 300, '#c9b8ff', rand));

  const P = (x, y, z) => new THREE.Vector3(x, y, z);
  const cubeSlots = [P(-30, 1.5, 22), P(30, 1.5, 22), P(-8, 1.5, -4), P(10, 1.5, 4), P(24, 8.5, -21), P(-24, 8.5, -21), P(0, 11.5, -37), P(0, 1.5, 22)];
  return {
    spawn: P(0, 2, 30),
    encounterSlots: [P(-16, 0, 12), P(16, 0, 12), P(24, 7, -20), P(-24, 7, -20), P(0, 0, -6)],
    cubeSlots,
    portal: P(0, 10, -36),
    gravityZones: zones,
    checkpoints: [],
    killY: -15,
    fog: ['#1a1238', 30, 130],
    light: { hemiSky: '#c9b8ff', hemiGround: '#2a1f4a', sun: '#ffc09a', sunPos: [30, 50, -20], intensity: 2.0 },
    cubeColors: ['#f74c00', '#9b6bff', '#3fb8ff'],
    update: (t) => {
      zoneRings.forEach((r) => (r.position.y = ((r.userData.offset + t * 3) % r.userData.top)));
      monoliths.forEach((s, i) => (s.material.color.setHSL(((t * 0.05 + i * 0.07) % 1), 0.9, 0.55)));
    },
  };
}

export function buildMap(id, ctx) {
  if (id === 'arquipelago') return buildArchipelago(ctx);
  if (id === 'cidadela') return buildCitadel(ctx);
  return buildForest(ctx);
}
