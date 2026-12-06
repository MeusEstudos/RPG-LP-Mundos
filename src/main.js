// Ponto de entrada do jogo: telas (início, perfis, personagens, mapas), HUD, batalha,
// Diário de Bordo, ranking, conclusão com certificado, salvar/retomar e registro do PWA.
// O mundo 3D (src/world/World.js) só é carregado quando a pessoa vai jogar.
import './styles/main.css';
import gsap from 'gsap';
import { registerSW } from 'virtual:pwa-register';
import { CHARACTERS, CHARACTER_LIST } from './data/characters.js';
import { PORTFOLIO_DESCRIPTION, PORTFOLIO_URL, PROJECT_SUMMARY } from './data/project.js';
import { campaignsForMap, getCampaign, TAGS } from './engine/campaigns.js';
import { GameMaster, POINTS } from './engine/gameMaster.js';
import {
  AGE_GROUPS, listProfiles, currentProfile, setCurrentProfile, createProfile, deleteProfile,
  loadSession, saveSession, ranking, topPlays, profileHistory, completedCampaigns,
} from './engine/profiles.js';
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
const LAST_SCREEN_KEY = 'rpg-ldp:last-screen';

const state = {
  profile: currentProfile(),
  screen: 'title',
  characterId: null,
  mapId: null,
  campaignId: null,
  inBattle: false,
  paused: false,
};

const isKids = () => state.profile?.ageGroup === 'kids';
const loadWorldModule = () => (worldModule ? Promise.resolve(worldModule) : import('./world/World.js').then((m) => (worldModule = m)));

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

// ───────────────────────── Salvar e retomar ─────────────────────────
// Cada perfil guarda a última tela e a partida em andamento. Ao reabrir o app,
// o jogo volta exatamente para onde a pessoa estava.
function persist() {
  if (!state.profile) return;
  const inGame = state.screen === 'game' && gm.run && !gm.run.finishedAt;
  saveSession(state.profile.id, {
    screen: state.screen === 'game' && !inGame ? 'maps' : state.screen,
    characterId: state.characterId,
    mapId: state.mapId,
    campaignId: state.campaignId,
    run: inGame ? gm.serialize() : null,
    world: inGame && world?.scene ? world.getPlayerState() : null,
  });
}

function setScreen(name) {
  state.screen = name;
  localStorage.setItem(LAST_SCREEN_KEY, name === 'title' ? 'title' : 'profile');
  // a tela inicial é compartilhada: não sobrescreve a sessão salva do perfil
  if (name !== 'title') persist();
}

gm.addEventListener('change', () => state.screen === 'game' && persist());
setInterval(() => state.screen === 'game' && !state.paused && persist(), 3000);
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && persist());
window.addEventListener('pagehide', persist);

// ───────────────────────── Confirmação de saída ─────────────────────────
// 1) Fechar/recarregar a aba durante uma partida: aviso nativo do navegador.
window.addEventListener('beforeunload', (e) => {
  persist();
  if (state.screen === 'game' && gm.run && !gm.run.finishedAt) {
    e.preventDefault();
    e.returnValue = '';
  }
});

// 2) Botão "voltar" do celular / navegador: janela perguntando se deseja sair.
let leaving = false;
history.pushState({ rpg: true }, '');
window.addEventListener('popstate', async () => {
  if (leaving) return;
  const t = topModal();
  if (t?.dismissable && !t.exitConfirm) {
    t.close();
    history.pushState({ rpg: true }, '');
    return;
  }
  if (t?.exitConfirm) {
    history.pushState({ rpg: true }, '');
    return;
  }
  const ok = await confirmDialog({
    title: 'Deseja sair do jogo?',
    text: 'Seu progresso fica salvo neste aparelho. Quando voltar, você continua de onde parou.',
    yes: 'Sair do jogo',
    no: 'Continuar jogando',
  });
  if (ok) {
    persist();
    leaving = true;
    history.back();
  } else {
    history.pushState({ rpg: true }, '');
  }
});

/** Janela de confirmação. Resolve true (sim) ou false (não). */
function confirmDialog({ title, text, yes = 'Sim', no = 'Cancelar', danger = false }) {
  return new Promise((resolve) => {
    const wasPaused = state.paused;
    if (state.screen === 'game' && !wasPaused) pauseWorld(true);
    let answer = false;
    const m = openModal(
      `<div class="confirm">
        <h2>${esc(title)}</h2>
        <p>${esc(text)}</p>
        <div class="row end">
          <button class="btn ghost" data-no>${esc(no)}</button>
          <button class="btn ${danger ? 'danger-solid' : 'primary'}" data-yes>${esc(yes)}</button>
        </div>
      </div>`,
      {
        onClose: () => {
          if (state.screen === 'game' && !wasPaused && !answer) pauseWorld(false);
          resolve(answer);
        },
      }
    );
    m.exitConfirm = true;
    $('[data-no]', m.root).addEventListener('click', () => m.close());
    $('[data-yes]', m.root).addEventListener('click', () => {
      answer = true;
      m.close();
    });
    $('[data-no]', m.root).focus();
  });
}


