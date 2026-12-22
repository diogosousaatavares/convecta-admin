import dataService, { agendaDaBarbearia } from '@/lib/dataService';
import IndicadoresCliente from '@/components/admin/IndicadoresCliente';
import React, { useRef, useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft, ChevronRight, ChevronDown, Users, Info,
  CheckCircle2, CalendarCheck, Clock3, Lock, Check, Settings, X, CalendarDays, Calendar, List, Hourglass, Plus, CalendarPlus, Receipt, UserPlus } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useStore } from '@/hooks/useStore';
import { Modal } from '@/components/ui';
import { todayStr } from '@/lib/format';
import { Link, useNavigate } from 'react-router-dom';
import { n as nicho } from '@/lib/nicho';
import Toggle from '@/components/admin/Toggle';
import { useToast } from '@/components/ui/ToastContext';
import { esticar, FORA_INI, FORA_FIM } from '@/components/admin/AgendaCalendar';
import { diaEspecial } from '@/lib/feriados';
import { useDestaque, mesmoNome, irPara, PISCA_MS } from '@/lib/destaque';
import { quemVem, primeiroNome } from '@/lib/paraOutro';

/* A barra da confirmação automática (23/10/2026). A mesma regra que está em
   Parâmetros e em Marcações: `params.autoConfirm`, ligada por omissão. */
function BarraAutoConfirmar({ linha = false }) {
  const data = useStore();
  const toast = useToast();
  const [aGravar, setAGravar] = useState(false);
  const params = data.business?.config?.params || {};
  const ligado = params.autoConfirm !== false;
  const trocar = async () => {
    setAGravar(true);
    try { await dataService.updateConfig('params', { ...params, autoConfirm: !ligado }); toast.success(!ligado ? 'Marcações aceites automaticamente' : 'Voltas a confirmar uma a uma'); }
    catch (e) { toast.error('Não ficou gravado', e.message); }
    finally { setAGravar(false); }
  };
  if (linha) {
    return (
      <div className="agmm-interruptor">
        <span><CheckCircle2 size={19} />Marcações entram confirmadas</span>
        <Toggle checked={ligado} disabled={aGravar} onChange={trocar} />
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '0 -16px 12px', padding: '10px 16px',
      background: ligado ? 'rgba(var(--gold-rgb), .12)' : 'var(--elevated)', borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
      <CheckCircle2 size={17} style={{ color: ligado ? 'var(--gold-tinta)' : 'var(--text-ter)', flexShrink: 0 }} />
      <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{ligado ? 'Marcações entram confirmadas' : 'Confirmas cada marcação à mão'}</span>
      <Toggle checked={ligado} disabled={aGravar} onChange={trocar} />
    </div>
  );
}

/*
 * A agenda no telemovel.
 *
 * O painel no computador mostra todos os profissionais lado a lado. Num
 * telemovel isso nao cabe: cada coluna ficaria com 90px e ninguem le o nome
 * do cliente. Aqui e um profissional de cada vez, escolhido em cima, e o dia
 * inteiro em baixo — a pessoa abre a agenda ao balcao e ve logo o dia de
 * trabalho, sem arrastar nada para o lado.
 */

// Ver AgendaCalendar: a grelha e a altura seguem Definicoes -> Agenda.
// 02/12/2026: as linhas tinham 64 px fixos no CSS; agora usam SLOT_H, como as marcacoes.
const ALTURA_POR_30 = 64;
function grelhaDe(business, dateStr) {
  const { modo, passo } = agendaDaBarbearia(business, dateStr);
  const STEP = modo === 'encostado' ? 30 : Math.max(10, Math.min(120, passo));
  return { STEP, SLOT_H: Math.round(ALTURA_POR_30 * (STEP / 30)) };
}
const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const NOMES_DIA = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

const ESTADOS = {
  pending:   { nome: 'Pendente',   cor: 'pendente',   Icone: Clock3 },
  confirmed: { nome: 'Confirmada', cor: 'confirmada', Icone: CalendarCheck },
  completed: { nome: 'Concluída',  cor: 'concluida',  Icone: CheckCircle2 },
  blocked:   { nome: 'Bloqueado',  cor: 'bloqueado',  Icone: Lock },
  no_show:   { nome: 'Não compareceu', cor: 'falta',   Icone: Lock },
};

/* O circulo do profissional tem cor propria, tirada do nome. E sempre a
   mesma cor para a mesma pessoa, por isso reconhece-se de relance. */
const CORES_PRO = [
  ['#6EE7B7', '#052E1B'], ['#D8B4FE', '#3B0764'], ['#93C5FD', '#0C2A52'],
  ['#FCD34D', '#3A2A02'], ['#F9A8D4', '#4A0B2C'], ['#5EEAD4', '#052F2B'],
];
function AvatarPro({ pessoa }) {
  const nome = pessoa?.name || '';
  let h = 0;
  for (let i = 0; i < nome.length; i += 1) h = (h * 31 + nome.charCodeAt(i)) % 9973;
  const [fundo, texto] = CORES_PRO[h % CORES_PRO.length];
  const iniciais = nome.split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span className="agm-avatar" style={{ background: fundo, color: texto }}>
      {pessoa?.photoUrl ? <img src={pessoa.photoUrl} alt="" /> : (iniciais || '?')}
    </span>
  );
}

