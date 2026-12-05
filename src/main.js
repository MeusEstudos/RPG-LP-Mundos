import './styles/main.css';
import gsap from 'gsap';
import { registerSW } from 'virtual:pwa-register';
import { CHARACTERS, CHARACTER_LIST } from './data/characters.js';
import { PORTFOLIO_DESCRIPTION, PORTFOLIO_URL, PROJECT_SUMMARY } from './data/project.js';
import { campaignsForMap, getCampaign, TAGS } from './engine/campaigns.js';
import { GameMaster, loadProgress } from './engine/gameMaster.js';
import { MAPS } from './data/maps.js';
import { portrait, enemyPortrait, masterIcon } from './ui/portraits.js';
import { $, $$, el, esc, inlineCode, highlight, openModal, topModal, toast } from './ui/dom.js';
import { openGrimoire } from './ui/grimoire.js';
import { downloadCertificate } from './ui/certificate.js';

const app = $('#app');
const gameEl = $('#game');
const gm = new GameMaster();
let world = null; // carregado sob demanda (Three.js + cannon-es)
let worldModule = null;
let deferredInstall = null;

const state = {
  playerName: localStorage.getItem('rpg-ldp:name') || '',
  characterId: localStorage.getItem('rpg-ldp:character') || null,
  mapId: null,
  campaignId: null,
  inBattle: false,
  paused: false,
};

// ───────────────────────── PWA ─────────────────────────
registerSW({
  immediate: true,
  onOfflineReady() {
    toast('✅ Pronto para jogar offline!');
  },
});
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
  $('#install-btn')?.removeAttribute('hidden');
});

// ───────────────────────── Telas ─────────────────────────
function screen(html, cls = '') {
  app.innerHTML = '';
  const s = el(`<main class="screen ${cls}">${html}</main>`);
  app.appendChild(s);
  gsap.fromTo(s.children, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, ease: 'power2.out' });
  return s;
}

function showTitle() {
  stopWorld();
  const s = screen(
    `
    <div class="title-card">
      <img src="${import.meta.env.BASE_URL}favicon.svg" alt="" class="logo" width="96" height="96">
      <p class="kicker">RPG 3D educacional · offline</p>
      <h1>Linguagem de <span>Programas</span></h1>
      <p class="tagline">${esc(PROJECT_SUMMARY)}</p>
    </div>
    <div class="title-form">
      <label for="player-name">Como o Mestre deve chamar você?</label>
      <input id="player-name" maxlength="40" placeholder="Seu nome (vai no certificado)" value="${esc(state.playerName)}" autocomplete="name">
      <button class="btn primary big" id="play">▶ Começar jornada</button>
      <div class="row center">
        <button class="btn ghost" id="grimoire">📖 Grimório do Mestre</button>
        <button class="btn ghost" id="about">✦ Sobre o projeto</button>
        <button class="btn ghost" id="install-btn" ${deferredInstall ? '' : 'hidden'}>⤓ Instalar app</button>
      </div>
    </div>
    <div class="title-cast">${CHARACTER_LIST.map((c) => `<div class="cast" style="--c:${c.color}">${portrait(c.id, 'happy')}<span>${esc(c.name)}</span></div>`).join('')}</div>
    <footer class="credits">Um projeto <strong>Arte &amp; Tecnologia</strong></footer>`,
    'title-screen'
  );
  $('#play', s).addEventListener('click', () => {
    state.playerName = $('#player-name', s).value.trim();
    localStorage.setItem('rpg-ldp:name', state.playerName);
    showCharacters();
  });
  $('#player-name', s).addEventListener('keydown', (e) => e.key === 'Enter' && $('#play', s).click());
  $('#grimoire', s).addEventListener('click', () => openGrimoire());
  $('#about', s).addEventListener('click', openAbout);
  $('#install-btn', s).addEventListener('click', async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    $('#install-btn', s).hidden = true;
  });
}

