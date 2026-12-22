import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarPlus, CalendarX, Repeat, Star, Megaphone, Clock, X, ChevronRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { pedirDestaque } from '@/lib/destaque';

/*
 * O sino do painel: o que aconteceu na barbearia, o mesmo que chega por push
 * ao telemóvel — marcação nova, cancelada, pedido de pack, avaliação,
 * mensagem da Convecta. A base de dados escreve estes avisos sozinha
 * (supabase/AVISOS_BARBEARIA.sql); aqui só se lêem.
 *
 * 22/12/2026 (Diogo): «ninguém toca no sino». Com avisos por ver, o sino
 * abana de vez em quando e mostra o número. A lista abre por cima de tudo,
 * com o fundo esbatido, e cada aviso leva à coisa de que fala e mostra-a
 * a piscar (ver lib/destaque.js).
 */

const ICONE = { marcacao: CalendarPlus, cancelada: CalendarX, pack: Repeat, avaliacao: Star, convecta: Megaphone };
const COR = { marcacao: '#22C55E', cancelada: '#EF4444', pack: 'var(--gold-tinta, var(--gold))', avaliacao: '#F59E0B', convecta: '#3B82F6' };

function haQuanto(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso)) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  if (s < 172800) return 'ontem';
  return new Date(iso).toLocaleDateString('pt-PT', { day: 'numeric', month: 'short' }).replace('.', '');
}

/* O que o aviso diz, arrumado: quem, o quê, e o que mostrar ao carregar. */
function ler(a) {
  const depois = (t) => { const i = (t || '').indexOf(': '); return i >= 0 ? t.slice(i + 2) : ''; };
  const msg = a.mensagem || '';
  if (a.tipo === 'marcacao' || a.tipo === 'cancelada') {
    const m = /(\d{2})\/(\d{2}) às (\d{2}:\d{2})/.exec(msg);
    let dia = null;
    try { dia = new URLSearchParams((a.url || '').split('?')[1] || '').get('dia'); } catch { /* sem dia */ }
    let id = null;
    try { id = new URLSearchParams((a.url || '').split('?')[1] || '').get('m'); } catch { /* sem id */ }
    const servico = msg.split(' · ')[0];
    const quando = m ? `${m[1]}/${m[2]}, ${m[3]}` : '';
    return {
      nome: depois(a.titulo) || 'Cliente',
      linha: [a.tipo === 'cancelada' ? 'Cancelada' : null, servico, quando].filter(Boolean).join(' · '),
      destaque: { tipo: 'marcacao', id, dia, hora: m ? m[3] : null, cliente: depois(a.titulo) },
    };
  }
  if (a.tipo === 'avaliacao') {
    const estrelas = ((a.titulo || '').match(/★/g) || []).length;
    const i = msg.indexOf(': «');
    const nome = i >= 0 ? msg.slice(0, i) : msg;
    const comentario = i >= 0 ? msg.slice(i + 2) : '';
    return {
      nome: nome || 'Cliente',
      linha: `${'★'.repeat(estrelas)}${comentario ? ` ${comentario}` : ''}`,
      estrelas,
      destaque: { tipo: 'avaliacao', cliente: nome, estrelas },
    };
  }
  if (a.tipo === 'pack') return { nome: depois(a.titulo) || 'Cliente', linha: 'Pedido de pack' };
  return { nome: a.titulo, linha: msg };
}

