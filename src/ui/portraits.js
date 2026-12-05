// Ilustrações vetoriais em estilo mangá (contorno forte, olhos expressivos, cel-shading).
// Design 100% livre: personagens heroicos, roupas completas, classificação livre.

const INK = '#1b1640';

function eyes(expr, iris) {
  const eye = (cx, flip) => {
    if (expr === 'happy') {
      // olhos fechados sorridentes (^ ^)
      return `<path d="M${cx - 13} ${132} Q${cx} ${116} ${cx + 13} ${132}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
    }
    const squint = expr === 'hurt' ? 4 : expr === 'determined' ? 2 : 0;
    return `
      <path d="M${cx - 15} ${128 + squint} Q${cx} ${108 + squint} ${cx + 15} ${128 + squint} Q${cx + 13} ${146} ${cx} ${147} Q${cx - 13} ${146} ${cx - 15} ${128 + squint}Z" fill="#fff" stroke="${INK}" stroke-width="2.5"/>
      <ellipse cx="${cx + (flip ? -1 : 1)}" cy="${133 + squint / 2}" rx="10" ry="${13 - squint / 2}" fill="${iris}"/>
      <ellipse cx="${cx + (flip ? -1 : 1)}" cy="${137}" rx="7" ry="${7 - squint / 3}" fill="${INK}" opacity=".55"/>
      <circle cx="${cx + (flip ? -1 : 1)}" cy="${134}" r="4.5" fill="${INK}"/>
      <circle cx="${cx + 4}" cy="${127 + squint}" r="3.6" fill="#fff"/>
      <circle cx="${cx - 4}" cy="${139}" r="1.8" fill="#fff"/>
      <path d="M${cx - 17} ${127 + squint} Q${cx} ${105 + squint} ${cx + 17} ${127 + squint}" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
  };
  return eye(98, false) + eye(142, true);
}

function brows(expr, color) {
  const ang = { neutral: [0, 0], happy: [-3, -3], hurt: [6, -6], determined: [-6, 6] }[expr] || [0, 0];
  return `
    <path d="M84 ${104 + ang[0]} L110 ${102 - ang[0] / 2}" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
    <path d="M130 ${102 - ang[1] / 2} L156 ${104 + ang[1]}" stroke="${color}" stroke-width="5" stroke-linecap="round"/>`;
}

function mouth(expr) {
  switch (expr) {
    case 'happy':
      return `<path d="M106 164 Q120 182 134 164 Q120 170 106 164Z" fill="#c2405a" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case 'hurt':
      return `<path d="M108 170 q4 -5 8 0 t8 0 t8 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
              <path d="M170 92 q6 10 0 16 q-6 -6 0 -16z" fill="#7cd2ff" stroke="${INK}" stroke-width="1.5"/>`;
    case 'determined':
      return `<path d="M108 168 Q122 172 134 164" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>`;
    default:
      return `<path d="M112 167 Q120 171 128 167" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
  }
}

const face = (skin, shade) => `
  <path d="M106 178 L106 206 L134 206 L134 178Z" fill="${shade}" stroke="${INK}" stroke-width="3"/>
  <path d="M70 112 Q70 60 120 58 Q170 60 170 112 Q170 160 142 182 Q120 198 98 182 Q70 160 70 112Z" fill="${skin}" stroke="${INK}" stroke-width="3.5"/>
  <path d="M74 132 Q80 168 106 186 Q88 160 86 132Z" fill="${shade}" opacity=".55"/>
  <path d="M89 152 l6 -4 M95 154 l6 -4" stroke="#ff8fa3" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M139 152 l6 -4 M145 154 l6 -4" stroke="#ff8fa3" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M120 140 L117 152 L122 152" fill="none" stroke="${shade}" stroke-width="2.5" stroke-linecap="round"/>`;

const speedLines = (color) => {
  let s = '';
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r1 = 150, r2 = 118 + (i % 3) * 8;
    s += `<line x1="${120 + Math.cos(a) * r1}" y1="${130 + Math.sin(a) * r1}" x2="${120 + Math.cos(a) * r2}" y2="${130 + Math.sin(a) * r2}" stroke="${color}" stroke-width="${2 + (i % 2) * 2}" opacity=".5"/>`;
  }
  return s;
};

