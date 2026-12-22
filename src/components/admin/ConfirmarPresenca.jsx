import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { UserCheck, UserX, Clock } from 'lucide-react';
import { useStore } from '@/hooks/useStore';
import dataService from '@/lib/dataService';
import CheckoutModal from '@/components/admin/CheckoutModal';
import { useToast } from '@/components/ui/ToastContext';
import { formatPrice } from '@/lib/format';

/*
 * O CLIENTE APARECEU? (17/12/2026, pedido do Diogo — o caso da DG)
 *
 * Há barbearias que não confirmam nem fecham as marcações: no fim do dia a
 * agenda diz «pendente» em tudo, ninguém sabe quem veio, quem faltou nem
 * quanto entrou. Por isso, quando acaba a hora de um serviço que ainda está
 * pendente/confirmado, o painel PÁRA e pergunta:
 *
 *   · «Sim, apareceu» → escolhe como pagou (dinheiro, cartão, MB WAY…) e a
 *     marcação fica cobrada (caixa, comissão, cartão de fidelização);
 *   · «Não apareceu» → falta (conta nas faltas do cliente);
 *   · «Saltar» → deixa de bloquear e fica num botão «N por registar» até se
 *     tratar.
 *
 * O telemóvel do barbeiro também toca no fim do serviço (avisos-agora,
 * tipo «presenca»), e esse aviso abre aqui (?presenca=<id>).
 * O profissional só vê as dele; a dona vê as de todos.
 */
const CHAVE = 'cv-presenca-saltadas';
const DIAS_ATRAS = 7;
const FOLGA_MIN = 5;   // depois do fim, 5 min de folga antes de perguntar

const lerSaltadas = () => { try { return JSON.parse(localStorage.getItem(CHAVE) || '{}'); } catch { return {}; } };
const gravarSaltadas = s => { try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch { /* sem armazenamento */ } };
const fimDe = a => new Date(`${a.date}T${a.endTime || a.startTime}:00`);