function sheet(c) {
  return `
    <article class="sheet" style="--c:${c.color};--a:${c.accent}" data-id="${c.id}" tabindex="0">
      <div class="sheet-art">${portrait(c.id, 'determined')}</div>
      <div class="sheet-body">
        <h3>${esc(c.name)} <small>${esc(c.title)}</small></h3>
        <span class="lang-badge">${esc(c.language)}</span>
        <p class="persona">${esc(c.personality)}</p>
        <div class="stats">
          <span title="Vida">❤ ${c.stats.hp}</span><span title="Ataque">⚔ ${c.stats.attack}</span>
          <span title="Velocidade no mapa">➶ ${Math.round(c.stats.speed * 100)}%</span><span title="Pulo">⤒ ${Math.round(c.stats.jump * 100)}%</span>
        </div>
        <h4 class="good">Forças</h4><ul>${c.strengths.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        <h4 class="bad">Fraquezas</h4><ul>${c.weaknesses.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        <h4>Habilidades</h4><ul class="abilities">${c.abilities.map((a) => `<li><b>${a.icon} ${esc(a.name)}</b>: ${esc(a.desc)}</li>`).join('')}</ul>
      </div>
      <button class="btn primary choose">Escolher ${esc(c.name.split(' ')[0])}</button>
    </article>`;
}

function showCharacters() {
  const s = screen(
    `
    <header class="screen-head">
      <button class="btn ghost" id="back">← Voltar</button>
      <h2>Escolha sua linguagem-personagem</h2>
      <p class="muted">Cada ficha espelha características reais da linguagem: escolha pelos trade-offs, não só pelo visual.</p>
    </header>
    <div class="sheets">${CHARACTER_LIST.map(sheet).join('')}</div>`,
    'char-screen'
  );
  $('#back', s).addEventListener('click', showTitle);
  $$('.sheet', s).forEach((card) => {
    const pick = () => {
      state.characterId = card.dataset.id;
      localStorage.setItem('rpg-ldp:character', state.characterId);
      showMaps();
    };
    $('.choose', card).addEventListener('click', pick);
    card.addEventListener('keydown', (e) => e.key === 'Enter' && e.target === card && pick());
  });
}

function showMaps() {
  const progress = loadProgress().completed || {};
  const c = CHARACTERS[state.characterId];
  const s = screen(
    `
    <header class="screen-head">
      <button class="btn ghost" id="back">← Personagens</button>
      <h2>Escolha o mapa</h2>
      <p class="muted">Jogando com <strong>${esc(c.name)}</strong> (${esc(c.language)}). Cada mapa tem um roteiro oficial e pode receber roteiros do Grimório.</p>
    </header>
    <div class="maps">
      ${Object.values(MAPS)
        .map((m) => {
          const camps = campaignsForMap(m.id);
          return `
          <article class="map-card" style="--m1:${m.colors[0]};--m2:${m.colors[1]}" data-map="${m.id}">
            <div class="map-art">${mapArt(m.id)}</div>
            <div class="map-body">
              <span class="badge">${esc(m.level)}</span>
              <h3>${esc(m.name)}</h3>
              <p>${esc(m.blurb)}</p>
              <label class="small">Roteiro
                <select class="camp-select">${camps
                  .map((cp) => `<option value="${esc(cp.id)}">${progress[cp.id] ? '✔ ' : ''}${esc(cp.title)}${cp.builtin ? '' : ' (Grimório)'}</option>`)
                  .join('')}</select>
              </label>
              <p class="camp-desc small muted"></p>
              <button class="btn primary">Entrar no mapa</button>
            </div>
          </article>`;
        })
        .join('')}
    </div>
    <div class="row center"><button class="btn ghost" id="grimoire">📖 Grimório do Mestre</button></div>`,
    'map-screen'
  );
  $('#back', s).addEventListener('click', showCharacters);
  $('#grimoire', s).addEventListener('click', () => {
    const m = openGrimoire();
    const obs = new MutationObserver(() => {
      if (!document.body.contains(m.root)) {
        obs.disconnect();
        showMaps();
      }
    });
    obs.observe(app, { childList: true });
  });
  $$('.map-card', s).forEach((card) => {
    const sel = $('.camp-select', card);
    const desc = () => {
      const cp = getCampaign(sel.value);
      $('.camp-desc', card).textContent = cp ? `${cp.description} (${cp.encounters.length} batalhas)` : '';
    };
    sel.addEventListener('change', desc);
    desc();
    $('.btn.primary', card).addEventListener('click', () => startGame(card.dataset.map, sel.value));
  });
}