// ───────────────────────── Onde os dados ficam salvos ─────────────────────────
const STORAGE_SHORT = '🔒 Seus dados ficam salvos só neste aparelho, dentro deste navegador. Nada é enviado para a internet.';
const STORAGE_INFO = `
  <div class="storage-info">
    <p><b>🔒 Onde os dados ficam salvos?</b></p>
    <p>Tudo o que você cadastra (nomes dos jogadores, idade escolhida, partidas salvas, pontos, histórico, ranking e roteiros do Grimório) fica guardado <b>só neste aparelho</b>, dentro do navegador que você está usando. É como um caderno que mora dentro do celular ou do computador: <b>nada é enviado para a internet</b> e ninguém de fora consegue ver.</p>
    <ul>
      <li>O nome técnico desse caderno é <code>localStorage</code>, o armazenamento local do navegador.</li>
      <li>Se você <b>limpar os dados de navegação</b> (cache, cookies e dados de sites) ou desinstalar o app, esses dados são apagados.</li>
      <li>Em <b>outro aparelho ou outro navegador</b>, o jogo começa do zero: os perfis e o ranking não passam de um para o outro.</li>
      <li>Abas anônimas ou privadas apagam tudo quando são fechadas.</li>
      <li>O certificado em PDF é baixado para a pasta de downloads do aparelho.</li>
    </ul>
  </div>`;

// ───────────────────────── Telas ─────────────────────────
// Rodapé exibido em todas as telas (fora da partida em 3D): crédito da autora e, logo abaixo, o selo
// da licença CC BY-NC-SA 4.0 (imagem local, funciona offline) com link para o LICENSE.md do repositório.
const LICENSE_URL = 'https://github.com/meusestudos/RPG-LP-Mundos/blob/main/LICENSE.md';
const FOOTER_HTML = `<footer class="site-footer">
  <span>© 2026 Desenvolvido por <a href="https://www.linkedin.com/in/marinamicas/" target="_blank" rel="noopener noreferrer">Marina Micas Jardim</a>.</span>
  <a class="license-badge" href="${LICENSE_URL}" target="_blank" rel="license noopener noreferrer"><img src="${import.meta.env.BASE_URL}badges/license-cc-by-nc-sa-4.0.svg" alt="Licença: CC BY-NC-SA 4.0" width="168" height="20"></a>
</footer>`;

/** Troca a tela atual por uma nova (com rodapé) e anima a entrada dos blocos. */
function screen(html, cls = '') {
  app.innerHTML = '';
  const s = el(`<main class="screen ${cls}">${html}${FOOTER_HTML}</main>`);
  app.appendChild(s);
  gsap.fromTo(s.children, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, ease: 'power2.out' });
  return s;
}

function profileChip(p, active) {
  return `<button class="profile-chip ${active ? 'active' : ''}" data-profile="${p.id}" style="--c:${p.color}">
    <span class="avatar">${esc(p.name.slice(0, 1).toUpperCase())}</span>
    <span class="pc-name">${esc(p.name)}</span>
    <span class="pc-age">${AGE_GROUPS[p.ageGroup].icon} ${esc(AGE_GROUPS[p.ageGroup].short)}</span>
  </button>`;
}

function showTitle() {
  stopWorld();
  setScreen('title');
  const profiles = listProfiles();
  const s = screen(
    `
    <div class="title-card">
      <img src="${import.meta.env.BASE_URL}favicon.svg" alt="" class="logo" width="96" height="96">
      <p class="kicker">RPG 3D educacional · offline</p>
      <h1>Linguagem de <span>Programas</span></h1>
      <p class="tagline">${esc(PROJECT_SUMMARY)}</p>
    </div>
    <section class="who">
      <h2>Quem está jogando?</h2>
      <div class="profiles">
        ${profiles.map((p) => profileChip(p, p.id === state.profile?.id)).join('')}
        <button class="profile-chip new" id="new-profile"><span class="avatar">＋</span><span class="pc-name">Novo jogador</span><span class="pc-age">crie seu perfil</span></button>
      </div>
      <div class="row center">
        <button class="btn ghost" id="ranking">🏆 Ranking e histórico</button>
        <button class="btn ghost" id="grimoire">📖 Grimório do Mestre</button>
        <button class="btn ghost" id="about">✦ Sobre o projeto</button>
        <button class="btn ghost" id="storage">🔒 Onde meus dados ficam?</button>
        <button class="btn ghost" id="install-btn" ${deferredInstall ? '' : 'hidden'}>⤓ Instalar app</button>
      </div>
    </section>
    <div class="title-cast">${CHARACTER_LIST.map((c) => `<div class="cast" style="--c:${c.color}">${portrait(c.id, 'happy')}<span>${esc(c.name)}</span></div>`).join('')}</div>
    <footer class="credits">Um projeto <strong>Arte &amp; Tecnologia</strong></footer>`,
    'title-screen'
  );
  $$('[data-profile]', s).forEach((b) => b.addEventListener('click', () => enterProfile(b.dataset.profile)));
  $('#new-profile', s).addEventListener('click', () => openNewProfile());
  $('#ranking', s).addEventListener('click', openRanking);
  $('#grimoire', s).addEventListener('click', () => openGrimoire());
  $('#about', s).addEventListener('click', openAbout);
  $('#storage', s).addEventListener('click', openStorageInfo);
  $('#install-btn', s).addEventListener('click', async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    $('#install-btn', s).hidden = true;
  });
  // pré-carrega o mundo 3D enquanto a pessoa escolhe (entrada mais rápida no mapa, inclusive no celular)
  setTimeout(() => loadWorldModule().catch(() => {}), 1500);
}

