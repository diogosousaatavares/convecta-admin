import React, { useMemo, useState } from 'react';
import { BarChart3, Download, TrendingUp, Users, Percent, Wallet } from 'lucide-react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';
import AdminLayout from '@/components/AdminLayout';
import PageInfo from '@/components/admin/PageInfo';
import RelatorioContabilista from '@/components/admin/RelatorioContabilista';
import { useStore } from '@/hooks/useStore';
import { formatPrice, localDateStr } from '@/lib/format';
import { paidAppointments, netOfPayment, getTotalRevenue, ticketMedio as ticketMedioFn } from '@/lib/domain/finance';
import { round2 } from '@/lib/domain/money';
import { Card, Button, EmptyState } from '@/components/ui';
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

  return (
    <AdminLayout>
      <SeparadoresDaFamilia />
      <div className="flex items-center justify-between" style={{ marginBottom: 22, flexWrap: 'wrap', gap: 12 }}>
        <div className="page-head" style={{ margin: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h1>Relatórios & Analytics</h1>
            <PageInfo
              description="Resumo executivo do negócio com os principais KPIs do período selecionado: receita total, número de marcações, novos clientes, ticket médio e taxa de cancelamento."
              impact="Este é o único relatório que responde a 'como correu o mês?'. É o ponto de partida para qualquer análise mais aprofundada e deve ser consultado regularmente para acompanhar a evolução do negócio."
              links={['Relatório Financeiro', 'Relatório de Clientes', 'Relatório de Profissionais', 'Relatório de Serviços']}
            />
          </div>
          <p>Análise de desempenho do negócio.</p>
        </div>
        <Button size="sm" variant="secondary" onClick={exportCSV}><Download size={15} /> Exportar CSV</Button>
      </div>

      {/* Period selector */}
      <div className="chip-row" style={{ marginBottom: 20 }}>
        {PERIODS.map(p => (
          <button key={p.key} className={`chip ${period === p.key ? 'active' : ''}`} onClick={() => setPeriod(p.key)}>{p.label}</button>
        ))}
      </div>

      <div style={{ marginBottom: 20 }}>
        <RelatorioContabilista />
      </div>

      {/* KPIs */}
      <div className="kpi-grid">
        <Card className="kpi card-pad">
          <Wallet className="icon" size={20} />
          <div className="label">Receita do período</div>
          <div className="value gold">{formatPrice(totalRevenue)}</div>
        </Card>
        <Card className="kpi card-pad">
          <TrendingUp className="icon" size={20} />
          <div className="label">Ticket médio</div>
          <div className="value">{formatPrice(ticketMedio)}</div>
        </Card>
        <Card className="kpi card-pad">
          <Users className="icon" size={20} />
          <div className="label">Novos clientes</div>
          <div className="value">{newCustomers}</div>
        </Card>
        <Card className="kpi card-pad">
          <Percent className="icon" size={20} />
          <div className="label">No-show rate</div>
          <div className="value" style={{ color: noShowRate > 15 ? 'var(--error)' : 'inherit' }}>{noShowRate.toFixed(1).replace('.', ',')}%</div>
        </Card>
      </div>

      {/* Revenue by day */}
      <Card className="card-pad" style={{ marginBottom: 20 }}>
        <h3 style={{ fontSize: 17, marginBottom: 16 }}>Receita por dia</h3>
        <div className="chart-box">
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart data={byDay} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
              <defs>
                <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={GOLD} stopOpacity={0.4} />
                  <stop offset="100%" stopColor={GOLD} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--linha-grafico)" />
              <XAxis dataKey="label" tick={{ fill: 'var(--text-ter)', fontSize: 13.5 }} interval="preserveStartEnd" minTickGap={20} />
              <YAxis tick={{ fill: 'var(--text-ter)', fontSize: 13.5 }} tickFormatter={(v) => `${v}€`} />
              <Tooltip contentStyle={{ background: 'var(--elevated)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)' }} formatter={(v) => formatPrice(v)} />
              <Area type="monotone" dataKey="receita" stroke={GOLD} strokeWidth={2} fill="url(#goldGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        {/* Revenue by barber */}
        <Card className="card-pad">
          <h3 style={{ fontSize: 17, marginBottom: 16 }}>Receita por {nicho().pro}</h3>
          {byBarber.length === 0 ? (
            <EmptyState title="Sem dados" />
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={byBarber} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--linha-grafico)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: 'var(--text-ter)', fontSize: 13.5 }} tickFormatter={(v) => `${v}€`} />
                  <YAxis type="category" dataKey="name" tick={{ fill: 'var(--text-ter)', fontSize: 14 }} width={70} />
                  <Tooltip contentStyle={{ background: 'var(--elevated)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)' }} formatter={(v) => formatPrice(v)} />
                  <Bar dataKey="receita" fill={GOLD} radius={[0, 6, 6, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        {/* Status distribution */}
        <Card className="card-pad">
          <h3 style={{ fontSize: 17, marginBottom: 16 }}>Estado das marcações</h3>
          {statusDist.length === 0 ? (
            <EmptyState title="Sem dados" />
          ) : (
            <div className="chart-box">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={statusDist} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={2}>
                    {statusDist.map((e, i) => <Cell key={i} fill={e.color} stroke="var(--surface)" strokeWidth={2} />)}
                  </Pie>
                  <Tooltip contentStyle={{ background: 'var(--elevated)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)' }} />
                  <Legend wrapperStyle={{ fontSize: 14, color: 'var(--text-ter)' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Top services */}
      <Card className="card-pad">
        <h3 style={{ fontSize: 17, marginBottom: 16 }}>Top 5 serviços</h3>
        {byService.length === 0 ? (
            <EmptyState title="Sem dados" />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {byService.map((s, i) => {
              const max = Math.max(...byService.map(x => x.receita), 1);
              return (
                <div key={s.name}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 15, marginBottom: 4 }}>
                    <span style={{ fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{i + 1}. {s.name}</span>
                    <b style={{ flexShrink: 0 }}>{formatPrice(s.receita)}</b>
                  </div>
                  <div style={{ height: 8, borderRadius: 999, background: 'var(--border)', overflow: 'hidden' }}>
                    <div style={{ width: `${(s.receita / max) * 100}%`, height: '100%', background: 'var(--gold)', borderRadius: 999 }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </AdminLayout>
  );
}