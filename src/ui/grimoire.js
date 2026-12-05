// Grimório do Mestre: importar, criar, exportar e remover roteiros de campanha (localStorage).
import { allCampaigns, saveCampaign, deleteCampaign, campaignTemplate, validateCampaign, TAGS } from '../engine/campaigns.js';
import { MAPS } from '../data/maps.js';
import { openModal, esc, $, $$, toast } from './dom.js';

function download(name, text) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function listHtml() {
  return allCampaigns()
    .map(
      (c) => `
      <li class="grim-item">
        <div>
          <strong>${esc(c.title)}</strong>
          <span class="badge">${esc(MAPS[c.mapId]?.name || c.mapId)}</span>
          ${c.builtin ? '<span class="badge soft">oficial</span>' : '<span class="badge mint">personalizado</span>'}
          <div class="muted small">${c.encounters.length} ${c.encounters.length === 1 ? 'encontro' : 'encontros'} · ${esc(c.level || '')} · por ${esc(c.author || '?')}</div>
        </div>
        <div class="grim-actions">
          <button class="btn tiny" data-export="${esc(c.id)}" title="Baixar JSON">⬇ JSON</button>
          ${c.builtin ? '' : `<button class="btn tiny danger" data-delete="${esc(c.id)}" title="Remover">✕</button>`}
        </div>
      </li>`
    )
    .join('');
}

