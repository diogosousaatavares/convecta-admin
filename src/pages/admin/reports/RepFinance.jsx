import React, { useMemo } from 'react';
import { useStore } from '@/hooks/useStore';
import { formatPrice } from '@/lib/format';
import { RelPagina, usePeriodo, Heroi, Numeros, Cartao, Linhas } from '@/components/admin/relatorio/Relatorio';
import { paidAppointments, vendasDeProdutos, vendasDePacks, getTotalRevenue, getTips, getExpensesTotal, netOfPayment, entradasAvulsas, saidasDoPeriodo } from '@/lib/domain/finance';
import { round2 } from '@/lib/domain/money';
import { n as nicho } from '@/lib/nicho';

// Receita = serviços (sem gorjeta) + produtos + packs, pela data do
// pagamento — o mesmo número do painel e das Receitas. A tabela lista as três
// fontes; antes o total incluía produtos e packs e a tabela só os serviços.
export default function RepFinance() {
  const data = useStore();
  const periodo = usePeriodo();
  const { from, to } = periodo;
  const range = { from, to };

  const linhas = useMemo(() => {
    const cli = (id) => data.customers.find(c => c.id === id)?.name || '—';
    const serv = paidAppointments(data, range).map(a => ({
      id: 'a' + a.id, quando: a.payment?.at || a.date, data: (a.payment?.at || a.date || '').slice(0, 10), tipo: 'Serviço',
      cliente: cli(a.customerId), o: (a.serviceNameSnapshot || data.services.find(s => s.id === a.serviceId)?.name || '') + (a.usaPack ? ' · pack' : ''),
      valor: netOfPayment(a), metodo: a.payment?.method,
    }));
    const prod = vendasDeProdutos(data, range).map(v => ({
      id: 'v' + v.id, quando: v.soldAt, data: (v.soldAt || v.date || '').slice(0, 10), tipo: 'Produtos',
      cliente: cli(v.customerId), o: (v.items || []).map(i => `${i.qty}× ${i.name}`).join(', '), valor: Number(v.total) || 0, metodo: v.method,
    }));
    const packs = vendasDePacks(data, range).map(v => ({
      id: 'p' + v.id, quando: v.soldAt, data: (v.soldAt || '').slice(0, 10), tipo: 'Pack',
      cliente: cli(v.customerId), o: `${v.nome} · ${v.cortes} ${nicho().uns}`, valor: Number(v.total) || 0, metodo: v.method,
    }));
    return [...serv, ...prod, ...packs].sort((a, b) => String(b.quando || '').localeCompare(String(a.quando || '')));
  }, [data, from, to]);

  const revenue = getTotalRevenue(data, range);
  const tips = getTips(data, range);
  const expenses = getExpensesTotal(data, range);
  const movesIn = round2(entradasAvulsas(data, range).reduce((s, m) => s + m.valor, 0));
  const movesOut = round2(saidasDoPeriodo(data, range).filter(x => x.origem === 'caixa').reduce((s, x) => s + x.valor, 0));
  const result = round2(revenue + movesIn - expenses - movesOut);

  const fmtData = d => { try { return new Date(`${d}T12:00:00`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }).replace('.', ''); } catch { return d; } };
  return (
    <RelPagina titulo="Financeiro" periodo={periodo}>
      <Heroi rotulo="Resultado" valor={formatPrice(result)} sub={`Gorjetas ${formatPrice(tips)} · ficam ${nicho().id === 'barbearia' ? 'para os barbeiros' : 'para a equipa'}`} />
      <Numeros itens={[
        { l: 'Vendas', v: formatPrice(revenue), bom: revenue > 0 },
        { l: 'Entradas', v: formatPrice(movesIn) },
        { l: 'Despesas', v: formatPrice(expenses + movesOut), mal: expenses + movesOut > revenue + movesIn },
      ]} />
      <Cartao titulo="Vendas do período" largo>
        <Linhas vazio="Sem vendas neste período." linhas={linhas.slice(0, 80).map(l => ({
          id: l.id, a: `${l.cliente} · ${l.o}`, b: `${fmtData(l.data)} · ${l.tipo}${l.metodo ? ` · ${l.metodo}` : ''}`, c: formatPrice(l.valor),
        }))} />
      </Cartao>
    </RelPagina>
  );
}