function mapArt(id) {
  if (id === 'floresta')
    return `<svg viewBox="0 0 200 110"><rect width="200" height="110" fill="#bfe3ff"/><polygon points="0,90 50,40 90,80 130,30 200,85 200,110 0,110" fill="#5aa86e"/>
      ${[20, 60, 150, 180].map((x, i) => `<g transform="translate(${x} ${92 - (i % 2) * 6})"><polygon points="0,-34 -12,-8 12,-8" fill="#1f8a68"/><polygon points="0,-22 -15,4 15,4" fill="#156b50"/></g>`).join('')}
      <path d="M0 100 Q60 80 100 95 T200 90" stroke="#a49cb8" stroke-width="6" fill="none"/><rect x="96" y="40" width="12" height="12" fill="#7cf7d4" transform="rotate(20 102 46)"/></svg>`;
  if (id === 'arquipelago')
    return `<svg viewBox="0 0 200 110"><rect width="200" height="110" fill="#3a2f8a"/><circle cx="160" cy="25" r="10" fill="#ffd9f0"/>
      ${[[30, 70, 22], [100, 55, 18], [165, 75, 20]].map(([x, y, r]) => `<g><ellipse cx="${x}" cy="${y}" rx="${r}" ry="5" fill="#6cc489"/><polygon points="${x - r},${y} ${x + r},${y} ${x},${y + r * 1.4}" fill="#6d5a8c"/></g>`).join('')}
      <line x1="52" y1="70" x2="82" y2="55" stroke="#7cf7d4" stroke-width="3"/><line x1="118" y1="55" x2="145" y2="75" stroke="#7cf7d4" stroke-width="3" stroke-dasharray="8 4"/></svg>`;
  return `<svg viewBox="0 0 200 110"><rect width="200" height="110" fill="#141029"/>
    ${[20, 45, 150, 178].map((x, i) => `<rect x="${x}" y="${20 + i * 6}" width="10" height="${80 - i * 6}" fill="#2a2150"/><rect x="${x}" y="${50}" width="10" height="2" fill="${i % 2 ? '#f74c00' : '#9b6bff'}"/>`).join('')}
    <rect x="70" y="50" width="60" height="8" fill="#3a2f7a" stroke="#f74c00"/><g stroke="#3fb8ff" fill="none"><ellipse cx="100" cy="98" rx="12" ry="3"/><ellipse cx="100" cy="85" rx="12" ry="3"/><ellipse cx="100" cy="72" rx="12" ry="3"/></g>
    <path d="M0 100 L200 100" stroke="#9b6bff"/></svg>`;
}

// ───────────────────────── Jogo ─────────────────────────
async function startGame(mapId, campaignId) {
  const campaign = getCampaign(campaignId);
  const character = CHARACTERS[state.characterId];
  state.mapId = mapId;
  state.campaignId = campaignId;
  screen(`<div class="loading"><div class="spinner"></div><p>O Mestre está preparando ${esc(MAPS[mapId].name)}...</p></div>`);
  if (!worldModule) worldModule = await import('./world/World.js');
  if (!world) {
    world = new worldModule.World(gameEl);
    world.addEventListener('encounter', (e) => startBattle(e.detail));
    world.addEventListener('cube', (e) => {
      const lore = gm.collectLore(e.detail);
      if (lore) narrate(`Cubo de dados "${lore.title}": ${lore.text}`, 'happy', 7000);
      updateHud();
    });
    world.addEventListener('portal', finishCampaign);
    world.addEventListener('fall', () => gm.onFall());
  }
  gameEl.classList.add('active');
  world.load(mapId, campaign, character);
  world.resize();
  gm.start(campaign, character, state.playerName);
  buildHud();
  world.paused = true;
  await introSequence(campaign);
  world.paused = false;
}

function stopWorld() {
  document.body.classList.remove('in-battle');
  state.inBattle = false;
  if (world) {
    world.paused = true;
    world.dispose(false);
    world.scene = null;
  }
  gameEl.classList.remove('active');
}

let narrateTimer = null;
gm.addEventListener('narrate', (e) => narrate(e.detail.text, e.detail.mood));

function narrate(text, mood = 'neutral', ms = 4500) {
  const box = $('#gm-box');
  if (!box) return;
  $('.gm-text', box).innerHTML = inlineCode(text);
  box.dataset.mood = mood;
  gsap.killTweensOf(box);
  gsap.fromTo(box, { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, ease: 'power2.out' });
  clearTimeout(narrateTimer);
  if (!state.inBattle) narrateTimer = setTimeout(() => gsap.to(box, { opacity: 0, y: 10, duration: 0.5 }), ms);
}

