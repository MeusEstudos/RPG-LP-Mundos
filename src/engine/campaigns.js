// Repositório de roteiros ("Roteiros do Mestre"): embutidos + personalizados (localStorage).
import floresta from '../data/campaigns/floresta-da-sintaxe.json';
import arquipelago from '../data/campaigns/arquipelago-assincrono.json';
import cidadela from '../data/campaigns/cidadela-do-kernel.json';

const STORAGE_KEY = 'rpg-ldp:custom-campaigns';
export const BUILTIN = [floresta, arquipelago, cidadela].map((c) => ({ ...c, builtin: true }));
export const MAP_IDS = ['floresta', 'arquipelago', 'cidadela'];

export function loadCustom() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveCustom(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function allCampaigns() {
  return [...BUILTIN, ...loadCustom()];
}

export function getCampaign(id) {
  return allCampaigns().find((c) => c.id === id);
}

export function campaignsForMap(mapId) {
  return allCampaigns().filter((c) => c.mapId === mapId);
}

const slug = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48) || 'roteiro';

const validChallenge = (c) => c && c.prompt && Array.isArray(c.options) && c.options.length >= 2 && Number.isInteger(c.answer) && c.answer >= 0 && c.answer < c.options.length;

const normChallenge = (c) => ({
  tag: c.tag || 'logic',
  prompt: String(c.prompt),
  language: c.language || 'text',
  code: c.code || '',
  options: c.options.map(String),
  answer: c.answer,
  hint: c.hint || '',
  explanation: c.explanation || '',
});

/**
 * Valida e normaliza um roteiro. Lança Error com mensagem em português se for inválido.
 */
export function validateCampaign(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('O arquivo não contém um objeto JSON.');
  const errs = [];
  if (!raw.title) errs.push('Falta "title" (título do roteiro).');
  if (!MAP_IDS.includes(raw.mapId)) errs.push(`"mapId" deve ser um destes: ${MAP_IDS.join(', ')}.`);
  if (!Array.isArray(raw.encounters) || raw.encounters.length === 0) errs.push('"encounters" precisa ter ao menos um encontro.');
  (raw.encounters || []).forEach((e, i) => {
    const n = i + 1;
    if (!e.enemy?.name) errs.push(`Encontro ${n}: falta "enemy.name".`);
    if (!Array.isArray(e.challenges) || e.challenges.length === 0) errs.push(`Encontro ${n}: precisa de ao menos um desafio.`);
    (e.challenges || []).forEach((c, j) => {
      const tag = `Encontro ${n}, desafio ${j + 1}`;
      if (!c.prompt) errs.push(`${tag}: falta "prompt".`);
      if (!Array.isArray(c.options) || c.options.length < 2) errs.push(`${tag}: "options" precisa de 2 ou mais alternativas.`);
      if (!Number.isInteger(c.answer) || c.answer < 0 || c.answer >= (c.options?.length ?? 0))
        errs.push(`${tag}: "answer" deve ser o índice (a partir de 0) da alternativa correta.`);
    });
  });
  if (errs.length) throw new Error(errs.join('\n'));

  return {
    id: raw.id ? slug(raw.id) : slug(raw.title),
    title: String(raw.title),
    mapId: raw.mapId,
    level: raw.level || 'Personalizado',
    author: raw.author || 'Educador(a)',
    version: raw.version || 1,
    description: raw.description || '',
    intro: Array.isArray(raw.intro) ? raw.intro.map(String) : raw.intro ? [String(raw.intro)] : [],
    outro: raw.outro || 'Roteiro concluído. Muito bem!',
    lore: Array.isArray(raw.lore) ? raw.lore.filter((l) => l && l.title && l.text) : [],
    skills: Array.isArray(raw.skills) ? raw.skills.map(String) : [],
    encounters: raw.encounters.map((e, i) => ({
      id: e.id ? slug(e.id) : `encontro-${i + 1}`,
      enemy: {
        name: String(e.enemy.name),
        hp: Number(e.enemy.hp) || 100,
        attack: Number(e.enemy.attack) || 20,
        color: /^#[0-9a-f]{6}$/i.test(e.enemy.color || '') ? e.enemy.color : '#e0525b',
        shape: ['golem', 'ghost', 'hydra', 'fairy', 'kraken'].includes(e.enemy.shape) ? e.enemy.shape : 'golem',
      },
      intro: e.intro || `${e.enemy.name} bloqueia o caminho!`,
      challenges: e.challenges.map(normChallenge),
      ...(Array.isArray(e.kidsChallenges) && e.kidsChallenges.length ? { kidsChallenges: e.kidsChallenges.filter(validChallenge).map(normChallenge) } : {}),
      lesson: {
        event: e.lesson?.event || `Você derrotou ${e.enemy.name}.`,
        practice: e.lesson?.practice || '',
        ...(e.lesson?.kidsPractice ? { kidsPractice: String(e.lesson.kidsPractice) } : {}),
      },
      skills: Array.isArray(e.skills) ? e.skills.map(String) : [],
    })),
  };
}

export function saveCampaign(raw) {
  const c = validateCampaign(raw);
  if (BUILTIN.some((b) => b.id === c.id)) c.id = `${c.id}-custom`;
  const list = loadCustom().filter((x) => x.id !== c.id);
  list.push(c);
  saveCustom(list);
  return c;
}

export function deleteCampaign(id) {
  saveCustom(loadCustom().filter((c) => c.id !== id));
}

export function campaignTemplate() {
  return {
    id: 'meu-roteiro',
    title: 'Meu Roteiro',
    mapId: 'floresta',
    level: 'Iniciante',
    author: 'Seu nome',
    description: 'Descrição curta do roteiro.',
    intro: ['Fala de abertura do Mestre.', 'Segunda fala.'],
    outro: 'Fala de encerramento.',
    lore: [{ title: 'Conceito', text: 'Texto revelado ao tocar em um cubo luminoso.' }],
    skills: ['Competência geral 1'],
    encounters: [
      {
        id: 'primeiro-bug',
        enemy: { name: 'Bug de Exemplo', hp: 100, attack: 20, color: '#e0525b', shape: 'golem' },
        intro: 'Um bug aparece!',
        challenges: [
          {
            tag: 'logic',
            prompt: 'Qual é o resultado de 2 + 2 * 3?',
            language: 'python',
            code: 'print(2 + 2 * 3)',
            options: ['8', '12', '10', '7'],
            answer: 0,
            hint: 'Multiplicação antes da soma.',
            explanation: 'A precedência faz 2 * 3 = 6 primeiro, depois 2 + 6 = 8.',
          },
        ],
        lesson: { event: 'Você derrotou o Bug de Exemplo.', practice: 'Você aprendeu precedência de operadores.' },
        skills: ['Precedência de operadores'],
      },
    ],
  };
}

export const TAGS = {
  logic: 'Lógica',
  readability: 'Legibilidade',
  types: 'Tipagem',
  performance: 'Performance',
  data: 'Dados / IA',
  async: 'Assíncrono',
  web: 'Web / HTTP',
  dom: 'DOM',
  memory: 'Memória',
  concurrency: 'Concorrência',
};
