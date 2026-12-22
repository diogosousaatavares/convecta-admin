import React from 'react';
import { Link } from 'react-router-dom';
import { CreditCard, Store, ChevronRight, Check } from 'lucide-react';
import AdminPage from '@/components/admin/AdminPage';
import { useStore } from '@/hooks/useStore';
import { extraAtivo, extraIncluido } from '@/lib/extras';

/*
 * SUPLEMENTOS (19/10/2026, pedido do Diogo) — os extras que se juntam ao
 * plano. Vive no «Mais», no lugar que estava vazio ao lado das Definições.
 * Está em beta. A lista cresce: cada suplemento novo é uma linha em SUPS.
 */
export default function Suplementos() {
  const data = useStore();
  const biz = data.business;

  const estadoPagamentos = extraIncluido(biz, 'pagamentos')
    ? 'Incluído no teu plano'
    : extraAtivo(biz, 'pagamentos') ? 'Ligado' : null;

  const SUPS = [
    {
      id: 'pagamentos', icon: CreditCard, nome: 'Pagamentos online',
      desc: 'O cliente paga ao marcar. Acabam as faltas.',
      to: '/admin/pagamentos-online', estado: estadoPagamentos,
    },
    {
      // 01/11/2026: o suplemento Google Reviews (2,99 €/mês) — com o ícone do Diogo.
      id: 'avaliacoes', img: '/google-reviews/icone-192.png', nome: 'Google Reviews',
      desc: 'Mais avaliações no Google, mais clientes.',
      to: '/admin/avaliacoes-google', estado: null,
      preco: 'Grátis',
    },
    {
      id: 'novo-espaco', icon: Store, nome: 'Adição de novo espaço',
      desc: 'Um segundo negócio ou tipo no mesmo sítio.',
      to: '/admin/subscricao#segundo-tipo', estado: null,
    },
  ];

  return (
    <AdminPage title="Suplementos">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="sup">
        <p className="sup-topo">Junta ao teu plano só o que precisares.</p>

        <div className="sup-lista">
          {SUPS.map(s => (
            <Link key={s.id} to={s.to} className="sup-item">
              {s.img ? <img className="sup-img" src={s.img} alt="" /> : <span className="sup-ico"><s.icon size={22} /></span>}
              <span className="sup-txt">
                <b>{s.nome}</b>
                <span>{s.desc}</span>
              </span>
              {s.estado ? <i className="sup-sel"><Check size={13} /> Ativo</i> : s.preco ? <i className="sup-preco">{s.preco}</i> : null}
              <ChevronRight size={18} className="sup-seta" />
            </Link>
          ))}
        </div>
      </div>
    </AdminPage>
  );
}

const CSS = `
/* 22/12/2026 (Diogo): limpo — uma lista, ícones neutros, uma linha cada. */
.sup { max-width: 640px; }
@media (min-width: 1024px) { .sup { max-width: 860px; } .sup-item { min-height: 80px; padding: 14px 20px; } }
.sup-topo { margin: 0 0 14px; color: var(--text-sec); font-size: 14.5px; }
.sup-lista { display: grid; border-radius: 18px; border: 1px solid var(--border); background: var(--surface); overflow: hidden; }
.sup-item { display: flex; align-items: center; gap: 14px; min-height: 72px; padding: 12px 14px; text-decoration: none; color: var(--text); }
.sup-item + .sup-item { border-top: 1px solid var(--border); }
.sup-item:active { background: rgba(var(--veu), .04); }
.sup-img { width: 44px; height: 44px; border-radius: 13px; flex-shrink: 0; display: block; border: 1px solid var(--border); }
.sup-ico { width: 44px; height: 44px; border-radius: 13px; flex-shrink: 0; display: grid; place-items: center; color: var(--text); background: rgba(var(--veu), .06); }
.sup-txt { flex: 1; min-width: 0; display: grid; gap: 2px; }
.sup-txt > b { font-size: 16px; font-weight: 650; }
.sup-txt > span { font-size: 13.5px; color: var(--text-sec); line-height: 1.4; }
.sup-sel { font-style: normal; font-size: 12.5px; font-weight: 700; color: var(--success); display: inline-flex; align-items: center; gap: 3px; flex-shrink: 0; }
.sup-preco { font-style: normal; font-size: 12px; font-weight: 700; padding: 4px 9px; border-radius: 999px; flex-shrink: 0; color: var(--gold-tinta); background: rgba(var(--gold-rgb), .14); }
.sup-seta { color: var(--text-ter); flex-shrink: 0; }
`;