function introSequence(campaign) {
  return new Promise((resolve) => {
    const lines = [...campaign.intro, 'Controles: WASD ou setas para andar, Espaço para pular, arraste o mouse (ou Q/E) para girar a câmera. No celular, use o joystick.'];
    let i = 0;
    const m = openModal(
      `<div class="gm-dialog">
         <div class="gm-avatar">${masterIcon()}</div>
         <div><h3>O Mestre</h3><p class="gm-line"></p><button class="btn primary" id="gm-next">Continuar ▸</button></div>
       </div>`,
      { dismissable: false, onClose: resolve }
    );
    const line = $('.gm-line', m.root);
    const show = () => {
      line.innerHTML = inlineCode(lines[i]);
      gsap.fromTo(line, { opacity: 0, x: 10 }, { opacity: 1, x: 0, duration: 0.3 });
      $('#gm-next', m.root).textContent = i === lines.length - 1 ? 'Explorar ▸' : 'Continuar ▸';
    };
    show();
    $('#gm-next', m.root).addEventListener('click', () => {
      i++;
      if (i >= lines.length) m.close();
      else show();
    });
  });
}

function buildHud() {
  const c = CHARACTERS[state.characterId];
  app.innerHTML = '';
  const hud = el(`
    <div class="hud">
      <div class="hud-player" style="--c:${c.color}">
        <div class="hud-portrait">${portrait(c.id, 'neutral')}</div>
        <div class="hud-info">
          <strong>${esc(c.name)}</strong>
          <div class="bar hp"><span id="hud-hp"></span><em id="hud-hp-text"></em></div>
          <div class="hud-progress small" id="hud-progress"></div>
        </div>
      </div>
      <div class="hud-actions">
        <button class="btn learn" id="hud-learn" title="Atalho: J">💡 O que aprendi até agora?</button>
        <button class="icon-btn" id="hud-menu" title="Menu (Esc)" aria-label="Menu">☰</button>
      </div>
      <div class="gm-box" id="gm-box"><div class="gm-avatar small">${masterIcon()}</div><p class="gm-text"></p></div>
      <div class="touch">
        <div class="joy" id="joy"><div class="knob" id="knob"></div></div>
        <button class="jump" id="jump" aria-label="Pular">⤒</button>
      </div>
    </div>`);
  app.appendChild(hud);
  $('#hud-learn').addEventListener('click', openJournal);
  $('#hud-menu').addEventListener('click', openPause);
  world.input.bindTouch($('#joy'), $('#knob'), $('#jump'));
  updateHud();
}

function updateHud() {
  const r = gm.run;
  if (!r || !$('#hud-hp')) return;
  $('#hud-hp').style.width = `${(r.hp / r.maxHp) * 100}%`;
  $('#hud-hp-text').textContent = `${r.hp}/${r.maxHp}`;
  const total = r.campaign.encounters.length;
  $('#hud-progress').innerHTML = `⚔ ${r.defeated.size}/${total} bugs · ◆ ${r.loreFound.length} cubos${gm.isComplete() ? ' · <b>Portal aberto!</b>' : ''}`;
}

function pauseWorld(on) {
  state.paused = on;
  if (!world) return;
  world.paused = on || state.inBattle;
  world.input.enabled = !on;
  gsap.to(gameEl, { filter: on ? 'blur(5px) saturate(0.6) brightness(0.8)' : 'blur(0px) saturate(1) brightness(1)', duration: 0.5, ease: 'power2.out' });
}

// ───────────────────────── O que aprendi ─────────────────────────
function openJournal() {
  if (!gm.run || topModal()?.journal) return;
  pauseWorld(true);
  const r = gm.run;
  const entries = r.journal.filter((j) => j.type !== 'start' || r.journal.length === 1);
  const m = openModal(
    `<header class="modal-head"><h2>💡 O que aprendi até agora?</h2><button class="icon-btn" data-close aria-label="Fechar">✕</button></header>
     <p class="muted">Cada evento do RPG traduzido para o mundo real da programação.</p>
     <div class="journal">
       ${entries
         .map(
           (j) => `<div class="j-entry j-${j.type}">
             <div class="j-event">${inlineCode(j.event)}</div>
             <div class="j-arrow">➜ <b>Na prática:</b></div>
             <div class="j-practice">${inlineCode(j.practice)}</div>
             ${j.skills ? `<div class="j-skills">${j.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div>` : ''}
           </div>`
         )
         .join('') || '<p>Nenhum evento ainda. Explore o mapa!</p>'}
     </div>
     <footer class="journal-foot">
       <span>Precisão: <b>${gm.accuracy()}%</b> · Competências: <b>${r.skills.size}</b> · Dificuldade: <b>${{ easy: 'acolhedora', normal: 'normal', hard: 'desafiadora' }[r.difficulty.level]}</b></span>
       <button class="btn primary" data-close>Voltar ao jogo</button>
     </footer>`,
    { wide: true, onClose: () => pauseWorld(false) }
  );
  m.journal = true;
}

