import React, { useMemo, useState } from 'react';
import { dateToStr } from '@/lib/format';

/*
 * LEMBRETES POR WHATSAPP (10/12/2026, Dulce: «estão a faltar clientes»).
 *
 * Quem não deixou email não recebe o lembrete automático — e falta. Até o
 * WhatsApp automático estar ligado, isto põe as marcações de amanhã (ou de
 * hoje) numa lista: um toque abre o WhatsApp com o número e a mensagem já
 * escritos; só carregas em enviar. Fica marcado como enviado neste aparelho.
 */
const chave = id => `lemb-wa-${id}`;
const lido = id => { try { return !!localStorage.getItem(chave(id)); } catch { return false; } };
const marcar = id => { try { localStorage.setItem(chave(id), new Date().toISOString()); } catch { /* modo privado */ } };
const numeroWa = t => { const n = String(t || '').replace(/\D/g, '').replace(/^00/, ''); return n.length === 9 ? '351' + n : n.length >= 11 ? n : null; };
const semEmail = c => !String(c?.email || '').includes('@');

export default function LembretesWhatsApp({ data }) {
  const [alvo, setAlvo] = useState('amanha');
  const [todos, setTodos] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [, refazer] = useState(0);
  const dia = useMemo(() => { const d = new Date(); if (alvo === 'amanha') d.setDate(d.getDate() + 1); return dateToStr(d); }, [alvo]);
  const casa = data.business?.name || 'barbearia';
  const link = data.business?.slug ? `https://${data.business.slug}.marcacoes.app` : '';

  const linhas = useMemo(() => (data.appointments || [])
    .filter(a => a.date === dia && !a.blocked && a.customerId && !['cancelled', 'no_show', 'completed'].includes(a.status))
    .map(a => ({ a, c: (data.customers || []).find(c => c.id === a.customerId), s: (data.services || []).find(s => s.id === a.serviceId), p: (data.professionals || []).find(p => p.id === a.professionalId) }))
    .filter(x => x.c && !x.c.semCadastro)
    .sort((x, y) => String(x.a.startTime).localeCompare(String(y.a.startTime))), [data.appointments, data.customers, data.services, data.professionals, dia]);
  const visiveis = todos ? linhas : linhas.filter(x => semEmail(x.c));
  const porEnviar = visiveis.filter(x => numeroWa(x.c.phone) && !lido(x.a.id)).length;

  const texto = ({ a, c, s, p }) => {
    const nome = String(c.name || '').trim().split(/\s+/)[0];
    const quando = alvo === 'amanha' ? 'amanhã' : 'hoje';
    return `Olá${nome ? ' ' + nome : ''}! 👋 Lembrete da ${casa}: tem marcação ${quando} às ${String(a.startTime || '').slice(0, 5)}`
      + `${s?.name ? ` — ${s.name}` : ''}${p?.name ? `, com ${p.name}` : ''}.\n\n`
      + `Se não puder vir, responda a esta mensagem para remarcarmos.${link ? `\nPode ver ou remarcar aqui: ${link}` : ''}\n\nAté ${alvo === 'amanha' ? 'amanhã' : 'já'}!`;
  };

  if (!linhas.length && alvo === 'amanha' && !aberto) return null;
  return (
    <div className="card" style={{ marginBottom: 14, padding: '12px 14px' }}>
      <button type="button" onClick={() => setAberto(v => !v)}
        style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', background: 'none', border: 0, padding: 0, cursor: 'pointer', font: 'inherit', color: 'inherit', textAlign: 'left' }}>
        <span style={{ width: 30, height: 30, borderRadius: 8, background: '#25D36622', color: '#25D366', display: 'grid', placeItems: 'center', fontWeight: 700 }}>W</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>Lembretes por WhatsApp</b>
          <span style={{ display: 'block', fontSize: 12.5, opacity: .75 }}>
            {porEnviar ? `${porEnviar} ${porEnviar === 1 ? 'cliente' : 'clientes'} de ${alvo === 'amanha' ? 'amanhã' : 'hoje'} sem lembrete — envia daqui` : `Clientes de ${alvo === 'amanha' ? 'amanhã' : 'hoje'}: nada por enviar`}
          </span>
        </span>
        <span style={{ fontSize: 13, opacity: .7 }}>{aberto ? 'Fechar' : 'Abrir'}</span>
      </button>
      {aberto && (
        <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[['amanha', 'Amanhã'], ['hoje', 'Hoje']].map(([v, l]) => (
              <button key={v} type="button" className={`btn btn-sm ${alvo === v ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAlvo(v)}>{l}</button>
            ))}
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, marginLeft: 'auto' }}>
              <input type="checkbox" checked={todos} onChange={e => setTodos(e.target.checked)} /> Mostrar também quem tem email
            </label>
          </div>
          {!visiveis.length && <div style={{ fontSize: 13.5, opacity: .75, padding: '6px 0' }}>{todos ? 'Sem marcações neste dia.' : 'Todos os clientes deste dia têm email — recebem o lembrete automático.'}</div>}
          {visiveis.map(x => {
            const num = numeroWa(x.c.phone); const feito = lido(x.a.id);
            return (
              <div key={x.a.id} style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '8px 10px', borderRadius: 10, border: '1px solid var(--border, rgba(0,0,0,.1))', opacity: feito ? .6 : 1 }}>
                <b style={{ minWidth: 46, fontVariantNumeric: 'tabular-nums' }}>{String(x.a.startTime || '').slice(0, 5)}</b>
                <span style={{ flex: 1, minWidth: 140 }}>{x.c.name}{x.s?.name ? <span style={{ opacity: .7 }}> · {x.s.name}</span> : null}{semEmail(x.c) ? <span style={{ fontSize: 12, opacity: .7 }}> · sem email</span> : null}</span>
                {num
                  ? <a className={`btn btn-sm ${feito ? 'btn-secondary' : 'btn-primary'}`} href={`https://wa.me/${num}?text=${encodeURIComponent(texto(x))}`} target="_blank" rel="noreferrer"
                      onClick={() => { marcar(x.a.id); setTimeout(() => refazer(n => n + 1), 300); }}>{feito ? 'Enviado ✓ · reenviar' : 'Enviar no WhatsApp'}</a>
                  : <span style={{ fontSize: 12.5, opacity: .7 }}>sem telemóvel na ficha</span>}
              </div>
            );
          })}
          <div style={{ fontSize: 12, opacity: .65 }}>Abre o WhatsApp com a mensagem pronta; só tens de carregar em enviar. Se o cliente deixar o email, põe-no na ficha — passa a receber o lembrete sozinho.</div>
        </div>
      )}
    </div>
  );
}
