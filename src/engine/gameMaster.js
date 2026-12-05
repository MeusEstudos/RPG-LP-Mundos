// O Mestre do Jogo: narra, administra a campanha, adapta a dificuldade, conta pontos
// e registra o Diário de Bordo (eventos do RPG -> prática real).
// A partida inteira pode ser serializada para retomar exatamente de onde parou.
import { Battle } from './battle.js';
import { addHistory } from './profiles.js';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export const POINTS = {
  correct: 100,
  streakBonus: 20, // por acerto seguido, até +100
  hintPenalty: 25,
  cube: 30,
  defeat: 150,
  retreat: 60,
  finish: 300,
  potion: -50,
};

const LINES = {
  teen: {
    correct: ['Golpe certeiro! O código compila na sua mente.', 'Exato. É assim que se resolve no mundo real.', 'O inimigo vacila: você entendeu o problema.', 'Isso! Um commit limpo, direto ao ponto.'],
    wrong: ['Não foi dessa vez. Leia a explicação: todo bug ensina algo.', 'O inimigo contra-ataca! Respire e releia o código.', 'Errar faz parte do debug. Vamos para o próximo desafio.'],
    streak: ['Sequência impecável! Vou aumentar o desafio: os inimigos ficarão mais fortes.', 'Você está em fluxo. O Mestre aumenta a dificuldade.'],
    struggle: ['Percebo dificuldade. A partir de agora, mostrarei dicas e os golpes inimigos serão mais leves.', 'Vamos com calma: dicas ativadas e inimigos menos agressivos.'],
    fall: ['Stack overflow! Você caiu no vazio, mas eu restauro o seu último checkpoint.', 'Exceção não tratada: queda livre! Voltando ao último ponto seguro.'],
  },
  kids: {
    correct: ['Isso aí! Você mandou muito bem!', 'Acertou! Você está pensando como uma pessoa programadora.', 'Uau, que resposta caprichada!', 'Perfeito! O bug ficou tontinho.'],
    wrong: ['Quase! Leia a explicação com calma: errar é parte de aprender.', 'Tudo bem errar! Toda programadora e todo programador erra bastante. Veja a explicação.', 'Não foi dessa vez, mas agora você já sabe mais. Bora para o próximo!'],
    streak: ['Que sequência incrível! Os bugs vão ficar um pouco mais espertos agora.', 'Você está voando! Vou deixar o desafio mais emocionante.'],
    struggle: ['Vou te ajudar: a partir de agora as dicas aparecem sozinhas e os bugs batem mais fraquinho.', 'Vamos juntos! Liguei as dicas automáticas para você.'],
    fall: ['Opa, você caiu! Sem problemas: voltei você para o último lugar seguro.', 'Ops! Queda no vazio. Te levei de volta para a ilha segura.'],
  },
};

export class GameMaster extends EventTarget {
  constructor() {
    super();
    this.run = null;
  }

  get kids() {
    return this.run?.ageGroup === 'kids';
  }

  lines(kind) {
    return LINES[this.kids ? 'kids' : 'teen'][kind];
  }

  say(text, mood = 'neutral') {
    this.dispatchEvent(new CustomEvent('narrate', { detail: { text, mood } }));
  }

