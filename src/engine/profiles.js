// Perfis de jogadores (vários no mesmo aparelho), sessão salva por perfil,
// histórico de partidas e ranking de pontos. Tudo em localStorage (offline).

const PROFILES_KEY = 'rpg-ldp:profiles';
const HISTORY_KEY = 'rpg-ldp:history';
const SAVE_PREFIX = 'rpg-ldp:save:';

export const AGE_GROUPS = {
  kids: { id: 'kids', label: 'Criança (até 15 anos)', short: 'Até 15 anos', icon: '🧒' },
  teen: { id: 'teen', label: 'A partir de 16 anos', short: '16+', icon: '🧑‍💻' },
};

const COLORS = ['#7cf7d4', '#ffd36b', '#ffb3e6', '#9d82ff', '#3fb8ff', '#ff9f6b', '#a3e86b'];

const read = (k, fallback) => {
  try {
    const v = localStorage.getItem(k);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch (e) {
    console.warn('Não foi possível salvar', k, e);
  }
};

function db() {
  const d = read(PROFILES_KEY, null);
  if (d) return d;
  // migração da primeira versão (um único nome salvo)
  const fresh = { profiles: [], current: null };
  const oldName = localStorage.getItem('rpg-ldp:name');
  if (oldName) {
    const p = makeProfile(oldName, 'teen', 0);
    fresh.profiles.push(p);
    fresh.current = p.id;
  }
  write(PROFILES_KEY, fresh);
  return fresh;
}

function makeProfile(name, ageGroup, i) {
  return {
    id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: String(name).trim().slice(0, 40) || 'Jogador(a)',
    ageGroup: AGE_GROUPS[ageGroup] ? ageGroup : 'kids',
    color: COLORS[i % COLORS.length],
    createdAt: Date.now(),
  };
}

export function listProfiles() {
  return db().profiles;
}

export function currentProfile() {
  const d = db();
  return d.profiles.find((p) => p.id === d.current) || null;
}

export function setCurrentProfile(id) {
  const d = db();
  d.current = id;
  write(PROFILES_KEY, d);
}

export function createProfile(name, ageGroup) {
  const d = db();
  const p = makeProfile(name, ageGroup, d.profiles.length);
  d.profiles.push(p);
  d.current = p.id;
  write(PROFILES_KEY, d);
  return p;
}

export function updateProfile(id, patch) {
  const d = db();
  const p = d.profiles.find((x) => x.id === id);
  if (!p) return null;
  if (patch.name != null) p.name = String(patch.name).trim().slice(0, 40) || p.name;
  if (patch.ageGroup && AGE_GROUPS[patch.ageGroup]) p.ageGroup = patch.ageGroup;
  write(PROFILES_KEY, d);
  return p;
}

export function deleteProfile(id) {
  const d = db();
  d.profiles = d.profiles.filter((p) => p.id !== id);
  if (d.current === id) d.current = d.profiles[0]?.id ?? null;
  write(PROFILES_KEY, d);
  localStorage.removeItem(SAVE_PREFIX + id);
  write(HISTORY_KEY, history().filter((h) => h.profileId !== id));
}

// ───────── Sessão salva (tela atual + partida em andamento) ─────────
export function loadSession(id) {
  return id ? read(SAVE_PREFIX + id, null) : null;
}

export function saveSession(id, session) {
  if (id) write(SAVE_PREFIX + id, { ...session, savedAt: Date.now() });
}

// ───────── Histórico e ranking ─────────
export function history() {
  return read(HISTORY_KEY, []);
}

export function addHistory(entry) {
  const list = history();
  list.push({ id: `h${Date.now().toString(36)}`, ...entry });
  write(HISTORY_KEY, list.slice(-300));
}

export function profileHistory(profileId) {
  return history()
    .filter((h) => h.profileId === profileId)
    .sort((a, b) => b.endedAt - a.endedAt);
}

/** Ranking por jogador: soma da melhor pontuação em cada campanha. */
export function ranking() {
  const profiles = listProfiles();
  const rows = profiles.map((p) => {
    const plays = history().filter((h) => h.profileId === p.id);
    const best = {};
    plays.forEach((h) => (best[h.campaignId] = Math.max(best[h.campaignId] ?? 0, h.score)));
    return {
      profile: p,
      total: Object.values(best).reduce((a, b) => a + b, 0),
      completed: new Set(plays.filter((h) => h.completed).map((h) => h.campaignId)).size,
      plays: plays.length,
      bestAccuracy: plays.reduce((m, h) => Math.max(m, h.accuracy ?? 0), 0),
    };
  });
  return rows.sort((a, b) => b.total - a.total || b.completed - a.completed);
}

export function topPlays(n = 10) {
  const names = Object.fromEntries(listProfiles().map((p) => [p.id, p]));
  return history()
    .filter((h) => names[h.profileId])
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((h) => ({ ...h, profile: names[h.profileId] }));
}

/** Campanhas concluídas por um perfil. */
export function completedCampaigns(profileId) {
  return new Set(history().filter((h) => h.profileId === profileId && h.completed).map((h) => h.campaignId));
}