function openPause() {
  if (topModal()) return;
  pauseWorld(true);
  const m = openModal(
    `<header class="modal-head"><h2>Pausa</h2><button class="icon-btn" data-close aria-label="Fechar">✕</button></header>
     <div class="pause-grid">
       <button class="btn primary" data-close>▶ Continuar</button>
       <button class="btn" id="p-learn">💡 O que aprendi</button>
       <button class="btn" id="p-maps">🗺 Trocar de mapa</button>
       <button class="btn ghost" id="p-title">⌂ Tela inicial</button>
     </div>
     <h4>Controles</h4>
     <ul class="small controls">
       <li><kbd>W A S D</kbd> / setas: andar · <kbd>Espaço</kbd>: pular</li>
       <li>Arrastar o mouse ou <kbd>Q</kbd>/<kbd>E</kbd>: girar câmera · roda do mouse: zoom</li>
       <li><kbd>J</kbd>: O que aprendi · <kbd>Esc</kbd>: pausa</li>
       <li>Toque: joystick à esquerda, arrastar à direita para girar, botão ⤒ para pular</li>
     </ul>`,
    { onClose: () => pauseWorld(false) }
  );
  $('#p-learn', m.root).addEventListener('click', () => {
    m.close();
    setTimeout(openJournal, 250);
  });
  $('#p-maps', m.root).addEventListener('click', () => {
    m.close();
    stopWorld();
    showMaps();
  });
  $('#p-title', m.root).addEventListener('click', () => {
    m.close();
    showTitle();
  });
}

