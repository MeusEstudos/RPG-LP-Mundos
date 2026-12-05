// Utilitários de interface: criação de elementos, escape, destaque de código e modais com GSAP.
import gsap from 'gsap';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Converte `trechos` em <code> dentro de textos já escapados. */
export function inlineCode(s) {
  return esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
}

const KW = {
  python: 'def|return|if|elif|else|while|for|in|import|from|class|try|except|None|True|False|and|or|not|print|range|len|global|lambda',
  javascript: 'const|let|var|function|return|if|else|await|async|new|try|catch|throw|for|while|of|in|true|false|null|undefined|console|Promise',
  typescript: 'const|let|var|function|return|if|else|await|async|new|try|catch|throw|for|while|of|in|true|false|null|undefined|number|string|boolean',
  rust: 'fn|let|mut|return|if|else|match|for|in|loop|while|struct|impl|pub|use|move|unsafe|Some|None|Option|vec|thread|Arc|Mutex',
  c: 'int|char|void|return|if|else|for|while|struct|malloc|free|sizeof|NULL|unsigned|long',
  html: 'script|head|body|button|div',
};

export function highlight(code, lang) {
  if (!lang || lang === 'text') return esc(code);
  // escapa sem gerar entidades com '#' (que seriam confundidas com comentários)
  let s = String(code).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kw = KW[lang];
  // comentários e strings primeiro, protegidos com marcadores
  const store = [];
  const keep = (cls) => (m) => {
    store.push(`<span class="tok-${cls}">${m}</span>`);
    return `\u0000${store.length - 1}\u0000`;
  };
  s = s.replace(/(#[^\n]*|\/\/[^\n]*)/g, (m) => (lang === 'html' || (m.startsWith('#') && lang !== 'python') ? m : keep('com')(m)));
  s = s.replace(/(&quot;.*?&quot;|'[^'\n]*')/g, keep('str'));
  if (kw) s = s.replace(new RegExp(`\\b(${kw})\\b`, 'g'), '<span class="tok-kw">$1</span>');
  s = s.replace(/(?<![\u0000\w])(\d+(?:\.\d+)?)(?![\w\u0000])/g, '<span class="tok-num">$1</span>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => store[+i]);
  return s;
}

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

let modalStack = [];

/** Abre um modal com animação. Devolve { root, close }. */
export function openModal(html, { onClose, wide = false, dismissable = true } = {}) {
  const root = el(`<div class="modal-backdrop"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>`);
  document.getElementById('app').appendChild(root);
  const box = root.firstElementChild;
  gsap.fromTo(root, { opacity: 0 }, { opacity: 1, duration: 0.25 });
  gsap.fromTo(box, { y: 30, scale: 0.96 }, { y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.6)' });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    modalStack = modalStack.filter((m) => m !== api);
    gsap.to(box, { y: 20, scale: 0.97, duration: 0.2 });
    gsap.to(root, { opacity: 0, duration: 0.22, onComplete: () => root.remove() });
    onClose?.();
  };
  if (dismissable) {
    root.addEventListener('pointerdown', (e) => e.target === root && close());
    $$('[data-close]', root).forEach((b) => b.addEventListener('click', close));
  }
  const api = { root, box, close, dismissable };
  modalStack.push(api);
  const focusable = box.querySelector('button, [href], input, select, textarea');
  focusable?.focus({ preventScroll: true });
  return api;
}

export function topModal() {
  return modalStack[modalStack.length - 1];
}

export function toast(text, ms = 2600) {
  const t = el(`<div class="toast">${text}</div>`);
  document.getElementById('app').appendChild(t);
  gsap.fromTo(t, { y: -20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3 });
  gsap.to(t, { opacity: 0, y: -10, delay: ms / 1000, duration: 0.3, onComplete: () => t.remove() });
}
