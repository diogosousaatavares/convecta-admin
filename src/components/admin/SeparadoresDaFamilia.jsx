import React, { useContext, useEffect, useRef } from 'react';
import { DentroDoPainel } from '@/components/AdminLayout';
import { NavLink, useLocation } from 'react-router-dom';
import { moduloIndisponivel } from '@/lib/modulos';

/*
 * Os separadores de uma familia de paginas.
 *
 * As Definicoes, as Comandas, os Relatorios e as Promocoes sao, cada uma,
 * um conjunto de paginas irmas — mas cada irma e um componente proprio,
 * alcancavel so pelo endereco. Nao havia forma de ir de uma para a outra
 * sem voltar ao menu, e era por isso que o menu tinha de as listar todas:
 * trinta e duas linhas na gaveta "Mais".
 *
 * Isto resolve as duas coisas de uma vez. Cada pagina da familia passa a
 * mostrar as irmas em cima, e o menu passa a precisar de uma linha so por
 * familia.
 *
 * Nao tem estado nem sabe nada das paginas: le o endereco, encontra a
 * familia, desenha os links. Uma pagina que nao pertenca a familia nenhuma
 * nao desenha nada.
 */

const FAMILIAS = [
  {
    prefixo: '/admin/relatorios',
    abas: [
      { to: '/admin/relatorios', label: 'Resumo', exacto: true },
      { to: '/admin/relatorios/marcacoes', label: 'Marcações' },
      { to: '/admin/relatorios/clientes', label: 'Clientes' },
      { to: '/admin/relatorios/profissionais', label: 'Equipa' },
      { to: '/admin/relatorios/financeiro', label: 'Financeiro' },
      { to: '/admin/relatorios/servicos', label: 'Serviços' },
      { to: '/admin/relatorios/produtos', label: 'Produtos e stock' },
      { to: '/admin/relatorios/fidelizacao', label: 'Fidelização' },
    ],
  },
  {
    prefixo: '/admin/comandas',
    // /admin/comandas sem nada a seguir mostra as abertas: por isso a
    // primeira aba fica acesa tambem nesse caso.
    abas: [
      { to: '/admin/comandas/abertas', label: 'Abertas', tambem: ['/admin/comandas'] },
      { to: '/admin/comandas/pendentes', label: 'Pendentes' },
      { to: '/admin/comandas/pagas', label: 'Pagas' },
      { to: '/admin/comandas/canceladas', label: 'Canceladas' },
      { to: '/admin/comandas/historico', label: 'Histórico' },
    ],
  },
  {
    prefixo: '/admin/definicoes',
    abas: [
      { to: '/admin/definicoes/negocio', label: 'Negócio', tambem: ['/admin/definicoes'] },
      { to: '/admin/definicoes/agenda', label: 'Agenda' },
      { to: '/admin/definicoes/profissionais', label: 'Profissionais' },
      { to: '/admin/definicoes/pagamentos', label: 'Pagamentos' },
      { to: '/admin/definicoes/clientes', label: 'Clientes' },
      { to: '/admin/definicoes/documentos', label: 'Documentos' },
      { to: '/admin/o-meu-site', label: 'Logo e cores da app' },
      { to: '/admin/definicoes/tema', label: 'Cores do painel' },
      { to: '/admin/definicoes/utilizadores', label: 'Utilizadores' },
      { to: '/admin/definicoes/seguranca', label: 'Segurança' },
      { to: '/admin/definicoes/parametros', label: 'Mais opções' },
    ],
  },
  {
    prefixo: '/admin/promocoes',
    abas: [
      { to: '/admin/promocoes', label: 'Promoções', exacto: true },
      { to: '/admin/promocoes/cupoes', label: 'Cupões' },
    ],
  },
];

const semBarra = (c) => (c.length > 1 && c.endsWith('/') ? c.slice(0, -1) : c);

/*
 * 22/12/2026 (Diogo: «transição estranha»): os separadores vivem no painel,
 * FORA da página que muda — não piscam nem saltam ao trocar de aba; só o
 * conteúdo por baixo faz a transição. Dentro das páginas, este componente
 * já não desenha nada (o painel trata disso).
 */
export default function SeparadoresDaFamilia({ doPainel = false }) {
  const dentro = useContext(DentroDoPainel);
  if (!doPainel && dentro) return null;
  return <Separadores />;
}

function Separadores() {
  const { pathname } = useLocation();
  const caminho = semBarra(pathname);
  const caixa = useRef(null);
  useEffect(() => {
    // A aba acesa fica sempre à vista, com um deslize suave.
    const el = caixa.current?.querySelector('.fam-tab.active');
    if (el && caixa.current) {
      const c = caixa.current; const alvo = el.offsetLeft - (c.clientWidth - el.offsetWidth) / 2;
      try { c.scrollTo({ left: Math.max(0, alvo), behavior: 'smooth' }); } catch { c.scrollLeft = alvo; }
    }
  }, [caminho]);

  const familia = FAMILIAS.find(f => caminho === f.prefixo || caminho.startsWith(f.prefixo + '/'));
  if (!familia) return null;

  /*
   * Um separador para um modulo desligado e uma porta pintada na parede:
   * quem lhe toca e mandado de volta para a agenda sem explicacao. A lista
   * de modulos por acabar esta em lib/modulos.js e e a mesma que o menu le.
   * Sobrando um separador so, nao ha para onde ir — nao se desenha nada.
   */
  const abas = familia.abas.filter(aba => !moduloIndisponivel(aba.to));
  if (abas.length < 2) return null;

  const aceso = (aba) =>
    caminho === aba.to || (aba.tambem || []).includes(caminho);

  return (
    <div className="fam-tabs" role="tablist" aria-label="Secções desta área" ref={caixa}>
      {abas.map(aba => (
        <NavLink
          key={aba.to}
          to={aba.to}
          role="tab"
          aria-selected={aceso(aba)}
          end
          /* 01/11/2026: com className em texto o NavLink juntava sozinho «active» ao
             «Resumo» (/admin/relatorios é prefixo de todas) — ficavam duas acesas. */
          className={() => `fam-tab ${aceso(aba) ? 'active' : ''}`}
        >
          {aba.label}
        </NavLink>
      ))}
    </div>
  );
}
