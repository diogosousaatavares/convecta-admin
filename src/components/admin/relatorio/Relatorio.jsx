import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import AdminLayout from '@/components/AdminLayout';
import { localDateStr } from '@/lib/format';

/*
 * AS PÁGINAS DOS RELATÓRIOS (22/12/2026, Diogo: «tem que estar coerente»).
 * Todas com o mesmo esqueleto: os separadores (fixos, no painel), o título,
 * o período (o mesmo em todas — muda-se num, fica nos outros) e depois
 * blocos iguais: Herói (o número principal), Numeros, Ranking, Cartao.
 */
export const PERIODOS = [
  { key: '7d', label: '7 dias' },
  { key: '30d', label: '30 dias' },
  { key: '90d', label: '90 dias' },
  { key: 'month', label: 'Este mês' },
];
const CHAVE = 'convecta_rel_periodo';

export function usePeriodo() {
  const [period, setP] = useState(() => { try { return sessionStorage.getItem(CHAVE) || '30d'; } catch { return '30d'; } });
  const setPeriod = (k) => { setP(k); try { sessionStorage.setItem(CHAVE, k); } catch { /* sem memória */ } };
  const range = useMemo(() => {
    const end = new Date(); end.setHours(23, 59, 59, 999);
    let start;
    if (period === 'month') { start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0); }
    else { const n = parseInt(period, 10) || 30; start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (n - 1)); }
    return { start, end, from: localDateStr(start), to: localDateStr(end) };
  }, [period]);
  return { period, setPeriod, ...range };
}

export function RelPagina({ titulo, periodo, onExportar, children }) {
  return (
    <AdminLayout>
      <style>{CSS_REL}</style>
      <div className="page-head rp-titulo" style={{ marginBottom: 14 }}><h1>{titulo}</h1></div>
      <div className="rp">
        {periodo && (
          <div className="rp-topo">
            <div className="rp-periodos" role="tablist">
              {PERIODOS.map(p => (
                <button key={p.key} type="button" className={periodo.period === p.key ? 'on' : ''} onClick={() => periodo.setPeriod(p.key)}>{p.label}</button>
              ))}
            </div>
            {onExportar && <button type="button" className="rp-exportar" onClick={onExportar} aria-label="Exportar CSV"><Download size={17} /></button>}
          </div>
        )}
        {children}
      </div>
    </AdminLayout>
  );
}

export function Heroi({ rotulo, valor, sub, children }) {
  return (
    <section className="rp-heroi">
      <span className="rp-rotulo">{rotulo}</span>
      <b className="rp-valor">{valor}</b>
      {sub && <span className="rp-sub">{sub}</span>}
      {children ? <div className="rp-curva">{children}</div> : <div style={{ height: 20 }} />}
    </section>
  );
}

export function Numeros({ itens }) {
  return (
    <div className="rp-numeros" style={{ '--rp-n': itens.length }}>
      {itens.map(x => <div key={x.l} className={x.mal ? 'mal' : x.bom ? 'bom' : ''}><span>{x.l}</span><b>{x.v}</b></div>)}
    </div>
  );
}

export function Cartao({ titulo, children, largo }) {
  return (
    <section className={`rp-cartao${largo ? ' rp-largo' : ''}`}>
      {titulo && <h3>{titulo}</h3>}
      {children}
    </section>
  );
}

