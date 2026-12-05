// Mundo 3D: renderização (Three.js), física (cannon-es), câmera cinematográfica (GSAP)
// e gatilhos de eventos (inimigos, cubos de dados, portal, zonas de gravidade).
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import gsap from 'gsap';
import { buildMap } from './maps.js';
import { makeAvatar, makeDataCube, makeEnemy, makePortal } from './props.js';
import { Input } from './input.js';

const GRAVITY = -20;

export class World extends EventTarget {
  constructor(container) {
    super();
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 900);
    this.timer = new THREE.Timer();
    this.input = new Input(container);
    this.paused = true;
    this.cinematic = false;
    this.yaw = 0;
    this.pitch = 0.42;
    this.distance = 9;
    this.running = false;
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // Em tela retrato (celular em pé), mantém um campo de visão horizontal confortável
    // e afasta a câmera: sem isso o mundo fica "colado" na tela e os brilhos lavam a imagem.
    if (this.camera.aspect < 1) {
      const hFov = THREE.MathUtils.degToRad(68);
      this.camera.fov = Math.min(88, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hFov / 2) / this.camera.aspect)));
      this.distance = Math.max(this.distance, 10.5);
    } else {
      this.camera.fov = 60;
    }
    this.camera.updateProjectionMatrix();
  }

  /** Carrega um mapa + campanha + personagem. */
  load(mapId, campaign, character) {
    this.dispose(false);
    this.scene = new THREE.Scene();
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, GRAVITY, 0) });
    this.world.broadphase = new CANNON.SAPBroadphase(this.world);
    this.world.allowSleep = false;
    this.world.defaultContactMaterial.friction = 0.0;
    this.world.defaultContactMaterial.restitution = 0.0;

    const ctx = { scene: this.scene, world: this.world };
    this.map = buildMap(mapId, ctx);
    const L = this.map.light;
    this.scene.fog = new THREE.Fog(...this.map.fog);
    this.scene.add(new THREE.HemisphereLight(L.hemiSky, L.hemiGround, 1.1));
    const sun = new THREE.DirectionalLight(L.sun, L.intensity);
    sun.position.set(...L.sunPos);
    sun.castShadow = true;
    const mobile = window.matchMedia?.('(pointer: coarse)').matches;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 200 });
    sun.shadow.bias = -0.0005;
    this.sun = sun;
    this.scene.add(sun, sun.target);

    // jogador
    this.character = character;
    this.avatar = makeAvatar(character);
    this.scene.add(this.avatar);
    this.body = new CANNON.Body({ mass: 1, shape: new CANNON.Sphere(0.55), fixedRotation: true, linearDamping: 0.05 });
    this.body.position.copy(this.map.spawn);
    this.world.addBody(this.body);
    this.checkpoint = this.map.spawn.clone();
    this.speed = 7.5 * character.stats.speed;
    this.jumpVel = 8.2 * character.stats.jump;

    // inimigos nos slots do mapa (extras são distribuídos em círculo)
    this.enemies = campaign.encounters.map((enc, i) => {
      let pos = this.map.encounterSlots[i];
      if (!pos) {
        const a = (i / campaign.encounters.length) * Math.PI * 2;
        const base = this.map.spawn;
        pos = new THREE.Vector3(base.x + Math.cos(a) * 12, base.y - 2, base.z + Math.sin(a) * 12);
        if (this.map.groundHeight) pos.y = this.map.groundHeight(pos.x, pos.z);
      }
      const anchor = new THREE.Group();
      anchor.position.copy(pos);
      const mesh = makeEnemy(enc.enemy.shape, enc.enemy.color);
      anchor.add(mesh);
      this.scene.add(anchor);
      // corpo físico para o inimigo não ser atravessado
      const b = new CANNON.Body({ mass: 0, type: CANNON.Body.STATIC, shape: new CANNON.Cylinder(0.9, 0.9, 3, 6) });
      b.position.set(pos.x, pos.y + 1.5, pos.z);
      this.world.addBody(b);
      return { encounter: enc, anchor, mesh, body: b, defeated: false, cooldown: 0 };
    });

    // cubos de dados (lore)
    this.cubes = this.map.cubeSlots.slice(0, Math.max(campaign.lore?.length || 0, 3)).map((p, i) => {
      const c = makeDataCube(this.map.cubeColors[i % this.map.cubeColors.length]);
      c.position.copy(p);
      c.userData.baseY = p.y;
      this.scene.add(c);
      return { mesh: c, index: i, taken: false };
    });

    this.portal = makePortal();
    this.portal.position.copy(this.map.portal);
    this.portal.lookAt(this.map.spawn.x, this.map.portal.y, this.map.spawn.z);
    this.scene.add(this.portal);

    // câmera inicial: olhando para o primeiro inimigo
    const first = this.enemies[0]?.anchor.position ?? this.map.portal;
    this.yaw = Math.atan2(this.map.spawn.x - first.x, this.map.spawn.z - first.z);
    this.updateCamera(1);
    this.paused = false;
    if (!this.running) {
      this.running = true;
      this.timer.reset();
      this.renderer.setAnimationLoop(() => this.tick());
    }
  }

  /** Estado do jogador para salvar a partida. */
  getPlayerState() {
    if (!this.body) return null;
    const p = this.body.position;
    return {
      pos: [p.x, p.y, p.z],
      checkpoint: this.checkpoint.toArray(),
      yaw: this.yaw,
      cubesTaken: this.cubes.filter((c) => c.taken).map((c) => c.index),
    };
  }

  /** Restaura uma partida salva: posição, inimigos derrotados e cubos coletados. */
  restoreState(saved, defeatedIds = []) {
    defeatedIds.forEach((id) => {
      const e = this.enemies.find((x) => x.encounter.id === id);
      if (!e || e.defeated) return;
      e.defeated = true;
      this.world.removeBody(e.body);
      this.scene.remove(e.anchor);
    });
    if (!saved) return;
    (saved.cubesTaken || []).forEach((i) => {
      const c = this.cubes.find((x) => x.index === i);
      if (c && !c.taken) {
        c.taken = true;
        this.scene.remove(c.mesh);
      }
    });
    if (saved.pos) {
      this.body.position.set(saved.pos[0], saved.pos[1] + 0.3, saved.pos[2]);
      this.body.velocity.set(0, 0, 0);
    }
    if (saved.checkpoint) this.checkpoint.fromArray(saved.checkpoint);
    if (typeof saved.yaw === 'number') this.yaw = saved.yaw;
    // não dispara uma batalha imediatamente ao voltar
    this.enemies.forEach((e) => (e.cooldown = 1.5));
    this._look = null;
    this.updateCamera(1);
  }

  setPortalActive(on) {
    this.portal.userData.setActive(on);
    if (on) gsap.fromTo(this.portal.scale, { x: 0.6, y: 0.6, z: 0.6 }, { x: 1, y: 1, z: 1, duration: 1.2, ease: 'elastic.out(1, .5)' });
  }

  defeatEnemy(id) {
    const e = this.enemies.find((x) => x.encounter.id === id);
    if (!e) return;
    e.defeated = true;
    this.world.removeBody(e.body);
    gsap.to(e.anchor.scale, { x: 0.01, y: 3, z: 0.01, duration: 0.8, ease: 'power3.in', onComplete: () => this.scene.remove(e.anchor) });
    gsap.to(e.anchor.rotation, { y: Math.PI * 4, duration: 0.8 });
  }

  /** Recuo após derrota numa batalha, para não reentrar imediatamente. */
  knockback(id) {
    const e = this.enemies.find((x) => x.encounter.id === id);
    if (!e) return;
    e.cooldown = 4;
    const away = new THREE.Vector3().subVectors(this.body.position, e.anchor.position).setY(0).normalize().multiplyScalar(5);
    this.body.position.x += away.x;
    this.body.position.z += away.z;
    this.body.position.y += 1;
    this.body.velocity.set(0, 0, 0);
  }

  /** Transição cinematográfica: exploração -> combate. */
  focusBattle(id) {
    const e = this.enemies.find((x) => x.encounter.id === id);
    this.cinematic = true;
    this.body.velocity.set(0, this.body.velocity.y, 0);
    const p = new THREE.Vector3().copy(this.body.position);
    const q = e.anchor.position;
    const mid = p.clone().lerp(q, 0.5);
    const dir = new THREE.Vector3().subVectors(q, p).setY(0).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const camPos = p.clone().add(dir.clone().multiplyScalar(-6)).add(side.multiplyScalar(2.5)).add(new THREE.Vector3(0, 4.2, 0));
    if (this.map.groundHeight) camPos.y = Math.max(camPos.y, this.map.groundHeight(camPos.x, camPos.z) + 1.5);
    this.avatar.rotation.y = Math.atan2(dir.x, dir.z);
    e.mesh.rotation.y = Math.atan2(-dir.x, -dir.z);
    const look = { x: this._look?.x ?? p.x, y: this._look?.y ?? p.y, z: this._look?.z ?? p.z };
    this._look = look;
    gsap.to(this.camera.position, { x: camPos.x, y: camPos.y, z: camPos.z, duration: 1.1, ease: 'power2.inOut' });
    gsap.to(look, { x: mid.x, y: mid.y - 0.6, z: mid.z, duration: 1.1, ease: 'power2.inOut' });
  }

  /** Volta para a câmera de exploração. */
  releaseCamera() {
    const target = this.cameraTarget();
    gsap.to(this.camera.position, {
      x: target.pos.x, y: target.pos.y, z: target.pos.z, duration: 0.9, ease: 'power2.inOut',
      onComplete: () => (this.cinematic = false),
    });
    gsap.to(this._look, { x: target.look.x, y: target.look.y, z: target.look.z, duration: 0.9, ease: 'power2.inOut' });
  }

  hitEffect(target = 'enemy', id) {
    if (target === 'enemy') {
      const e = this.enemies.find((x) => x.encounter.id === id);
      if (e) gsap.fromTo(e.mesh.position, { x: 0.5 }, { x: 0, duration: 0.5, ease: 'elastic.out(1, .3)' });
    } else {
      gsap.fromTo(this.avatar.position, { y: this.avatar.position.y + 0.4 }, { y: this.avatar.position.y, duration: 0.4, ease: 'bounce.out' });
      gsap.fromTo(this.camera.position, { x: this.camera.position.x + 0.25 }, { x: this.camera.position.x, duration: 0.4, ease: 'elastic.out(1, .2)' });
    }
  }

  cameraTarget() {
    const p = this.body.position;
    const cp = Math.cos(this.pitch);
    const pos = new THREE.Vector3(p.x + Math.sin(this.yaw) * this.distance * cp, p.y + 1.5 + Math.sin(this.pitch) * this.distance, p.z + Math.cos(this.yaw) * this.distance * cp);
    if (this.map?.groundHeight) pos.y = Math.max(pos.y, this.map.groundHeight(pos.x, pos.z) + 1.2);
    return { pos, look: new THREE.Vector3(p.x, p.y + 1.4, p.z) };
  }

  updateCamera(alpha) {
    const t = this.cameraTarget();
    this.camera.position.lerp(t.pos, alpha);
    if (!this._look) this._look = { x: t.look.x, y: t.look.y, z: t.look.z };
    this._look.x += (t.look.x - this._look.x) * alpha;
    this._look.y += (t.look.y - this._look.y) * alpha;
    this._look.z += (t.look.z - this._look.z) * alpha;
  }

  grounded() {
    const from = this.body.position;
    const to = new CANNON.Vec3(from.x, from.y - 0.8, from.z);
    const res = new CANNON.RaycastResult();
    this.world.raycastClosest(from, to, { skipBackfaces: false }, res);
    return res.hasHit && res.body !== this.body;
  }

  tick() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const t = this.timer.getElapsed();
    if (!this.scene) return;

    if (!this.paused && !this.cinematic) {
      const inp = this.input.read();
      this.yaw -= inp.look * dt * 2.2 + inp.lookDelta * 0.005;
      this.pitch = Math.min(1.1, Math.max(0.12, this.pitch + inp.pitchDelta * 0.004));
      this.distance = Math.min(16, Math.max(5, this.distance + inp.zoom * 0.01));
      // movimento relativo à câmera
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
      const move = fwd.multiplyScalar(inp.y).add(right.multiplyScalar(inp.x));
      if (move.lengthSq() > 1) move.normalize();
      const v = this.body.velocity;
      const ground = this.grounded();
      const k = ground ? 12 : 4; // menos controle no ar
      v.x += (move.x * this.speed - v.x) * Math.min(1, k * dt);
      v.z += (move.z * this.speed - v.z) * Math.min(1, k * dt);
      if (inp.jump && ground) {
        v.y = this.jumpVel;
        this.dispatchEvent(new CustomEvent('jump'));
      }
      if (move.lengthSq() > 0.01) {
        const targetRot = Math.atan2(move.x, move.z);
        let d = targetRot - this.avatar.rotation.y;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        this.avatar.rotation.y += d * Math.min(1, dt * 12);
      }
      // zonas de gravidade alterada
      for (const z of this.map.gravityZones) {
        const dx = this.body.position.x - z.x, dz = this.body.position.z - z.z;
        const inside = dx * dx + dz * dz < (z.r + 1.5) * (z.r + 1.5);
        if (inside && this.body.position.y >= z.top && this.body.position.y < z.top + 2 && !ground) {
          v.x += (z.push.x * 5 - v.x) * Math.min(1, 6 * dt);
          v.z += (z.push.z * 5 - v.z) * Math.min(1, 6 * dt);
        }
        if (dx * dx + dz * dz < z.r * z.r && this.body.position.y < z.top) {
          // anula a gravidade e acelera para cima (salto de contexto)
          v.y = Math.min(9, v.y + -GRAVITY * 1.7 * dt);
          if (this.body.position.y > z.top - 3.5) {
            // corrente que conduz à plataforma
            v.x += (z.push.x * 5 - v.x) * Math.min(1, 6 * dt);
            v.z += (z.push.z * 5 - v.z) * Math.min(1, 6 * dt);
          }
        }
      }
      this.world.step(1 / 60, dt, 3);

      // checkpoints (ilhas)
      if (ground) {
        for (const c of this.map.checkpoints) {
          const dx = this.body.position.x - c.pos.x, dz = this.body.position.z - c.pos.z;
          if (dx * dx + dz * dz < c.r * c.r) this.checkpoint.set(c.pos.x, c.pos.y + 2, c.pos.z);
        }
      }
      // queda no vazio
      if (this.body.position.y < this.map.killY) {
        this.body.position.copy(this.checkpoint);
        this.body.velocity.set(0, 0, 0);
        this.dispatchEvent(new CustomEvent('fall'));
      }
      this.checkTriggers(dt);
      this.updateCamera(1 - Math.pow(0.001, dt));
    }

    // sincroniza avatar com o corpo físico
    if (this.body) {
      const speed = Math.hypot(this.body.velocity.x, this.body.velocity.z);
      this.avatar.position.set(this.body.position.x, this.body.position.y - 0.55 + (speed > 0.5 ? Math.abs(Math.sin(t * 12)) * 0.12 : 0), this.body.position.z);
      this.sun.position.set(this.body.position.x + this.map.light.sunPos[0], this.map.light.sunPos[1], this.body.position.z + this.map.light.sunPos[2]);
      this.sun.target.position.copy(this.body.position);
    }

    // animações ambientes
    this.enemies.forEach((e) => !e.defeated && e.mesh.userData.animate?.(t));
    this.cubes.forEach((c) => {
      if (c.taken) return;
      c.mesh.userData.spin.rotation.x = t * 0.8 + c.index;
      c.mesh.userData.spin.rotation.y = t * 1.1;
      c.mesh.position.y = c.mesh.userData.baseY + Math.sin(t * 2 + c.index) * 0.3;
    });
    this.portal.userData.ring.rotation.z = t * (this.portal.userData.active ? 1.5 : 0.2);
    this.map.update?.(t);

    if (this._look) this.camera.lookAt(this._look.x, this._look.y, this._look.z);
    this.renderer.render(this.scene, this.camera);
  }

  checkTriggers(dt) {
    const p = this.body.position;
    for (const e of this.enemies) {
      if (e.defeated) continue;
      if (e.cooldown > 0) {
        e.cooldown -= dt;
        continue;
      }
      const d = Math.hypot(p.x - e.anchor.position.x, p.z - e.anchor.position.z);
      if (d < 3.4 && Math.abs(p.y - e.anchor.position.y) < 3) {
        this.dispatchEvent(new CustomEvent('encounter', { detail: e.encounter }));
        return;
      }
    }
    for (const c of this.cubes) {
      if (c.taken) continue;
      if (c.mesh.position.distanceTo(new THREE.Vector3(p.x, p.y, p.z)) < 1.9) {
        c.taken = true;
        gsap.to(c.mesh.scale, { x: 0, y: 0, z: 0, duration: 0.5, ease: 'back.in(2)', onComplete: () => this.scene.remove(c.mesh) });
        gsap.to(c.mesh.position, { y: c.mesh.position.y + 2, duration: 0.5 });
        this.dispatchEvent(new CustomEvent('cube', { detail: c.index }));
      }
    }
    if (this.portal.userData.active) {
      const q = this.portal.position;
      if (Math.hypot(p.x - q.x, p.z - q.z) < 2.4 && Math.abs(p.y - q.y) < 4) {
        this.portal.userData.active = false;
        this.dispatchEvent(new CustomEvent('portal'));
      }
    }
  }

  dispose(full = true) {
    if (this.scene) {
      this.scene.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.material) [].concat(o.material).forEach((m) => m.dispose());
      });
    }
    this.scene = null;
    this.enemies = [];
    this.cubes = [];
    this._look = null;
    this.cinematic = false;
    if (full) {
      this.renderer.setAnimationLoop(null);
      this.running = false;
      window.removeEventListener('resize', this._onResize);
    }
  }
}
