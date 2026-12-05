// Certificado Simbólico de Trajetória em PDF (100% client-side, funciona offline).
// Equilibra arte (moldura low-poly, emblema D20) e seriedade (tipografia sóbria, dados claros).

const C = {
  ink: [27, 22, 64],
  purple: [91, 63, 209],
  lilac: [157, 130, 255],
  mint: [63, 200, 170],
  gold: [201, 150, 40],
  paper: [251, 248, 240],
  muted: [110, 104, 140],
};

function d20(doc, cx, cy, s) {
  const P = (x, y) => [cx + (x - 256) * s, cy + (y - 256) * s];
  const tri = (a, b, c, col) => {
    doc.setFillColor(...col);
    const [p, q, r] = [P(...a), P(...b), P(...c)];
    doc.triangle(p[0], p[1], q[0], q[1], r[0], r[1], 'FD');
  };
  doc.setDrawColor(...C.ink);
  doc.setLineWidth(0.4);
  const top = [256, 52], tr = [432, 154], br = [432, 358], bot = [256, 460], bl = [80, 358], tl = [80, 154];
  const c1 = [256, 170], c2 = [362, 350], c3 = [150, 350];
  tri(top, tr, c1, [140, 108, 255]);
  tri(top, tl, c1, [117, 86, 240]);
  tri(tl, c1, c3, [74, 50, 176]);
  tri(tr, c1, c2, [106, 75, 230]);
  tri(c1, c2, c3, [157, 130, 255]);
  tri(tl, c3, bl, [58, 38, 144]);
  tri(tr, c2, br, [79, 55, 189]);
  tri(bl, c3, bot, [51, 34, 127]);
  tri(br, c2, bot, [65, 43, 158]);
  tri(c3, c2, bot, [82, 54, 196]);
  // < / >
  doc.setDrawColor(124, 247, 212);
  doc.setLineWidth(1.1);
  const L = (a, b) => doc.line(...P(...a), ...P(...b));
  L([214, 236], [180, 272]); L([180, 272], [214, 308]);
  L([298, 236], [332, 272]); L([332, 272], [298, 308]);
  L([270, 226], [242, 318]);
}

function corner(doc, x, y, sx, sy) {
  sx *= 0.5;
  sy *= 0.5;
  const T = (a, b, c, col) => {
    doc.setFillColor(...col);
    doc.triangle(x + a[0] * sx, y + a[1] * sy, x + b[0] * sx, y + b[1] * sy, x + c[0] * sx, y + c[1] * sy, 'F');
  };
  T([0, 0], [26, 0], [0, 26], C.purple);
  T([26, 0], [12, 12], [40, 6], C.lilac);
  T([0, 26], [12, 12], [6, 40], C.lilac);
  T([12, 12], [26, 0], [0, 26], [117, 86, 240]);
  T([40, 6], [52, 0], [44, 12], C.mint);
  T([6, 40], [0, 52], [12, 44], C.mint);
}

function hashCode(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36).toUpperCase().padStart(7, '0');
}

/**
 * @param {object} data { playerName, campaignTitle, mapName, characterName, characterTitle, language, accuracy, skills[], date }
 */
