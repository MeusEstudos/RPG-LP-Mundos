// Motor de batalha por turnos. Lógica pura (sem DOM), aplicando as forças e fraquezas
// técnicas de cada personagem-linguagem.
//
// Cada pergunta é feita uma única vez por partida: a batalha recebe só as perguntas
// ainda não respondidas. Se elas acabarem antes do inimigo cair, ele recua enfraquecido.
import { TAGS } from './campaigns.js';

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Battle {
  /**
   * @param {object} encounter  encontro do roteiro
   * @param {object} character  personagem (src/data/characters.js)
   * @param {object} state      { hp, maxHp } do jogador (objeto da partida, alterado no lugar)
   * @param {object} opts       { questions: [{ key, challenge }], enemyHp, difficulty }
   */
  constructor(encounter, character, state, opts = {}) {
    this.encounter = encounter;
    this.character = character;
    this.player = state;
    this.difficulty = { enemyAttackMul: 1, hintsAlways: false, ...(opts.difficulty || {}) };
    this.enemyMaxHp = encounter.enemy.hp;
    this.enemyHp = Math.min(this.enemyMaxHp, opts.enemyHp ?? this.enemyMaxHp);
    this.queue = shuffle(opts.questions || []);
    this.total = this.queue.length;
    this.round = 0;
    this.hits = 0;
    this.mistakes = 0;
    this.abilityUses = Object.fromEntries(character.abilities.map((a) => [a.id, a.uses]));
    this.flags = { shield: false, typescript: false, doubleNext: false, unsafe: false, typeHints: false };
    this.current = null;
    this.over = false;
    this.won = false;
    this.retreated = false;
    if (this.queue.length === 0) this.finishRetreat();
  }

  remaining() {
    return this.queue.length;
  }

  finishRetreat() {
    this.over = true;
    this.won = true;
    this.retreated = true;
  }

  /** Prepara o próximo desafio, embaralhando as alternativas. */
  next() {
    const { key, challenge: ch } = this.queue.shift();
    const opts = ch.options.map((text, i) => ({ text, correct: i === ch.answer, removed: false }));
    this.current = { key, challenge: ch, options: shuffle(opts), confused: false, hintUsed: false };
    // Fraqueza do Kaito: confusão por coerção de tipos sem a Armadura TypeScript
    if (this.character.passives.confusionOnTypes && ch.tag === 'types' && !this.flags.typescript) {
      this.current.confused = true;
    }
    this.round++;
    return this.current;
  }

  canUse(id) {
    return !this.over && (this.abilityUses[id] ?? 0) > 0;
  }

  /** Usa uma habilidade ativa. Devolve { message, revealHint?, removed? }. */
  use(id) {
    if (!this.canUse(id)) return { message: 'Habilidade indisponível.' };
    this.abilityUses[id]--;
    const cur = this.current;
    switch (id) {
      case 'pip': {
        const wrong = cur.options.filter((o) => !o.correct && !o.removed);
        shuffle(wrong).slice(0, Math.min(2, Math.max(1, wrong.length - 1))).forEach((o) => (o.removed = true));
        return { message: '📦 pip install concluído! Alternativas erradas foram descartadas.', removed: true };
      }
      case 'typehints':
        this.flags.shield = true;
        this.flags.typeHints = true;
        return { message: '🛡️ Type Hints anotados: o próximo dano será bloqueado e o Runtime TypeError foi neutralizado.' };
      case 'typescript':
        this.flags.typescript = true;
        cur.confused = false;
        return { message: '🔷 Armadura TypeScript (strict: true)! A confusão de tipos acabou nesta batalha.', revealHint: true };
      case 'promiseall':
        this.flags.doubleNext = true;
        return { message: '⚡ Promise.all preparado: o próximo acerto atinge duas vezes!' };
      case 'borrow':
        this.flags.shield = true;
        return { message: '🔒 Borrow Checker ativo: o próximo dano será barrado em tempo de compilação.' };
      case 'unsafe':
        this.flags.unsafe = true;
        return { message: '☢️ Bloco unsafe aberto: o próximo acerto causa dano dobrado... e um erro também.' };
      default:
        return { message: '' };
    }
  }

  /** Resolve uma resposta. Devolve um relatório do turno. */
  answer(optionIndex) {
    const cur = this.current;
    const opt = cur.options[optionIndex];
    const ch = cur.challenge;
    const p = this.character.passives;
    const report = { key: cur.key, correct: !!opt?.correct, damage: 0, taken: 0, notes: [], explanation: ch.explanation, hintUsed: cur.hintUsed, potion: false };

    if (report.correct) {
      let dmg = this.character.stats.attack;
      const tagMul = p.tagMultipliers?.[ch.tag] ?? 1;
      if (tagMul !== 1) {
        dmg *= tagMul;
        const label = TAGS[ch.tag] || ch.tag;
        report.notes.push(tagMul > 1 ? `Força de ${this.character.language} em ${label}: x${tagMul}` : `Fraqueza em ${label}: x${tagMul}`);
      }
      if (this.hits === 0 && p.firstHitCrit) {
        dmg *= p.firstHitCrit;
        report.notes.push('Prototipagem relâmpago: crítico!');
      }
      if (this.hits === 0 && p.compileFirstHit) {
        dmg *= p.compileFirstHit;
        report.notes.push('Compilando... (o primeiro golpe é preparação)');
      }
      if (this.flags.doubleNext) {
        dmg *= 2;
        this.flags.doubleNext = false;
        report.notes.push('Promise.all: golpe duplo!');
      }
      if (this.flags.unsafe) {
        dmg *= 2;
        this.flags.unsafe = false;
        report.notes.push('unsafe: dano dobrado!');
      }
      report.damage = Math.round(dmg);
      this.enemyHp = Math.max(0, this.enemyHp - report.damage);
      this.hits++;
    } else {
      let taken = this.encounter.enemy.attack * this.difficulty.enemyAttackMul;
      const takenMul = p.damageTakenMultipliers?.[ch.tag] ?? 1;
      if (takenMul !== 1) {
        taken *= takenMul;
        report.notes.push(`Resistência em ${TAGS[ch.tag] || ch.tag}: x${takenMul}`);
      }
      if (ch.tag === 'types' && p.typeErrorPenalty && !this.flags.typeHints && !this.flags.typescript) {
        taken += p.typeErrorPenalty;
        report.notes.push(`Runtime TypeError! +${p.typeErrorPenalty}`);
      }
      if (p.rigidPenalty) {
        taken += p.rigidPenalty;
        report.notes.push(`Inflexível com código improvisado: +${p.rigidPenalty}`);
      }
      if (this.flags.unsafe) {
        taken *= 2;
        this.flags.unsafe = false;
        report.notes.push('unsafe saiu pela culatra: dano dobrado!');
      }
      if (this.flags.shield) {
        taken = 0;
        this.flags.shield = false;
        report.notes.push('Escudo absorveu o golpe!');
      }
      report.taken = Math.round(taken);
      this.player.hp = Math.max(0, this.player.hp - report.taken);
      this.mistakes++;
      // Ninguém perde a partida: com a energia zerada, o Mestre entrega uma poção.
      if (this.player.hp <= 0) {
        this.player.hp = Math.round(this.player.maxHp / 2);
        report.potion = true;
        report.notes.push('Energia zerada: o Mestre entregou uma poção de debug (+50%)');
      }
    }

    if (this.enemyHp <= 0) {
      this.over = true;
      this.won = true;
    } else if (this.queue.length === 0) {
      this.finishRetreat();
    }
    return report;
  }
}