function encounterFields(i) {
  const tagOpts = Object.entries(TAGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  return `
  <fieldset class="enc-fieldset" data-enc="${i}">
    <legend>Encontro ${i + 1}</legend>
    <div class="grid2">
      <label>Nome do inimigo (bug)<input name="enemy" required placeholder="Ex.: Golem do Null Pointer"></label>
      <label>Forma
        <select name="shape"><option value="golem">Golem</option><option value="ghost">Espectro</option><option value="hydra">Hidra</option><option value="fairy">Fada</option><option value="kraken">Kraken</option></select>
      </label>
    </div>
    <label>Fala de entrada do Mestre<input name="intro" placeholder="O que o Mestre narra quando o inimigo aparece"></label>
    <div class="grid2">
      <label>Tema técnico<select name="tag">${tagOpts}</select></label>
      <label>Linguagem do código<select name="language"><option>python</option><option>javascript</option><option>typescript</option><option>rust</option><option>c</option><option>html</option><option>text</option></select></label>
    </div>
    <label>Pergunta / desafio<input name="prompt" required placeholder="Ex.: Qual linha causa o erro?"></label>
    <label>Código (opcional)<textarea name="code" rows="4" spellcheck="false" placeholder="cole aqui o trecho de código"></textarea></label>
    <div class="grid2">
      <label>✔ Alternativa correta<input name="opt0" required></label>
      <label>✘ Alternativa errada 1<input name="opt1" required></label>
      <label>✘ Alternativa errada 2<input name="opt2"></label>
      <label>✘ Alternativa errada 3<input name="opt3"></label>
    </div>
    <label>Dica<input name="hint"></label>
    <label>Explicação (mostrada depois da resposta)<textarea name="explanation" rows="2"></textarea></label>
    <label>Na prática, o que se aprende? (Diário de Bordo)<textarea name="practice" rows="2" required placeholder="Ex.: Você aprendeu a checar valores nulos antes de acessar propriedades."></textarea></label>
    <label>Competências (separadas por vírgula)<input name="skills" placeholder="Ex.: Tratamento de null, Optional chaining"></label>
  </fieldset>`;
}

export function openGrimoire() {
  const mapOpts = Object.values(MAPS).map((m) => `<option value="${m.id}">${esc(m.name)}</option>`).join('');
  const m = openModal(
    `
    <header class="modal-head">
      <h2>📖 Grimório do Mestre</h2>
      <button class="icon-btn" data-close aria-label="Fechar">✕</button>
    </header>
    <p class="muted">Educadoras, educadores e a criadora do jogo podem importar ou escrever novos <strong>Roteiros do Mestre</strong>. Eles ficam salvos neste dispositivo e funcionam offline.</p>
    <div class="tabs" role="tablist">
      <button class="tab active" data-tab="lista">Roteiros</button>
      <button class="tab" data-tab="importar">Importar JSON</button>
      <button class="tab" data-tab="criar">Criar no formulário</button>
    </div>
    <section data-panel="lista"><ul class="grim-list">${listHtml()}</ul></section>
    <section data-panel="importar" hidden>
      <p>Envie um arquivo <code>.json</code> no formato dos roteiros, ou cole o conteúdo abaixo.</p>
      <div class="row">
        <label class="btn">📂 Escolher arquivo<input type="file" accept=".json,application/json" hidden id="grim-file"></label>
        <button class="btn ghost" id="grim-template">⬇ Baixar modelo comentado</button>
      </div>
      <textarea id="grim-paste" rows="10" spellcheck="false" placeholder='{ "title": "...", "mapId": "floresta", "encounters": [ ... ] }'></textarea>
      <pre class="error" id="grim-error" hidden></pre>
      <button class="btn primary" id="grim-import">Validar e salvar roteiro</button>
      <details class="schema"><summary>Formato do roteiro</summary>
        <ul class="small">
          <li><code>title</code>, <code>mapId</code> (<code>floresta</code> | <code>arquipelago</code> | <code>cidadela</code>), <code>intro</code> (lista de falas), <code>outro</code>, <code>lore</code> (cubos de dados).</li>
          <li><code>encounters[]</code>: <code>enemy</code> {name, hp, attack, color, shape}, <code>intro</code>, <code>challenges[]</code>, <code>lesson</code> {event, practice}, <code>skills[]</code>.</li>
          <li><code>challenges[]</code>: <code>tag</code> (${Object.keys(TAGS).join(', ')}), <code>prompt</code>, <code>language</code>, <code>code</code>, <code>options[]</code>, <code>answer</code> (índice da correta, a partir de 0), <code>hint</code>, <code>explanation</code>.</li>
          <li>Perfil infantil (até 15 anos): use <code>kidsChallenges[]</code> no encontro (mesmo formato de <code>challenges</code>) e <code>lesson.kidsPractice</code>. Sem eles, as crianças recebem as perguntas de <code>challenges</code>.</li>
          <li>Cada pergunta é feita uma só vez por partida. Recomenda-se 3 perguntas por encontro.</li>
          <li>As tags ativam forças e fraquezas dos personagens (ex.: <code>memory</code> favorece Valkyrie Ferrum, <code>async</code> favorece Kaito, <code>types</code> pune Pyra sem Type Hints).</li>
        </ul>
      </details>
    </section>
    <section data-panel="criar" hidden>
      <form id="grim-form" class="grim-form">
        <div class="grid2">
          <label>Título do roteiro<input name="title" required placeholder="Ex.: A Biblioteca dos Nulos"></label>
          <label>Mapa<select name="mapId">${mapOpts}</select></label>
          <label>Nível<input name="level" placeholder="Ex.: Iniciante"></label>
          <label>Autoria<input name="author" placeholder="Seu nome"></label>
        </div>
        <label>Descrição<textarea name="description" rows="2"></textarea></label>
        <label>Falas de abertura do Mestre (uma por linha)<textarea name="intro" rows="3"></textarea></label>
        <label>Fala de encerramento<input name="outro"></label>
        <p class="small muted">Os roteiros criados aqui aparecem para todos os perfis. Escreva as perguntas numa linguagem que a faixa etária do seu público entenda. Para ter versões separadas para crianças, exporte o JSON e acrescente <code>kidsChallenges</code>.</p>
        <div id="enc-list">${encounterFields(0)}</div>
        <div class="row">
          <button type="button" class="btn ghost" id="add-enc">＋ Adicionar encontro</button>
          <button type="submit" class="btn primary">Salvar roteiro</button>
        </div>
        <pre class="error" id="form-error" hidden></pre>
      </form>
    </section>`,
    { wide: true }
  );
  const root = m.root;

  const refresh = () => {
    $('.grim-list', root).innerHTML = listHtml();
    bindList();
  };
  const bindList = () => {
    $$('[data-export]', root).forEach((b) =>
      b.addEventListener('click', () => {
        const c = allCampaigns().find((x) => x.id === b.dataset.export);
        const { builtin, ...clean } = c;
        download(`${c.id}.json`, JSON.stringify(clean, null, 2));
      })
    );
    $$('[data-delete]', root).forEach((b) =>
      b.addEventListener('click', () => {
        if (b.dataset.confirm) {
          deleteCampaign(b.dataset.delete);
          toast('Roteiro removido.');
          refresh();
        } else {
          b.dataset.confirm = '1';
          b.textContent = 'Remover?';
        }
      })
    );
  };
  bindList();

  $$('.tab', root).forEach((t) =>
    t.addEventListener('click', () => {
      $$('.tab', root).forEach((x) => x.classList.toggle('active', x === t));
      $$('[data-panel]', root).forEach((p) => (p.hidden = p.dataset.panel !== t.dataset.tab));
      if (t.dataset.tab === 'lista') refresh();
    })
  );

  const showErr = (id, msg) => {
    const e = $(id, root);
    e.hidden = !msg;
    e.textContent = msg || '';
  };
  const importText = (text) => {
    try {
      const c = saveCampaign(JSON.parse(text));
      showErr('#grim-error', '');
      toast(`Roteiro "${esc(c.title)}" salvo no Grimório!`);
      $('[data-tab="lista"]', root).click();
    } catch (e) {
      showErr('#grim-error', e instanceof SyntaxError ? `JSON inválido: ${e.message}` : e.message);
    }
  };
  $('#grim-file', root).addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (f) {
      const text = await f.text();
      $('#grim-paste', root).value = text;
      importText(text);
    }
  });
  $('#grim-import', root).addEventListener('click', () => importText($('#grim-paste', root).value));
  $('#grim-template', root).addEventListener('click', () => download('modelo-roteiro.json', JSON.stringify(campaignTemplate(), null, 2)));

  let encCount = 1;
  $('#add-enc', root).addEventListener('click', () => {
    $('#enc-list', root).insertAdjacentHTML('beforeend', encounterFields(encCount++));
  });
  $('#grim-form', root).addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const v = (n, scope = f) => scope.querySelector(`[name="${n}"]`)?.value.trim() || '';
    const encounters = $$('.enc-fieldset', f).map((fs, i) => {
      const options = [0, 1, 2, 3].map((k) => v(`opt${k}`, fs)).filter(Boolean);
      return {
        id: `encontro-${i + 1}`,
        enemy: { name: v('enemy', fs), shape: v('shape', fs), hp: 100, attack: 20, color: ['#e0525b', '#9b6bff', '#3fbf7f', '#ff8fd1', '#3fb8ff'][i % 5] },
        intro: v('intro', fs),
        challenges: [{ tag: v('tag', fs), language: v('language', fs), prompt: v('prompt', fs), code: fs.querySelector('[name="code"]').value, options, answer: 0, hint: v('hint', fs), explanation: v('explanation', fs) }],
        lesson: { event: `Você derrotou ${v('enemy', fs)}.`, practice: v('practice', fs) },
        skills: v('skills', fs).split(',').map((s) => s.trim()).filter(Boolean),
      };
    });
    const raw = {
      title: v('title'),
      mapId: v('mapId'),
      level: v('level'),
      author: v('author'),
      description: v('description'),
      intro: v('intro').split('\n').map((s) => s.trim()).filter(Boolean),
      outro: v('outro'),
      encounters,
    };
    try {
      validateCampaign(raw);
      const c = saveCampaign(raw);
      showErr('#form-error', '');
      toast(`Roteiro "${esc(c.title)}" criado!`);
      f.reset();
      $('[data-tab="lista"]', root).click();
    } catch (err) {
      showErr('#form-error', err.message);
    }
  });
  return m;
}