/* lista: [{ nome, valor (número para a barra), texto (o que se mostra), sub }] */
export function Ranking({ lista, vazio = 'Ainda sem dados neste período.' }) {
  if (!lista.length) return <p className="rp-vazio">{vazio}</p>;
  const max = Math.max(...lista.map(x => x.valor), 1);
  return (
    <div className="rp-rank">
      {lista.map((s, i) => (
        <div key={s.id || s.nome} className="rp-rank-linha">
          <div className="rp-rank-topo"><span>{i + 1}. {s.nome}{s.sub && <small>{s.sub}</small>}</span><b>{s.texto}</b></div>
          <div className="rp-barra"><i style={{ width: `${(s.valor / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

/* Linhas simples (sem barra): [{ id, a, b, c }] — a esquerda, b por baixo, c à direita. */
export function Linhas({ linhas, vazio = 'Nada neste período.' }) {
  if (!linhas.length) return <p className="rp-vazio">{vazio}</p>;
  return (
    <div className="rp-linhas">
      {linhas.map(l => (
        <div key={l.id} className="rp-linha">
          <span className="rp-linha-a"><b>{l.a}</b>{l.b && <small>{l.b}</small>}</span>
          <span className="rp-linha-c">{l.c}</span>
        </div>
      ))}
    </div>
  );
}

export const CSS_REL = `

.rp { max-width: 720px; display: grid; gap: 14px; }
.rp-topo { display: flex; align-items: center; gap: 10px; }
.rp-periodos { flex: 1; display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; padding: 4px; border-radius: 14px; background: var(--elevated); border: 1px solid var(--border); }
.rp-periodos button { min-height: 38px; border: 0; border-radius: 10px; background: transparent; font: inherit; font-size: 13.5px; font-weight: 600; color: var(--text-sec); cursor: pointer; white-space: nowrap; }
.rp-periodos button.on { color: #111; background: linear-gradient(180deg, color-mix(in srgb, var(--gold) 78%, #fff), var(--gold)); box-shadow: 0 3px 10px rgba(var(--gold-rgb), .3); }
.rp-exportar { width: 46px; height: 46px; border-radius: 14px; border: 1px solid var(--border); background: var(--surface); color: var(--text); display: grid; place-items: center; cursor: pointer; flex-shrink: 0; }
.rp-heroi { position: relative; overflow: hidden; display: grid; gap: 2px; padding: 20px 20px 0; border-radius: 22px; background: #0E0E10; color: #fff; box-shadow: 0 16px 36px rgba(0,0,0,.18); }
.rp-rotulo { font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--gold); }
.rp-valor { font-family: var(--font-head); font-size: 40px; font-weight: 800; letter-spacing: -.04em; line-height: 1.1; }
.rp-sub { font-size: 13.5px; color: rgba(255,255,255,.65); }
.rp-curva { margin: 8px -20px 0; }
.rp-numeros { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.rp-numeros > div { display: grid; gap: 4px; padding: 14px; border-radius: 16px; background: var(--surface); border: 1px solid var(--border); min-width: 0; }
.rp-numeros span { font-size: 12.5px; color: var(--text-sec); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.rp-numeros b { font-family: var(--font-head); font-size: 21px; font-weight: 700; letter-spacing: -.02em; }
.rp-numeros .mal b { color: var(--error); }
.rp-cartao { padding: 16px; border-radius: 18px; background: var(--surface); border: 1px solid var(--border); }
.rp-cartao h3 { margin: 0 0 12px; font-size: 15px; font-weight: 650; }
.rp-rank { display: grid; gap: 12px; }
.rp-rank-topo { display: flex; justify-content: space-between; gap: 12px; font-size: 14.5px; margin-bottom: 5px; }
.rp-rank-topo span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.rp-barra { height: 8px; border-radius: 999px; background: rgba(var(--veu), .07); overflow: hidden; }
.rp-barra i { display: block; height: 100%; border-radius: 999px; background: linear-gradient(90deg, color-mix(in srgb, var(--gold) 70%, #fff), var(--gold)); }
.rp-empilhada { display: flex; height: 12px; border-radius: 999px; overflow: hidden; gap: 2px; }
.rp-empilhada i { display: block; height: 100%; }
.rp-legenda { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-top: 12px; font-size: 13.5px; color: var(--text-sec); }
.rp-legenda span { display: inline-flex; align-items: center; gap: 6px; }
.rp-legenda i { width: 9px; height: 9px; border-radius: 3px; display: inline-block; }
.rp-legenda b { color: var(--text); }
.rp-vazio { margin: 0; font-size: 14px; color: var(--text-ter); }
.rp-contab { border-radius: 18px; background: var(--surface); border: 1px solid var(--border); padding: 4px 16px; }
.rp-contab summary { list-style: none; cursor: pointer; min-height: 52px; display: flex; align-items: center; justify-content: space-between; font-size: 15px; font-weight: 600; }
.rp-contab summary::-webkit-details-marker { display: none; }
.rp-contab summary::after { content: '›'; font-size: 22px; color: var(--text-ter); transition: transform 200ms ease; }
.rp-contab[open] summary::after { transform: rotate(90deg); }
.rp-contab[open] { padding-bottom: 14px; }
.rp-contab .card-pad { padding: 0 !important; border: 0 !important; background: none !important; box-shadow: none !important; }
/* No computador (22/12/2026): o ecrã todo — receita ao lado dos números,
   os dois rankings lado a lado. */
@media (min-width: 1024px) {
  .rp { max-width: 1240px; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 16px; align-items: start; }
  .rp-topo, .rp-contab { grid-column: 1 / -1; }
  .rp-topo { max-width: 620px; }
  .rp-heroi { grid-column: 1; padding: 26px 28px 0; }
  .rp-valor { font-size: 52px; }
  .rp-curva { margin: 12px -28px 0; }
  .rp-numeros { grid-column: 2; grid-template-columns: 1fr; height: 100%; }
  .rp-numeros > div { padding: 18px 20px; align-content: center; }
  .rp-numeros b { font-size: 28px; }
  .rp-cartao { padding: 20px 22px; }
}
.rp-numeros { grid-template-columns: repeat(min(var(--rp-n, 3), 3), minmax(0, 1fr)); }
.rp-numeros .bom b { color: var(--success); }
.rp-rank-topo small { display: block; font-size: 12.5px; color: var(--text-ter); font-weight: 500; }
.rp-linhas { display: grid; }
.rp-linha { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 54px; padding: 8px 0; border-bottom: 1px solid var(--border); }
.rp-linha:last-child { border-bottom: 0; }
.rp-linha-a { display: grid; gap: 2px; min-width: 0; }
.rp-linha-a b { font-size: 15px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rp-linha-a small { font-size: 12.5px; color: var(--text-sec); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rp-linha-c { font-weight: 700; font-variant-numeric: tabular-nums; flex-shrink: 0; }
@media (max-width: 767px) { .rp-titulo { display: none !important; } }
@media (min-width: 1024px) { .rp-largo { grid-column: 1 / -1; } }
`;
