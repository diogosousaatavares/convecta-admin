import React, { useMemo } from 'react';
import { useStore } from '@/hooks/useStore';
import { formatPrice } from '@/lib/format';
import { resumoProfissional } from '@/lib/domain/finance';
import { round2 } from '@/lib/domain/money';
import ListaPessoas from '@/components/admin/ListaPessoas';
import { RelPagina, usePeriodo, Heroi, Numeros, Cartao, Ranking } from '@/components/admin/relatorio/Relatorio';

// 22/12/2026: a Equipa com o mesmo esqueleto dos outros relatórios.
export default function RepProfessionals() {
  const data = useStore();
  const periodo = usePeriodo();
  const { from, to } = periodo;
  const rows = useMemo(() => data.professionals.map(p => {
    const r = resumoProfissional(data, p.id, { from, to });
    const pa = data.appointments.filter(a => a.professionalId === p.id && a.date >= from && a.date <= to && !a.blocked);
    return { p, total: pa.length, done: r.marcacoes, cancelled: pa.filter(a => a.status === 'cancelled').length, revenue: r.receita, commission: r.comissao, tips: r.gorjetas, clients: r.clientes, ticket: r.ticket };
  }), [data, from, to]);
  const receita = round2(rows.reduce((t, r) => t + (r.revenue || 0), 0));
  const comissoes = round2(rows.reduce((t, r) => t + (r.commission || 0), 0));
  const gorjetas = round2(rows.reduce((t, r) => t + (r.tips || 0), 0));
  return (
    <RelPagina titulo="Equipa" periodo={periodo}>
      <Heroi rotulo="Receita da equipa" valor={formatPrice(receita)} sub={`${rows.length} ${rows.length === 1 ? 'pessoa' : 'pessoas'} na equipa`} />
      <Numeros itens={[
        { l: 'Comissões', v: formatPrice(comissoes) },
        { l: 'Gorjetas', v: formatPrice(gorjetas) },
        { l: 'Pagas', v: rows.reduce((t, r) => t + r.done, 0) },
      ]} />
      <Cartao titulo="Quem mais faturou">
        <Ranking lista={rows.filter(r => r.revenue > 0).sort((a, b) => b.revenue - a.revenue).map(r => ({ id: r.p.id, nome: r.p.name, sub: `${r.done} pagas · ${r.clients} clientes`, valor: r.revenue, texto: formatPrice(r.revenue) }))} />
      </Cartao>
      <Cartao titulo="Cada pessoa">
        <ListaPessoas linhas={rows.map(r => ({
          id: r.p.id, nome: r.p.name,
          sub: `${r.done} ${r.done === 1 ? 'paga' : 'pagas'} · ${r.clients} ${r.clients === 1 ? 'cliente' : 'clientes'}`,
          valor: formatPrice(r.revenue),
          detalhe: [['Na agenda', r.total], ['Pagas', r.done], ['Canceladas', r.cancelled], ['Receita', formatPrice(r.revenue)], ['Comissão', formatPrice(r.commission)], ['Gorjetas', formatPrice(r.tips)], ['Clientes', r.clients], ['Ticket médio', formatPrice(r.ticket)]],
        }))} />
      </Cartao>
    </RelPagina>
  );
}
