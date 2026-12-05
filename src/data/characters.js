// Personagens-linguagem. Forças e fraquezas espelham características técnicas reais.
// Os modificadores são lidos pelo motor de batalha (src/engine/battle.js).

export const CHARACTERS = {
  pyra: {
    id: 'pyra',
    name: 'Pyra',
    title: 'a Alquimista Versátil',
    language: 'Python',
    color: '#ffd36b',
    accent: '#3f7fd8',
    personality: 'Ágil, minimalista, pragmática e colaborativa. Acredita que "legível conta" e que existe um jeito óbvio de fazer as coisas.',
    strengths: [
      'Prototipagem relâmpago: o primeiro acerto de cada batalha causa dano crítico (x1,5).',
      'Vasta biblioteca de invocações: "pip install" elimina duas alternativas erradas.',
      'Sintaxe limpa: recebe 20% menos dano em desafios de lógica e legibilidade.',
    ],
    weaknesses: [
      'Execução lenta: desafios de performance pesada causam só 60% do dano.',
      'Runtime TypeError: em desafios de tipagem, um erro custa +10 de HP se o escudo de Type Hints não estiver ativo.',
    ],
    stats: { hp: 100, attack: 52, speed: 1.1, jump: 1.0 },
    passives: {
      firstHitCrit: 1.5,
      tagMultipliers: { performance: 0.6, data: 1.3, logic: 1.1 },
      damageTakenMultipliers: { logic: 0.8, readability: 0.8 },
      typeErrorPenalty: 10,
    },
    abilities: [
      { id: 'pip', name: 'pip install solução', icon: '📦', uses: 1, desc: 'Importa uma biblioteca pronta: remove duas alternativas erradas.' },
      { id: 'typehints', name: 'Escudo de Type Hints', icon: '🛡️', uses: 1, desc: 'Anota os tipos: bloqueia o próximo dano e anula o Runtime TypeError.' },
    ],
  },
  kaito: {
    id: 'kaito',
    name: 'Kaito',
    title: 'o Tecelão Assíncrono',
    language: 'JavaScript / TypeScript',
    color: '#f7df1e',
    accent: '#3178c6',
    personality: 'Hiperativo, onipresente e adaptável: está no navegador, no servidor, no celular e até na geladeira inteligente.',
    strengths: [
      'Event Loop: dano x1,5 em desafios assíncronos, de web e de DOM.',
      'Promise.all: o próximo acerto atinge duas vezes.',
      'Interação imediata: salta mais alto pelo mundo 3D.',
    ],
    weaknesses: [
      'Coerção de tipos: sem a Armadura TypeScript, desafios de tipagem embaralham as alternativas (confusão) e erros custam +10 de HP.',
      'node_modules pesado: move-se 15% mais devagar pelos mapas.',
    ],
    stats: { hp: 100, attack: 50, speed: 0.85, jump: 1.25 },
    passives: {
      tagMultipliers: { async: 1.5, web: 1.5, dom: 1.5, types: 0.8 },
      confusionOnTypes: true,
      typeErrorPenalty: 10,
    },
    abilities: [
      { id: 'typescript', name: 'Armadura TypeScript', icon: '🔷', uses: 1, desc: 'Ativa o modo strict: fim da confusão de tipos nesta batalha e revela uma dica.' },
      { id: 'promiseall', name: 'Promise.all', icon: '⚡', uses: 1, desc: 'Dispara em paralelo: o próximo acerto causa dano duplo.' },
    ],
  },
  ferrum: {
    id: 'ferrum',
    name: 'Valkyrie Ferrum',
    title: 'a Guardiã da Memória',
    language: 'Rust',
    color: '#f74c00',
    accent: '#b7410e',
    personality: 'Rígida, disciplinada e protetora. Obcecada por segurança e desempenho: não deixa nenhuma referência sem dono.',
    strengths: [
      'Borrow Checker: imune a vazamentos (metade do dano em desafios de memória e concorrência).',
      'Velocidade próxima ao hardware: dano x1,6 em memória, concorrência e performance.',
      'Zero-cost abstractions: ataque base mais alto depois de compilada.',
    ],
    weaknesses: [
      'Curva de aprendizado íngreme: o primeiro acerto de cada batalha é gasto compilando (só 40% do dano).',
      'Inflexível com código improvisado: cada erro custa +5 de HP.',
      'Armadura pesada: move-se um pouco mais devagar.',
    ],
    stats: { hp: 110, attack: 62, speed: 0.9, jump: 0.95 },
    passives: {
      compileFirstHit: 0.4,
      tagMultipliers: { memory: 1.6, concurrency: 1.6, performance: 1.6 },
      damageTakenMultipliers: { memory: 0.5, concurrency: 0.5 },
      rigidPenalty: 5,
    },
    abilities: [
      { id: 'borrow', name: 'Borrow Checker', icon: '🔒', uses: 1, desc: 'Verifica a posse em tempo de compilação: bloqueia o próximo dano recebido.' },
      { id: 'unsafe', name: 'unsafe { }', icon: '☢️', uses: 1, desc: 'Abre mão das garantias: próximo acerto x2, mas um erro dói em dobro.' },
    ],
  },
};

export const CHARACTER_LIST = Object.values(CHARACTERS);