function openAbout() {
  openModal(
    `<header class="modal-head"><h2>✦ Sobre o projeto</h2><button class="icon-btn" data-close aria-label="Fechar">✕</button></header>
     <p>${esc(PROJECT_SUMMARY)}</p>
     <h4>No portfólio Arte &amp; Tecnologia</h4>
     ${
       PORTFOLIO_DESCRIPTION
         ? `<blockquote class="portfolio">${esc(PORTFOLIO_DESCRIPTION)}</blockquote>`
         : `<blockquote class="portfolio placeholder" data-slot="portfolio-description">[Espaço reservado: texto oficial da descrição deste projeto na seção <em>#projetos</em> do portfólio. Edite <code>src/data/project.js</code> para incluí-lo.]</blockquote>`
     }
     <p><a href="${PORTFOLIO_URL}" target="_blank" rel="noopener">Visitar o portfólio Arte &amp; Tecnologia ↗</a></p>
     <h4>Como funciona</h4>
     <ul class="small">
       <li>O <b>Mestre</b> narra, adapta a dificuldade (dicas aparecem se você errar seguido; inimigos ficam mais fortes se você acertar muito) e registra tudo no Diário de Bordo.</li>
       <li>As batalhas são problemas reais: laços infinitos, coerção de tipos, event loop, vazamentos de memória, condições de corrida e mais.</li>
       <li>Tudo roda no seu dispositivo, inclusive offline e a emissão do certificado em PDF.</li>
     </ul>
     <p class="small muted">Feito com Vite, Three.js, cannon-es, GSAP, Workbox e jsPDF.</p>`,
    { wide: true }
  );
}

// ───────────────────────── Batalha ─────────────────────────
function startBattle(encounter) {
  if (state.inBattle || topModal()) return;
  state.inBattle = true;
  document.body.classList.add('in-battle');
  world.paused = true;
  world.focusBattle(encounter.id);
  const c = CHARACTERS[state.characterId];
  const battle = gm.createBattle(encounter);
  updateHud();

  const ui = el(`
    <div class="battle">
      <div class="battle-top">
        <div class="fighter me" style="--c:${c.color}">
          <div class="b-portrait" id="b-me">${portrait(c.id, 'determined')}</div>
          <div><strong>${esc(c.name)}</strong><div class="bar hp"><span id="b-hp"></span><em id="b-hp-t"></em></div></div>
        </div>
        <div class="vs">VS</div>
        <div class="fighter foe" style="--c:${encounter.enemy.color}">
          <div><strong>${esc(encounter.enemy.name)}</strong><div class="bar foe-hp"><span id="b-ehp"></span><em id="b-ehp-t"></em></div></div>
          <div class="b-portrait" id="b-foe">${enemyPortrait(encounter.enemy.shape, encounter.enemy.color, encounter.enemy.name)}</div>
        </div>
      </div>
      <div class="battle-panel">
        <div class="b-narration"><div class="gm-avatar small">${masterIcon()}</div><p id="b-say">${inlineCode(encounter.intro)}</p></div>
        <div class="b-challenge" id="b-challenge"></div>
        <div class="b-abilities" id="b-abilities"></div>
      </div>
    </div>`);
  app.appendChild(ui);
  gsap.fromTo($('.battle-top', ui), { y: -80, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, delay: 0.5, ease: 'back.out(1.4)' });
  gsap.fromTo($('.battle-panel', ui), { y: 120, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, delay: 0.6, ease: 'power3.out' });

  const setBars = () => {
    $('#b-hp', ui).style.width = `${(gm.run.hp / gm.run.maxHp) * 100}%`;
    $('#b-hp-t', ui).textContent = `${gm.run.hp}/${gm.run.maxHp}`;
    $('#b-ehp', ui).style.width = `${(battle.enemyHp / battle.enemyMaxHp) * 100}%`;
    $('#b-ehp-t', ui).textContent = `${battle.enemyHp}/${battle.enemyMaxHp}`;
  };
  const setExpr = (expr) => ($('#b-me', ui).innerHTML = portrait(c.id, expr));
  const say = (t) => {
    const p = $('#b-say', ui);
    p.innerHTML = inlineCode(t);
    gsap.fromTo(p, { opacity: 0 }, { opacity: 1, duration: 0.3 });
  };
  gm.addEventListener('narrate', onNarr);
  function onNarr(e) {
    say(e.detail.text);
  }

  const renderAbilities = () => {
    $('#b-abilities', ui).innerHTML = c.abilities
      .map((a) => `<button class="btn ability" data-ab="${a.id}" ${battle.canUse(a.id) ? '' : 'disabled'} title="${esc(a.desc)}">${a.icon} ${esc(a.name)} <small>×${battle.abilityUses[a.id]}</small></button>`)
      .join('');
    $$('[data-ab]', ui).forEach((b) =>
      b.addEventListener('click', () => {
        const res = battle.use(b.dataset.ab);
        say(res.message);
        if (res.revealHint) revealHint();
        renderChallenge(false);
        renderAbilities();
      })
    );
  };

  const revealHint = () => {
    const h = $('.hint', ui);
    if (h) h.hidden = false;
  };

  const renderChallenge = (fresh = true) => {
    const cur = fresh ? battle.next() : battle.current;
    const ch = cur.challenge;
    const showHint = gm.run.difficulty.hintsAlways;
    const order = cur.confused ? cur.options.map((o, i) => i).sort(() => Math.random() - 0.5) : cur.options.map((o, i) => i);
    $('#b-challenge', ui).innerHTML = `
      <div class="ch-head"><span class="chip tag">${esc(TAGS[ch.tag] || ch.tag)}</span><span class="small muted">Rodada ${battle.round}</span>
        ${cur.confused ? '<span class="chip warn">😵 Confusão de tipos! (NaN, undefined...)</span>' : ''}</div>
      <p class="ch-prompt">${inlineCode(ch.prompt)}</p>
      ${ch.code ? `<pre class="code lang-${esc(ch.language)}"><code>${highlight(ch.code, ch.language)}</code></pre>` : ''}
      <div class="options ${cur.confused ? 'confused' : ''}">
        ${order
          .map((i) => {
            const o = cur.options[i];
            return `<button class="opt" data-i="${i}" ${o.removed ? 'disabled' : ''}><span class="opt-k">${String.fromCharCode(65 + order.indexOf(i))}</span><span class="opt-t">${inlineCode(o.text)}</span></button>`;
          })
          .join('')}
      </div>
      ${ch.hint ? `<p class="hint" ${showHint ? '' : 'hidden'}>💡 Dica do Mestre: ${inlineCode(ch.hint)}</p>` : ''}
      ${ch.hint && !showHint ? '<button class="btn tiny ghost" id="ask-hint">Pedir dica (o inimigo ganha um turno)</button>' : ''}`;
    $$('.opt', ui).forEach((b) => b.addEventListener('click', () => onAnswer(+b.dataset.i, b)));
    $('#ask-hint', ui)?.addEventListener('click', (e) => {
      revealHint();
      e.target.remove();
      battle.player.hp = Math.max(1, battle.player.hp - 5);
      setBars();
      say('Dica concedida. O inimigo aproveita a pausa: -5 de vida.');
    });
    if (fresh) gsap.fromTo('#b-challenge', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.35 });
  };

  const onAnswer = (i, btn) => {
    $$('.opt', ui).forEach((b) => (b.disabled = true));
    const report = battle.answer(i);
    const correctIdx = battle.current.options.findIndex((o) => o.correct);
    $(`.opt[data-i="${correctIdx}"]`, ui).classList.add('right');
    if (!report.correct) btn.classList.add('wrong');
    gm.onTurn(report);
    setBars();
    updateHud();
    if (report.correct) {
      setExpr('happy');
      world.hitEffect('enemy', encounter.id);
      floatNum($('#b-foe', ui), `-${report.damage}`, '#ffd36b');
      gsap.fromTo('#b-foe', { x: 0 }, { x: 12, yoyo: true, repeat: 3, duration: 0.06 });
    } else {
      setExpr('hurt');
      world.hitEffect('player');
      floatNum($('#b-me', ui), report.taken ? `-${report.taken}` : 'Bloqueado!', '#ff6b81');
      gsap.fromTo('.battle', { x: 0 }, { x: -8, yoyo: true, repeat: 3, duration: 0.05 });
    }
    const notes = report.notes.length ? `<div class="notes">${report.notes.map((n) => `<span class="chip">${esc(n)}</span>`).join('')}</div>` : '';
    $('#b-challenge', ui).insertAdjacentHTML(
      'beforeend',
      `<div class="explain ${report.correct ? 'ok' : 'ko'}">
        <div><b>${report.correct ? '✔ Correto!' : '✘ Não foi dessa vez.'}</b> ${inlineCode(report.explanation)}</div>${notes}
        <button class="btn primary" id="b-next">${battle.over ? (battle.won ? 'Concluir batalha ▸' : 'Continuar ▸') : 'Próximo turno ▸'}</button>
      </div>`
    );
    $$('#ask-hint', ui).forEach((b) => b.remove());
    renderAbilities();
    $('#b-next', ui).focus({ preventScroll: true });
    $('#b-next', ui).addEventListener('click', () => {
      setExpr('determined');
      if (!battle.over) return renderChallenge(true);
      endBattle();
    });
  };

  const endBattle = () => {
    gm.removeEventListener('narrate', onNarr);
    if (battle.won) {
      gm.onVictory(encounter, battle);
      world.defeatEnemy(encounter.id);
    } else {
      gm.onDefeat(encounter);
      world.knockback(encounter.id);
    }
    const lesson = battle.won
      ? `<div class="lesson"><h3>🏆 ${esc(encounter.enemy.name)} derrotado!</h3>
           <p class="j-event">${inlineCode(encounter.lesson.event)}</p>
           <p><b>➜ Na prática:</b> ${inlineCode(encounter.lesson.practice)}</p>
           <div>${encounter.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div>
           <button class="btn primary" id="b-close">Voltar a explorar ▸</button></div>`
      : `<div class="lesson"><h3>💥 Segmentation fault</h3><p>O Mestre restaurou sua vida. Releia as explicações e enfrente o inimigo de novo quando quiser.</p><button class="btn primary" id="b-close">Voltar a explorar ▸</button></div>`;
    $('.battle-panel', ui).innerHTML = lesson;
    setExpr(battle.won ? 'happy' : 'hurt');
    $('#b-close', ui).addEventListener('click', () => {
      gsap.to(ui, {
        opacity: 0, duration: 0.35,
        onComplete: () => {
          ui.remove();
          state.inBattle = false;
          document.body.classList.remove('in-battle');
          world.releaseCamera();
          world.paused = false;
          updateHud();
          if (gm.isComplete()) world.setPortalActive(true);
        },
      });
    });
  };

  setBars();
  renderAbilities();
  renderChallenge(true);
}

function floatNum(target, text, color) {
  const r = target.getBoundingClientRect();
  const n = el(`<div class="float-num" style="color:${color};left:${r.left + r.width / 2}px;top:${r.top + r.height / 3}px">${text}</div>`);
  app.appendChild(n);
  gsap.fromTo(n, { y: 0, opacity: 1, scale: 0.6 }, { y: -60, opacity: 0, scale: 1.3, duration: 1.1, ease: 'power2.out', onComplete: () => n.remove() });
}

// ───────────────────────── Conclusão e certificado ─────────────────────────
function finishCampaign() {
  gm.finish();
  pauseWorld(true);
  const r = gm.run;
  const c = r.character;
  const m = openModal(
    `<div class="finish">
       <div class="finish-art">${portrait(c.id, 'happy')}</div>
       <div>
         <p class="kicker">Campanha concluída</p>
         <h2>${esc(r.campaign.title)}</h2>
         <p>${inlineCode(r.campaign.outro)}</p>
         <p class="small">Precisão: <b>${gm.accuracy()}%</b> · Batalhas: <b>${r.defeated.size}</b> · Cubos: <b>${r.loreFound.length}</b></p>
         <label class="small">Nome no certificado<input id="cert-name" maxlength="50" value="${esc(state.playerName)}" placeholder="Seu nome"></label>
         <div class="row">
           <button class="btn primary" id="cert">📜 Baixar certificado (PDF)</button>
           <button class="btn" id="f-learn">💡 Revisar o que aprendi</button>
           <button class="btn ghost" id="f-maps">🗺 Outros mapas</button>
         </div>
         <h4>Competências desbloqueadas</h4>
         <div class="chips">${[...r.skills].map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div>
       </div>
     </div>`,
    { wide: true, dismissable: false }
  );
  confetti();
  $('#cert', m.root).addEventListener('click', async (e) => {
    const name = $('#cert-name', m.root).value.trim();
    if (name) {
      state.playerName = name;
      localStorage.setItem('rpg-ldp:name', name);
    }
    e.target.disabled = true;
    e.target.textContent = 'Gerando...';
    try {
      await downloadCertificate({
        playerName: state.playerName,
        campaignTitle: r.campaign.title,
        mapName: MAPS[r.campaign.mapId].name,
        characterName: c.name,
        characterTitle: c.title,
        language: c.language,
        accuracy: gm.accuracy(),
        skills: [...r.skills],
        date: new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }),
      });
      toast('📜 Certificado gerado!');
    } catch (err) {
      console.error(err);
      toast('Não foi possível gerar o PDF.');
    }
    e.target.disabled = false;
    e.target.textContent = '📜 Baixar certificado (PDF)';
  });
  $('#f-learn', m.root).addEventListener('click', () => {
    const j = openJournal;
    m.root.style.display = 'none';
    j();
    const obs = setInterval(() => {
      if (!topModal()?.journal) {
        clearInterval(obs);
        m.root.style.display = '';
        pauseWorld(true);
      }
    }, 300);
  });
  $('#f-maps', m.root).addEventListener('click', () => {
    m.close();
    stopWorld();
    showMaps();
  });
}

function confetti() {
  const colors = ['#7cf7d4', '#ffd36b', '#ffb3e6', '#9d82ff', '#3fb8ff'];
  for (let i = 0; i < 70; i++) {
    const p = el(`<i class="confetti" style="background:${colors[i % colors.length]};left:${Math.random() * 100}vw"></i>`);
    app.appendChild(p);
    gsap.fromTo(p, { y: -20, rotation: 0 }, { y: window.innerHeight + 40, x: (Math.random() - 0.5) * 200, rotation: Math.random() * 720, duration: 2 + Math.random() * 2, ease: 'power1.in', onComplete: () => p.remove() });
  }
}

// ───────────────────────── Atalhos ─────────────────────────
window.addEventListener('keydown', (e) => {
  if (e.target.closest?.('input, textarea, select')) return;
  if (!gm.run || !world?.scene) return;
  if (e.code === 'KeyJ') {
    const t = topModal();
    if (t?.journal) t.close();
    else if (!t) openJournal();
  } else if (e.code === 'Escape') {
    const t = topModal();
    if (t?.dismissable) t.close();
    else if (!t && !state.inBattle) openPause();
  }
});

showTitle();

// Gancho de depuração (útil para testes automatizados e para quem quiser estudar o código no console)
window.__RPG__ = { gm, state, get world() { return world; } };
