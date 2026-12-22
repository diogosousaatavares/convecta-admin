import React, { useMemo } from 'react';
import { useStore } from '@/hooks/useStore';
import { RelPagina, usePeriodo, Heroi, Numeros, Cartao, Ranking } from '@/components/admin/relatorio/Relatorio';
import { n as nicho } from '@/lib/nicho';

// 22/12/2026: o mesmo esqueleto de todos os relatórios (ver Relatorio.jsx).
export default function RepAppointments() {
  const data = useStore();
  const periodo = usePeriodo();
  const { from, to } = periodo;
  const appts = useMemo(() => data.appointments.filter(a => a.date >= from && a.date <= to && !a.blocked), [data.appointments, from, to]);
  const conta = st => appts.filter(a => a.status === st).length;
  const porPro = useMemo(() => {
    const m = {}; appts.forEach(a => { m[a.professionalId] = (m[a.professionalId] || 0) + 1; });
    return Object.entries(m).map(([id, n]) => ({ id, nome: data.professionals.find(p => p.id === id)?.name || '—', valor: n, texto: String(n) })).sort((a, b) => b.valor - a.valor);
  }, [appts, data.professionals]);
  const porSvc = useMemo(() => {
    const m = {}; appts.forEach(a => { m[a.serviceId] = (m[a.serviceId] || 0) + 1; });
    return Object.entries(m).map(([id, n]) => ({ id, nome: data.services.find(s => s.id === id)?.name || '—', valor: n, texto: String(n) })).sort((a, b) => b.valor - a.valor).slice(0, 8);
  }, [appts, data.services]);
  const faltas = conta('no_show');
  return (
    <RelPagina titulo="Marcações" periodo={periodo}>
      <Heroi rotulo="Marcações" valor={appts.length} sub={`${conta('completed')} concluídas no período`} />
      <Numeros itens={[
        { l: 'Por confirmar', v: conta('pending') },
        { l: 'Canceladas', v: conta('cancelled') },
        { l: 'Faltas', v: faltas, mal: faltas > 0 },
      ]} />
      <Cartao titulo={`Por ${nicho().pro}`}><Ranking lista={porPro} /></Cartao>
      <Cartao titulo="Por serviço"><Ranking lista={porSvc} /></Cartao>
    </RelPagina>
  );
}