  start(campaign, character, profile) {
    const kids = profile?.ageGroup === 'kids';
    this.run = {
      campaign,
      character,
      profileId: profile?.id ?? null,
      playerName: profile?.name ?? '',
      ageGroup: kids ? 'kids' : 'teen',
      hp: character.stats.hp,
      maxHp: character.stats.hp,
      defeated: new Set(),
      asked: new Set(),
      enemyHp: {},
      journal: [],
      loreFound: [],
      skills: new Set(),
      score: 0,
      correct: 0,
      wrong: 0,
      streak: 0,
      missStreak: 0,
      // crianças começam com dicas visíveis e inimigos mais leves
      difficulty: kids ? { enemyAttackMul: 0.7, hintsAlways: true, level: 'easy' } : { enemyAttackMul: 1, hintsAlways: false, level: 'normal' },
      startedAt: Date.now(),
      finishedAt: null,
      recorded: false,
    };
    const s0 = character.strengths[0].split(':')[0].toLowerCase();
    const w0 = character.weaknesses[0].split(':')[0].toLowerCase();
    this.addJournal({
      type: 'start',
      event: `Você iniciou "${campaign.title}" com ${character.name}, ${character.title} (${character.language}).`,
      practice: kids
        ? `${character.kids?.blurb || ''} Cada linguagem tem coisas em que é ótima e coisas em que tem dificuldade, e isso é normal!`
        : `Escolher uma linguagem é escolher um conjunto de trade-offs: ${character.name} brilha em ${s0}, mas sofre com ${w0}.`,
    });
    return this.run;
  }

  // ───────── Salvar / retomar ─────────
  serialize() {
    const r = this.run;
    if (!r) return null;
    return {
      ...r,
      campaign: undefined,
      character: undefined,
      campaignId: r.campaign.id,
      characterId: r.character.id,
      defeated: [...r.defeated],
      asked: [...r.asked],
      skills: [...r.skills],
    };
  }

  restore(data, campaign, character) {
    this.run = {
      ...data,
      campaign,
      character,
      defeated: new Set(data.defeated || []),
      asked: new Set(data.asked || []),
      skills: new Set(data.skills || []),
      enemyHp: data.enemyHp || {},
    };
    return this.run;
  }

  addJournal(entry) {
    this.run.journal.push({ ...entry, at: Date.now() });
    this.dispatchEvent(new CustomEvent('journal', { detail: entry }));
    this.changed();
  }

  changed() {
    this.dispatchEvent(new CustomEvent('change'));
  }

  addScore(n) {
    this.run.score = Math.max(0, this.run.score + n);
  }

  collectLore(index) {
    const lore = this.run.campaign.lore?.[index % (this.run.campaign.lore.length || 1)];
    if (!lore || this.run.loreFound.includes(lore.title)) return null;
    this.run.loreFound.push(lore.title);
    this.addScore(POINTS.cube);
    this.run.hp = Math.min(this.run.maxHp, this.run.hp + 10);
    this.addJournal({ type: 'lore', event: `Você recuperou o cubo de dados "${lore.title}".`, practice: lore.text });
    return lore;
  }

  remaining() {
    return this.run.campaign.encounters.filter((e) => !this.run.defeated.has(e.id));
  }

  isComplete() {
    return this.remaining().length === 0;
  }

  /** Perguntas do encontro para o perfil atual (infantil usa kidsChallenges quando existir). */
  questionsFor(encounter) {
    const list = this.kids && encounter.kidsChallenges?.length ? encounter.kidsChallenges : encounter.challenges;
    const prefix = this.kids && encounter.kidsChallenges?.length ? 'k' : 'a';
    return list.map((challenge, i) => ({ key: `${encounter.id}:${prefix}${i}`, challenge })).filter((q) => !this.run.asked.has(q.key));
  }

  createBattle(encounter) {
    if (this.run.hp < 30) this.run.hp = 30; // o Mestre nunca deixa entrar em batalha quase sem energia
    return new Battle(encounter, this.run.character, this.run, {
      questions: this.questionsFor(encounter),
      enemyHp: this.run.enemyHp[encounter.id],
      difficulty: this.run.difficulty,
    });
  }

