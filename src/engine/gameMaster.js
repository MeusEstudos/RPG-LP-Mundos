// O Mestre do Jogo: narra, administra a campanha, adapta a dificuldade
// e registra o Diário de Bordo (eventos do RPG -> prática real).
import { Battle } from './battle.js';

const PROGRESS_KEY = 'rpg-ldp:progress';

export function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}');
  } catch {
    return {};
  }
}

function saveProgress(p) {
  localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
}

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const LINES = {
  correct: [
    'Golpe certeiro! O código compila na sua mente.',
    'Exato. É assim que se resolve no mundo real.',
    'O inimigo vacila: você entendeu o problema.',
    'Isso! Um commit limpo, direto ao ponto.',
  ],
  wrong: [
    'Não foi dessa vez. Leia a explicação: todo bug ensina algo.',
    'O inimigo contra-ataca! Respire e releia o código.',
    'Errar faz parte do debug. Vamos de novo.',
  ],
  streak: [
    'Sequência impecável! Vou aumentar o desafio: os inimigos ficarão mais fortes.',
    'Você está em fluxo. O Mestre aumenta a dificuldade.',
  ],
  struggle: [
    'Percebo dificuldade. A partir de agora, mostrarei dicas e os golpes inimigos serão mais leves.',
    'Vamos com calma: dicas ativadas e inimigos menos agressivos.',
  ],
  fall: [
    'Stack overflow! Você caiu no vazio, mas eu restauro o seu último checkpoint.',
    'Exceção não tratada: queda livre! Voltando ao último ponto seguro.',
  ],
};

export class GameMaster extends EventTarget {
  constructor() {
    super();
    this.run = null;
  }

  say(text, mood = 'neutral') {
    this.dispatchEvent(new CustomEvent('narrate', { detail: { text, mood } }));
  }

  start(campaign, character, playerName) {
    this.run = {
      campaign,
      character,
      playerName,
      hp: character.stats.hp,
      maxHp: character.stats.hp,
      defeated: new Set(),
      journal: [],
      loreFound: [],
      skills: new Set(),
      correct: 0,
      wrong: 0,
      streak: 0,
      missStreak: 0,
      difficulty: { enemyAttackMul: 1, hintsAlways: false, level: 'normal' },
      startedAt: Date.now(),
      finishedAt: null,
    };
    this.addJournal({
      type: 'start',
      event: `Você iniciou "${campaign.title}" com ${character.name}, ${character.title} (${character.language}).`,
      practice: `Escolher uma linguagem é escolher um conjunto de trade-offs: ${character.name} brilha em ${character.strengths[0].split(':')[0].toLowerCase()}, mas sofre com ${character.weaknesses[0].split(':')[0].toLowerCase()}.`,
    });
    return this.run;
  }

  addJournal(entry) {
    this.run.journal.push({ ...entry, at: Date.now() });
    this.dispatchEvent(new CustomEvent('journal', { detail: entry }));
  }

  collectLore(index) {
    const lore = this.run.campaign.lore?.[index % (this.run.campaign.lore.length || 1)];
    if (!lore || this.run.loreFound.includes(lore.title)) return null;
    this.run.loreFound.push(lore.title);
    this.addJournal({ type: 'lore', event: `Você recuperou o cubo de dados "${lore.title}".`, practice: lore.text });
    this.run.hp = Math.min(this.run.maxHp, this.run.hp + 10);
    return lore;
  }

  remaining() {
    return this.run.campaign.encounters.filter((e) => !this.run.defeated.has(e.id));
  }

  isComplete() {
    return this.remaining().length === 0;
  }

  createBattle(encounter) {
    if (this.run.hp < 30) this.run.hp = 30; // o Mestre é gentil: nunca entra em batalha quase sem vida
    return new Battle(encounter, this.run.character, this.run, this.run.difficulty);
  }

  /** Recebe o relatório de cada turno e adapta a dificuldade. */
  onTurn(report) {
    const r = this.run;
    if (report.correct) {
      r.correct++;
      r.streak++;
      r.missStreak = 0;
      this.say(pick(LINES.correct), 'happy');
      if (r.streak === 4 && r.difficulty.level !== 'hard') {
        r.difficulty.level = 'hard';
        r.difficulty.enemyAttackMul = 1.25;
        r.difficulty.hintsAlways = false;
        this.say(pick(LINES.streak), 'excited');
      }
    } else {
      r.wrong++;
      r.missStreak++;
      r.streak = 0;
      this.say(pick(LINES.wrong), 'sad');
      if (r.missStreak >= 2 && r.difficulty.level !== 'easy') {
        r.difficulty.level = 'easy';
        r.difficulty.enemyAttackMul = 0.7;
        r.difficulty.hintsAlways = true;
        this.say(pick(LINES.struggle), 'kind');
      }
    }
  }

  onVictory(encounter, battle) {
    const r = this.run;
    r.defeated.add(encounter.id);
    encounter.skills.forEach((s) => r.skills.add(s));
    r.hp = Math.min(r.maxHp, r.hp + 25);
    this.addJournal({ type: 'battle', event: encounter.lesson.event, practice: encounter.lesson.practice, skills: encounter.skills, mistakes: battle.mistakes });
    const left = this.remaining().length;
    this.say(left ? `Vitória! Restam ${left} ${left === 1 ? 'inimigo' : 'inimigos'} neste mapa.` : 'Todos os bugs foram derrotados! O Portal se abriu: encontre-o para concluir a campanha.', 'excited');
  }

  onDefeat(encounter) {
    this.run.hp = this.run.maxHp;
    this.addJournal({
      type: 'defeat',
      event: `${encounter.enemy.name} venceu esta rodada.`,
      practice: 'No mundo real, um teste que falha é informação valiosa: releia o erro, isole o problema e tente de novo.',
    });
    this.say('Segmentation fault... mas aqui ninguém perde o progresso. Recupere o fôlego e tente de novo.', 'kind');
  }

  onFall() {
    this.say(pick(LINES.fall), 'neutral');
  }

  finish() {
    const r = this.run;
    r.finishedAt = Date.now();
    r.campaign.skills?.forEach((s) => r.skills.add(s));
    this.addJournal({ type: 'finish', event: `Você concluiu "${r.campaign.title}".`, practice: r.campaign.outro });
    const progress = loadProgress();
    progress.completed = progress.completed || {};
    progress.completed[r.campaign.id] = {
      character: r.character.id,
      at: r.finishedAt,
      accuracy: this.accuracy(),
      skills: [...r.skills],
    };
    saveProgress(progress);
    this.say(r.campaign.outro, 'excited');
  }

  accuracy() {
    const total = this.run.correct + this.run.wrong;
    return total ? Math.round((this.run.correct / total) * 100) : 100;
  }
}
