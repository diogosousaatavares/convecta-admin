import { useEffect, useState } from 'react';

/*
 * «Leva-me lá e mostra» (22/12/2026, pedido do Diogo).
 *
 * Carregar num aviso do sino não basta abrir a página: tem de mostrar A
 * marcação (ou A avaliação) de que o aviso fala, a piscar uns segundos.
 * O sino deixa aqui o pedido; a página que o souber mostrar apanha-o.
 *
 * Vai também para o sessionStorage porque a página de destino pode ainda
 * nem estar montada quando o sino navega.
 */
const CHAVE = 'convecta_destaque';
const VALIDADE_MS = 60000;
export const PISCA_MS = 10000;

export function pedirDestaque(d) {
  const pedido = { ...d, ts: Date.now() };
  try { sessionStorage.setItem(CHAVE, JSON.stringify(pedido)); } catch { /* sem espaço */ }
  try { window.dispatchEvent(new CustomEvent('convecta:destaque', { detail: pedido })); } catch { /* segue */ }
}

function ler(tipos) {
  try {
    const d = JSON.parse(sessionStorage.getItem(CHAVE));
    if (!d || Date.now() - d.ts > VALIDADE_MS) return null;
    return tipos.includes(d.tipo) ? d : null;
  } catch { return null; }
}

export function limparDestaque() {
  try { sessionStorage.removeItem(CHAVE); } catch { /* nada */ }
}

/* O pedido em espera para estes tipos (ou null). */
export function useDestaque(...tipos) {
  const [d, setD] = useState(() => ler(tipos));
  useEffect(() => {
    const ouvir = () => setD(ler(tipos));
    window.addEventListener('convecta:destaque', ouvir);
    return () => window.removeEventListener('convecta:destaque', ouvir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const feito = () => { limparDestaque(); setD(null); };
  return [d, feito];
}

/* Mesmo nome? Chega o começo (o aviso corta nomes compridos). */
export function mesmoNome(a, b) {
  const n = s => (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const x = n(a), y = n(b);
  if (!x || !y) return false;
  return x === y || x.startsWith(y) || y.startsWith(x);
}

/* Leva o elemento ao meio do ecrã, quando já estiver desenhado. */
export function irPara(seletor) {
  let tentativas = 0;
  const tentar = () => {
    const el = document.querySelector(seletor);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    if (++tentativas < 20) setTimeout(tentar, 100);
  };
  setTimeout(tentar, 120);
}