  /** Recebe o relatório de cada turno: pontos, pergunta respondida e dificuldade adaptativa. */
  onTurn(report, battle) {
    const r = this.run;
    r.asked.add(report.key);
    r.enemyHp[battle.encounter.id] = battle.enemyHp;
    let gained = 0;
    if (report.correct) {
      r.correct++;
      r.streak++;
      r.missStreak = 0;
      gained = POINTS.correct + Math.min(100, POINTS.streakBonus * (r.streak - 1)) - (report.hintUsed ? POINTS.hintPenalty : 0);
      this.say(pick(this.lines('correct')), 'happy');
      if (r.streak === 4 && r.difficulty.level !== 'hard') {
        r.difficulty.level = 'hard';
        r.difficulty.enemyAttackMul = this.kids ? 0.9 : 1.25;
        r.difficulty.hintsAlways = false;
        this.say(pick(this.lines('streak')), 'excited');
      }
    } else {
      r.wrong++;
      r.missStreak++;
      r.streak = 0;
      this.say(pick(this.lines('wrong')), 'sad');
      if (r.missStreak >= 2 && r.difficulty.level !== 'easy') {
        r.difficulty.level = 'easy';
        r.difficulty.enemyAttackMul = 0.7;
        r.difficulty.hintsAlways = true;
        this.say(pick(this.lines('struggle')), 'kind');
      }
    }
    if (report.potion) gained += POINTS.potion;
    this.addScore(gained);
    report.points = gained;
    this.changed();
    return gained;
  }

  practiceFor(encounter) {
    return (this.kids && encounter.lesson.kidsPractice) || encounter.lesson.practice;
  }

  onVictory(encounter, battle) {
    const r = this.run;
    r.defeated.add(encounter.id);
    delete r.enemyHp[encounter.id];
    encounter.skills.forEach((s) => r.skills.add(s));
    r.hp = Math.min(r.maxHp, r.hp + 25);
    const bonus = battle.retreated ? POINTS.retreat : POINTS.defeat;
    this.addScore(bonus);
    const event = battle.retreated
      ? `${encounter.enemy.name} recuou depois de responder a todas as perguntas.`
      : encounter.lesson.event;
    this.addJournal({ type: 'battle', event, practice: this.practiceFor(encounter), skills: encounter.skills, mistakes: battle.mistakes });
    const left = this.remaining().length;
    this.say(
      left
        ? `${battle.retreated ? 'O inimigo fugiu!' : 'Vitória!'} +${bonus} pontos. Restam ${left} ${left === 1 ? 'inimigo' : 'inimigos'} neste mapa.`
        : 'Todos os bugs foram derrotados! O Portal se abriu: encontre-o para concluir a campanha.',
      'excited'
    );
    return bonus;
  }

  onFall() {
    this.say(pick(this.lines('fall')), 'neutral');
  }

  finish() {
    const r = this.run;
    r.finishedAt = Date.now();
    r.campaign.skills?.forEach((s) => r.skills.add(s));
    this.addScore(POINTS.finish + this.accuracy() * 2);
    this.addJournal({ type: 'finish', event: `Você concluiu "${r.campaign.title}".`, practice: r.campaign.outro });
    this.record(true);
    this.say(r.campaign.outro, 'excited');
  }

  /** Registra a partida no histórico do perfil (uma vez por partida). */
  record(completed) {
    const r = this.run;
    if (!r || r.recorded || !r.profileId) return;
    if (!completed && r.correct + r.wrong === 0 && r.loreFound.length === 0) return; // nada jogado
    r.recorded = true;
    addHistory({
      profileId: r.profileId,
      playerName: r.playerName,
      ageGroup: r.ageGroup,
      campaignId: r.campaign.id,
      campaignTitle: r.campaign.title,
      mapId: r.campaign.mapId,
      characterId: r.character.id,
      characterName: r.character.name,
      score: r.score,
      accuracy: this.accuracy(),
      correct: r.correct,
      wrong: r.wrong,
      defeated: r.defeated.size,
      totalEncounters: r.campaign.encounters.length,
      completed,
      startedAt: r.startedAt,
      endedAt: Date.now(),
    });
  }

  accuracy() {
    const total = this.run.correct + this.run.wrong;
    return total ? Math.round((this.run.correct / total) * 100) : 100;
  }
}
