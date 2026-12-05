// Objetos low-poly reutilizáveis: pinheiros facetados, cubos de dados, inimigos, portal e avatar.
import * as THREE from 'three';

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0.05, ...extra });

export function makePine(scale = 1, palette = ['#1f8a68', '#156b50', '#26a07a']) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.2, 5), mat('#5b3a26'));
  trunk.position.y = 0.6;
  g.add(trunk);
  for (let i = 0; i < 3; i++) {
    const r = 1.25 - i * 0.32;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 1.5, 6 + (i % 2)), mat(palette[i % palette.length]));
    cone.position.y = 1.4 + i * 0.85;
    cone.rotation.y = Math.random() * Math.PI;
    g.add(cone);
  }
  g.scale.setScalar(scale);
  g.traverse((o) => o.isMesh && ((o.castShadow = true), (o.receiveShadow = true)));
  return g;
}

export function makeRock(scale = 1, color = '#8a86a8') {
  const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), mat(color));
  m.scale.set(scale * (0.8 + Math.random() * 0.6), scale * (0.5 + Math.random() * 0.4), scale * (0.8 + Math.random() * 0.6));
  m.rotation.set(Math.random(), Math.random() * 3, Math.random());
  m.castShadow = m.receiveShadow = true;
  return m;
}

const glowTex = (() => {
  let tex;
  return () => {
    if (tex) return tex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const grd = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 64, 64);
    tex = new THREE.CanvasTexture(c);
    return tex;
  };
})();

export function makeGlow(color, size = 2.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}

export function makeDataCube(color = '#7cf7d4') {
  const g = new THREE.Group();
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.7, 0.7),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, flatShading: true, transparent: true, opacity: 0.92 })
  );
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(cube.geometry), new THREE.LineBasicMaterial({ color: '#ffffff' }));
  cube.add(edges);
  g.add(cube, makeGlow(color, 2.6));
  g.userData.spin = cube;
  return g;
}

export function makeEnemy(shape, color) {
  const g = new THREE.Group();
  const body = mat(color, { emissive: color, emissiveIntensity: 0.15 });
  const dark = mat('#2a2240');
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#fff7a8' });
  const addEyes = (y, z, spread = 0.25, parent = g) => {
    [-spread, spread].forEach((x) => {
      const e = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), eyeMat);
      e.position.set(x, y, z);
      parent.add(e);
    });
  };
  const anim = [];

  if (shape === 'golem') {
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1), body);
    torso.position.y = 1.5;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.8), body);
    head.position.y = 2.6;
    const gear = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.15, 4, 8), dark);
    gear.position.set(0, 1.5, 0.55);
    [-1.05, 1.05].forEach((x) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.3, 0.45), body);
      arm.position.set(x, 1.3, 0);
      g.add(arm);
    });
    [-0.45, 0.45].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.5), dark);
      leg.position.set(x, 0.4, 0);
      g.add(leg);
    });
    g.add(torso, head, gear);
    addEyes(2.65, 0.41);
    anim.push((t) => (gear.rotation.z = t * 3));
  } else if (shape === 'ghost') {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 7, 1, true), mat(color, { transparent: true, opacity: 0.75, side: THREE.DoubleSide, emissive: color, emissiveIntensity: 0.4 }));
    cone.rotation.x = Math.PI;
    cone.position.y = 1.6;
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), mat(color, { transparent: true, opacity: 0.85, emissive: color, emissiveIntensity: 0.4 }));
    head.position.y = 2.6;
    g.add(cone, head);
    addEyes(2.7, 0.62);
    anim.push((t) => (g.position.y = 0.3 + Math.sin(t * 2) * 0.25));
  } else if (shape === 'hydra') {
    const base = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), body);
    base.position.y = 1;
    g.add(base);
    [-0.7, 0, 0.7].forEach((x, i) => {
      const neck = new THREE.Group();
      const n = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 1.6, 5), body);
      n.position.y = 0.8;
      const h = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 5), body);
      h.rotation.x = Math.PI / 2;
      h.position.set(0, 1.7, 0.25);
      neck.add(n, h);
      addEyes(1.85, 0.25, 0.14, neck);
      neck.position.set(x, 1.5, 0);
      neck.rotation.z = -x * 0.5;
      g.add(neck);
      anim.push((t) => (neck.rotation.x = Math.sin(t * 2 + i) * 0.25));
    });
  } else if (shape === 'fairy') {
    const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), mat(color, { emissive: color, emissiveIntensity: 0.5 }));
    b.position.y = 2;
    g.add(b);
    const wingMat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: color, emissiveIntensity: 0.6, transparent: true, opacity: 0.6, side: THREE.DoubleSide, flatShading: true });
    [-1, 1].forEach((s) => {
      const w = new THREE.Mesh(new THREE.CircleGeometry(0.9, 3), wingMat);
      w.position.set(s * 0.7, 2.2, -0.1);
      w.rotation.z = s > 0 ? 0 : Math.PI;
      g.add(w);
      anim.push((t) => (w.rotation.y = s * Math.sin(t * 12) * 0.6));
    });
    addEyes(2.05, 0.5, 0.18);
    anim.push((t) => (g.position.y = (g.userData.baseY ?? 0) + Math.sin(t * 3) * 0.3));
  } else {
    // kraken
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), body);
    head.position.y = 2.2;
    head.scale.y = 1.3;
    g.add(head);
    addEyes(2.2, 0.98, 0.35);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const t = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.8, 4), body);
      t.position.set(Math.cos(a) * 0.8, 0.9, Math.sin(a) * 0.8);
      t.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      t.rotation.x += Math.PI;
      g.add(t);
      anim.push((tm) => (t.rotation.y = Math.sin(tm * 2 + i) * 0.4));
    }
  }

  // anel de ameaça no chão
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 1.9, 24), new THREE.MeshBasicMaterial({ color: '#ff4d6d', transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);
  anim.push((t) => ring.scale.setScalar(1 + Math.sin(t * 4) * 0.08));
  g.add(makeGlow('#ff4d6d', 4).translateY(1.5));

  g.traverse((o) => o.isMesh && (o.castShadow = true));
  g.userData.animate = (t) => anim.forEach((f) => f(t));
  return g;
}