function contarDoDia(appts, proId) {
  const n = appts.filter(a => a.professionalId === proId && !a.blocked && a.status !== 'cancelled').length;
  if (n === 0) return 'Sem marcações neste dia';
  if (n === 1) return '1 marcação neste dia';
  return `${n} marcações neste dia`;
}

function paraMinutos(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function paraHoras(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}
function somaDias(ds, n) {
  const [y, m, d] = ds.split('-').map(Number);
  const x = new Date(y, m - 1, d + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Os sete dias da semana do dia escolhido, de segunda a domingo. */
function semanaDe(ds) {
  const dow = new Date(ds + 'T00:00:00').getDay();     // 0 = domingo
  const recuo = dow === 0 ? 6 : dow - 1;               // segunda e o inicio
  const segunda = somaDias(ds, -recuo);
  return Array.from({ length: 7 }, (_, i) => somaDias(segunda, i));
}

export default function AgendaTelemovel({
  date, setDate, shift,
  appts, apptsByDate,
  professionals, services, customers,
  blockMode, setBlockMode, onBlock, onSelect,
  mode, setMode,
  onNovaMarcacao,
  onNovaNaHora,
  proInicial,
  children,
  onDefinicoes,
  vistaMes,
  foraDoHorario = false,
  setForaDoHorario,
  onArrastar,
  onBloquearAgora,
}) {
  const data = useStore();
  const [proId, setProId] = useState(() => proInicial || professionals[0]?.id || '');
  const [seletorAberto, setSeletorAberto] = useState(false);
  const [legendaAberta, setLegendaAberta] = useState(false);
  // O menu hambúrguer da barra de cima (18/10/2026, à Fresha): as vistas,
  // a legenda e as definições da agenda saem do ecrã e vivem aqui.
  const [menu, setMenu] = useState(false);
  const [menuSai, setMenuSai] = useState(false);
  useEffect(() => {
    const abrir = () => { setMenuSai(false); setMenu(true); };
    window.addEventListener('convecta:menu-agenda', abrir);
    return () => window.removeEventListener('convecta:menu-agenda', abrir);
  }, []);
  const fecharMenu = (depois) => { setMenuSai(true); setTimeout(() => { setMenu(false); setMenuSai(false); depois && depois(); }, 220); };

  // Se o profissional escolhido deixar de existir (apagado, desativado),
  // volta ao primeiro em vez de mostrar uma coluna vazia sem explicacao.
  useEffect(() => {
    if (!professionals.some(p => p.id === proId)) setProId(professionals[0]?.id || '');
  }, [professionals, proId]);

  /*
   * Vindo de um aviso do sino (22/12/2026): encontra a marcação, muda para o
   * profissional dela, leva-a ao meio do ecrã e põe-na a piscar 10 s.
   */
  const [destaque, destaqueFeito] = useDestaque('marcacao');
  const [aPiscar, setAPiscar] = useState(null);
  useEffect(() => {
    if (!destaque || (destaque.dia && destaque.dia !== date)) return;
    const alvo = appts.find(a => destaque.id && a.id === destaque.id)
      || appts.filter(a => !a.blocked && a.startTime === destaque.hora)
        .find(a => !destaque.cliente || mesmoNome(customers.find(c => c.id === a.customerId)?.name, destaque.cliente))
      || appts.find(a => !a.blocked && a.startTime === destaque.hora);
    if (!alvo) return; // ainda a carregar: tenta outra vez quando chegarem
    destaqueFeito();
    if (mode && mode !== 'grid' && setMode) setMode('grid');
    if (alvo.professionalId) setProId(alvo.professionalId);
    setAPiscar(alvo.id);
    irPara(`[data-marc="${alvo.id}"]`);
    // Sem limpeza no efeito: as marcações recarregam e isso cancelava o fim.
    setTimeout(() => setAPiscar(p => (p === alvo.id ? null : p)), PISCA_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destaque, appts, date, customers]);

  const pro = professionals.find(p => p.id === proId) || professionals[0];
  const semana = useMemo(() => semanaDe(date), [date]);
  const [ano, mes] = date.split('-').map(Number);

  const dow = new Date(date + 'T00:00:00').getDay();
  // 17/12/2026: num dia especial a grelha segue o horário especial.
  const especial = diaEspecial(date, data.business.feriados, data.business.openingHours);
  const horario = especial ? { isOpen: true, ...especial } : data.business.openingHours.find(h => h.day === NOMES_DIA[dow]);
  const aberto = !!(horario && horario.isOpen);

  const { STEP, SLOT_H } = grelhaDe(data.business, date);
  /* 07/12/2026 (Dulce): com «Fora do horário» a grelha vai das 07:00 às 22:00
     e as horas fechadas também se tocam (só a equipa; o site segue o horário).
     E as marcações fora do horário nunca ficam escondidas. */
  const temHorario = (data.business.openingHours || []).some(h => h.isOpen);
  const mostra = aberto || foraDoHorario;
  const abreHor = aberto ? paraMinutos(horario.open) : 9 * 60;
  const fechaHor = aberto ? paraMinutos(horario.close) : 19 * 60;
  const doProAntes = appts.filter(a => a.professionalId === proId && (a.blocked || a.status !== 'cancelled') && a.startTime && a.endTime);
  let [abreMin, fechaMin] = foraDoHorario ? esticar(abreHor, fechaHor, FORA_INI, FORA_FIM, STEP) : [abreHor, fechaHor];
  if (mostra && doProAntes.length) [abreMin, fechaMin] = esticar(abreMin, fechaMin, Math.min(...doProAntes.map(a => paraMinutos(a.startTime))), Math.max(...doProAntes.map(a => paraMinutos(a.endTime))), STEP);
  const horas = useMemo(() => {
    if (!mostra) return [];
    const n = Math.round((fechaMin - abreMin) / STEP);
    return Array.from({ length: n }, (_, i) => paraHoras(abreMin + i * STEP));
  }, [mostra, abreMin, fechaMin, STEP]);
  const foraDaHora = h => { const m = paraMinutos(h); return !aberto || m < abreHor || m >= fechaHor; };

  const agora = new Date();
  const eHoje = date === todayStr();
  const agoraMin = agora.getHours() * 60 + agora.getMinutes();
  const linhaAgora = eHoje && agoraMin >= abreMin && agoraMin <= fechaMin
    ? ((agoraMin - abreMin) / STEP) * SLOT_H
    : null;

  const doProfissional = appts.filter(a => a.professionalId === proId && (a.blocked || a.status !== 'cancelled'));

  const toque = useRef(null);
  /* Deslizar a semana (18/10/2026): a faixa segue o dedo e, ao largar,
     sai para o lado e a semana nova entra do outro — em vez de saltar. */
  const [arrasto, setArrasto] = useState(0);        // px, enquanto o dedo está em cima
  const [comTransicao, setComTransicao] = useState(false);
  const faixa = useRef(null);
  const largura = () => faixa.current?.offsetWidth || 320;

  /* ARRASTAR UMA MARCAÇÃO (22/12/2026, Diogo). Carregar sem mexer ~0,4 s:
     a marcação levanta (vibra) e segue o dedo, a saltar de vaga em vaga.
     Ao largar noutra hora abre o «Re-agendar» já com a hora nova — o
     cliente é avisado como sempre. Mexer logo o dedo é rolar a agenda. */
  const [acoesAbertas, setAcoesAbertas] = useState(false);
  const navegarPara = useNavigate();
  const navegar = to => navegarPara(to);
  const [mover, setMover] = useState(null);            // { id, dy }
  const mov = useRef(null);
  const coluna = useRef(null);
  const ignorarClique = useRef(false);
  useEffect(() => {
    const el = coluna.current;
    if (!el) return undefined;
    // Enquanto se arrasta, a agenda não rola (só funciona com passive:false).
    const travar = e => { if (mov.current?.ativo) e.preventDefault(); };
    el.addEventListener('touchmove', travar, { passive: false });
    return () => el.removeEventListener('touchmove', travar);
  });
  const toqueInicio = (a, e) => {
    if (a.blocked || !onArrastar || a.status === 'completed') return;
    const t = e.touches[0];
    const m = { id: a.id, y0: t.clientY, x0: t.clientX, ativo: false, dy: 0 };
    m.timer = setTimeout(() => {
      m.ativo = true;
      try { navigator.vibrate?.(12); } catch { /* sem vibração */ }
      setMover({ id: a.id, dy: 0 });
    }, 380);
    mov.current = m;
  };
  const toqueMove = (e) => {
    const m = mov.current; if (!m) return;
    const t = e.touches[0];
    if (!m.ativo) {
      if (Math.abs(t.clientY - m.y0) > 8 || Math.abs(t.clientX - m.x0) > 8) { clearTimeout(m.timer); mov.current = null; }
      return;
    }
    m.dy = t.clientY - m.y0;
    setMover({ id: m.id, dy: Math.round(m.dy / SLOT_H) * SLOT_H });
  };
  const toqueFim = (a) => {
    const m = mov.current; mov.current = null;
    if (!m) return;
    clearTimeout(m.timer);
    if (!m.ativo) return;
    ignorarClique.current = true; setTimeout(() => { ignorarClique.current = false; }, 400);
    setMover(null);
    const passos = Math.round(m.dy / SLOT_H);
    if (!passos) return;
    const ini = paraMinutos(a.startTime), dur = paraMinutos(a.endTime) - ini;
    const novo = Math.max(abreMin, Math.min(fechaMin - dur, ini + passos * STEP));
    if (novo !== ini) onArrastar(a, paraHoras(novo));
  };
  const largar = (dx) => {
    const w = largura();
    if (Math.abs(dx) < 50) { setComTransicao(true); setArrasto(0); return; }
    const dir = dx < 0 ? 1 : -1;                     // 1 = semana seguinte
    setComTransicao(true); setArrasto(-dir * w);     // sai para o lado
    setTimeout(() => {
      shift(7 * dir);
      setComTransicao(false); setArrasto(dir * w);   // a nova fica do outro lado…
      requestAnimationFrame(() => requestAnimationFrame(() => { setComTransicao(true); setArrasto(0); })); // …e entra
    }, 200);
  };
  return (
    <div className="agm" data-tour="agenda">
      {acoesAbertas && createPortal(
        <>
          <div className="ag-acoes-fundo" onClick={() => setAcoesAbertas(false)} />
          <div className="ag-acoes-lista" role="menu" aria-label="Criar">
            {[
              { k: 'marcar', Ic: CalendarPlus, t: 'Nova marcação', d: 'Cliente, serviço e hora', go: () => onNovaMarcacao() },
              onBloquearAgora && { k: 'bloq', Ic: Lock, t: 'Bloquear horário', d: 'Almoço, folga, fornecedor', go: () => onBloquearAgora(proId) },
              { k: 'venda', Ic: Receipt, t: 'Venda / cobrar', d: 'Produtos e pagamentos na caixa', go: () => navegar('/admin/financeiro/caixa') },
              { k: 'cliente', Ic: UserPlus, t: 'Novo cliente', d: 'Juntar à lista de clientes', go: () => navegar('/admin/clientes?novo=1') },
            ].filter(Boolean).map((x, i) => (
              <button key={x.k} type="button" role="menuitem" className="ag-acao-item" style={{ animationDelay: `${i * 45}ms` }}
                onClick={() => { setAcoesAbertas(false); x.go(); }}>
                <span className="ag-acao-ico"><x.Ic size={18} /></span>
                <span>{x.t}<small>{x.d}</small></span>
              </button>
            ))}
          </div>
          <button type="button" className="ag-acoes-fechar vidro-amarelo" aria-label="Fechar" onClick={() => setAcoesAbertas(false)}
            style={{ width: 52, height: 52, borderRadius: 26, display: 'grid', placeItems: 'center', cursor: 'pointer' }}><X size={22} /></button>
        </>, document.body)}
      {onNovaMarcacao && mode === 'grid' && (
        <button type="button" aria-label={acoesAbertas ? 'Fechar' : 'Criar'} aria-expanded={acoesAbertas} onClick={() => setAcoesAbertas(v => !v)}
          style={{ position: 'fixed', right: 16, bottom: 'calc(98px + env(safe-area-inset-bottom, 0px))', zIndex: acoesAbertas ? 9402 : 95,
            width: 52, height: 52, borderRadius: 26, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
          className="vidro-amarelo">
          <Plus size={24} style={{ transition: 'transform 220ms ease', transform: acoesAbertas ? 'rotate(45deg)' : 'none' }} />
        </button>
      )}
      {/* ---- Titulo, mes e navegacao de dias ---- */}
      {/* 18/10/2026: o «Agenda» está ao centro na barra de cima e a
          engrenagem passou para o menu hambúrguer. Fica só o mês. */}
      <header className="agm-top agm-top-so-mes">
        <button type="button" className="agm-mes" onClick={() => (vistaMes ? setMode('mes') : setDate(todayStr()))}>{MESES[mes - 1]} {ano}</button>
      </header>

      {/* ---- A semana, de segunda a domingo ---- */}
      <div className="agm-semana" ref={faixa}
        onTouchStart={e => { toque.current = e.touches[0].clientX; setComTransicao(false); }}
        onTouchMove={e => { if (toque.current == null) return; setArrasto(e.touches[0].clientX - toque.current); }}
        onTouchEnd={e => { const dx = e.changedTouches[0].clientX - (toque.current ?? e.changedTouches[0].clientX); toque.current = null; largar(dx); }}
        onTouchCancel={() => { toque.current = null; largar(0); }}>
        <div className="agm-semana-faixa" style={{ transform: `translate3d(${arrasto}px, 0, 0)`, transition: comTransicao ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none' }}>
        {semana.map(ds => {
          const d = Number(ds.split('-')[2]);
          const diaSemana = DIAS_SEMANA[new Date(ds + 'T00:00:00').getDay()];
          const temMarcacoes = (apptsByDate[ds] || 0) > 0;
          return (
            <button
              key={ds}
              type="button"
              className={`agm-dia ${ds === date ? 'escolhido' : ''} ${ds === todayStr() ? 'hoje' : ''}`}
              onClick={() => setDate(ds)}
              aria-label={`${diaSemana} ${d}`}
              aria-pressed={ds === date}
            >
              <span className="agm-dia-nome">{diaSemana}</span>
              <span className="agm-dia-num">{d}</span>
              <span className={`agm-dia-ponto ${temMarcacoes ? 'tem' : ''}`} />
            </button>
          );
        })}
        </div>
      </div>

      {/* ---- O menu da agenda (hambúrguer) ---- */}
      {menu && createPortal(
        <div className={`agmm${menuSai ? ' sai' : ''}`} role="dialog" aria-modal="true" aria-label="Menu da agenda">
          <div className="agmm-topo">
            <h2>Vistas da agenda</h2>
            <button type="button" className="agmm-x" onClick={() => fecharMenu()} aria-label="Fechar"><X size={24} /></button>
          </div>
          <div className="agmm-vistas">
            {[['grid', 'Dia', CalendarDays], ...(vistaMes ? [['mes', 'Mês', Calendar]] : []), ['list', 'Lista', List], ['waitlist', 'Espera', Hourglass]].map(([m, l, Ic]) => (
              <button key={m} type="button" className={mode === m ? 'on' : ''} onClick={() => fecharMenu(() => setMode(m))}>
                <Ic size={22} /><span>{l}</span>
              </button>
            ))}
          </div>
          <div className="agmm-linhas">
            <button type="button" onClick={() => fecharMenu(() => setLegendaAberta(true))}><span><Info size={19} />Legenda</span><ChevronRight size={18} /></button>
            {onDefinicoes && <button type="button" data-tour="agenda-definicoes" onClick={() => fecharMenu(onDefinicoes)}><span><Settings size={19} />Definições da agenda</span><ChevronRight size={18} /></button>}
          </div>
          {/* 22/12/2026 (Diogo: «a agenda tem de ser o melhor possível»): os
              dois interruptores saíram de cima da agenda — vivem aqui. */}
          <div className="agmm-linhas">
            <BarraAutoConfirmar linha />
            {setForaDoHorario && (
              <div className="agmm-interruptor">
                <span><Clock3 size={19} />Marcar fora do horário</span>
                <Toggle checked={foraDoHorario} onChange={() => setForaDoHorario(!foraDoHorario)} />
              </div>
            )}
          </div>
        </div>, document.body)}

      {mode === 'mes' ? vistaMes : mode === 'grid' ? (
        <>
          {/* ---- Profissional + legenda ---- */}
          <div className="agm-filtros">
            <button type="button" className="agm-pro-btn" onClick={() => setSeletorAberto(true)}>
              <Users size={17} />
              <span className="agm-pro-nome">{pro ? pro.name : 'Sem profissionais'}</span>
              <ChevronDown size={17} className="agm-pro-seta" />
            </button>
          </div>


          {/* ---- A grelha do dia ---- */}
          {setForaDoHorario && foraDoHorario && (
            <button type="button" className="agm-fora-pilula" onClick={() => setForaDoHorario(false)}>
              <Clock3 size={14} /> Fora do horário · só a equipa vê <X size={14} />
            </button>
          )}
          {!mostra ? (
            /* O mesmo beco sem saida que havia no computador, e aqui e pior:
               no telemovel e o primeiro ecra que ele ve. */
            temHorario ? (
              <div className="agm-fechado">
                Fechado neste dia.
                <span>Os clientes não marcam online. Tu podes marcar na mesma.</span>
                {setForaDoHorario && <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 12 }} onClick={() => setForaDoHorario(true)}>Marcar na mesma (só a equipa)</button>}
              </div>
            ) : (
            <div className="agm-fechado">
              Ainda não definiste o horário.
              <span>Sem horário, os teus clientes não conseguem marcar.</span>
              <Link to="/admin/horarios" className="btn btn-primary btn-sm" style={{ textDecoration: 'none', marginTop: 12 }}>Definir horário agora</Link>
            </div>
            )
          ) : !pro ? (
            <div className="agm-fechado">
              Ainda não há profissionais.
              <span>Adiciona um para veres a agenda.</span>
              <Link to="/admin/profissionais" className="btn btn-primary btn-sm" style={{ textDecoration: 'none', marginTop: 12 }}>Adicionar {nicho().pro}</Link>
            </div>
          ) : (
            <div className="agm-grelha">
              <div className="agm-grelha-topo">
                <div className="agm-gutter" />
                <div className="agm-pro-cab">
                  <AvatarPro pessoa={pro} />
                  <span>{pro.name}</span>
                </div>
              </div>

              <div className="agm-grelha-corpo">
                <div className="agm-horas">
                  {horas.map(h => <div className="agm-hora" key={h} style={{ height: SLOT_H }}><span>{h}</span></div>)}
                </div>

                <div className="agm-coluna" ref={coluna}>
                  {horas.map((h, i) => (
                    <div
                      key={i}
                      className={`agm-linha ${blockMode ? 'bloqueavel' : (onNovaNaHora ? 'livre' : '')}`}
                      style={{ height: SLOT_H, ...(foraDaHora(h) ? { background: 'repeating-linear-gradient(45deg, transparent, transparent 6px, rgba(120,120,120,.08) 6px, rgba(120,120,120,.08) 12px)' } : {}) }}
                      onClick={blockMode ? () => onBlock(pro.id, h) : (onNovaNaHora ? () => onNovaNaHora(pro.id, h) : undefined)}
                    />
                  ))}

                  {((aberto && horario.breaks) || []).map((b, bi) => {
                    const ini = paraMinutos(b.start), fim = paraMinutos(b.end);
                    if (fim <= abreMin || ini >= fechaMin) return null;
                    const topo = ((Math.max(ini, abreMin) - abreMin) / STEP) * SLOT_H;
                    const alt = ((Math.min(fim, fechaMin) - Math.max(ini, abreMin)) / STEP) * SLOT_H;
                    return <div className="agm-pausa" key={bi} style={{ top: topo, height: alt }}><span>{b.start}–{b.end}</span></div>;
                  })}

                  {doProfissional.map(a => {
                    const ini = paraMinutos(a.startTime);
                    const dur = paraMinutos(a.endTime) - ini;
                    const topo = ((ini - abreMin) / STEP) * SLOT_H;
                    // Enche a vaga inteira (uma barba de 20 min às 17:30 ocupa a
                    // vaga das 17:30 toda), sem passar da marcação seguinte.
                    const fimVaga = ini + Math.ceil(dur / STEP) * STEP;
                    const seguinte = doProfissional.reduce((m, o) => {
                      const oi = paraMinutos(o.startTime);
                      return oi > ini && oi < m ? oi : m;
                    }, Infinity);
                    const fimVisto = Math.max(ini + dur, Math.min(fimVaga, seguinte));
                    const alt = Math.max(((fimVisto - ini) / STEP) * SLOT_H - 6, 44);
                    // Num bloco baixo não cabem três linhas: vai tudo em duas.
                    const curto = alt < 76;
                    const est = ESTADOS[a.blocked ? 'blocked' : a.status] || ESTADOS.pending;
                    const svc = services.find(s => s.id === a.serviceId);
                    const cli = customers.find(c => c.id === a.customerId);
                    const Icone = est.Icone;
                    return (
                      <button
                        type="button"
                        key={a.id}
                        data-marc={a.id}
                        className={`agm-bloco ${est.cor}${curto ? ' curto' : ''}${aPiscar === a.id ? ' destaque' : ''}`}
                        // 02/12/2026: o bloqueio fica por baixo das marcações (ver AgendaCalendar).
                        style={{ top: topo, height: alt, zIndex: a.blocked ? 1 : 2, ...(a.usaPack && !a.blocked ? { boxShadow: 'inset 4px 0 0 var(--gold)' } : null),
                          ...(a.cor ? { background: `color-mix(in srgb, ${a.cor} 18%, var(--surface, #fff))`, borderColor: a.cor } : null),
                          ...(mover?.id === a.id ? { transform: `translateY(${mover.dy}px) scale(1.03)`, zIndex: 30, boxShadow: '0 18px 40px rgba(0,0,0,.22)', transition: 'transform 120ms ease, box-shadow 160ms ease' } : { transition: 'transform 180ms ease' }) }}
                        onClick={() => { if (!ignorarClique.current) onSelect(a); }}
                        onTouchStart={e => toqueInicio(a, e)}
                        onTouchMove={toqueMove}
                        onTouchEnd={() => toqueFim(a)}
                        onTouchCancel={() => { const m = mov.current; if (m) clearTimeout(m.timer); mov.current = null; setMover(null); }}
                        onContextMenu={e => { if (onArrastar) e.preventDefault(); }}
                      >
                        {mover?.id === a.id && (() => {
                          const ini = paraMinutos(a.startTime), dur = paraMinutos(a.endTime) - ini;
                          const novo = Math.max(abreMin, Math.min(fechaMin - dur, ini + Math.round(mover.dy / SLOT_H) * STEP));
                          return <span className="agm-arrasto-hora">{paraHoras(novo)}</span>;
                        })()}
                        <span className="agm-bloco-barra" style={a.cor ? { background: a.cor } : undefined} />
                        <span className="agm-bloco-ico"><Icone size={18} /></span>
                        <span className="agm-bloco-hora">{a.startTime} – {a.endTime}</span>
                        <span className="agm-bloco-svc">
                          {a.usaPack && !a.blocked && <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.06em', background: 'var(--gold)', color: 'var(--on-gold)', borderRadius: 4, padding: '1px 5px', marginRight: 5, verticalAlign: 'middle' }}>PACK</span>}
                          {(() => {
                            const mb = !a.blocked && dataService.mbwayDe?.(a.id);
                            if (!mb) return null;
                            return mb.estado === 'pago'
                              ? <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.04em', borderRadius: 4, padding: '1px 5px', marginRight: 5, verticalAlign: 'middle', background: '#16a34a', color: '#fff' }}>MB WAY ✓</span>
                              : <span style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.04em', borderRadius: 4, padding: '1px 5px', marginRight: 5, verticalAlign: 'middle', background: '#f59e0b', color: '#1a1a1a' }}>MB WAY ?</span>;
                          })()}
                          {a.blocked ? (a.label || 'Bloqueado') : (svc?.name || 'Serviço')}
                        </span>
                        {!a.blocked && (
                          <span className="agm-bloco-cli">
                            {(() => { const q = quemVem(a, customers); return <>{q.vem?.nome || '—'}{q.marcou && <span className="por-outro">por {primeiroNome(q.marcou.nome)}</span>}</>; })()}
                            <IndicadoresCliente appt={a} cliente={cli} data={data} />
                          </span>
                        )}
                      </button>
                    );
                  })}

                  {linhaAgora !== null && <div className="agm-agora" style={{ top: linhaAgora }} />}
                </div>
              </div>
            </div>
          )}
        </>
      ) : children}

      {/*
       * O BOTAO FLUTUANTE SAIU.
       *
       * Era um circulo de 68px fixo no canto, por cima da agenda — e desde
       * que a barra de baixo e a pastilha dos primeiros passos existem,
       * ficavam tres coisas a disputar o mesmo canto do ecra.
       *
       * A funcao nao se perdeu, e ate ficou melhor: tocar numa hora livre da
       * grelha abre a marcacao JA NESSA HORA, em vez de abrir vazia para ele
       * escolher a hora a seguir. E o gesto natural numa agenda, e e o que a
       * concorrencia tambem faz.
       */}

      {/* ---- Escolher profissional ---- */}
      <Modal open={seletorAberto} onClose={() => setSeletorAberto(false)} title="Ver a agenda de">
        <div className="agm-lista-pro">
          {professionals.map(p => (
            <button
              type="button"
              key={p.id}
              className={`agm-lista-pro-item ${p.id === proId ? 'ativo' : ''}`}
              onClick={() => { setProId(p.id); setSeletorAberto(false); }}
            >
              <AvatarPro pessoa={p} />
              <span className="agm-lista-pro-nome">
                {p.name}
                <small>{contarDoDia(appts, p.id)}</small>
              </span>
              {p.id === proId && <Check size={18} className="agm-lista-pro-check" />}
            </button>
          ))}
        </div>
      </Modal>

      {/* ---- Legenda ---- */}
      <Modal open={legendaAberta} onClose={() => setLegendaAberta(false)} title="Legenda">
        <div className="agm-legenda-lista">
          {Object.values(ESTADOS).map(e => (
            <div className="agm-legenda-linha" key={e.cor}>
              <span className={`agm-legenda-cor ${e.cor}`} />
              <span className="agm-legenda-nome">{e.nome}</span>
              <e.Icone size={17} className="agm-legenda-ico" />
            </div>
          ))}
        </div>
        <label className={`agm-bloquear ${blockMode ? 'ativo' : ''}`}>
          <input type="checkbox" checked={blockMode} onChange={e => setBlockMode(e.target.checked)} />
          <Lock size={15} />
          Tocar numa hora livre bloqueia-a
        </label>
      </Modal>
    </div>
  );
}