function openNewProfile() {
  const m = openModal(
    `<header class="modal-head"><h2>Novo jogador</h2><button class="icon-btn" data-close aria-label="Fechar">✕</button></header>
     <form id="np-form">
       <label>Nome (vai no ranking e no certificado)<input name="name" maxlength="40" required placeholder="Seu nome" autocomplete="off"></label>
       <fieldset class="age">
         <legend>Idade</legend>
         <label class="age-opt"><input type="radio" name="age" value="kids" checked><span>🧒 <b>Até 15 anos</b><br><small>Perguntas com explicações passo a passo, dicas automáticas e bugs mais fraquinhos.</small></span></label>
         <label class="age-opt"><input type="radio" name="age" value="teen"><span>🧑‍💻 <b>16 anos ou mais</b><br><small>Desafios técnicos com código real.</small></span></label>
       </fieldset>
       <p class="small muted storage-note">${STORAGE_SHORT}</p>
       <button class="btn primary big" type="submit">Criar e jogar ▸</button>
     </form>`
  );
  $('#np-form', m.root).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const p = createProfile(f.name.value, f.age.value);
    m.close();
    toast(`Olá, ${esc(p.name)}!`);
    enterProfile(p.id);
  });
}

/** Seleciona um perfil e volta para a tela onde ele parou. */
async function enterProfile(id) {
  setCurrentProfile(id);
  state.profile = currentProfile();
  document.body.classList.toggle('kids', isKids());
  const s = loadSession(id);
  state.characterId = s?.characterId ?? null;
  state.mapId = s?.mapId ?? null;
  state.campaignId = s?.campaignId ?? null;
  if (s?.screen === 'game' && s.run) return resumeGame(s);
  if (s?.screen === 'maps' && state.characterId) return showMaps();
  return showCharacters();
}

function sheet(c) {
  const kids = isKids() && c.kids;
  const strengths = kids ? c.kids.strengths : c.strengths;
  const weaknesses = kids ? c.kids.weaknesses : c.weaknesses;
  return `
    <article class="sheet" style="--c:${c.color};--a:${c.accent}" data-id="${c.id}" tabindex="0">
      <div class="sheet-art">${portrait(c.id, 'determined')}</div>
      <div class="sheet-body">
        <h3>${esc(c.name)} <small>${esc(c.title)}</small></h3>
        <span class="lang-badge">${esc(c.language)}</span>
        ${kids ? `<p class="kid-blurb">${esc(c.kids.blurb)}</p>` : ''}
        <p class="persona">${esc(c.personality)}</p>
        <div class="stats">
          <span title="Vida">❤ ${c.stats.hp}</span><span title="Ataque">⚔ ${c.stats.attack}</span>
          <span title="Velocidade no mapa">➶ ${Math.round(c.stats.speed * 100)}%</span><span title="Pulo">⤒ ${Math.round(c.stats.jump * 100)}%</span>
        </div>
        <h4 class="good">${kids ? 'É ótima em' : 'Forças'}</h4><ul>${strengths.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        <h4 class="bad">${kids ? 'Tem dificuldade em' : 'Fraquezas'}</h4><ul>${weaknesses.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        <h4>Habilidades</h4><ul class="abilities">${c.abilities.map((a) => `<li><b>${a.icon} ${esc(a.name)}</b>: ${esc(a.desc)}</li>`).join('')}</ul>
        ${kids ? `<details class="small"><summary>Ver a ficha técnica completa</summary><ul>${c.strengths.concat(c.weaknesses).map((s) => `<li>${esc(s)}</li>`).join('')}</ul></details>` : ''}
      </div>
      <button class="btn primary choose">Escolher ${esc(c.name.split(' ')[0])}</button>
    </article>`;
}

function showCharacters() {
  stopWorld();
  setScreen('chars');
  const s = screen(
    `
    <header class="screen-head">
      <button class="btn ghost" id="back">← Jogadores</button>
      <h2>${esc(state.profile.name)}, escolha sua linguagem-personagem</h2>
      <p class="muted">${isKids() ? 'Cada personagem é uma linguagem de programação de verdade. Leia o que cada uma faz bem e escolha a sua!' : 'Cada ficha espelha características reais da linguagem: escolha pelos trade-offs, não só pelo visual.'}</p>
    </header>
    <div class="sheets">${CHARACTER_LIST.map(sheet).join('')}</div>`,
    'char-screen'
  );
  $('#back', s).addEventListener('click', showTitle);
  $$('.sheet', s).forEach((card) => {
    const pick = () => {
      state.characterId = card.dataset.id;
      showMaps();
    };
    $('.choose', card).addEventListener('click', pick);
    card.addEventListener('keydown', (e) => e.key === 'Enter' && e.target === card && pick());
  });
}

