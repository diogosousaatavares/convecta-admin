import React, { useMemo } from 'react';
import { useStore } from '@/hooks/useStore';
import { paidAppointments, netOfPayment } from '@/lib/domain/finance';
import { formatPrice } from '@/lib/format';
import { round2 } from '@/lib/domain/money';
import { RelPagina, usePeriodo, Heroi, Numeros, Cartao, Ranking } from '@/components/admin/relatorio/Relatorio';

// Só marcações pagas, com o que foi mesmo cobrado (sem gorjeta).
export default function RepServices() {
  const data = useStore();
  const periodo = usePeriodo();
  const { from, to } = periodo;
  const rows = useMemo(() => {
    const pagas = paidAppointments(data, { from, to });
    return data.services.map(s => {
      const pa = pagas.filter(a => a.serviceId === s.id);
      return { s, count: pa.length, revenue: round2(pa.reduce((sum, a) => sum + netOfPayment(a), 0)) };
    }).filter(r => r.count > 0);
  }, [data, from, to]);
  const total = round2(rows.reduce((t, r) => t + r.revenue, 0));
  const vendidos = rows.reduce((t, r) => t + r.count, 0);
  const top = [...rows].sort((a, b) => b.count - a.count)[0];
  return (
    <RelPagina titulo="Serviços" periodo={periodo}>
      <Heroi rotulo="Faturação em serviços" valor={formatPrice(total)} sub={`${vendidos} serviços feitos e pagos`} />
      <Numeros itens={[
        { l: 'Mais pedido', v: top ? top.s.name : '—' },
        { l: 'Serviços diferentes', v: rows.length },
        { l: 'Média por serviço', v: formatPrice(vendidos ? total / vendidos : 0) },
      ]} />
      <Cartao titulo="O que mais rendeu">
        <Ranking lista={[...rows].sort((a, b) => b.revenue - a.revenue).map(r => ({ id: r.s.id, nome: r.s.name, sub: `${r.count}× · ${formatPrice(r.s.price)} cada`, valor: r.revenue, texto: formatPrice(r.revenue) }))} />
      </Cartao>
      <Cartao titulo="O que mais se faz">
        <Ranking lista={[...rows].sort((a, b) => b.count - a.count).map(r => ({ id: r.s.id, nome: r.s.name, valor: r.count, texto: `${r.count}×` }))} />
      </Cartao>
    </RelPagina>
  );
}