export default function SinoAvisos({ businessId, porConfirmar = 0 }) {
  const navigate = useNavigate();
  const [aberto, setAberto] = useState(false);
  const [avisos, setAvisos] = useState([]);
  // Os que estavam por ver quando se abriu: abrir marca tudo como lido, mas
  // a lista continua a mostrá-los como novos enquanto está aberta.
  const [novos, setNovos] = useState(() => new Set());

  const carregar = () => {
    if (!businessId) return;
    supabase.from('avisos_barbearia').select('*').eq('business_id', businessId)
      .order('created_at', { ascending: false }).limit(25)
      .then(({ data }) => setAvisos(data || []), () => {});
  };

  useEffect(() => {
    carregar();
    const t = setInterval(carregar, 45000);
    const aoVoltar = () => { if (!document.hidden) carregar(); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', aoVoltar); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId]);

  useEffect(() => {
    if (!aberto) return;
    const esc = (e) => { if (e.key === 'Escape') setAberto(false); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [aberto]);

  const naoLidos = avisos.filter(a => !a.lido).length;
  const total = naoLidos + (porConfirmar > 0 ? 1 : 0);

  function abrir() {
    const vai = !aberto;
    setAberto(vai);
    if (vai) setNovos(new Set(avisos.filter(a => !a.lido).map(a => a.id)));
    if (vai && naoLidos) {
      supabase.from('avisos_barbearia').update({ lido: true }).eq('business_id', businessId).eq('lido', false)
        .then(() => setTimeout(carregar, 1500), () => {});
    }
  }

  function ir(a, info) {
    setAberto(false);
    if (info?.destaque) pedirDestaque(info.destaque);
    let url = a.url || '/admin';
    // Avisos antigos de marcações não traziam o dia: tira-se do texto.
    if (info?.destaque?.tipo === 'marcacao' && !/[?&]dia=/.test(url)) {
      const m = /(\d{2})\/(\d{2}) às/.exec(a.mensagem || '');
      if (m) {
        const criado = new Date(a.created_at || Date.now());
        let ano = criado.getFullYear();
        if (Number(m[2]) < criado.getMonth() + 1 - 6) ano += 1; // dezembro → janeiro
        const dia = `${ano}-${m[2]}-${m[1]}`;
        info.destaque.dia = dia;
        pedirDestaque(info.destaque);
        url = `/admin/agenda?dia=${dia}`;
      }
    }
    navigate(url);
  }

  const lista = avisos.map(a => ({ a, info: ler(a) }));
  const recentes = lista.filter(x => novos.has(x.a.id));
  const antes = lista.filter(x => !novos.has(x.a.id));

  const Linha = ({ a, info }) => {
    const Icone = ICONE[a.tipo] || Bell;
    const cor = COR[a.tipo] || 'var(--gold)';
    return (
      <button type="button" className={`sino-linha${novos.has(a.id) ? ' nova' : ''}`} onClick={() => ir(a, info)}>
        <span className="sino-ico" style={{ '--c': cor }}><Icone size={18} /></span>
        <span className="sino-txt">
          <span className="sino-nome">{info.nome}</span>
          {info.linha && <span className={`sino-sub${a.tipo === 'avaliacao' ? ' estrelas' : ''}`}>{info.linha}</span>}
        </span>
        <span className="sino-hora">{haQuanto(a.created_at)}</span>
      </button>
    );
  };

  return (
    <>
      <button type="button" className={`btn btn-ghost btn-icon sino-btn${total > 0 ? ' toca' : ''}`} onClick={abrir}
        aria-label={total ? `${total} avisos novos` : 'Avisos'} title="Avisos">
        <Bell size={19} className="sino-sino" />
        {total > 0 && <span className="sino-num">{total > 9 ? '9+' : total}</span>}
      </button>

      {aberto && createPortal(
        <div className="sino-palco" onClick={() => setAberto(false)}>
          <div className="sino-painel" role="dialog" aria-label="Avisos" onClick={e => e.stopPropagation()}>
            <div className="sino-topo">
              <h2>Avisos</h2>
              <button type="button" className="sino-fechar" onClick={() => setAberto(false)} aria-label="Fechar"><X size={18} /></button>
            </div>

            <div className="sino-corpo">
              {porConfirmar > 0 && (
                <button type="button" className="sino-confirmar" onClick={() => { setAberto(false); navigate('/admin/marcacoes'); }}>
                  <Clock size={18} />
                  <span>{porConfirmar} por confirmar</span>
                  <ChevronRight size={18} />
                </button>
              )}

              {avisos.length === 0 && porConfirmar === 0 && (
                <div className="sino-vazio">
                  <span><Bell size={22} /></span>
                  <b>Tudo em dia</b>
                </div>
              )}

              {recentes.length > 0 && <div className="sino-grupo">Novos</div>}
              {recentes.map(x => <Linha key={x.a.id} {...x} />)}
              {antes.length > 0 && recentes.length > 0 && <div className="sino-grupo">Anteriores</div>}
              {antes.map(x => <Linha key={x.a.id} {...x} />)}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