function frame(id, bg, inner) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280" class="portrait portrait-${id}" role="img">
    <defs><clipPath id="clip-${id}"><rect width="240" height="280" rx="18"/></clipPath>
    <radialGradient id="bg-${id}" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="${bg}"/></radialGradient></defs>
    <g clip-path="url(#clip-${id})">
      <rect width="240" height="280" fill="url(#bg-${id})"/>
      ${speedLines(bg)}
      ${inner}
    </g></svg>`;
}

// ─────────── Pyra, a Alquimista Versátil (Python) ───────────
function pyra(expr) {
  const hair = '#ffcf4a', hairShade = '#e0a42a', blue = '#3f7fd8', blueShade = '#2c5ba3';
  return frame('pyra', '#ffe7a3', `
    <path d="M58 120 Q46 210 66 280 L174 280 Q194 210 182 120 Q170 70 120 66 Q70 70 58 120Z" fill="${hairShade}" stroke="${INK}" stroke-width="3.5"/>
    <path d="M30 280 Q36 222 92 206 L120 230 L148 206 Q204 222 210 280Z" fill="${blue}" stroke="${INK}" stroke-width="3.5"/>
    <path d="M92 206 L120 252 L148 206 L134 204 L120 226 L106 204Z" fill="#fff6dc" stroke="${INK}" stroke-width="3"/>
    <path d="M30 280 Q36 230 74 212 L84 280Z" fill="${blueShade}"/>
    <path d="M156 280 L166 212 Q204 230 210 280Z" fill="${blueShade}"/>
    <!-- pingente: duas serpentes entrelaçadas (azul e amarelo) -->
    <g transform="translate(120 256)" stroke="${INK}" stroke-width="2">
      <path d="M-12 -2 Q-12 -14 0 -14 Q8 -14 8 -6 L8 0 L-4 0 Q-12 0 -12 -2Z" fill="${blue}"/>
      <path d="M12 2 Q12 14 0 14 Q-8 14 -8 6 L-8 0 L4 0 Q12 0 12 2Z" fill="${hair}"/>
      <circle cx="-4" cy="-9" r="1.6" fill="#fff"/><circle cx="4" cy="9" r="1.6" fill="#fff"/>
    </g>
    ${face('#ffe3cc', '#f2bfa0')}
    ${eyes(expr, '#2f9e6b')}
    ${brows(expr, hairShade)}
    ${mouth(expr)}
    <!-- franja em mechas pontudas -->
    <path d="M66 118 Q60 64 120 54 Q182 62 174 118 L162 92 L156 112 L144 84 L134 106 L122 80 L110 106 L100 84 L90 110 L82 90 Z" fill="${hair}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M96 66 Q120 58 148 70" fill="none" stroke="#fff6c2" stroke-width="5" stroke-linecap="round" opacity=".9"/>
    <!-- óculos de alquimista na testa -->
    <g stroke="${INK}" stroke-width="3">
      <path d="M72 76 Q120 58 168 76" fill="none" stroke="${blueShade}" stroke-width="6"/>
      <circle cx="100" cy="68" r="11" fill="#bfe8ff"/><circle cx="140" cy="68" r="11" fill="#bfe8ff"/>
      <path d="M96 64 l6 -3" stroke="#fff" stroke-width="3"/><path d="M136 64 l6 -3" stroke="#fff" stroke-width="3"/>
    </g>`);
}

// ─────────── Kaito, o Tecelão Assíncrono (JavaScript/TypeScript) ───────────
function kaito(expr) {
  const hair = '#2b5fae', hairShade = '#1d4280', yellow = '#f7df1e', yShade = '#d4be0e', ts = '#3178c6';
  return frame('kaito', '#bcd6ff', `
    <path d="M30 280 Q34 220 94 204 L120 222 L146 204 Q206 220 210 280Z" fill="${yellow}" stroke="${INK}" stroke-width="3.5"/>
    <path d="M30 280 Q34 228 70 212 L80 280Z" fill="${yShade}"/>
    <path d="M160 280 L170 212 Q206 228 210 280Z" fill="${yShade}"/>
    <path d="M70 212 Q120 236 170 212 L166 204 Q120 226 74 204Z" fill="${INK}"/>
    <path d="M118 222 L118 280" stroke="${INK}" stroke-width="3"/>
    <rect x="58" y="238" width="34" height="26" rx="4" fill="${INK}"/><text x="75" y="257" font-family="monospace" font-weight="700" font-size="16" fill="${yellow}" text-anchor="middle">JS</text>
    <rect x="148" y="238" width="34" height="26" rx="4" fill="${ts}" stroke="${INK}" stroke-width="2.5"/><text x="165" y="257" font-family="monospace" font-weight="700" font-size="16" fill="#fff" text-anchor="middle">TS</text>
    ${face('#ffe0c2', '#efb995')}
    ${eyes(expr, '#d98a12')}
    ${brows(expr, hairShade)}
    ${mouth(expr === 'neutral' ? 'determined' : expr)}
    <!-- cabelo espetado -->
    <path d="M64 120 L48 98 L68 96 L50 64 L80 76 L82 40 L104 64 L120 30 L136 62 L160 40 L160 76 L190 66 L172 96 L192 100 L176 120 L166 96 L152 110 L146 86 L132 104 L122 82 L110 104 L98 86 L90 110 L76 96 Z" fill="${hair}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M92 60 L104 70 M128 50 L132 66 M150 58 L150 72" stroke="#7cb3ff" stroke-width="4" stroke-linecap="round"/>
    <!-- fones de ouvido: sempre conectado -->
    <g stroke="${INK}" stroke-width="3">
      <path d="M66 112 Q60 44 120 40 Q180 44 174 112" fill="none" stroke="${INK}" stroke-width="7"/>
      <rect x="56" y="104" width="18" height="34" rx="8" fill="${yellow}"/>
      <rect x="166" y="104" width="18" height="34" rx="8" fill="${yellow}"/>
    </g>
    <text x="196" y="40" font-family="monospace" font-weight="700" font-size="22" fill="${ts}" opacity=".8">{ }</text>`);
}

// ─────────── Valkyrie Ferrum, a Guardiã da Memória (Rust) ───────────
function ferrum(expr) {
  const hair = '#d2562a', hairShade = '#a63d18', steel = '#b8c0cf', steelShade = '#8a93a6', rust = '#b7410e';
  return frame('ferrum', '#ffc4a8', `
    <!-- trança -->
    <g stroke="${INK}" stroke-width="3">
      <ellipse cx="176" cy="196" rx="14" ry="18" fill="${hair}"/><ellipse cx="180" cy="226" rx="12" ry="16" fill="${hairShade}"/><ellipse cx="182" cy="252" rx="10" ry="14" fill="${hair}"/>
    </g>
    <path d="M30 280 Q34 222 94 204 L146 204 Q206 222 210 280Z" fill="${rust}" stroke="${INK}" stroke-width="3.5"/>
    <!-- ombreiras e peitoral -->
    <path d="M24 250 Q30 206 84 202 Q90 236 64 262Z" fill="${steel}" stroke="${INK}" stroke-width="3.5"/>
    <path d="M216 250 Q210 206 156 202 Q150 236 176 262Z" fill="${steel}" stroke="${INK}" stroke-width="3.5"/>
    <path d="M86 214 Q120 204 154 214 L148 280 L92 280Z" fill="${steel}" stroke="${INK}" stroke-width="3.5"/>
    <path d="M86 214 Q96 250 92 280 L102 280 Q104 240 98 212Z" fill="${steelShade}"/>
    <!-- emblema: engrenagem com R -->
    <g transform="translate(120 248)">
      <g fill="${rust}" stroke="${INK}" stroke-width="2">
        ${Array.from({ length: 8 }, (_, i) => `<rect x="-3.5" y="-19" width="7" height="8" transform="rotate(${i * 45})"/>`).join('')}
        <circle r="13"/>
      </g>
      <text y="6" font-family="Georgia, serif" font-weight="700" font-size="16" fill="#fff" text-anchor="middle">R</text>
    </g>
    ${face('#ffe6d3', '#f0c1a4')}
    ${eyes(expr, '#5a7bd6')}
    ${brows(expr === 'neutral' ? 'determined' : expr, hairShade)}
    ${mouth(expr)}
    <!-- franja lateral -->
    <path d="M68 120 Q60 70 120 60 Q178 66 172 122 L164 96 Q150 104 140 86 Q126 104 104 86 Q96 108 80 100 Z" fill="${hair}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    <!-- tiara-elmo com asas -->
    <g stroke="${INK}" stroke-width="3" stroke-linejoin="round">
      <path d="M70 92 Q120 62 170 92 L166 80 Q120 50 74 80Z" fill="${steel}"/>
      <path d="M112 66 L120 50 L128 66 Z" fill="${rust}"/>
      <path d="M72 84 L40 62 L52 82 L34 80 L58 96 L72 92Z" fill="#fff"/>
      <path d="M168 84 L200 62 L188 82 L206 80 L182 96 L168 92Z" fill="#fff"/>
    </g>`);
}

const MAKERS = { pyra, kaito, ferrum };

export function portrait(id, expr = 'neutral') {
  return (MAKERS[id] || pyra)(expr);
}

// Inimigos (bugs) em estilo mangá chibi
export function enemyPortrait(shape, color, name = '') {
  const body = {
    golem: `<rect x="60" y="90" width="120" height="110" rx="10" fill="${color}" stroke="${INK}" stroke-width="4"/>
            <rect x="82" y="50" width="76" height="56" rx="8" fill="${color}" stroke="${INK}" stroke-width="4"/>
            <circle cx="120" cy="150" r="24" fill="none" stroke="${INK}" stroke-width="7" stroke-dasharray="8 6"/>`,
    ghost: `<path d="M60 220 Q60 60 120 56 Q180 60 180 220 L162 202 L144 222 L126 202 L108 222 L90 202 L76 222Z" fill="${color}" opacity=".9" stroke="${INK}" stroke-width="4"/>`,
    hydra: `<path d="M50 230 Q60 160 120 160 Q180 160 190 230Z" fill="${color}" stroke="${INK}" stroke-width="4"/>
            <path d="M80 170 Q60 100 70 70 L100 80 Q96 120 104 166Z" fill="${color}" stroke="${INK}" stroke-width="4"/>
            <path d="M160 170 Q180 100 170 70 L140 80 Q144 120 136 166Z" fill="${color}" stroke="${INK}" stroke-width="4"/>
            <path d="M108 166 Q104 90 120 60 Q136 90 132 166Z" fill="${color}" stroke="${INK}" stroke-width="4"/>`,
    fairy: `<path d="M120 120 L40 70 L60 160Z M120 120 L200 70 L180 160Z" fill="#fff" opacity=".7" stroke="${INK}" stroke-width="3"/>
            <path d="M120 60 L160 130 L120 210 L80 130Z" fill="${color}" stroke="${INK}" stroke-width="4"/>`,
    kraken: `<ellipse cx="120" cy="110" rx="62" ry="70" fill="${color}" stroke="${INK}" stroke-width="4"/>
             ${[60, 90, 120, 150, 180].map((x, i) => `<path d="M${x} 170 q${i % 2 ? 14 : -14} 30 0 60 q${i % 2 ? -10 : 10} -26 6 -60z" fill="${color}" stroke="${INK}" stroke-width="3"/>`).join('')}`,
  }[shape] || '';
  const eyeY = { golem: 78, ghost: 120, hydra: 100, fairy: 125, kraken: 105 }[shape] || 100;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 280" class="portrait enemy" role="img" aria-label="${name}">
    <defs><clipPath id="clip-en"><rect width="240" height="280" rx="18"/></clipPath></defs>
    <g clip-path="url(#clip-en)">
      <rect width="240" height="280" fill="#2a1d4f"/>
      ${speedLines('#ff4d6d')}
      ${body}
      <g>
        <path d="M94 ${eyeY - 10} L112 ${eyeY - 2}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
        <path d="M146 ${eyeY - 10} L128 ${eyeY - 2}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="104" cy="${eyeY + 8}" rx="9" ry="11" fill="#fff7a8" stroke="${INK}" stroke-width="3"/>
        <ellipse cx="136" cy="${eyeY + 8}" rx="9" ry="11" fill="#fff7a8" stroke="${INK}" stroke-width="3"/>
        <circle cx="106" cy="${eyeY + 10}" r="4" fill="${INK}"/><circle cx="134" cy="${eyeY + 10}" r="4" fill="${INK}"/>
        <path d="M104 ${eyeY + 32} l6 -6 l6 6 l6 -6 l6 6 l6 -6" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      </g>
      <text x="120" y="268" font-family="monospace" font-size="14" fill="#ff8fa3" text-anchor="middle">&lt;bug/&gt;</text>
    </g></svg>`;
}

// Mestre do Jogo: um grimório flutuante com olho de D20
export function masterIcon() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" class="gm-icon" aria-hidden="true">
    <path d="M8 14 Q20 8 32 14 Q44 8 56 14 L56 52 Q44 46 32 52 Q20 46 8 52Z" fill="#3b2a85" stroke="${INK}" stroke-width="2.5"/>
    <path d="M32 14 L32 52" stroke="${INK}" stroke-width="2.5"/>
    <polygon points="32,20 44,27 44,41 32,48 20,41 20,27" fill="#8c6cff" stroke="${INK}" stroke-width="2"/>
    <circle cx="32" cy="34" r="6" fill="#fff"/><circle cx="33" cy="34" r="3" fill="${INK}"/>
  </svg>`;
}