export default function ConfirmarPresenca() {
  const data = useStore();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [agora, setAgora] = useState(() => Date.now());
  const [saltadas, setSaltadas] = useState(lerSaltadas);
  const [verPendentes, setVerPendentes] = useState(false);
  const [aberta, setAberta] = useState(null);       // id pedido à mão (lista ou notificação)
  const [cobrar, setCobrar] = useState(null);       // id a cobrar
  const [aGravar, setAGravar] = useState(false);

  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 60000); return () => clearInterval(t); }, []);

  // Vindo da notificação: ?presenca=<id>
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('presenca');
    if (id) {
      setAberta(id);
      const q = new URLSearchParams(location.search); q.delete('presenca');
      navigate({ pathname: location.pathname, search: q.toString() ? `?${q}` : '' }, { replace: true });
    }
  }, [location.search]);

  const porRegistar = useMemo(() => {
    const limite = agora - FOLGA_MIN * 60000, desde = agora - DIAS_ATRAS * 86400000;
    return (data.appointments || [])
      .filter(a => (a.status === 'pending' || a.status === 'confirmed') && !a.blocked && a.customerId)
      .filter(a => { const f = fimDe(a).getTime(); return f <= limite && f >= desde; })
      .filter(a => !data.isProfissional || a.professionalId === data.meuProfissionalId)
      .sort((x, y) => fimDe(x) - fimDe(y));
  }, [data.appointments, agora, data.isProfissional, data.meuProfissionalId]);

  // Limpa do «saltadas» o que já foi tratado.
  useEffect(() => {
    const vivos = new Set(porRegistar.map(a => a.id));
    const s = Object.fromEntries(Object.entries(saltadas).filter(([id]) => vivos.has(id)));
    if (Object.keys(s).length !== Object.keys(saltadas).length) { setSaltadas(s); gravarSaltadas(s); }
  }, [porRegistar]);

  const bloqueante = porRegistar.find(a => !saltadas[a.id]);
  const pendentes = porRegistar.filter(a => saltadas[a.id]);
  const atual = (aberta && (data.appointments || []).find(a => a.id === aberta)) || bloqueante || null;
  const mostrar = !!atual && !cobrar && (atual.status === 'pending' || atual.status === 'confirmed');

  const cliente = id => (data.customers || []).find(c => c.id === id);
  const pro = id => (data.professionals || []).find(p => p.id === id);
  const servico = id => (data.services || []).find(s => s.id === id);
  const fechar = () => { setAberta(null); };
  const falhou = e => toast.error ? toast.error('Não ficou registado', e?.message || String(e)) : alert(e?.message || e);

  const saltar = a => { const s = { ...saltadas, [a.id]: Date.now() }; setSaltadas(s); gravarSaltadas(s); fechar(); };
  const naoVeio = async a => {
    setAGravar(true);
    try { await dataService.marcarFalta(a.id); toast.success?.('Falta registada'); fechar(); }
    catch (e) { falhou(e); } finally { setAGravar(false); }
  };
  const veio = async a => {
    setAGravar(true);
    try {
      // Pendente (nunca confirmada): confirma-se primeiro, sem avisar o cliente de novo.
      if (a.status === 'pending') await dataService.confirmAppointment(a.id, { forcar: true, semAviso: true });
      setCobrar(a.id); setAberta(null);
    } catch (e) { falhou(e); } finally { setAGravar(false); }
  };
  const fimCobranca = async payData => {
    try {
      await dataService.cobrarMarcacao(cobrar, payData);
      toast.success?.('Registado', `${formatPrice(payData.totalConta ?? payData.total)} · ${payData.method}`);
      setCobrar(null);
    } catch (e) { falhou(e); }
  };

  const ap = cobrar ? (data.appointments || []).find(a => a.id === cobrar) : null;
  const hora = a => `${a.date.split('-').reverse().slice(0, 2).join('/')} · ${a.startTime}${a.endTime ? '–' + a.endTime : ''}`;

  /* 22/12/2026: o iPhone pinta a zona das horas com a cor do tema
     (theme-color). Com a janela aberta escurece-se também, senão fica uma
     faixa clara em gradiente lá em cima. */
  const janelaAberta = !!(mostrar || (verPendentes && !cobrar));
  useEffect(() => {
    if (!janelaAberta) return undefined;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) return undefined;
    const antes = meta.getAttribute('content');
    const bg = getComputedStyle(document.body).backgroundColor;
    const m = bg.match(/\d+(\.\d+)?/g);
    const escuro = m ? '#' + m.slice(0, 3).map(v => Math.round(Number(v) * 0.38).toString(16).padStart(2, '0')).join('') : '#3a3a3c';
    meta.setAttribute('content', escuro);
    return () => { if (antes != null) meta.setAttribute('content', antes); };
  }, [janelaAberta]);

  return (
    <>
      {pendentes.length > 0 && !mostrar && !cobrar && location.pathname !== '/admin/mais' && (
        <button type="button" className="presenca-pilula" onClick={() => setVerPendentes(true)}>
          <Clock size={15} /> {pendentes.length} {pendentes.length === 1 ? 'marcação por registar' : 'marcações por registar'}
        </button>
      )}

      {verPendentes && !mostrar && !cobrar && createPortal(
        <div className="presenca-fundo" onClick={() => setVerPendentes(false)}>
          <div className="presenca-caixa" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Marcações por registar">
            <h2>Por registar</h2>
            <p className="presenca-sub">Diz se o cliente veio e como pagou. Sem isto, a caixa e as faltas ficam erradas.</p>
            <div className="presenca-lista">
              {pendentes.map(a => (
                <button key={a.id} type="button" className="presenca-linha" onClick={() => { setVerPendentes(false); setAberta(a.id); }}>
                  <b>{cliente(a.customerId)?.name || 'Cliente'}</b>
                  <span>{a.serviceNameSnapshot || servico(a.serviceId)?.name || 'Serviço'} · {hora(a)}</span>
                </button>
              ))}
            </div>
            <button type="button" className="presenca-saltar" onClick={() => setVerPendentes(false)}>Fechar</button>
          </div>
        </div>, document.body
      )}

      {mostrar && createPortal(
        <div className="presenca-fundo presenca-bloqueia">
          <div className="presenca-caixa" role="alertdialog" aria-modal="true" aria-labelledby="presenca-t">
            <div className="presenca-etiqueta">Fim do serviço{porRegistar.length > 1 ? ` · ${porRegistar.length} por registar` : ''}</div>
            <h2 id="presenca-t">{cliente(atual.customerId)?.name || 'O cliente'} apareceu?</h2>
            <p className="presenca-sub">
              {atual.serviceNameSnapshot || servico(atual.serviceId)?.name || 'Serviço'} · {hora(atual)}
              {pro(atual.professionalId)?.name ? ` · ${pro(atual.professionalId).name}` : ''}
            </p>
            <div className="presenca-botoes">
              <button type="button" className="presenca-sim" disabled={aGravar} onClick={() => veio(atual)}><UserCheck size={20} /> Sim, apareceu</button>
              <button type="button" className="presenca-nao" disabled={aGravar} onClick={() => naoVeio(atual)}><UserX size={20} /> Não apareceu</button>
            </div>
            <button type="button" className="presenca-saltar" disabled={aGravar} onClick={() => saltar(atual)}>Saltar por agora</button>
          </div>
        </div>, document.body
      )}

      <CheckoutModal
        open={!!cobrar}
        onClose={() => setCobrar(null)}
        appointment={ap}
        customer={ap ? cliente(ap.customerId) : null}
        service={ap ? servico(ap.serviceId) : null}
        professional={ap ? pro(ap.professionalId) : null}
        onConfirm={fimCobranca}
      />

      <style>{`
        /* 22/12/2026: passa 40px para lá de cada borda — o desfoque não deixa a faixa clara em cima (atrás das horas) — e cobre também a barra de baixo. */
        .presenca-fundo { position: fixed; inset: -40px; z-index: 9000; background: rgba(0,0,0,.62); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); display: grid; place-items: center; padding: 58px; }
        .presenca-caixa { width: 100%; max-width: 420px; background: var(--surface, #141210); color: var(--text, #EDE8DF); border: 1px solid var(--border, rgba(255,255,255,.1)); border-radius: 20px; padding: 22px 20px 16px; box-shadow: 0 24px 60px rgba(0,0,0,.5); display: grid; gap: 10px; }
        .presenca-caixa h2 { margin: 0; font-family: 'Inter', system-ui, sans-serif; font-size: 21px; font-weight: 700; letter-spacing: -.02em; line-height: 1.2; }
        .presenca-etiqueta { font-size: 12px; font-weight: 700; color: var(--gold, #C9A227); letter-spacing: .02em; }
        .presenca-sub { margin: 0; font-size: 14px; color: var(--text-sec, #A8A29E); line-height: 1.45; }
        .presenca-botoes { display: grid; gap: 10px; margin-top: 6px; }
        .presenca-botoes button { min-height: 56px; border-radius: 14px; font: inherit; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 10px; cursor: pointer; border: 1px solid transparent; }
        .presenca-sim { background: #16A34A; color: #fff; }
        .presenca-nao { background: transparent; color: #EF4444; border-color: rgba(239,68,68,.5) !important; }
        .presenca-botoes button:disabled, .presenca-saltar:disabled { opacity: .6; cursor: default; }
        .presenca-saltar { background: none; border: 0; color: var(--text-sec, #A8A29E); font: inherit; font-size: 14px; font-weight: 600; padding: 10px; cursor: pointer; }
        .presenca-lista { display: grid; gap: 8px; max-height: 50vh; overflow: auto; }
        .presenca-linha { text-align: left; display: grid; gap: 2px; padding: 12px 14px; border-radius: 12px; border: 1px solid var(--border, rgba(255,255,255,.1)); background: transparent; color: inherit; font: inherit; cursor: pointer; }
        .presenca-linha span { font-size: 13px; color: var(--text-sec, #A8A29E); }
        /* 22/12/2026: à esquerda, acima da barra — à direita fica o «+» da agenda. */
        .presenca-pilula { position: fixed; left: 16px; bottom: calc(100px + env(safe-area-inset-bottom, 0px)); z-index: 8000; display: inline-flex; align-items: center; gap: 8px; padding: 11px 16px; border-radius: 999px; border: 0; background: #F59E0B; color: #1a1408; font: inherit; font-size: 14px; font-weight: 700; box-shadow: 0 8px 24px rgba(0,0,0,.35); cursor: pointer; }
        @media (min-width: 900px) { .presenca-pilula { bottom: 24px; left: auto; right: 16px; } }
      `}</style>
    </>
  );
}