function showMaps() {
  stopWorld();
  if (!state.characterId) return showCharacters();
  setScreen('maps');
  const done = completedCampaigns(state.profile.id);
  const c = CHARACTERS[state.characterId];
  const s = screen(
    `
    <header class="screen-head">
      <button class="btn ghost" id="back">← Personagens</button>
      <h2>Escolha o mapa</h2>
      <p class="muted">${esc(state.profile.name)} jogando com <strong>${esc(c.name)}</strong> (${esc(c.language)}). Cada mapa tem um roteiro oficial e pode receber roteiros do Grimório.</p>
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
                  .map((cp) => `<option value="${esc(cp.id)}" ${cp.id === state.campaignId ? 'selected' : ''}>${done.has(cp.id) ? '✔ ' : ''}${esc(cp.title)}${cp.builtin ? '' : ' (Grimório)'}</option>`)
                  .join('')}</select>
              </label>
              <p class="camp-desc small muted"></p>
              <button class="btn primary">Entrar no mapa</button>
            </div>
          </article>`;
        })
        .join('')}
    </div>
    <div class="row center"><button class="btn ghost" id="ranking">🏆 Ranking e histórico</button><button class="btn ghost" id="grimoire">📖 Grimório do Mestre</button></div>`,
    'map-screen'
  );
  $('#back', s).addEventListener('click', showCharacters);
  $('#ranking', s).addEventListener('click', openRanking);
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
async function prepareWorld(mapId) {
  screen(`<div class="loading"><div class="spinner"></div><p>O Mestre está preparando ${esc(MAPS[mapId].name)}...</p></div>`);
  await loadWorldModule();
  if (!world) {
    world = new worldModule.World(gameEl);
    world.addEventListener('encounter', (e) => startBattle(e.detail));
    world.addEventListener('cube', (e) => {
      const lore = gm.collectLore(e.detail);
      if (lore) narrate(`Cubo de dados "${lore.title}" (+${POINTS.cube} pontos): ${lore.text}`, 'happy', 7000);
      updateHud();
    });
    world.addEventListener('portal', finishCampaign);
    world.addEventListener('fall', () => {
      gm.onFall();
      persist();
    });
  }
  gameEl.classList.add('active');
}

async function startGame(mapId, campaignId) {
  const campaign = getCampaign(campaignId);
  const character = CHARACTERS[state.characterId];
  state.mapId = mapId;
  state.campaignId = campaignId;
  await prepareWorld(mapId);
  world.load(mapId, campaign, character);
  world.resize();
  gm.start(campaign, character, state.profile);
  setScreen('game');
  buildHud();
  world.paused = true;
  state.paused = true;
  await introSequence(campaign);
  state.paused = false;
  world.paused = false;
  persist();
}

/** Retoma uma partida salva (após fechar o app ou trocar de jogador). */
async function resumeGame(session) {
  const campaign = getCampaign(session.campaignId);
  const character = CHARACTERS[session.characterId];
  if (!campaign || !character || !session.run) return showMaps();
  state.characterId = character.id;
  state.mapId = session.mapId || campaign.mapId;
  state.campaignId = campaign.id;
  await prepareWorld(state.mapId);
  world.load(state.mapId, campaign, character);
  world.resize();
  gm.restore(session.run, campaign, character);
  world.restoreState(session.world, [...gm.run.defeated]);
  if (gm.isComplete()) world.setPortalActive(true);
  setScreen('game');
  buildHud();
  narrate(`Bem-vindo de volta, ${state.profile.name}! Continuando de onde você parou.`, 'happy', 4000);
}

function stopWorld() {
  document.body.classList.remove('in-battle');
  state.inBattle = false;
  state.paused = false;
  if (world) {
    world.paused = true;
    world.dispose(false);
    world.scene = null;
  }
  gsap.set(gameEl, { clearProps: 'filter' });
  gameEl.classList.remove('active');
}

/** Encerra a partida atual (registrando no histórico) e vai para outra tela. */
function abandonRun() {
  if (gm.run && !gm.run.finishedAt) gm.record(false);
  gm.run = null;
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
    const controls = 'Controles: WASD ou setas para andar, Espaço para pular, arraste o mouse (ou Q/E) para girar a câmera. No celular, use o joystick e o botão de pulo.';
    const kidsExtra = 'Dica: em cada batalha, as perguntas aparecem uma vez só. Leia as explicações com calma, elas são o seu tesouro! Cada acerto vale pontos para o ranking.';
    const lines = [...campaign.intro, isKids() ? kidsExtra : 'Cada pergunta aparece uma única vez. Acertos seguidos valem pontos extras no ranking.', controls];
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
          <strong>${esc(state.profile.name)} <small>· ${esc(c.name)}</small></strong>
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
  $('#hud-progress').innerHTML = `⭐ <b>${r.score}</b> · ⚔ ${r.defeated.size}/${total} · ◆ ${r.loreFound.length}${gm.isComplete() ? ' · <b>Portal aberto!</b>' : ''}`;
}

function pauseWorld(on) {
  state.paused = on;
  if (!world) return;
  world.paused = on || state.inBattle;
  world.input.enabled = !on;
  // O filtro é removido por completo ao despausar: filtros CSS sobre o canvas
  // fazem alguns celulares renderizarem o mundo 3D em baixa resolução (imagem embaçada).
  if (on) gsap.to(gameEl, { filter: 'blur(5px) saturate(0.6) brightness(0.8)', duration: 0.5, ease: 'power2.out' });
  else gsap.to(gameEl, { filter: 'blur(0px) saturate(1) brightness(1)', duration: 0.4, ease: 'power2.out', clearProps: 'filter' });
}

// ───────────────────────── O que aprendi ─────────────────────────
function openJournal() {
  if (!gm.run || topModal()?.journal) return;
  pauseWorld(true);
  const r = gm.run;
  const entries = r.journal.filter((j) => j.type !== 'start' || r.journal.length === 1);
  const m = openModal(
    `<header class="modal-head"><h2>💡 O que aprendi até agora?</h2><button class="icon-btn" data-close aria-label="Fechar">✕</button></header>
     <p class="muted">${isKids() ? 'Tudo o que aconteceu na aventura, explicado do jeito que acontece na programação de verdade.' : 'Cada evento do RPG traduzido para o mundo real da programação.'}</p>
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
       <span>⭐ <b>${r.score}</b> pontos · Precisão: <b>${gm.accuracy()}%</b> · Competências: <b>${r.skills.size}</b> · Dificuldade: <b>${{ easy: 'acolhedora', normal: 'normal', hard: 'desafiadora' }[r.difficulty.level]}</b></span>
       <button class="btn primary" data-close>Voltar ao jogo</button>
     </footer>`,
    { wide: true, onClose: () => pauseWorld(false) }
  );
  m.journal = true;
}

function openPause() {
  if (topModal()) return;
  pauseWorld(true);
  let leavingTo = null;
  const m = openModal(
    `<header class="modal-head"><h2>Pausa</h2><button class="icon-btn" data-close aria-label="Fechar">✕</button></header>
     <p class="small muted">⭐ ${gm.run.score} pontos · seu progresso é salvo automaticamente.</p>
     <div class="pause-grid">
       <button class="btn primary" data-close>▶ Continuar</button>
       <button class="btn" id="p-learn">💡 O que aprendi</button>
       <button class="btn" id="p-ranking">🏆 Ranking</button>
       <button class="btn" id="p-maps">🗺 Trocar de mapa</button>
       <button class="btn ghost" id="p-title">⌂ Sair para a tela inicial</button>
     </div>
     <h4>Controles</h4>
     <ul class="small controls">
       <li><kbd>W A S D</kbd> / setas: andar · <kbd>Espaço</kbd>: pular</li>
       <li>Arrastar o mouse ou <kbd>Q</kbd>/<kbd>E</kbd>: girar câmera · roda do mouse: zoom</li>
       <li><kbd>J</kbd>: O que aprendi · <kbd>Esc</kbd>: pausa</li>
       <li>Toque: joystick à esquerda, arrastar à direita para girar, botão ⤒ para pular</li>
     </ul>`,
    { onClose: () => !leavingTo && pauseWorld(false) }
  );
  $('#p-learn', m.root).addEventListener('click', () => {
    m.close();
    setTimeout(openJournal, 250);
  });
  $('#p-ranking', m.root).addEventListener('click', () => {
    leavingTo = 'ranking';
    m.close();
    setTimeout(() => openRanking({ onClose: () => pauseWorld(false) }), 250);
  });
  $('#p-maps', m.root).addEventListener('click', async () => {
    leavingTo = 'maps';
    m.close();
    const ok = await confirmDialog({
      title: 'Sair desta partida?',
      text: 'A partida será encerrada e entrará no seu histórico com os pontos feitos até agora. Para continuar depois, use "Sair para a tela inicial".',
      yes: 'Encerrar e trocar de mapa',
      no: 'Continuar jogando',
    });
    if (!ok) return pauseWorld(false);
    abandonRun();
    showMaps();
  });
  $('#p-title', m.root).addEventListener('click', async () => {
    leavingTo = 'title';
    m.close();
    const ok = await confirmDialog({
      title: 'Deseja sair do jogo?',
      text: 'Sua partida fica salva. Quando você escolher o seu perfil de novo, continua exatamente daqui.',
      yes: 'Sair',
      no: 'Continuar jogando',
    });
    if (!ok) return pauseWorld(false);
    persist();
    gm.run = null;
    showTitle();
  });
}

// ───────────────────────── Ranking e histórico ─────────────────────────
function fmtDate(t) {
  return new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function openRanking({ onClose } = {}) {
  const medal = (i) => ['🥇', '🥈', '🥉'][i] || `${i + 1}º`;
  const rows = ranking();
  const tops = topPlays(10);
  const me = state.profile;
  const mine = me ? profileHistory(me.id) : [];
  const m = openModal(
    `<header class="modal-head"><h2>🏆 Ranking e histórico</h2><button class="icon-btn" data-close aria-label="Fechar">✕</button></header>
     <p class="small muted">Os pontos vêm dos acertos (com bônus por sequência), cubos de dados, bugs derrotados e campanhas concluídas. A pontuação de cada jogador soma a melhor partida em cada roteiro.</p>
     <p class="small muted storage-note">${STORAGE_SHORT} <button class="linklike" id="storage-more">Saiba mais</button></p>
     <div class="tabs">
       <button class="tab active" data-tab="rank">Ranking</button>
       <button class="tab" data-tab="best">Melhores partidas</button>
       <button class="tab" data-tab="mine">${me ? `Histórico de ${esc(me.name)}` : 'Histórico'}</button>
       <button class="tab" data-tab="people">Jogadores</button>
     </div>
     <section data-panel="rank">
       ${rows.length ? `<table class="rank"><thead><tr><th></th><th>Jogador</th><th>Pontos</th><th>Concluídas</th><th>Partidas</th></tr></thead><tbody>
         ${rows.map((r, i) => `<tr class="${r.profile.id === me?.id ? 'me' : ''}"><td>${medal(i)}</td><td><span class="dot" style="background:${r.profile.color}"></span>${esc(r.profile.name)} <small class="muted">${AGE_GROUPS[r.profile.ageGroup].icon}</small></td><td><b>${r.total}</b></td><td>${r.completed}</td><td>${r.plays}</td></tr>`).join('')}
       </tbody></table>` : '<p>Nenhum jogador ainda.</p>'}
     </section>
     <section data-panel="best" hidden>
       ${tops.length ? `<table class="rank"><thead><tr><th></th><th>Jogador</th><th>Roteiro</th><th>Pontos</th><th>Precisão</th></tr></thead><tbody>
         ${tops.map((h, i) => `<tr><td>${medal(i)}</td><td>${esc(h.profile.name)}</td><td>${esc(h.campaignTitle)} <small class="muted">· ${esc(h.characterName)}</small></td><td><b>${h.score}</b></td><td>${h.accuracy}%</td></tr>`).join('')}
       </tbody></table>` : '<p>Nenhuma partida registrada ainda. As partidas entram aqui ao concluir uma campanha ou ao encerrar uma partida.</p>'}
     </section>
     <section data-panel="mine" hidden>
       ${mine.length ? `<ul class="history">${mine.map((h) => `<li>
           <div><b>${esc(h.campaignTitle)}</b> ${h.completed ? '<span class="badge mint">concluída</span>' : '<span class="badge soft">incompleta</span>'}
           <div class="small muted">${fmtDate(h.endedAt)} · ${esc(h.characterName)} · ${h.defeated}/${h.totalEncounters} bugs · ${h.correct} acertos, ${h.wrong} erros · precisão ${h.accuracy}%</div></div>
           <div class="score">⭐ ${h.score}</div></li>`).join('')}</ul>` : '<p>Nenhuma partida registrada para este jogador ainda.</p>'}
     </section>
     <section data-panel="people" hidden>
       <ul class="history">${listProfiles().map((p) => `<li><div><span class="dot" style="background:${p.color}"></span><b>${esc(p.name)}</b> <span class="small muted">${AGE_GROUPS[p.ageGroup].label}</span></div>
         <button class="btn tiny danger" data-del="${p.id}">Excluir</button></li>`).join('')}</ul>
     </section>`,
    { wide: true, onClose }
  );
  $$('.tab', m.root).forEach((t) =>
    t.addEventListener('click', () => {
      $$('.tab', m.root).forEach((x) => x.classList.toggle('active', x === t));
      $$('[data-panel]', m.root).forEach((p) => (p.hidden = p.dataset.panel !== t.dataset.tab));
    })
  );
  $('#storage-more', m.root)?.addEventListener('click', openStorageInfo);
  $$('[data-del]', m.root).forEach((b) =>
    b.addEventListener('click', async () => {
      const p = listProfiles().find((x) => x.id === b.dataset.del);
      if (!p) return;
      if (p.id === state.profile?.id && state.screen === 'game') return toast('Saia da partida antes de excluir o seu próprio perfil.');
      const ok = await confirmDialog({ title: `Excluir ${p.name}?`, text: 'O perfil, a partida salva e o histórico dessa pessoa serão apagados deste aparelho. Isso não pode ser desfeito.', yes: 'Excluir', no: 'Cancelar', danger: true });
      if (!ok) return;
      deleteProfile(p.id);
      state.profile = currentProfile();
      m.close();
      toast('Perfil excluído.');
      if (state.screen === 'title') showTitle();
      else if (!state.profile) showTitle();
    })
  );
  return m;
}

function openStorageInfo() {
  openModal(`<header class="modal-head"><h2>Seus dados</h2><button class="icon-btn" data-close aria-label="Fechar">✕</button></header>${STORAGE_INFO}<div class="row end"><button class="btn primary" data-close>Entendi</button></div>`);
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
     ${STORAGE_INFO}
     <h4>Como funciona</h4>
     <ul class="small">
       <li>Cada pessoa cria o seu perfil. Quem tem até 15 anos recebe perguntas próprias, com explicações passo a passo e dicas automáticas.</li>
       <li>O <b>Mestre</b> narra, adapta a dificuldade e registra tudo no Diário de Bordo. Cada pergunta aparece uma única vez por partida.</li>
       <li>As batalhas são problemas reais: laços infinitos, coerção de tipos, event loop, vazamentos de memória, condições de corrida e mais.</li>
       <li>Tudo fica salvo no aparelho, funciona offline e o jogo reabre onde você parou. Há ranking e histórico por jogador.</li>
     </ul>
     <p class="small muted">Feito com Vite, Three.js, cannon-es, GSAP, Workbox e jsPDF.</p>
     <h4>Licença</h4>
     <p class="small">© 2026 Marina Micas Jardim. Este projeto está licenciado sob a <a href="${LICENSE_URL}" target="_blank" rel="license noopener noreferrer">Creative Commons Atribuição-NãoComercial-CompartilhaIgual 4.0 Internacional (CC BY-NC-SA 4.0)</a>: pode compartilhar e adaptar, dando os créditos, sem uso comercial e mantendo a mesma licença.</p>`,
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
  const kids = isKids();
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
      .map((a) => `<button class="btn ability" data-ab="${a.id}" ${battle.canUse(a.id) && battle.current && !$('#b-next', ui) ? '' : 'disabled'} title="${esc(a.desc)}">${a.icon} ${esc(a.name)} <small>×${battle.abilityUses[a.id]}</small></button>`)
      .join('');
    $$('[data-ab]', ui).forEach((b) =>
      b.addEventListener('click', () => {
        const res = battle.use(b.dataset.ab);
        say(res.message);
        renderChallenge(false);
        if (res.revealHint) revealHint();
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
    if (fresh && showHint && ch.hint) cur.hintUsed = false; // dica automática não desconta pontos
    const order = cur.confused ? cur.options.map((o, i) => i).sort(() => Math.random() - 0.5) : cur.options.map((o, i) => i);
    $('#b-challenge', ui).innerHTML = `
      <div class="ch-head"><span class="chip tag">${esc(TAGS[ch.tag] || ch.tag)}</span><span class="small muted">Pergunta ${battle.round} de ${battle.total}</span>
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
      ${ch.hint && !showHint ? `<button class="btn tiny ghost" id="ask-hint">Pedir dica (−${POINTS.hintPenalty} pontos${kids ? '' : ' e −5 de vida'})</button>` : ''}`;
    $$('.opt', ui).forEach((b) => b.addEventListener('click', () => onAnswer(+b.dataset.i, b)));
    $('#ask-hint', ui)?.addEventListener('click', (e) => {
      revealHint();
      e.target.remove();
      cur.hintUsed = true;
      if (!kids) {
        battle.player.hp = Math.max(1, battle.player.hp - 5);
        setBars();
      }
      say(kids ? 'Aqui está uma dica! Leia com atenção.' : 'Dica concedida. O inimigo aproveita a pausa: -5 de vida.');
    });
    if (fresh) gsap.fromTo('#b-challenge', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.35 });
  };

  const onAnswer = (i, btn) => {
    $$('.opt', ui).forEach((b) => (b.disabled = true));
    const report = battle.answer(i);
    const correctIdx = battle.current.options.findIndex((o) => o.correct);
    $(`.opt[data-i="${correctIdx}"]`, ui).classList.add('right');
    if (!report.correct) btn.classList.add('wrong');
    gm.onTurn(report, battle);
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
    const label = kids ? (report.correct ? '🎉 Acertou!' : '🤔 Quase!') : report.correct ? '✔ Correto!' : '✘ Não foi dessa vez.';
    $('#b-challenge', ui).insertAdjacentHTML(
      'beforeend',
      `<div class="explain ${report.correct ? 'ok' : 'ko'}">
        <div><b>${label}</b> ${report.points > 0 ? `<span class="chip gold">+${report.points} pontos</span>` : ''}</div>
        <div>${kids ? '<b>Explicando:</b> ' : ''}${inlineCode(report.explanation)}</div>${notes}
        <button class="btn primary" id="b-next">${battle.over ? 'Ver resultado ▸' : 'Próxima pergunta ▸'}</button>
      </div>`
    );
    $$('#ask-hint', ui).forEach((b) => b.remove());
    renderAbilities();
    $('#b-next', ui).focus({ preventScroll: true });
    $('.explain', ui).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    $('#b-next', ui).addEventListener('click', () => {
      setExpr('determined');
      if (!battle.over) {
        renderChallenge(true);
        return renderAbilities();
      }
      endBattle();
    });
  };

  const endBattle = () => {
    gm.removeEventListener('narrate', onNarr);
    const bonus = gm.onVictory(encounter, battle);
    world.defeatEnemy(encounter.id);
    const practice = gm.practiceFor(encounter);
    const title = battle.retreated
      ? `🏃 ${esc(encounter.enemy.name)} recuou!`
      : `🏆 ${esc(encounter.enemy.name)} derrotado!`;
    const sub = battle.retreated
      ? `<p>${kids ? 'As perguntas deste bug acabaram e ele fugiu! Você ganhou' : 'Todas as perguntas deste encontro foram respondidas e o inimigo recuou enfraquecido. Bônus de'} <b>+${bonus}</b> pontos.</p>`
      : `<p class="j-event">${inlineCode(encounter.lesson.event)} <span class="chip gold">+${bonus} pontos</span></p>`;
    $('.battle-panel', ui).innerHTML = `<div class="lesson"><h3>${title}</h3>${sub}
       <p><b>➜ Na prática:</b> ${inlineCode(practice)}</p>
       <div>${encounter.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div>
       <button class="btn primary" id="b-close">Voltar a explorar ▸</button></div>`;
    setExpr('happy');
    persist();
    $('#b-close', ui).addEventListener('click', () => {
      gsap.to(ui, {
        opacity: 0,
        duration: 0.35,
        onComplete: () => {
          ui.remove();
          state.inBattle = false;
          document.body.classList.remove('in-battle');
          world.releaseCamera();
          world.paused = false;
          updateHud();
          if (gm.isComplete()) world.setPortalActive(true);
          persist();
        },
      });
    });
  };

  setBars();
  if (battle.over) {
    // reaberto depois de todas as perguntas já respondidas
    endBattle();
    return;
  }
  renderChallenge(true);
  renderAbilities();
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
  persist();
  pauseWorld(true);
  const r = gm.run;
  const c = r.character;
  const pos = ranking().findIndex((x) => x.profile.id === state.profile.id) + 1;
  const m = openModal(
    `<div class="finish">
       <div class="finish-art">${portrait(c.id, 'happy')}</div>
       <div>
         <p class="kicker">Campanha concluída</p>
         <h2>${esc(r.campaign.title)}</h2>
         <p>${inlineCode(r.campaign.outro)}</p>
         <p class="big-score">⭐ ${r.score} pontos</p>
         <p class="small">Precisão: <b>${gm.accuracy()}%</b> · Batalhas: <b>${r.defeated.size}</b> · Cubos: <b>${r.loreFound.length}</b>${pos ? ` · Posição no ranking: <b>${pos}º</b>` : ''}</p>
         <label class="small">Nome no certificado<input id="cert-name" maxlength="50" value="${esc(state.profile.name)}" placeholder="Seu nome"></label>
         <div class="row">
           <button class="btn primary" id="cert">📜 Baixar certificado (PDF)</button>
           <button class="btn" id="f-learn">💡 Revisar o que aprendi</button>
           <button class="btn" id="f-rank">🏆 Ranking</button>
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
    const name = $('#cert-name', m.root).value.trim() || state.profile.name;
    e.target.disabled = true;
    e.target.textContent = 'Gerando...';
    try {
      await downloadCertificate({
        playerName: name,
        campaignTitle: r.campaign.title,
        mapName: MAPS[r.campaign.mapId].name,
        characterName: c.name,
        characterTitle: c.title,
        language: c.language,
        accuracy: gm.accuracy(),
        score: r.score,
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
  const hideWhile = (open) => {
    m.root.style.display = 'none';
    const sub = open();
    const obs = setInterval(() => {
      if (!document.body.contains(sub.root)) {
        clearInterval(obs);
        m.root.style.display = '';
        pauseWorld(true);
      }
    }, 300);
  };
  $('#f-learn', m.root).addEventListener('click', () =>
    hideWhile(() => {
      openJournal();
      return topModal();
    })
  );
  $('#f-rank', m.root).addEventListener('click', () => hideWhile(() => openRanking()));
  $('#f-maps', m.root).addEventListener('click', () => {
    m.close();
    gm.run = null;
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
  if (e.code === 'Escape') {
    const t = topModal();
    if (t?.dismissable) return t.close();
  }
  if (!gm.run || !world?.scene) return;
  if (e.code === 'KeyJ') {
    const t = topModal();
    if (t?.journal) t.close();
    else if (!t) openJournal();
  } else if (e.code === 'Escape') {
    if (!topModal() && !state.inBattle) openPause();
  }
});

// ───────────────────────── Início ─────────────────────────
// Reabre na mesma tela em que a pessoa estava (por perfil).
document.body.classList.toggle('kids', isKids());
if (state.profile && localStorage.getItem(LAST_SCREEN_KEY) === 'profile') enterProfile(state.profile.id);
else showTitle();

// Gancho de depuração (útil para testes automatizados e para quem quiser estudar o código no console)
window.__RPG__ = { gm, state, get world() { return world; } };