export function makePortal() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2, 0.3, 6, 12), new THREE.MeshStandardMaterial({ color: '#7cf7d4', emissive: '#7cf7d4', emissiveIntensity: 0.2, flatShading: true }));
  ring.position.y = 2.4;
  const inner = new THREE.Mesh(new THREE.CircleGeometry(1.75, 12), new THREE.MeshBasicMaterial({ color: '#b9fff0', transparent: true, opacity: 0.08, side: THREE.DoubleSide }));
  inner.position.y = 2.4;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.4, 8), mat('#3b2a85'));
  base.position.y = 0.2;
  g.add(ring, inner, base);
  const glow = makeGlow('#7cf7d4', 7);
  glow.position.y = 2.4;
  glow.material.opacity = 0.15;
  g.add(glow);
  g.userData = { ring, inner, glow, active: false };
  g.userData.setActive = (on) => {
    g.userData.active = on;
    ring.material.emissiveIntensity = on ? 1.2 : 0.2;
    inner.material.opacity = on ? 0.55 : 0.08;
    glow.material.opacity = on ? 0.9 : 0.15;
  };
  return g;
}

// Avatar low-poly do personagem jogável
export function makeAvatar(character) {
  const g = new THREE.Group();
  const skin = mat('#ffe0c7');
  const main = mat(character.color);
  const accent = mat(character.accent);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 1.1, 6), main);
  body.position.y = 0.55;
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.14, 6), accent);
  belt.position.y = 0.55;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), skin);
  head.position.y = 1.45;
  g.add(body, belt, head);

  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1640' });
  [-0.14, 0.14].forEach((x) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.04), eyeMat);
    e.position.set(x, 1.47, 0.38);
    g.add(e);
  });

  if (character.id === 'pyra') {
    // cabelo dourado em mechas + cachecol azul (as duas cores do Python)
    const hair = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 6), mat('#ffcf4a'));
    hair.position.set(0, 1.78, -0.05);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 5), mat('#ffcf4a'));
    tail.position.set(0, 1.3, -0.42);
    tail.rotation.x = -0.5;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.09, 4, 8), accent);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.1;
    g.add(hair, tail, scarf);
  } else if (character.id === 'kaito') {
    // cabelo espetado azul + jaqueta amarela
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.45, 4), mat('#2b5fae'));
      const a = (i / 6) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.22, 1.82, Math.sin(a) * 0.22 - 0.05);
      s.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      g.add(s);
    }
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.1), accent);
    visor.position.set(0, 1.6, 0.36);
    g.add(visor);
  } else {
    // elmo com crista + ombreiras
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.46, 0.4, 6), mat('#9aa3b5', { metalness: 0.5, roughness: 0.4 }));
    helm.position.y = 1.72;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.6), accent);
    crest.position.y = 2.02;
    [-0.5, 0.5].forEach((x) => {
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22, 0), mat('#9aa3b5', { metalness: 0.5, roughness: 0.4 }));
      p.position.set(x, 1.05, 0);
      g.add(p);
    });
    g.add(helm, crest);
  }
  g.traverse((o) => o.isMesh && (o.castShadow = true));
  return g;
}