export async function downloadCertificate(data) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const W = 297, H = 210;

  // papel e moldura
  doc.setFillColor(...C.paper);
  doc.rect(0, 0, W, H, 'F');
  doc.setDrawColor(...C.ink);
  doc.setLineWidth(1.6);
  doc.rect(9, 9, W - 18, H - 18);
  doc.setLineWidth(0.3);
  doc.rect(13, 13, W - 26, H - 26);
  doc.setDrawColor(...C.lilac);
  doc.setLineDashPattern([1, 1.5], 0);
  doc.rect(15.5, 15.5, W - 31, H - 31);
  doc.setLineDashPattern([], 0);
  corner(doc, 9, 9, 1, 1);
  corner(doc, W - 9, 9, -1, 1);
  corner(doc, 9, H - 9, 1, -1);
  corner(doc, W - 9, H - 9, -1, -1);

  // faixa de "pergaminho tecnológico" (linhas de código discretas ao fundo)
  doc.setFont('courier', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(225, 219, 240);
  const bg = ['while (aprendendo) { praticar(); }', 'fn main() { println!("trajetória"); }', "def jornada(): return 'conhecimento'", 'await Promise.all(desafios);'];
  for (let i = 0; i < 4; i++) doc.text(bg[i], 24, 30 + i * 3.2);
  for (let i = 0; i < 4; i++) doc.text(bg[3 - i], W - 24, 30 + i * 3.2, { align: 'right' });

  d20(doc, W / 2, 36, 0.042);

  doc.setTextColor(...C.ink);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(23);
  doc.text('CERTIFICADO SIMBÓLICO DE TRAJETÓRIA', W / 2, 60, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(...C.muted);
  doc.text('RPG Linguagem de Programas  ·  um projeto Arte & Tecnologia', W / 2, 67, { align: 'center' });

  doc.setTextColor(...C.ink);
  doc.setFontSize(12);
  doc.text('Certificamos que', W / 2, 78, { align: 'center' });
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(30);
  const name = data.playerName || 'Aventureira(o) Anônima(o)';
  doc.text(name, W / 2, 91, { align: 'center' });
  doc.setDrawColor(...C.gold);
  doc.setLineWidth(0.6);
  doc.line(W / 2 - 70, 94.5, W / 2 + 70, 94.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  const body = `concluiu a campanha "${data.campaignTitle}" no mapa ${data.mapName}, trilhando o caminho ao lado de ${data.characterName}, ${data.characterTitle} (${data.language}), com ${data.accuracy}% de precisão na resolução de desafios reais de programação${data.score != null ? ` e ${data.score} pontos conquistados` : ''}.`;
  const bodyLines = doc.splitTextToSize(body, 215);
  doc.text(bodyLines, W / 2, 102, { align: 'center' });

  // competências
  const skills = data.skills.slice(0, 16);
  const boxY = 102 + bodyLines.length * 5 + 2, boxH = 8 + Math.ceil(skills.length / 2) * 5 + 4;
  doc.setFillColor(243, 239, 255);
  doc.setDrawColor(...C.lilac);
  doc.setLineWidth(0.4);
  doc.roundedRect(40, boxY, W - 80, boxH, 3, 3, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...C.purple);
  doc.text('COMPETÊNCIAS TÉCNICAS E CONCEITOS DOMINADOS', W / 2, boxY + 6, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...C.ink);
  skills.forEach((s, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const x = col ? W / 2 + 6 : 50, y = boxY + 12.5 + row * 5;
    doc.setFillColor(...C.mint);
    doc.circle(x, y - 1.2, 1, 'F');
    doc.text(doc.splitTextToSize(s, 100)[0], x + 3.5, y);
  });

  // rodapé: data, assinatura, código
  const fy = H - 27;
  doc.setDrawColor(...C.ink);
  doc.setLineWidth(0.3);
  doc.line(34, fy, 94, fy);
  doc.line(W / 2 - 34, fy, W / 2 + 34, fy);
  doc.line(W - 94, fy, W - 34, fy);
  doc.setFontSize(9);
  doc.setTextColor(...C.muted);
  doc.text('Data de emissão', 64, fy + 5, { align: 'center' });
  doc.text('Assinatura do projeto', W / 2, fy + 5, { align: 'center' });
  doc.text('Código de trajetória', W - 64, fy + 5, { align: 'center' });
  doc.setTextColor(...C.ink);
  doc.setFontSize(11);
  doc.text(data.date, 64, fy - 2.5, { align: 'center' });
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(17);
  doc.text('Arte & Tecnologia', W / 2, fy - 2.5, { align: 'center' });
  doc.setFont('courier', 'bold');
  doc.setFontSize(11);
  const code = `LDP-${hashCode(name + data.campaignTitle + data.date + data.characterName)}`;
  doc.text(code, W - 64, fy - 2.5, { align: 'center' });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(...C.muted);
  doc.text('Certificado simbólico de caráter educativo e artístico, emitido localmente pelo jogo. Não substitui certificação acadêmica formal.', W / 2, H - 18, { align: 'center' });

  const file = `certificado-${name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${data.campaignTitle.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 30)}.pdf`;
  doc.save(file);
  return file;
}
