import React, { useMemo } from 'react';
import { useStore } from '@/hooks/useStore';
import { formatPrice } from '@/lib/format';
import { paidAppointments, resumoCliente } from '@/lib/domain/finance';
import ListaPessoas from '@/components/admin/ListaPessoas';
import { RelPagina, usePeriodo, Heroi, Numeros, Cartao } from '@/components/admin/relatorio/Relatorio';

// Ativo no período = teve uma visita paga no período. Recorrente = 2+ visitas pagas.
export default function RepClients() {
  const data = useStore();
  const periodo = usePeriodo();
  const { from, to } = periodo;
  const novos = data.customers.filter(c => !c.semCadastro && (c.joinedAt || '') >= from && (c.joinedAt || '') <= to).length;
  const ativos = useMemo(() => {
    const ids = new Set(paidAppointments(data, { from, to }).map(a => a.customerId).filter(Boolean));
    return data.customers.filter(c => ids.has(c.id) && !c.semCadastro).map(c => ({ c, r: resumoCliente(data, c.id) }))
      .sort((a, b) => b.r.totalGasto - a.r.totalGasto);
  }, [data, from, to]);
  const recorrentes = ativos.filter(x => x.r.visitas >= 2).length;
  return (
    <RelPagina titulo="Clientes" periodo={periodo}>
      <Heroi rotulo="Vieram neste período" valor={ativos.length} sub={`de ${data.customers.filter(c => !c.semCadastro).length} clientes na tua lista`} />
      <Numeros itens={[
        { l: 'Novos', v: novos, bom: novos > 0 },
        { l: 'Voltaram (2+)', v: recorrentes },
        { l: 'Só 1 visita', v: ativos.length - recorrentes },
      ]} />
      <Cartao titulo="Quem mais gastou" largo>
        {ativos.length === 0 ? <p className="rp-vazio">Ninguém veio neste período.</p> : (
          <ListaPessoas linhas={ativos.slice(0, 50).map(({ c, r }) => ({
            id: c.id, nome: c.name,
            sub: `${r.visitas} ${r.visitas === 1 ? 'visita' : 'visitas'}`,
            valor: formatPrice(r.totalGasto),
            detalhe: [['Visitas', r.visitas], ['Serviços', formatPrice(r.servicos || 0)], ['Produtos', formatPrice(r.produtos || 0)], ['Packs', formatPrice(r.packs || 0)], ['Total', formatPrice(r.totalGasto)]],
          }))} />
        )}
      </Cartao>
    </RelPagina>
  );
}
