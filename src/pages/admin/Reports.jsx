import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import AdminLayout from '@/components/AdminLayout';
import RelatorioContabilista from '@/components/admin/RelatorioContabilista';
import { useStore } from '@/hooks/useStore';
import { formatPrice, localDateStr } from '@/lib/format';
import { paidAppointments, netOfPayment, getTotalRevenue, ticketMedio as ticketMedioFn } from '@/lib/domain/finance';
import { round2 } from '@/lib/domain/money';
import SeparadoresDaFamilia from '@/components/admin/SeparadoresDaFamilia';
import { n as nicho } from '@/lib/nicho';

const GOLD = 'var(--gold)';
const GOLD_SOFT = '#E6C65A';
const PALETTE = ['var(--gold)', 'color-mix(in srgb, var(--gold) 60%, white)', 'color-mix(in srgb, var(--gold) 60%, black)', 'color-mix(in srgb, var(--gold) 35%, white)', 'color-mix(in srgb, var(--gold) 80%, black)', 'color-mix(in srgb, var(--gold) 40%, black)'];

const PERIODS = [
  { key: '7d', label: '7 dias' },
  { key: '30d', label: '30 dias' },
  { key: '90d', label: '90 dias' },
  { key: 'month', label: 'Este mês' }
];

function daysAgo(n) { const d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - n); return d; }
// Dia de calendario local. Com toISOString, a meia-noite local de 1 de
// setembro era 31 de agosto em UTC — e "Este mes" comecava no mes anterior.
function dateStr(d) { return localDateStr(d); }
function shortLabel(iso) { const d = new Date(iso); return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' }); }

export default function Reports() {
  const data = useStore();
  const [period, setPeriod] = useState('30d');

  const range = useMemo(() => {
    const end = new Date(); end.setHours(23,59,59,999);
    let start;
    if (period === 'month') { start = new Date(); start.setDate(1); start.setHours(0,0,0,0); }
    else { const n = parseInt(period); start = daysAgo(n - 1); }
    return { start, end, startStr: dateStr(start), endStr: dateStr(end) };
  }, [period]);

  // As mesmas contas do painel e do Relatório Financeiro: receita pela data do
  // PAGAMENTO, serviços com desconto e sem gorjeta, e produtos e packs
  // incluídos. Antes contava só serviços, ao preço de tabela.
  const faixa = { from: range.startStr, to: range.endStr };
  const apptsInRange = data.appointments.filter(a => a.date >= range.startStr && a.date <= range.endStr);
  const revenueAppts = paidAppointments(data, faixa);
  const revenueOf = (a) => netOfPayment(a);

  const totalRevenue = getTotalRevenue(data, faixa);
  const ticketMedio = ticketMedioFn(data, faixa);
  const newCustomers = data.customers.filter(c => (c.joinedAt || '') >= range.startStr && (c.joinedAt || '') <= range.endStr).length;
  // 02/12/2026: faltas são «não compareceu» (no_show), não canceladas.
  const noShowRate = apptsInRange.length ? (apptsInRange.filter(a => a.status === 'no_show').length / apptsInRange.length) * 100 : 0;

  // Receita por dia
  const byDay = useMemo(() => {
    const days = [];
    const cur = new Date(range.start);
    while (cur <= range.end) {
      const ds = dateStr(cur);
      days.push({ date: ds, label: shortLabel(ds), receita: getTotalRevenue(data, { from: ds, to: ds }) });
      cur.setDate(cur.getDate() + 1);
    }
    return days;
  }, [range, data]);

  // Receita de serviços por barbeiro
  const byBarber = useMemo(() => {
    const map = {};
    revenueAppts.forEach(a => { map[a.professionalId] = (map[a.professionalId] || 0) + revenueOf(a); });
    return data.professionals.map(p => ({ name: p.name.split(' ')[0], receita: round2(map[p.id] || 0) })).filter(x => x.receita > 0).sort((a,b) => b.receita - a.receita);
  }, [revenueAppts, data.professionals]);

  // Serviços que mais renderam
  const byService = useMemo(() => {
    const map = {};
    revenueAppts.forEach(a => { map[a.serviceId] = (map[a.serviceId] || 0) + revenueOf(a); });
    return Object.entries(map).map(([id, rev]) => ({ name: data.services.find(s => s.id === id)?.name || id, receita: round2(rev) })).sort((a,b) => b.receita - a.receita).slice(0, 5);
  }, [revenueAppts, data.services]);

  // Status distribution
  const statusDist = useMemo(() => {
    const counts = { pending: 0, confirmed: 0, completed: 0, cancelled: 0 };
    apptsInRange.forEach(a => { if (counts[a.status] !== undefined) counts[a.status]++; });
    return [
      { name: 'Pendentes', value: counts.pending, color: '#F59E0B' },
      { name: 'Confirmadas', value: counts.confirmed, color: GOLD },
      { name: 'Concluídas', value: counts.completed, color: '#22C55E' },
      { name: 'Canceladas', value: counts.cancelled, color: '#EF4444' }
    ].filter(x => x.value > 0);
  }, [apptsInRange]);

  const exportCSV = () => {
    const rows = [['Data', 'Cliente', 'Servico', nicho().Pro, 'Estado', 'Valor']];
    apptsInRange.slice().sort((a,b) => (a.date+a.startTime).localeCompare(b.date+b.startTime)).forEach(a => {
      const cust = data.customers.find(c => c.id === a.customerId)?.name || '';
      const svc = data.services.find(s => s.id === a.serviceId)?.name || '';
      const pro = data.professionals.find(p => p.id === a.professionalId)?.name || '';
      const st = { pending: 'Pendente', confirmed: 'Confirmada', completed: 'Concluida', cancelled: 'Cancelada' }[a.status] || a.status;
      rows.push([a.date, cust, svc, pro, st, String((a.status === 'completed' && a.payment ? netOfPayment(a) : 0).toFixed(2))]);
    });
    const csv = rows.map(r => r.map(c => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `relatorio-convecta-${range.startStr}-a-${range.endStr}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  /* 22/12/2026 (Diogo: «uma confusão descomunal»): um resumo que se lê de
     cima para baixo. Período → receita em grande com a curva → três números
     → quem e o quê rendeu mais → estado das marcações → contabilista. */
  const nAppts = apptsInRange.length;
  const totalEstados = statusDist.reduce((t, x) => t + x.value, 0) || 1;
  const Ranking = ({ lista }) => {
    const max = Math.max(...lista.map(x => x.receita), 1);
    return (
      <div className="rp-rank">
        {lista.map((s, i) => (
          <div key={s.name} className="rp-rank-linha">
            <div className="rp-rank-topo"><span>{i + 1}. {s.name}</span><b>{formatPrice(s.receita)}</b></div>
            <div className="rp-barra"><i style={{ width: `${(s.receita / max) * 100}%` }} /></div>
          </div>
        ))}
      </div>
    );
  };
  return (
    <AdminLayout>
      <style>{CSS_RP}</style>
      <SeparadoresDaFamilia />
      <div className="page-head rp-titulo" style={{ marginBottom: 14 }}><h1>Relatórios</h1></div>
      <div className="rp">
        <div className="rp-topo">
          <div className="rp-periodos" role="tablist">
            {PERIODS.map(p => (
              <button key={p.key} type="button" className={period === p.key ? 'on' : ''} onClick={() => setPeriod(p.key)}>{p.label}</button>
            ))}
          </div>
          <button type="button" className="rp-exportar" onClick={exportCSV} aria-label="Exportar CSV"><Download size={17} /></button>
        </div>

        <section className="rp-heroi">
          <span className="rp-rotulo">Receita</span>
          <b className="rp-valor">{formatPrice(totalRevenue)}</b>
          <span className="rp-sub">{nAppts} {nAppts === 1 ? 'marcação' : 'marcações'} no período</span>
          <div className="rp-curva">
            <ResponsiveContainer width="100%" height={110}>
              <AreaChart data={byDay} margin={{ top: 6, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="rpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={GOLD} stopOpacity={0.45} />
                    <stop offset="100%" stopColor={GOLD} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="label" hide />
                <YAxis hide />
                <Tooltip contentStyle={{ background: 'var(--elevated)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text)' }} formatter={(v) => formatPrice(v)} labelFormatter={l => l} />
                <Area type="monotone" dataKey="receita" stroke={GOLD} strokeWidth={2.5} fill="url(#rpGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <div className="rp-numeros">
          <div><span>Ticket médio</span><b>{formatPrice(ticketMedio)}</b></div>
          <div><span>Clientes novos</span><b>{newCustomers}</b></div>
          <div className={noShowRate > 15 ? 'mal' : ''}><span>Faltas</span><b>{noShowRate.toFixed(0)}%</b></div>
        </div>

        <section className="rp-cartao">
          <h3>Por {nicho().pro}</h3>
          {byBarber.length ? <Ranking lista={byBarber} /> : <p className="rp-vazio">Ainda sem receita neste período.</p>}
        </section>

        <section className="rp-cartao">
          <h3>Serviços que mais renderam</h3>
          {byService.length ? <Ranking lista={byService} /> : <p className="rp-vazio">Ainda sem receita neste período.</p>}
        </section>

        {statusDist.length > 0 && (
          <section className="rp-cartao">
            <h3>Marcações</h3>
            <div className="rp-empilhada">
              {statusDist.map(x => <i key={x.name} style={{ width: `${(x.value / totalEstados) * 100}%`, background: x.color }} />)}
            </div>
            <div className="rp-legenda">
              {statusDist.map(x => <span key={x.name}><i style={{ background: x.color }} />{x.name} <b>{x.value}</b></span>)}
            </div>
          </section>
        )}

        <details className="rp-contab">
          <summary>Relatório para o contabilista</summary>
          <div style={{ marginTop: 12 }}><RelatorioContabilista /></div>
        </details>
      </div>
    </AdminLayout>
  );
}

const CSS_RP = `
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
`;
