import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useLocation, Link, Navigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Plus, Printer, RefreshCw, X, Clock, ShoppingBag, Lock, Settings, Phone, Check, Banknote, AlertCircle, CalendarClock, UserX, Undo2, XCircle } from 'lucide-react';
import { useStore } from '@/hooks/useStore';
import TutorialAgenda, { jaViuTutorialAgenda } from '@/components/admin/TutorialAgenda';
import { useIsMobile } from '@/hooks/use-mobile';
import AdminLayout from '@/components/AdminLayout';
import BotaoAtualizar from '@/components/admin/BotaoAtualizar';
import PageInfo from '@/components/admin/PageInfo';
import AgendaCalendar, { rotuloDia } from '@/components/admin/AgendaCalendar';
import AgendaMes from '@/components/admin/AgendaMes';
import DefinicoesDaAgenda from '@/components/admin/DefinicoesDaAgenda';
import AgendaSidebar from '@/components/admin/AgendaSidebar';
import FaixaDias from '@/components/admin/FaixaDias';
import AgendaTelemovel from '@/components/admin/AgendaTelemovel';
import { quemVem } from '@/lib/paraOutro';
import { Card, Badge, Avatar, Button, EmptyState, Modal } from '@/components/ui';
import dataService from '@/lib/dataService';
import { useToast } from '@/components/ui/ToastContext';
import { formatDate, dateToStr, todayStr, formatPrice } from '@/lib/format';
import CheckoutModal from '@/components/admin/CheckoutModal';
import VendaAvulsoModal from '@/components/admin/VendaAvulsoModal';
import ConfirmDialog from '@/components/ConfirmDialog';
import { packsActivosDoCliente, saldoParaServico } from '@/lib/packsService';
import { nomeSemRepetir } from '@/lib/nomes';
import EscolherCliente from '@/components/admin/EscolherCliente';
import CorrigirCobranca from '@/components/admin/CorrigirCobranca';
import { pedidosPendentes } from '@/lib/orcamentosService';
import { proporNovaHora } from '@/lib/propostasService';
import { n as nicho } from '@/lib/nicho';
import JuntarExtras from '@/components/admin/JuntarExtras';
import { useConfirmar } from '@/components/ui/Confirmar';
import { fazOServico } from '@/lib/quemFaz';
import MaisServicos from '@/components/admin/MaisServicos';
// import LembretesWhatsApp from '@/components/admin/LembretesWhatsApp';  // 17/12/2026: já não se mostra
import { useGrupo, mudarDeNegocio, useCoresDasCasas } from '@/lib/grupo';
import { fechadoPorFeriado } from '@/lib/feriados';
import { guardarFeriados } from '@/lib/guardarFeriados';
import { supabase } from '@/lib/supabase';

function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function toTime(mins) { const h = Math.floor(mins / 60), m = mins % 60; return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }

// Uma marcação cancelada pelo cliente e uma cancelada pela barbearia contam-se
// de maneiras diferentes no fim do mês, e tratam-se de maneiras diferentes no
// momento. Dizer só "Cancelada" obriga o barbeiro a adivinhar.
function rotuloEstado(a) {
  if (a.aguardaPagamento && (a.status === 'pending' || a.status === 'confirmed')) return 'À espera do pagamento';
  if (a.status === 'confirmed') return 'Confirmada';
  if (a.status === 'completed') return 'Concluída';
  if (a.status === 'no_show') return 'Não compareceu';
  if (a.status === 'cancelled') {
    if (a.cancelledBy === 'cliente') return 'Cancelada pelo cliente';
    if (a.cancelledBy === 'sem_pagamento') return 'Não pagou a tempo';
    if (a.cancelledBy === 'barbearia') return `Cancelada ${nicho().pela}`;
    return 'Cancelada';
  }
  /*
   * «Pendente» não distingue duas coisas muito diferentes: uma marcação que
   * o cliente fez e espera que o barbeiro confirme, e uma hora que o
   * barbeiro propôs e espera que o cliente aceite. Quem lê a agenda precisa
   * de saber de quem é a vez.
   */
  if (a.proposta && a.proposta.resposta?.aceite !== true) {
    return a.proposta.resposta?.aceite === false ? 'Ele não pode' : 'À espera dele';
  }
  return 'Pendente';
}

// Dois clientes (ou barbeiros) com o mesmo nome apareciam iguais na lista.
// Quando o nome se repete, junta-se o telefone/email (ou a função).
export default function Agenda() {
  const [tutorial, setTutorial] = useState(() => !jaViuTutorialAgenda());
  const data = useStore();
  const telemovel = useIsMobile();
  const toast = useToast();
  const falhou = (e) => toast.error('Não ficou gravado', (e && e.message) || 'Verifica a internet e tenta outra vez.');
  // Um barbeiro com acesso proprio ve a agenda toda mas so mexe na coluna
  // dele. `so` e o id da ficha dele; para o dono e null (mexe em tudo).
  // A receção (23/10/2026) mexe em todas as colunas, como o dono.
  const so = data.isProfissional && !(data.permissoes && data.permissoes.rececao) ? data.meuProfissionalId : null;

  // Quantos pedidos de orçamento estão à espera. Só o número: o que se faz
  // com eles é nos Orçamentos.
  const [orcAEspera, setOrcAEspera] = useState(0);
  useEffect(() => {
    let vivo = true;
    const bid = data.business?.id;
    if (!bid) return;
    pedidosPendentes(bid)
      .then(r => { if (vivo) setOrcAEspera((r || []).length); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [data.business?.id]);
  // Se o dono desligou «vê a agenda toda», só aparece a coluna dele.
  const prosVisiveis = (so && data.permissoes && data.permissoes.agenda_toda === false) ? data.professionals.filter(p => p.id === so) : data.professionals;
  const podeMexer = (a) => !so || !a || a.professionalId === so;
  const soATua = () => toast.error('Só na tua coluna', 'Podes marcar, bloquear e cobrar só as tuas marcações.');
  const [date, setDate] = useState(() => {
    /*
     * O dia em que a agenda abre.
     *
     * `?dia=2026-10-15` vem dos avisos: uma notificação de uma marcação do
     * dia 15 tem de abrir no dia 15. Abrir sempre em hoje obrigava o
     * barbeiro a adivinhar a data a partir do texto do aviso e a andar
     * para a frente dia a dia — e o aviso sabe a data, só não a passava.
     */
    try {
      const d = new URLSearchParams(window.location.search).get('dia');
      if (/^\d{4}-\d{2}-\d{2}$/.test(d || '')) return d;
    } catch {}
    // Vindo da demo do site: abre no dia da marcacao que a pessoa fez la.
    try {
      const d = sessionStorage.getItem('convecta_agenda_dia');
      if (d) { sessionStorage.removeItem('convecta_agenda_dia'); return d; }
    } catch {}
    return todayStr();
  });
  /*
   * Já estar na agenda e clicar num aviso de outro dia não remonta a página,
   * por isso o `useState` acima não voltaria a correr e o dia ficava onde
   * estava. Isto é o que faz o segundo aviso funcionar como o primeiro.
   */
  const { search } = useLocation();
  useEffect(() => {
    const d = new URLSearchParams(search).get('dia');
    if (/^\d{4}-\d{2}-\d{2}$/.test(d || '')) setDate(d);
  }, [search]);

  const [mode, setMode] = useState('grid');
  /*
   * VISTAS E FILTRO (15/10/2026, à Fresha).
   * vista: 'dia' (uma coluna por profissional) · '3dias' · 'semana' (uma
   * coluna por dia, do profissional escolhido) · 'mes'. filtroPro: '' é
   * todos; em 3 dias e semana há sempre um escolhido.
   */
  const [vista, setVista] = useState(() => { try { return localStorage.getItem('convecta_agenda_vista') || 'dia'; } catch { return 'dia'; } });
  const mudarVista = (v) => { setVista(v); setMode('grid'); try { localStorage.setItem('convecta_agenda_vista', v); } catch { /* nada */ } };
  const [filtroPro, setFiltroPro] = useState('');
  const [defsAbertas, setDefsAbertas] = useState(false);
  const [blockMode, setBlockMode] = useState(false);
  const [selected, setSelected] = useState(null);
  const [quickOpen, setQuickOpen] = useState(() => {
    // «Nova marcação» noutros ecrãs abre já o formulário, em vez de largar a
    // pessoa na agenda sem saber onde carregar.
    try { return new URLSearchParams(window.location.search).get('nova') === '1'; } catch { return false; }
  });
  /*
   * O cliente pode vir já escolhido no endereço (?cliente=<id>). É assim que
   * se chega aqui a partir de «Packs → Clientes»: quem tem pack liga a
   * marcar, e quem está a olhar para o saldo dele tem de poder marcar dali
   * sem voltar atrás para o procurar outra vez na lista.
   */
  // 19/11/2026: mais serviços na mesma marcação, desta ou de outra casa do grupo.
  const [maisLinhas, setMaisLinhas] = useState([]);
  /* 07/12/2026 (Dulce): marcar fora do horário (horário VIP, sábado à tarde
     fechado online). Fica lembrado neste aparelho. O site continua a seguir
     o horário: só a equipa vê e marca nestas horas. */
  const [foraDoHorario, setForaDoHorarioEstado] = useState(() => { try { return localStorage.getItem('ag-fora-horario') === '1'; } catch { return false; } });
  const setForaDoHorario = v => { setForaDoHorarioEstado(v); try { localStorage.setItem('ag-fora-horario', v ? '1' : '0'); } catch { /* sem armazenamento */ } };
  const grupo = useGrupo();
  const casaActual = data.business?.id;
  const casasDoGrupo = (!data.isProfissional && grupo.ligado && grupo.lista.length > 1)
    ? grupo.lista : [{ id: casaActual, name: data.business?.name || '' }];
  const [quick, setQuick] = useState(() => {
    let c = '';
    try { c = new URLSearchParams(window.location.search).get('cliente') || ''; } catch { /* sem endereço */ }
    return { customerId: c, serviceId: '', professionalId: '', data: '', startTime: '', usaPack: false };
  });
  // Os packs do cliente escolhido no encaixe. Quem tem pack e liga para
  // marcar tem de o poder usar — senao o barbeiro cobrava-lhe duas vezes.
  const [packsDoCliente, setPacksDoCliente] = useState([]);
  useEffect(() => {
    let vivo = true;
    if (!quick.customerId || data.business?.packs?.ativo !== true) { setPacksDoCliente([]); return; }
    packsActivosDoCliente(quick.customerId)
      .then(p => { if (vivo) setPacksDoCliente(p); })
      .catch(() => { if (vivo) setPacksDoCliente([]); });
    return () => { vivo = false; };
  }, [quick.customerId, data.business?.packs?.ativo]);
  const saldoPackEncaixe = quick.serviceId ? saldoParaServico(packsDoCliente, quick.serviceId) : 0;
  useEffect(() => {
    // Com saldo, o pack e o normal; sem saldo, nem se oferece.
    setQuick(f => ({ ...f, usaPack: saldoPackEncaixe > 0 }));
  }, [saldoPackEncaixe]);
  const [quickError, setQuickError] = useState('');
  // 02/12/2026: tocar várias vezes em «Criar marcação» mandava vários pedidos
  // iguais para a mesma hora, que se bloqueavam uns aos outros na base de dados.
  const aGravarQuickRef = useRef(false);
  const [aGravarQuick, setAGravarQuick] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [vendaOpen, setVendaOpen] = useState(false);

  const shift = (n) => {
    const d = new Date(date + 'T00:00:00');
    if (mode === 'mes' || (mode === 'grid' && vista === 'mes')) d.setMonth(d.getMonth() + n);
    else d.setDate(d.getDate() + n * (mode !== 'grid' ? 1 : vista === 'semana' ? 7 : vista === '3dias' ? 3 : 1));
    setDate(dateToStr(d));
  };

  // Os dias e as colunas de cada vista.
  const diasDaVista = useMemo(() => {
    const d0 = new Date(date + 'T00:00:00');
    if (vista === 'semana') d0.setDate(d0.getDate() - ((d0.getDay() + 6) % 7));
    const n = vista === 'semana' ? 7 : vista === '3dias' ? 3 : 1;
    return Array.from({ length: n }, (_, i) => { const d = new Date(d0); d.setDate(d0.getDate() + i); return dateToStr(d); });
  }, [date, vista]);
  const proDaVista = filtroPro || so || prosVisiveis[0]?.id || '';
  const prosDaGrelha = filtroPro ? prosVisiveis.filter(p => p.id === filtroPro) : prosVisiveis;
  const colunasDaVista = vista === 'dia'
    ? null
    : diasDaVista.map(ds => ({ key: ds, label: rotuloDia(ds), date: ds, professionalId: proDaVista }));
  const tituloDaVista = vista === 'mes'
    ? new Date(date + 'T00:00:00').toLocaleDateString('pt-PT', { month: 'long', year: 'numeric' })
    : vista === 'dia' ? formatDate(date)
    : `${formatDate(diasDaVista[0])} – ${formatDate(diasDaVista[diasDaVista.length - 1])}`;

  // As canceladas continuam na lista de baixo, com a etiqueta a dizer quem
  // desmarcou, mas saem da grelha das horas: o lugar esta livre e tem de se
  // ver que esta livre.
  /*
   * A MESMA PESSOA NOUTRAS CASAS (23/11/2026, a Dulce).
   * Quem trabalha em várias casas do grupo vê aqui, a cinzento, o que tem
   * marcado nas outras — a agenda dela toda, sem trocar de casa. Só para ver:
   * mexe-se na casa onde está (agenda_noutras_casas, MESMA_PESSOA_NAS_CASAS).
   */
  const [outras, setOutras] = useState([]);
  const [coresCasas] = useCoresDasCasas();
  const [outraSel, setOutraSel] = useState(null);
  const [recarregarOutras, setRecarregarOutras] = useState(0);
  const [aMexerOutra, setAMexerOutra] = useState(false);
  const grupoLigado = grupo.ligado;
  useEffect(() => {
    if (!grupoLigado || !diasDaVista.length) { setOutras(o => (o.length ? [] : o)); return undefined; }
    let vivo = true;
    const de = diasDaVista[0], ate = diasDaVista[diasDaVista.length - 1];
    const mes = vista === 'mes';
    const p = mes ? { p_de: `${date.slice(0, 7)}-01`, p_ate: `${date.slice(0, 7)}-31` } : { p_de: de, p_ate: ate };
    const hm = d => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    supabase.rpc('agenda_noutras_casas', p).then(({ data: linhas, error }) => {
      if (!vivo || error) return;
      setOutras((linhas || []).map(l => {
        const i = new Date(l.start_at), f = new Date(l.end_at);
        return {
          id: `nc-${l.id}`, outraCasa: true, blocked: true, status: 'confirmed',
          professionalId: l.professional_id, date: dateToStr(i), startTime: hm(i), endTime: hm(f),
          label: [l.casa, l.bloqueio ? 'Bloqueado' : l.servico, l.cliente].filter(Boolean).join(' · '),
          cor: coresCasas[l.casa_id] || null,
          origem: { id: l.id, casaId: l.casa_id, casa: l.casa, bloqueio: !!l.bloqueio, servico: l.servico, cliente: l.cliente },
        };
      }));
    });
    return () => { vivo = false; };
  }, [grupoLigado, diasDaVista, vista, date, recarregarOutras, coresCasas]);
  /*
   * FECHAR ESTE DIA (30/11/2026, pedido do Diogo). Fecha a casa toda num dia
   * que não é feriado (24 de dezembro, uma formação): o site deixa de mostrar
   * horas. As marcações que já lá estão ficam — avisa-se quantas são.
   * Grava em settings.feriados.fechados (em todas as casas da marca).
   */
  const [aFecharDia, setAFecharDia] = useState(false);
  const feriadosCfg = data.business?.feriados || {};
  const diaFechadoAMao = (feriadosCfg.fechados || []).includes(date);
  const alternarDiaFechado = async () => {
    const varias = !data.isProfissional && grupo.ligado && grupo.lista.length > 1;
    const fechados = feriadosCfg.fechados || [];
    if (!diaFechadoAMao) {
      const jaMarcadas = data.appointments.filter(a => a.date === date && a.status !== 'cancelled' && !a.blocked).length;
      const quando = new Date(date + 'T12:00:00').toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
      const aviso = `Fechar ${quando}${varias ? ' em todas as casas' : ''}?\n\nO site deixa de mostrar horas neste dia.`
        + (jaMarcadas ? `\n\nAtenção: já tens ${jaMarcadas} ${jaMarcadas === 1 ? 'marcação' : 'marcações'} neste dia. Não são desmarcadas — avisa esses clientes.` : '');
      if (!window.confirm(aviso)) return;
    }
    setAFecharDia(true);
    try {
      await guardarFeriados({ ...feriadosCfg, fechados: diaFechadoAMao ? fechados.filter(d => d !== date) : [...fechados, date].sort() }, { varias });
      toast.success(diaFechadoAMao ? 'Dia reaberto' : 'Dia fechado', diaFechadoAMao ? 'Os clientes voltam a ver horas neste dia.' : 'O site já não mostra horas neste dia. Tu continuas a poder marcar à mão.');
    } catch (e) { falhou(e); } finally { setAFecharDia(false); }
  };
  const abrirBloco = a => {
    if (a.outraCasa) { setOutraSel({ ...a, novoInicio: a.startTime, novoFim: a.endTime }); return; }
    setSelected(a.id);
  };

  const dayAppts = data.appointments.filter(a => a.date === date);
  const dayAppstNaGrelha = [...dayAppts, ...outras.filter(a => a.date === date)].filter(a => a.status !== 'cancelled' && (!so || !data.permissoes || data.permissoes.agenda_toda !== false || a.professionalId === so));
  const apptsDaVista = useMemo(() => {
    const set = new Set(diasDaVista);
    return [...data.appointments, ...outras].filter(a => set.has(a.date) && a.status !== 'cancelled' && (!so || !data.permissoes || data.permissoes.agenda_toda !== false || a.professionalId === so));
  }, [data.appointments, outras, diasDaVista, so, data.permissoes]);
  const mesDaVista = date.slice(0, 7);
  const apptsDoMes = useMemo(() => data.appointments.filter(a => (a.date || '').startsWith(mesDaVista)), [data.appointments, mesDaVista]);
  const vendasDoDia = useMemo(
    () => (data.sales || []).filter(v => (v.date || (v.soldAt || '').slice(0, 10)) === date)
      .sort((x, y) => (x.soldAt || '').localeCompare(y.soldAt || '')),
    [data.sales, date]);
  const totalVendasDoDia = vendasDoDia.reduce((s, v) => s + Number(v.total || 0), 0);
  const apptsByDate = useMemo(() => {
    const map = {};
    data.appointments.forEach(a => { if (a.blocked || a.status !== 'cancelled') map[a.date] = (map[a.date] || 0) + 1; });
    return map;
  }, [data.appointments]);

  const [pedirConfirmacao, ConfirmacaoHora] = useConfirmar();
  const confirm = async (id, opts) => { try {
    const a = await dataService.confirmAppointment(id, opts);
    // O cliente e avisado por notificacao push (dataService.confirmAppointment).
    // Nao ha email de confirmacao — o aviso "Email enviado" era mentira.
    toast.success('Marcação confirmada');
    setSelected(null);
    } catch (e) {
      // 02/11/2026: hora à espera do pagamento online — pergunta antes de forçar.
      if (!opts?.forcar && /ainda não foi paga/.test(e?.message || '')) {
        pedirConfirmacao({ titulo: 'Confirmar sem pagamento?', texto: e.message + ' Se confirmares agora, a hora fica garantida sem o sinal.', botao: 'Confirmar na mesma', aoConfirmar: () => confirm(id, { forcar: true }) });
        return;
      }
      falhou(e);
    }
  };
  const [checkout, setCheckout] = useState(null);
  const [corrigir, setCorrigir] = useState(null);
  const attend = (id) => { setCheckout(id); setSelected(null); };
  const finishCheckout = async (payData) => { try {
    await dataService.cobrarMarcacao(checkout, payData);

    toast.success('Cobrança concluída', `${formatPrice(payData.totalConta ?? payData.total)} · ${payData.method}`);
    setCheckout(null);
    } catch (e) { falhou(e); }
  };
  const doCancel = async () => { try {
    if (cancelTarget.blocked || cancelTarget.status === 'blocked') {
      await dataService.deleteAppointment(cancelTarget.id);
      toast.success('Bloqueio removido');
    } else {
      await dataService.cancelAppointment(cancelTarget.id);
      toast.success('Marcação cancelada', `Referência ${cancelTarget.bookingRef || ''}`);
    }
    setCancelTarget(null);
    setSelected(null);
    } catch (e) { falhou(e); }
  };
  const askCancel = (a) => { setCancelTarget(a); setSelected(null); };

  /*
   * RE-AGENDAR em vez de cancelar.
   *
   * Cancelar deixa o cliente sem nada e sem resposta — e é assim que se
   * perde alguém por uma coisa que era só uma troca de horas. Aqui propõe-se
   * outra hora: ele é avisado, e aceita ou diz que não dá.
   *
   * Volta a «por confirmar» mesmo com a confirmação automática ligada. A
   * automática vale para a hora que o cliente escolheu; esta escolheu-a a
   * barbearia, e uma hora que ele não escolheu nem aceitou não está
   * confirmada coisa nenhuma.
   */
  const [reagendar, setReagendar] = useState(null);
  const [novaHora, setNovaHora] = useState({ dia: '', hora: '', motivo: '' });
  const [aReagendar, setAReagendar] = useState(false);
  const agoraLocal = () => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
  const marcarFalta = async (a) => {
    const cli = data.customers.find(c => c.id === a.customerId);
    if (!window.confirm(`${cli?.name || 'O cliente'} não compareceu?\n\nFica a contar nas faltas dele e ele recebe um aviso na app.`)) return;
    try {
      await dataService.marcarFalta(a.id);
      const faltas = data.appointments.filter(x => x.customerId === a.customerId && x.status === 'no_show').length;
      toast.success('Marcada como falta', `${cli?.name || 'O cliente'} tem ${faltas} ${faltas === 1 ? 'falta' : 'faltas'}. Foi avisado na app.`);
      setSelected(null);
    } catch (e) { falhou(e); }
  };
  const desfazerFalta = async (a) => {
    try { await dataService.desfazerFalta(a.id); toast.success('Corrigido', 'A marcação voltou a confirmada.'); setSelected(null); } catch (e) { falhou(e); }
  };
  const pedirReagendar = (a) => {
    setReagendar(a);
    setNovaHora({ dia: a.date, hora: a.startTime, motivo: '' });
    setSelected(null);
    setCancelTarget(null);
  };
  const confirmarReagendar = async () => {
    setAReagendar(true);
    try {
      await proporNovaHora(reagendar, {
        date: novaHora.dia, startTime: novaHora.hora, motivo: novaHora.motivo,
        businessId: data.business?.id, barbearia: data.business?.name,
      });
      toast.success('Hora mudada — o cliente foi avisado',
        'Fica por confirmar até ele aceitar. Se não puder, diz-te que hora quer.');
      setReagendar(null);
    } catch (e) { falhou(e); }
    finally { setAReagendar(false); }
  };

  const handleBlock = async (proId, startTime, motivo, duracao, dia) => { try {
    if (so && proId !== so) { soATua(); return; }
    /*
     * Aqui estava um window.prompt. Um prompt nativo trava o browser todo
     * enquanto esta aberto — numa auditoria bastou um para o separador
     * deixar de responder, e no telemovel nem sempre aparece. O motivo ja
     * se escreve na janela que abre ao tocar numa hora; sem motivo, o
     * bloqueio chama-se "Bloqueado" e pronto.
     */
    const label = (motivo || '').trim() || 'Bloqueado';
    const dur = Number(duracao) || 30;
    await dataService.createAppointment({
      blocked: true,
      label,
      professionalId: proId,
      date: dia || date,
      startTime,
      endTime: toTime(toMin(startTime) + dur),
      status: 'blocked'
    });
    toast.success('Horário bloqueado', `${startTime} · ${data.professionals.find(p => p.id === proId)?.name}`);
    setBlockMode(false);
    } catch (e) { falhou(e); }
  };

  // Clicar numa hora da grelha: a mesma janela do botão, já com o barbeiro e
  // a hora escolhidos. O botão continua a funcionar como antes (em branco).
  // Clicar numa hora da grelha: primeiro pergunta-se o que fazer — marcar ou
  // bloquear. O botão Encaixe (sem hora) vai direto à marcação.
  const [escolha, setEscolha] = useState(null);
  const [listaSvc, setListaSvc] = useState(false);   // {professionalId, startTime}
  const [bloqMotivo, setBloqMotivo] = useState('');
  const [aBloquear, setABloquear] = useState(false);
  const [avisoPassado, setAvisoPassado] = useState(false);
  const jaPassou = (dia, hora) => `${dia} ${hora}` < `${todayStr()} ${new Date().toTimeString().slice(0, 5)}`;
  const [bloqDur, setBloqDur] = useState('30');
  const abrirMarcacao = (professionalId, startTime, dia) => {
    setQuickError('');
    setQuick(f => ({ customerId: f.customerId || '', serviceId: '', professionalId: so || professionalId, data: dia || date, startTime, usaPack: false }));
    setMaisLinhas([]);
    setAvisoPassado(false);
    setQuickOpen(true);
  };
  const novaNaHora = (professionalId, startTime, dia) => {
    if (so && professionalId && professionalId !== so) { soATua(); return; }
    if (professionalId && startTime) { setBloqMotivo(''); setBloqDur('30'); setEscolha({ professionalId, startTime, dia: dia || date }); return; }
    abrirMarcacao(professionalId, startTime, dia);
  };

  const submitQuick = async () => {
    if (aGravarQuickRef.current) return;
    aGravarQuickRef.current = true; setAGravarQuick(true);
    try { await submitQuickUmaVez(); } finally { aGravarQuickRef.current = false; setAGravarQuick(false); }
  };
  const submitQuickUmaVez = async () => { try {
    setQuickError('');
    if (!quick.serviceId) {
      setQuickError('Seleciona um serviço');
      return;
    }
    if (!quick.customerId || !quick.serviceId || !quick.professionalId || !quick.startTime) {
      toast.error('Preenche tudo', `Cliente, serviço, ${nicho().pro} e hora são obrigatórios.`);
      return;
    }
    const svc = data.services.find(s => s.id === quick.serviceId);
    const dia = quick.data || date;
    /*
     * Marcar para uma hora que ja passou e quase sempre engano de quem
     * escreveu mal a hora — mas as vezes e de proposito, a lancar um corte
     * que ja foi feito. Por isso avisa-se, nao se proibe.
     *
     * O aviso e dentro da janela, nao num window.confirm: uma caixa nativa
     * trava o browser todo, e foi por isso que o prompt do bloqueio saiu
     * daqui a 28/09. O botao muda de nome e o segundo toque e a confirmacao.
     */
    const incompleta = maisLinhas.find(l => !l.serviceId || !l.professionalId || !l.startTime);
    if (maisLinhas.some(l => l.outra && !l.customerId)) { toast.error('Falta a pessoa', 'Num serviço «para outra pessoa», escolhe a cliente (ou carrega em «Afinal é para a mesma»).'); return; }
    if (incompleta) { toast.error('Falta um serviço por acabar', `Em cada serviço a mais escolhe o serviço, o ${nicho().pro} e a hora — ou tira-o.`); return; }
    if (jaPassou(dia, quick.startTime) && !avisoPassado) { setAvisoPassado(true); return; }
    await dataService.createAppointment({
      customerId: quick.customerId,
      serviceId: quick.serviceId,
      professionalId: quick.professionalId,
      date: dia,
      startTime: quick.startTime,
      endTime: toTime(toMin(quick.startTime) + svc.durationMinutes),
      status: 'confirmed',
      usaPack: quick.usaPack && saldoPackEncaixe > 0,
      // Extras (10/10/2026): só os ids. O preço e o nome põe-nos a base de
      // dados (zzz_marcacao_com_extras), como na app do cliente.
      extras: Object.keys(quick.extras || {}).map(id => ({ id, qtd: 1 })),
    });
    // Os serviços a mais: os desta casa como os outros; os de outra casa pela
    // base de dados, que copia a ficha da cliente para lá.
    const falhas = [];
    for (const l of maisLinhas) {
      try {
        if (l.casa === casaActual) {
          const s2 = data.services.find(x => x.id === l.serviceId);
          await dataService.createAppointment({
            customerId: (l.outra && l.customerId) || quick.customerId, serviceId: l.serviceId, professionalId: l.professionalId,
            date: dia, startTime: l.startTime, endTime: toTime(toMin(l.startTime) + (Number(s2?.durationMinutes) || 30)),
            status: 'confirmed',
          });
        } else {
          const { error } = await supabase.rpc('marcar_noutra_casa', {
            p_casa: l.casa, p_cliente: (l.outra && l.customerId) || quick.customerId, p_servico: l.serviceId, p_pro: l.professionalId,
            p_inicio: new Date(`${dia}T${l.startTime}:00`).toISOString(), p_nota: null,
          });
          if (error) throw new Error(error.message);
        }
      } catch (e) {
        const casa = casasDoGrupo.find(c => c.id === l.casa);
        falhas.push(`${l.startTime}${casa && l.casa !== casaActual ? ` (${casa.name})` : ''}: ${e.message}`);
      }
    }
    if (falhas.length) toast.error(falhas.length === 1 ? 'Um serviço ficou por marcar' : `${falhas.length} serviços ficaram por marcar`, falhas.join(' · '));
    /* 07/12/2026 (Dulce): clientes fixos — repetir de 1, 2, 3 ou 4 em 4
       semanas. Cada repetição é uma marcação normal (confirmação e lembrete
       próprios). Hora ocupada nesse dia: fica de fora e diz-se qual. */
    const cada = Number(quick.repetir) || 0;
    let repetidas = 0; const naoDeu = [];
    if (cada > 0) {
      const vezes = Math.max(2, Math.min(12, Number(quick.vezes) || 4));
      const maisDias = (ds, n) => { const d = new Date(ds + 'T12:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      for (let k = 1; k < vezes; k++) {
        const outroDia = maisDias(dia, 7 * cada * k);
        try {
          await dataService.createAppointment({
            customerId: quick.customerId, serviceId: quick.serviceId, professionalId: quick.professionalId,
            date: outroDia, startTime: quick.startTime, endTime: toTime(toMin(quick.startTime) + svc.durationMinutes), status: 'confirmed',
          });
          for (const l of maisLinhas.filter(x => x.casa === casaActual)) {
            const s2 = data.services.find(x => x.id === l.serviceId);
            await dataService.createAppointment({
              customerId: (l.outra && l.customerId) || quick.customerId, serviceId: l.serviceId, professionalId: l.professionalId,
              date: outroDia, startTime: l.startTime, endTime: toTime(toMin(l.startTime) + (Number(s2?.durationMinutes) || 30)), status: 'confirmed',
            });
          }
          repetidas++;
        } catch (e) { naoDeu.push(outroDia.split('-').reverse().slice(0, 2).join('/')); }
      }
      if (naoDeu.length) toast.error('Algumas repetições ficaram por marcar', `Hora ocupada ou indisponível: ${naoDeu.join(', ')}. Marca essas à mão.`);
    }
    setMaisLinhas([]);
    if (dia !== date) setDate(dia);
    toast.success(repetidas ? `Marcação criada + ${repetidas} repetições` : maisLinhas.length ? `Marcação criada · ${maisLinhas.length + 1 - falhas.length} serviços` : 'Marcação criada', quick.usaPack && saldoPackEncaixe > 0
      ? 'Marcação confirmada — paga com o pack do cliente.'
      : 'Marcação confirmada na agenda.');
    setQuickOpen(false);
    setQuick({ customerId: '', serviceId: '', professionalId: '', data: '', startTime: '', usaPack: false });
    } catch (e) { falhou(e); }
  };

  const selAppt = selected ? data.appointments.find(a => a.id === selected) : null;
  const selSvc = selAppt && data.services.find(s => s.id === selAppt.serviceId);
  const selCust = selAppt && data.customers.find(c => c.id === selAppt.customerId);
  const selPro = selAppt && data.professionals.find(p => p.id === selAppt.professionalId);

  const sortedList = [...dayAppts].filter(a => !a.blocked).sort((a, b) => a.startTime.localeCompare(b.startTime));

  // Lista e Lista de espera sao iguais no computador e no telemovel:
  // ficam aqui uma vez so e cada um dos dois desenhos usa-as.
  const corpoLista = (
    <>
            {mode === 'list' && (
              <Card className="card-pad">
                {sortedList.length === 0 ? (
                  <EmptyState icon={() => <Clock />} title="Sem marcações" />
                ) : (
                  <div className="ag-lista">
                    {/* Uma linha por marcação, à Fresha: hora, cliente, serviço e
                        quem faz, estado. Tocar abre o detalhe, onde estão os botões. */}
                    {sortedList.map(a => {
                      const svc = data.services.find(s => s.id === a.serviceId);
                      const cust = data.customers.find(c => c.id === a.customerId);
                      const pro = data.professionals.find(p => p.id === a.professionalId);
                      const mb = dataService.mbwayDe?.(a.id);
                      return (
                        <button key={a.id} type="button" className="ag-lista-row" onClick={() => setSelected(a.id)}>
                          <span className="ag-lista-hora">{a.startTime}</span>
                          <span className="ag-lista-txt">
                            <b>{cust?.name}</b>
                            <span>{svc?.name}{pro ? ` · ${pro.name}` : ''}</span>
                          </span>
                          <span className="ag-lista-estado">
                            <Badge variant={a.status === 'pending' ? 'warning' : a.status === 'cancelled' ? 'danger' : 'success'}>{rotuloEstado(a)}</Badge>
                            {a.usaRecompensa && <Badge variant="gold">🎁 Grátis</Badge>}
                            {a.usaPack && <Badge variant="gold">Pack</Badge>}
                            {a.pagoOnline && <Badge variant="success">Pago online</Badge>}
                            {mb && <Badge variant={mb.estado === 'pago' ? 'success' : 'warning'}>{mb.estado === 'pago' ? 'Pago MB WAY' : 'MB WAY por confirmar'}</Badge>}
                          </span>
                          <ChevronRight size={18} className="ag-lista-seta" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </Card>
            )}
            {/* «Espera» mostrava sempre «Lista de espera vazia», escrito à
                mão, mesmo com gente à espera. Abre a lista verdadeira. */}
            {mode === 'waitlist' && <Navigate to="/admin/agenda/lista-espera" />}
    </>
  );

  return (
    <AdminLayout>
      {/* 17/12/2026: tirado — os lembretes por WhatsApp saem sozinhos (API). */}
      {telemovel ? (
        /* No telemovel a agenda e outra coisa: um profissional de cada vez,
           o dia todo a vista, sem grelha larga nem barra lateral. */
        <AgendaTelemovel
          date={date}
          setDate={setDate}
          shift={shift}
          appts={dayAppstNaGrelha}
          apptsByDate={apptsByDate}
          professionals={prosVisiveis}
          services={data.services}
          customers={data.customers}
          blockMode={blockMode}
          setBlockMode={setBlockMode}
          onBlock={handleBlock}
          onSelect={abrirBloco}
          onNovaNaHora={novaNaHora}
          proInicial={so}
          mode={mode}
          setMode={setMode}
          onNovaMarcacao={() => novaNaHora('', '')}
          onDefinicoes={() => setDefsAbertas(true)}
          foraDoHorario={foraDoHorario}
          setForaDoHorario={setForaDoHorario}
          onBloquearAgora={(pid) => {
            const pro = so || pid || prosVisiveis[0]?.id;
            const agora = new Date(); const m = agora.getHours() * 60 + agora.getMinutes();
            const prox = date === todayStr() ? Math.ceil((m + 1) / 30) * 30 : 9 * 60;
            const hora = `${String(Math.floor(prox / 60) % 24).padStart(2, '0')}:${String(prox % 60).padStart(2, '0')}`;
            setBloqMotivo(''); setBloqDur('30'); setEscolha({ professionalId: pro, startTime: hora, dia: date }); setABloquear(true);
          }}
          onArrastar={(a, hora) => { setReagendar(a); setNovaHora({ dia: a.date, hora, motivo: '' }); }}
          vistaMes={<AgendaMes date={date} appts={apptsDoMes} customers={data.customers} professionals={prosVisiveis} filtroPro={so || ''} onDia={(ds) => { setDate(ds); setMode('grid'); }} />}
        >
          {corpoLista}
        </AgendaTelemovel>
      ) : (
        <>
      <div className="page-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h1>Agenda</h1>
          <div style={{ marginLeft: 'auto' }}><BotaoAtualizar /></div>
          <PageInfo
            description="Vista diária de todas as marcações organizadas por hora e profissional. Permite confirmar marcações, fazer checkout, criar bloqueios, registar encaixes e gerir o fluxo operacional do dia em tempo real."
            impact="A agenda é o coração operacional do negócio. Cada slot vazio é receita perdida. Gerir bem a agenda significa maximizar a ocupação e garantir que nenhum cliente fica esquecido."
            links={['Marcações', 'Clientes', 'Profissionais', 'Caixa', 'Encaixes', 'Bloqueios']}
          />
        </div>
        <p>Gere marcações, disponibilidade e encaixes.</p>
      </div>

      {/* Antes da agenda, de propósito: um pedido de orçamento é uma pessoa
          à espera de uma chamada, e isso vem antes de arrumar o dia. */}
      {/*
          O gesto todo — ligar, combinar, marcar — mudou-se para os
          Orçamentos, que tem porta no menu e guarda o que ficou combinado.
          Aqui fica só o aviso de que há gente à espera: a agenda é para ver
          o dia, e um formulário de outra coisa no topo roubava-lhe o lugar.
      */}
      {orcAEspera > 0 && (
        <Link to="/admin/orcamentos" style={{ textDecoration: 'none' }}>
          <Card className="card-pad" style={{ marginBottom: 16, borderLeft: '4px solid var(--gold)' }}>
            <b>{orcAEspera === 1 ? '1 pedido de orçamento à espera' : `${orcAEspera} pedidos de orçamento à espera`}</b>
          </Card>
        </Link>
      )}

      <div className="agenda-toolbar">
        <div className="ag-tb-left">
          <div className="ag-tb-nav">
            <button className="ag-nav-btn" aria-label="Dia anterior" onClick={() => shift(-1)} title="Dia anterior"><ChevronLeft size={18} /></button>
            <Button size="sm" variant="secondary" onClick={() => setDate(todayStr())}>Hoje</Button>
            <button className="ag-nav-btn" aria-label="Dia seguinte" onClick={() => shift(1)} title="Dia seguinte"><ChevronRight size={18} /></button>
          </div>
          {/*
              O botao amarelo dizia "Encaixe". Quem esta a comecar nao sabe o
              que e um encaixe — e, pior, o que ele faz e abrir uma marcacao
              normal. Passa a dizer o que faz.

              O bloqueio de horas era uma caixa de marcar solta, debaixo do
              calendario do mes, onde ninguem a procurava. Passa a ser um
              botao aqui, ao lado da accao principal, e diz-se o que fica
              ligado enquanto estiver activo.
          */}
          <div className="ag-tb-actions">
            <Button size="sm" variant="primary" onClick={() => novaNaHora('', '')}><Plus size={15} /> Nova marcação</Button>
            <button className="btn-gold-pill btn-sm" onClick={() => setVendaOpen(true)}><ShoppingBag size={15} /> Venda</button>
            <Button size="sm" variant={blockMode ? 'primary' : 'secondary'}
              onClick={() => setBlockMode(!blockMode)}
              title={blockMode ? 'A seguir, toca numa hora para a bloquear' : 'Bloquear horas (almoço, folga, formação)'}>
              <Clock size={15} /> {blockMode ? 'A bloquear — toca numa hora' : 'Bloquear tempo'}
            </Button>
            <Button size="sm" variant={foraDoHorario ? 'primary' : 'secondary'} onClick={() => setForaDoHorario(!foraDoHorario)}
              title="Mostra as horas fora do horário (das 7h às 22h) para marcares tu. Os clientes continuam a ver só o horário normal.">
              <Clock size={15} /> {foraDoHorario ? 'Fora do horário: ligado' : 'Marcar fora do horário'}
            </Button>
            {vista === 'dia' && !data.isProfissional && (
              <Button size="sm" variant="secondary" onClick={alternarDiaFechado} disabled={aFecharDia}
                title={diaFechadoAMao ? 'Volta a abrir este dia para marcações no site' : 'O site deixa de mostrar horas neste dia (todos os profissionais)'}>
                <Lock size={15} /> {aFecharDia ? 'A gravar…' : diaFechadoAMao ? 'Reabrir este dia' : 'Fechar este dia'}
              </Button>
            )}
          </div>
        </div>
        <h2 className="ag-date">{mode === 'grid' ? tituloDaVista : formatDate(date)}
          {/* 30/11/2026: feriado com a casa fechada — o site não mostra horas, aqui pode-se marcar à mão. */}
          {vista === 'dia' && fechadoPorFeriado(date, data.business?.feriados) && (
            <span title="O site de marcações não mostra horas neste dia. Aqui podes marcar à mão." style={{ display: 'inline-block', marginLeft: 10, fontSize: 13, fontWeight: 700, padding: '3px 9px', borderRadius: 999, background: 'var(--surface-2, #F3EFE6)', color: 'var(--text-sec)', verticalAlign: 'middle' }}>
              {fechadoPorFeriado(date, data.business?.feriados) === 'Fechado' ? 'Dia fechado · sem marcações online' : `Feriado · ${fechadoPorFeriado(date, data.business?.feriados)} · fechado online`}
            </span>
          )}
        </h2>
        <div className="ag-tb-right">
          {/* Eram "Dia / Semana / Mes", com dois botoes que so diziam "em breve".
              Um botao que nao faz nada e pior do que nao existir — sobretudo
              numa demonstracao. Passam a ser as tres vistas que existem mesmo. */}
          <div className="ag-viewseg" data-tour="agenda-vistas">
            {[['dia', 'Dia'], ['3dias', '3 dias'], ['semana', 'Semana'], ['mes', 'Mês']].map(([v, l]) => (
              <button key={v} className={mode === 'grid' && vista === v ? 'active' : ''} onClick={() => mudarVista(v)}>{l}</button>
            ))}
            <button className={mode === 'list' ? 'active' : ''} onClick={() => setMode('list')}>Lista</button>
            <button className={mode === 'waitlist' ? 'active' : ''} onClick={() => setMode('waitlist')}>Espera</button>
          </div>
          <button className="ag-ico-btn" aria-label="Definições da agenda" onClick={() => setDefsAbertas(true)} title="Definições da agenda" data-tour="agenda-definicoes"><Settings size={16} /></button>
          <button className="ag-ico-btn ag-so-desktop" aria-label="Imprimir agenda" onClick={() => window.print()} title="Imprimir agenda"><Printer size={16} /></button>
        </div>
      </div>

      {/* So no telemovel: o calendario do mes fica escondido e entra a faixa. */}
      <FaixaDias date={date} setDate={setDate} apptsByDate={apptsByDate} blockMode={blockMode} setBlockMode={setBlockMode} />

      {/* O tutorial dos três gestos, uma vez, na primeira abertura (15/10/2026). */}
      {tutorial && <TutorialAgenda aoTerminar={() => setTutorial(false)} />}
      {/* O filtro: quem se vê. Em Dia, «Todos» dá uma coluna por pessoa; em
          3 dias e Semana há sempre uma pessoa escolhida. */}
      {mode === 'grid' && prosVisiveis.length > 1 && (
        <div className="ag-filtro" data-tour="agenda-filtro">
          {vista === 'dia' || vista === 'mes' ? <button type="button" className={`chip${!filtroPro ? ' active' : ''}`} onClick={() => setFiltroPro('')}>Todos</button> : null}
          {prosVisiveis.map(p => (
            <button key={p.id} type="button" className={`chip${(filtroPro || (vista === 'dia' || vista === 'mes' ? '' : proDaVista)) === p.id ? ' active' : ''}`} onClick={() => setFiltroPro(p.id)}>{p.name.split(' ')[0]}</button>
          ))}
        </div>
      )}
      <div className="agenda-wrap" data-tour="agenda">
        <div>
          {mode === 'grid' && vista === 'mes' && (
            <AgendaMes date={date} appts={apptsDoMes} customers={data.customers} professionals={prosVisiveis} filtroPro={filtroPro}
              onDia={(ds) => { setDate(ds); mudarVista('dia'); }} />
          )}
          {mode === 'grid' && vista !== 'mes' && (
            <AgendaCalendar
              date={date}
              appts={vista === 'dia' ? dayAppstNaGrelha : apptsDaVista}
              professionals={prosDaGrelha}
              colunas={colunasDaVista}
              services={data.services}
              customers={data.customers}
              blockMode={blockMode}
              onBlock={handleBlock}
              onSelect={abrirBloco}
              onNovaNaHora={novaNaHora}
              foraDoHorario={foraDoHorario}
              onAbrirFora={() => setForaDoHorario(true)}
            />
          )}
          {corpoLista}

          {/* As vendas de produtos do dia. Nao sao marcacoes — nao ocupam hora
              nem barbeiro — mas fazem parte do dia e do dinheiro que entrou,
              por isso aparecem aqui por baixo da agenda. */}
          {vendasDoDia.length > 0 && (
            <Card className="card-pad" style={{ marginTop: 16 }}>
              <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
                <h3 style={{ fontSize: 15, margin: 0 }}>Vendas de produtos</h3>
                <span className="text-sec text-sm">{vendasDoDia.length} · {formatPrice(totalVendasDoDia)}</span>
              </div>
              <div className="flex-col gap-8">
                {vendasDoDia.map(v => (
                  <div key={v.id} className="flex items-center gap-12" style={{ padding: '9px 12px', background: 'var(--elevated)', borderRadius: 8, border: '1px solid var(--border)' }}>
                    {/* Cortar a string ISO dava a hora em UTC: uma venda das
                        11:03 aparecia aqui como 10:03, e na Caixa como 11:03.
                        Duas horas diferentes para a mesma venda. */}
                    <span className="text-sec text-xs" style={{ whiteSpace: 'nowrap' }}>{v.soldAt ? new Date(v.soldAt).toLocaleTimeString('pt-PT').slice(0, 5) : ''}</span>
                    <span className="flex-1 text-sm">{(v.items || []).map(i => `${i.qty}× ${i.name}`).join(', ')}</span>
                    <span className="text-sec text-xs">{data.customers.find(c => c.id === v.customerId)?.name || ''}</span>
                    <span className="fw-600 text-sm" style={{ whiteSpace: 'nowrap' }}>{formatPrice(v.total)}</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        <AgendaSidebar
          date={date}
          setDate={setDate}
          apptsByDate={apptsByDate}
          mode={mode}
          setMode={setMode}
          blockMode={blockMode}
          setBlockMode={setBlockMode}
        />
      </div>
        </>
      )}

      {/* As definições da agenda, aqui mesmo (15/10/2026): como se dividem
          as horas, até quando se pode marcar, dias diferentes. Cada bloco
          tem o seu (i). A mesma coisa que está em Definições › Agenda. */}
      <DefinicoesDaAgenda aberta={defsAbertas} fechar={() => setDefsAbertas(false)} />

      {/* 23/11/2026: o que está noutra casa — tirar ou mudar um bloqueio daqui mesmo. */}
      <Modal open={!!outraSel} onClose={() => setOutraSel(null)} title={outraSel?.origem?.bloqueio ? 'Bloqueio noutra casa' : 'Marcação noutra casa'}>
        {outraSel && (() => {
          const o = outraSel.origem || {};
          const correr = async (fn, ok) => {
            setAMexerOutra(true);
            try {
              const { error } = await fn();
              if (error) throw new Error(error.message);
              toast.success(ok);
              setOutraSel(null); setRecarregarOutras(x => x + 1);
            } catch (e) { toast.error('Não deu', e.message); } finally { setAMexerOutra(false); }
          };
          const ts = h => new Date(`${outraSel.date}T${h}:00`).toISOString();
          return (
            <div className="ag-detail">
              <div className="ag-detail-row"><span className="l">Casa</span><span className="v">{o.casa || '—'}</span></div>
              {!o.bloqueio && <div className="ag-detail-row"><span className="l">Serviço</span><span className="v">{o.servico || '—'}</span></div>}
              {!o.bloqueio && o.cliente && <div className="ag-detail-row"><span className="l">Cliente</span><span className="v">{o.cliente}</span></div>}
              {o.bloqueio ? (
                <>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, margin: '6px 0 12px' }}>
                    <div className="field" style={{ margin: 0 }}><label className="label">Das</label>
                      <input className="input" type="time" value={outraSel.novoInicio} onChange={e => setOutraSel(x => ({ ...x, novoInicio: e.target.value }))} /></div>
                    <div className="field" style={{ margin: 0 }}><label className="label">Às</label>
                      <input className="input" type="time" value={outraSel.novoFim} onChange={e => setOutraSel(x => ({ ...x, novoFim: e.target.value }))} /></div>
                  </div>
                  <div className="ag-detail-actions" style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                    <Button size="sm" variant="danger" disabled={aMexerOutra}
                      onClick={() => correr(() => supabase.rpc('tirar_bloqueio_noutra_casa', { p_id: o.id }), `Bloqueio tirado em ${o.casa}`)}>Tirar bloqueio</Button>
                    <Button size="sm" variant="primary" disabled={aMexerOutra || (outraSel.novoInicio === outraSel.startTime && outraSel.novoFim === outraSel.endTime)}
                      onClick={() => correr(() => supabase.rpc('mudar_bloqueio_noutra_casa', { p_id: o.id, p_inicio: ts(outraSel.novoInicio), p_fim: ts(outraSel.novoFim) }), `Bloqueio mudado em ${o.casa}`)}>Guardar horas</Button>
                  </div>
                </>
              ) : (
                <>
                  <div className="ag-detail-row"><span className="l">Horário</span><span className="v">{outraSel.startTime} – {outraSel.endTime}</span></div>
                  <div className="text-sm text-sec" style={{ margin: '8px 0 12px' }}>Para mudar ou cancelar uma marcação de cliente abre essa casa — assim a cliente é avisada.</div>
                  {!data.isProfissional && o.casaId && (
                    <div className="ag-detail-actions" style={{ justifyContent: 'flex-end' }}>
                      <Button size="sm" variant="primary" onClick={() => mudarDeNegocio(o.casaId).catch(e => toast.error('Não deu', e.message))}>Abrir {o.casa}</Button>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Detail modal */}
      <Modal open={!!selAppt} onClose={() => setSelected(null)} title={selAppt?.blocked ? 'Horário bloqueado' : 'Detalhe da marcação'}>
        {selAppt && (
          <div className="ag-detail">
            {selAppt.blocked ? (
              <>
                <div className="ag-detail-row"><span className="l">{nicho().Pro}</span><span className="v">{selPro?.name}</span></div>
                <div className="ag-detail-row"><span className="l">Horário</span><span className="v">{selAppt.startTime} – {selAppt.endTime}</span></div>
                <div className="ag-detail-row"><span className="l">Motivo</span><span className="v">{selAppt.label}</span></div>
                {podeMexer(selAppt) && <div className="ag-detail-actions">
                  <Button size="sm" variant="danger" onClick={() => askCancel(selAppt)}>Remover bloqueio</Button>
                </div>}
              </>
            ) : (
              <>
                {/* 22/12/2026 (Diogo): marcação para outra pessoa — quem vem e
                    quem marcou, cada um com o seu contacto. */}
                {(() => {
                  const { vem, marcou } = quemVem(selAppt, data.customers);
                  const linha = (rotulo, p, chave) => {
                    const tel = String(p?.tel || '').replace(/[^\d+]/g, '');
                    const wa = tel ? `https://wa.me/${tel.replace(/^\+/, '').replace(/^(9\d{8})$/, '351$1')}` : '';
                    return (
                      <div className="ag-pessoa" key={chave}>
                        <div className="ag-pessoa-txt">
                          <span className="ag-pessoa-rot">{rotulo}</span>
                          <span className="ag-pessoa-nome">{p?.nome || '—'}</span>
                          {tel ? <span className="ag-pessoa-tel">{p.tel}</span>
                            : p?.email ? <a className="ag-pessoa-tel" href={`mailto:${p.email}`}>{p.email}</a>
                            : <span className="ag-pessoa-tel">Sem contacto</span>}
                        </div>
                        {tel && <a className="ag-ico-btn ligar" href={`tel:${tel}`} aria-label={`Ligar para ${p.nome}`}><Phone size={19} /></a>}
                        {tel && <a className="ag-ico-btn whats" href={wa} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp de ${p.nome}`}>
                          <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.66 15L2 22l5.13-1.3A10 10 0 1 0 12 2Zm0 1.8a8.2 8.2 0 1 1-4.3 15.18l-.3-.18-3.02.77.8-2.94-.2-.32A8.2 8.2 0 0 1 12 3.8Z"/><path fill="currentColor" d="M9.1 7.3c-.2-.45-.4-.46-.6-.47h-.5a1 1 0 0 0-.72.34 3 3 0 0 0-.95 2.24c0 1.32.97 2.6 1.1 2.78.14.18 1.87 2.98 4.6 4.06 2.27.9 2.73.72 3.22.67.5-.04 1.6-.65 1.82-1.28.23-.63.23-1.17.16-1.28-.07-.11-.25-.18-.52-.32l-1.82-.9c-.25-.09-.43-.13-.61.14-.18.27-.7.89-.86 1.07-.16.18-.32.2-.59.07a7.4 7.4 0 0 1-2.18-1.35 8.2 8.2 0 0 1-1.5-1.88c-.16-.27 0-.41.12-.55l.4-.47c.14-.16.18-.27.27-.45.09-.18.05-.34-.02-.47l-.8-1.95Z"/></svg>
                        </a>}
                      </div>
                    );
                  };
                  return (
                    <div className={`ag-pessoas${marcou ? ' duas' : ''}`}>
                      {linha(marcou ? 'Vem' : 'Cliente', vem, 'vem')}
                      {marcou && linha('Marcado por', marcou, 'marcou')}
                    </div>
                  );
                })()}
                <div className="ag-detail-row"><span className="l">Serviço</span><span className="v">{selSvc?.name}</span></div>
                <div className="ag-detail-row"><span className="l">{nicho().Pro}</span><span className="v">{selPro?.name}</span></div>
                <div className="ag-detail-row"><span className="l">Horário</span><span className="v">{selAppt.startTime} – {selAppt.endTime}</span></div>
                <div className="ag-detail-row"><span className="l">Referência</span><span className="v">{selAppt.bookingRef}</span></div>
                <div className="ag-detail-row"><span className="l">Estado</span><span className="v"><Badge variant={selAppt.status === 'pending' ? 'warning' : selAppt.status === 'cancelled' ? 'danger' : 'success'}>{rotuloEstado(selAppt)}</Badge></span></div>
                {selAppt.usaRecompensa && (
                  <div className="ag-detail-row">
                    <span className="l">Pagamento</span>
                    <span className="v v-ouro">{nicho().premio} do cartão</span>
                  </div>
                )}
                {selAppt.pagoOnline && (
                  <div className="ag-detail-row">
                    <span className="l">Pago online</span>
                    <span className="v v-ok">{formatPrice(selAppt.pagoOnline.valor)}</span>
                  </div>
                )}
                {(() => {
                  const mb = dataService.mbwayDe?.(selAppt.id);
                  if (!mb) return null;
                  return (
                    <div className="ag-detail-row">
                      <span className="l">MB WAY</span>
                      <span className="v" style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        {mb.estado === 'pago'
                          ? <Badge variant="success">Pago · {formatPrice(mb.valor)}</Badge>
                          : <>
                              <Badge variant="warning">Por confirmar · {formatPrice(mb.valor)}</Badge>
                              <Button size="sm" variant="primary" onClick={async () => {
                                try { await dataService.confirmarMbway(mb.pagamento.id); toast.success('Pagamento confirmado'); }
                                catch (e) { toast.error('Não foi possível confirmar', e.message); }
                              }}>Recebi</Button>
                            </>}
                      </span>
                    </div>
                  );
                })()}
                <JuntarExtras appointment={selAppt} toast={toast} />
                {selAppt.usaPack && (
                  <div className="ag-detail-row">
                    <span className="l">Pagamento</span>
                    <span className="v v-ouro">Pack mensal · já pago</span>
                  </div>
                )}
                {!podeMexer(selAppt) && <div className="text-sec text-sm mt-8">Marcação de {nicho().id === 'barbearia' ? 'outro barbeiro' : 'outro profissional'} — só o próprio ou o dono a podem mudar.</div>}
                {selAppt.status === 'completed' && selAppt.payment && (
                  <div className="ag-detail-row">
                    <span className="l">Pago</span>
                    <span className="v">{selAppt.paymentMethod || '—'} · {formatPrice(Number(selAppt.payment.total) || 0)}{selAppt.payment.correcoes?.length ? ' · corrigido' : ''}</span>
                  </div>
                )}
                {/* 17/12/2026 (Diogo: «está muito pequenino, está confuso»): botões grandes,
                    com ícone e o nome inteiro; a ação principal ocupa a linha toda. */}
                {podeMexer(selAppt) && <div className="ag-acoes">
                  {/* 23/10/2026: depois de cobrada também se corrige — método, valor — e se reagenda (a hora errada). */}
                  {selAppt.status === 'completed' && selAppt.payment && <button type="button" className="ag-acao" onClick={() => { setSelected(null); setCorrigir(selAppt.id); }}><AlertCircle size={18} />Houve algum erro?</button>}
                  {selAppt.status !== 'cancelled' && !selAppt.blocked && <button type="button" className="ag-acao" onClick={() => pedirReagendar(selAppt)}><CalendarClock size={18} />Reagendar</button>}
                  {/* 02/12/2026: não compareceu — depois da hora de início; conta nas faltas e avisa o cliente. */}
                  {['pending', 'confirmed'].includes(selAppt.status) && !selAppt.blocked && selAppt.customerId && `${selAppt.date}T${selAppt.startTime}` <= agoraLocal() && (
                    <button type="button" className="ag-acao aviso" onClick={() => marcarFalta(selAppt)}><UserX size={18} />Não compareceu</button>
                  )}
                  {selAppt.status === 'no_show' && <button type="button" className="ag-acao" onClick={() => desfazerFalta(selAppt)}><Undo2 size={18} />Afinal veio</button>}
                  {selAppt.status !== 'cancelled' && selAppt.status !== 'completed' && selAppt.status !== 'no_show' && <button type="button" className="ag-acao perigo" onClick={() => askCancel(selAppt)}><XCircle size={18} />Cancelar</button>}
                  {/* 17/12/2026: o botão amarelo vai para o fim — preenche o lugar vazio à direita (perto do polegar). */}
                  {selAppt.status === 'pending' && <button type="button" className="ag-acao principal" onClick={() => confirm(selAppt.id)}><Check size={19} />Confirmar</button>}
                  {selAppt.status === 'confirmed' && <button type="button" className="ag-acao principal" onClick={() => attend(selAppt.id)}><Banknote size={19} />Cobrar</button>}
                </div>}
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Clicou numa hora: marcar ou bloquear? */}
      <Modal open={!!escolha} onClose={() => { setEscolha(null); setABloquear(false); }} title={escolha ? `${escolha.startTime} · ${data.professionals.find(p => p.id === escolha.professionalId)?.name || ''}` : ''}>
        {escolha && (
          <div className="ag-detail">
            {/* Duas escolhas e mais nada (15/10/2026, à Fresha). Os campos do
                bloqueio só aparecem depois de escolher «Bloquear». */}
            {!aBloquear ? (
              <div className="ag-escolha">
                <button type="button" className="ag-escolha-btn" onClick={() => { const e = escolha; setEscolha(null); abrirMarcacao(e.professionalId, e.startTime, e.dia); }}><Plus size={20} /><b>Nova marcação</b></button>
                <button type="button" className="ag-escolha-btn" onClick={() => setABloquear(true)}><Lock size={20} /><b>Bloquear horário</b></button>
              </div>
            ) : (
              <>
                {/* 22/12/2026: bloquear no mesmo estilo da nova marcação. */}
                <div className="nm-quando">
                  <label><span>A partir de</span><input className="input" type="time" step="300" value={escolha.startTime} onChange={e => setEscolha(x => ({ ...x, startTime: e.target.value }))} /></label>
                  <label><span>Duração</span>
                    <select className="input" value={bloqDur} onChange={e => setBloqDur(e.target.value)}>
                      {[['30', '30 min'], ['60', '1 h'], ['90', '1 h 30'], ['120', '2 h'], ['180', '3 h'], ['240', '4 h'], ['480', 'Dia todo']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </label>
                </div>
                <div className="bq-motivos">
                  {['Almoço', 'Folga', 'Fornecedor', 'Pessoal'].map(m => (
                    <button key={m} type="button" className={bloqMotivo === m ? 'on' : ''} onClick={() => setBloqMotivo(bloqMotivo === m ? '' : m)}>{m}</button>
                  ))}
                </div>
                <input className="input" placeholder="Ou escreve o motivo (opcional)" value={['Almoço', 'Folga', 'Fornecedor', 'Pessoal'].includes(bloqMotivo) ? '' : bloqMotivo} onChange={e => setBloqMotivo(e.target.value)} style={{ marginBottom: 14 }} />
                <div className="ck-botoes">
                  <button type="button" className="nm-criar" onClick={async () => { const e = escolha; setEscolha(null); await handleBlock(e.professionalId, e.startTime, bloqMotivo.trim(), bloqDur, e.dia); setBloqMotivo(''); }}>Bloquear {escolha.startTime}</button>
                  <button type="button" className="cd-voltar" onClick={() => { setEscolha(null); setABloquear(false); }}>Cancelar</button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>

      {/* Quick booking modal */}
      <Modal open={quickOpen} onClose={() => setQuickOpen(false)} title={quick.startTime ? `Nova marcação · ${quick.startTime}` : 'Nova marcação'}>
        <div className="ag-detail">
          <div className="field">
            <label className="label">Cliente</label>
            <EscolherCliente clientes={(data.customers || []).filter(c => !c.semCadastro)} value={quick.customerId} onChange={id => setQuick(f => ({ ...f, customerId: id }))} />
            {(() => {
              /* 07/12/2026: sem email = sem confirmação e sem lembrete. Avisa-se aqui, com o campo para o pôr já. */
              const c = quick.customerId && (data.customers || []).find(x => x.id === quick.customerId);
              if (!c || c.semCadastro || String(c.email || '').trim()) return null;
              return <AvisoSemEmail cliente={c} />;
            })()}
            {/* 23/10/2026: o turista, o que passa uma vez — marca-se sem ficha. */}
            {!quick.customerId && (
              <Button variant="secondary" block style={{ marginTop: 8 }}
                onClick={async () => { try { const c = await dataService.clienteSemCadastro(); setQuick(f => ({ ...f, customerId: c.id })); } catch (e) { setQuickError(e.message); } }}>
                Sem cadastro
              </Button>
            )}
            {(data.customers || []).find(c => c.id === quick.customerId)?.semCadastro && (
              <div className="text-sm mt-8" style={{ color: 'var(--text-sec)' }}>Marcação sem ficha: conta na receita e na comissão, não dá carimbos.</div>
            )}
          </div>
          {/* 22/12/2026 (Diogo: «premium»): escolher a tocar, não em listas. */}
          <div className="field">
            <label className="label">Serviço</label>
            {/* 22/12/2026 (Diogo): um botão simples; toca e abre a lista. */}
            {(() => {
              const sv = data.services.find(x => x.id === quick.serviceId);
              return (
                <>
                  <button type="button" className={`nm-escolher${sv ? ' cheio' : ''}`} onClick={() => setListaSvc(v => !v)} aria-expanded={listaSvc}>
                    <span>{sv ? <><b>{sv.name}</b><small>{Number(sv.durationMinutes) || 30} min · {formatPrice(Number(sv.price) || 0)}</small></> : 'Escolher o serviço'}</span>
                    <ChevronRight size={18} style={{ transform: listaSvc ? 'rotate(90deg)' : 'none', transition: 'transform 200ms ease' }} />
                  </button>
                  {listaSvc && (
                    <div className="nm-lista">
                      {data.services.filter(x => x.isActive && !x.extra).map(x => (
                        <button key={x.id} type="button" className={quick.serviceId === x.id ? 'on' : ''}
                          onClick={() => { setQuick(f => ({ ...f, serviceId: x.id })); setQuickError(''); setListaSvc(false); }}>
                          <span>{x.name}</span><small>{Number(x.durationMinutes) || 30} min · {formatPrice(Number(x.price) || 0)}</small>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}
            {quickError && <div className="text-sm mt-8" style={{ color: 'var(--error)' }}>{quickError}</div>}
          </div>
          {!so && (
            <div className="field">
              <label className="label">{nicho().Pro}</label>
              <div className="nm-pros">
                {data.professionals.filter(p => fazOServico(data.services.find(s => s.id === quick.serviceId), p.id)).map(p => (
                  <button key={p.id} type="button" className={`nm-pro${quick.professionalId === p.id ? ' on' : ''}`} onClick={() => setQuick(f => ({ ...f, professionalId: p.id }))}>
                    <Avatar name={p.name} size="sm" /><span>{nomeSemRepetir(data.professionals, p, p.role || p.email).split(' ')[0]}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="nm-quando">
            <label><span>Dia</span><input type="date" className="input" value={quick.data || date} onChange={e => { setQuick(f => ({ ...f, data: e.target.value })); setAvisoPassado(false); }} /></label>
            <label><span>Hora</span><input type="time" step="300" className="input" value={quick.startTime} onChange={e => { setQuick(f => ({ ...f, startTime: e.target.value })); setAvisoPassado(false); }} /></label>
          </div>
          {/* 07/12/2026 (Dulce): clientes fixos. */}
          <div className="nm-repetir">
            <span>Repetir</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <select className="select" style={{ flex: 2 }} value={quick.repetir || '0'} onChange={e => setQuick(f => ({ ...f, repetir: e.target.value }))}>
                <option value="0">Não repete</option>
                <option value="1">Todas as semanas</option>
                <option value="2">De 2 em 2 semanas</option>
                <option value="3">De 3 em 3 semanas</option>
                <option value="4">De 4 em 4 semanas</option>
              </select>
              {Number(quick.repetir) > 0 && (
                <select className="select" style={{ flex: 1 }} value={quick.vezes || '4'} onChange={e => setQuick(f => ({ ...f, vezes: e.target.value }))}>
                  {[2, 3, 4, 5, 6, 8, 10, 12].map(n => <option key={n} value={n}>{n} vezes</option>)}
                </select>
              )}
            </div>
          </div>
          {(
            <MaisServicos
              linhas={maisLinhas} setLinhas={setMaisLinhas}
              casaActual={casaActual} casas={casasDoGrupo}
              servicosAqui={data.services.filter(s => s.isActive && !s.extra)}
              prosAqui={data.professionals.filter(p => !so || p.id === so)}
              fimPrincipal={(() => { const sv = data.services.find(s => s.id === quick.serviceId); return sv ? toTime(toMin(quick.startTime) + (Number(sv.durationMinutes) || 30)) : ''; })()}
              proPrincipal={quick.professionalId}
              pronto={!!(quick.serviceId && quick.professionalId && quick.startTime)}
              rotuloCasa={c => c.name || c.localidade || 'Casa'}
              clientes={(data.customers || []).filter(c => !c.semCadastro)}
            />
          )}
          {(() => {
            /* Os extras também ao marcar no painel (10/10/2026): os
               serviços «Extra» e os produtos «Vender na app». Tocar junta,
               tocar outra vez tira. O resto junta-se no checkout. */
            const extrasSvc = data.services.filter(s => s.isActive && s.extra);
            const extrasProd = (data.products || []).filter(p => p.isActive !== false && p.vendaOnline && Number(p.stock) > 0);
            if (!extrasSvc.length && !extrasProd.length) return null;
            const sel = quick.extras || {};
            const mudar = id => setQuick(f => { const n = { ...(f.extras || {}) }; if (n[id]) delete n[id]; else n[id] = 1; return { ...f, extras: n }; });
            const total = [...extrasSvc, ...extrasProd].reduce((t, x) => t + (sel[x.id] ? Number(x.price) || 0 : 0), 0);
            return (
              <div className="field">
                <label className="label">Extras {total > 0 && <span style={{ color: 'var(--gold-tinta)' }}>· +{formatPrice(total)}</span>}</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {[...extrasSvc, ...extrasProd].map(x => (
                    <button key={x.id} type="button" onClick={() => mudar(x.id)} aria-pressed={!!sel[x.id]}
                      className={`chip ${sel[x.id] ? 'active' : ''}`}
                      style={{ padding: '8px 12px', borderRadius: 999, cursor: 'pointer', font: 'inherit', fontSize: 14,
                        border: `1px solid ${sel[x.id] ? 'var(--gold)' : 'var(--border)'}`,
                        background: sel[x.id] ? 'rgba(var(--gold-rgb),0.14)' : 'transparent', color: 'var(--text)' }}>
                      {sel[x.id] ? '✓ ' : '+ '}{x.name} · {formatPrice(Number(x.price) || 0)}
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}
          {saldoPackEncaixe > 0 && (
            <label className="text-sm" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 12px' }}>
              <input type="checkbox" checked={quick.usaPack} onChange={e => setQuick(f => ({ ...f, usaPack: e.target.checked }))} />
              Usar o pack do cliente ({saldoPackEncaixe} corte{saldoPackEncaixe > 1 ? 's' : ''} por usar) — fica a 0 €
            </label>
          )}
          {avisoPassado && (
            <div className="text-sm" style={{ color: 'var(--error)', margin: '0 0 12px' }}>
              Essa hora já passou. Se for um corte que já foi feito, toca outra vez para marcar.
            </div>
          )}
          <div className="ck-botoes">
            <button type="button" className={`nm-criar${avisoPassado ? ' perigo' : ''}`} onClick={submitQuick} disabled={aGravarQuick}>
              {aGravarQuick ? 'A gravar…' : avisoPassado ? 'Marcar mesmo assim' : 'Criar marcação'}
            </button>
            <button type="button" className="cd-voltar" onClick={() => setQuickOpen(false)}>Cancelar</button>
          </div>
        </div>
      </Modal>

      {corrigir && <CorrigirCobranca appointment={data.appointments.find(x => x.id === corrigir)} onClose={() => setCorrigir(null)} onFeito={() => toast.success('Cobrança corrigida')} />}
      <CheckoutModal
        open={!!checkout}
        onClose={() => setCheckout(null)}
        appointment={checkout ? data.appointments.find(a => a.id === checkout) : null}
        customer={checkout ? data.customers.find(c => c.id === data.appointments.find(a => a.id === checkout)?.customerId) : null}
        service={checkout ? data.services.find(s => s.id === data.appointments.find(a => a.id === checkout)?.serviceId) : null}
        professional={checkout ? data.professionals.find(p => p.id === data.appointments.find(a => a.id === checkout)?.professionalId) : null}
        onConfirm={finishCheckout}
      />

      <VendaAvulsoModal
        open={vendaOpen}
        onClose={(result) => {
          setVendaOpen(false);
          if (result?.success) toast.success('Venda registada', `${formatPrice(result.total)} · ${result.method}`);
        }}
      />

      <Modal open={!!reagendar} onClose={() => setReagendar(null)} title="Mudar a hora">
        {reagendar && (() => {
          const cli = data.customers.find(c => c.id === reagendar.customerId);
          const svc = data.services.find(x => x.id === reagendar.serviceId);
          return (
            <div className="rg">
              <div className="rg-resumo">
                <b>{cli?.name || 'Cliente'}</b>
                <span>{svc?.name || reagendar.serviceNameSnapshot || 'Serviço'}</span>
                <div className="rg-de-para">
                  <s>{formatDate(reagendar.date)} · {reagendar.startTime}</s>
                  <i>→</i>
                  <strong>{novaHora.dia === reagendar.date ? 'mesmo dia' : formatDate(novaHora.dia)} · {novaHora.hora || '—'}</strong>
                </div>
              </div>
              <div className="nm-quando">
                <label><span>Dia</span><input className="input" type="date" value={novaHora.dia} onChange={e => setNovaHora(v => ({ ...v, dia: e.target.value }))} /></label>
                <label><span>Hora</span><input className="input" type="time" step="300" value={novaHora.hora} onChange={e => setNovaHora(v => ({ ...v, hora: e.target.value }))} /></label>
              </div>
              <input className="input" maxLength={140} value={novaHora.motivo} onChange={e => setNovaHora(v => ({ ...v, motivo: e.target.value }))} placeholder="Motivo (opcional, vai na mensagem)" />
              <div className="ck-botoes">
                <button type="button" className="nm-criar" disabled={aReagendar || !novaHora.dia || !novaHora.hora} onClick={confirmarReagendar}>{aReagendar ? 'A mudar…' : 'Mudar e avisar o cliente'}</button>
                <button type="button" className="cd-voltar" onClick={() => setReagendar(null)}>Deixa estar</button>
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmacaoHora />
      <ConfirmDialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        onConfirm={doCancel}
        title={cancelTarget && (cancelTarget.blocked || cancelTarget.status === 'blocked') ? 'Remover bloqueio?' : 'Cancelar marcação?'}
        danger
        confirmLabel={cancelTarget && (cancelTarget.blocked || cancelTarget.status === 'blocked') ? 'Remover' : 'Cancelar marcação'}
        details={cancelTarget && !cancelTarget.blocked && cancelTarget.status !== 'blocked' && (
          <>
            <div className="ag-detail-row"><span className="l">Cliente</span><span className="v">{data.customers.find(c => c.id === cancelTarget.customerId)?.name || '—'}</span></div>
            <div className="ag-detail-row"><span className="l">Serviço</span><span className="v">{data.services.find(s => s.id === cancelTarget.serviceId)?.name || '—'}</span></div>
            <div className="ag-detail-row"><span className="l">Data</span><span className="v">{cancelTarget.startTime} · {formatDate(cancelTarget.date)}</span></div>
          </>
        )}
        message={cancelTarget && (cancelTarget.blocked || cancelTarget.status === 'blocked') ? 'O bloqueio sai da agenda.' : 'O cliente fica sem marcação. Se for só a hora, muda a hora: ele é avisado e mantém a vaga.'}
        extra={cancelTarget && !cancelTarget.blocked && cancelTarget.status !== 'blocked' && (
          <Button variant="secondary" onClick={() => pedirReagendar(cancelTarget)}>
            <CalendarClock size={17} /> Mudar a hora em vez disso
          </Button>
        )}
      />
    </AdminLayout>
  );
}
/* 07/12/2026: a cliente escolhida não tem email — não recebe confirmação nem lembrete. */
function AvisoSemEmail({ cliente }) {
  /* 22/12/2026 (Diogo: «quero tudo premium»): uma linha discreta em vez de
     uma caixa laranja. Com telemóvel os avisos seguem por WhatsApp; o email
     junta-se só se ele quiser, num toque. */
  const [email, setEmail] = useState('');
  const [estado, setEstado] = useState('');
  const [aberto, setAberto] = useState(false);
  const temTel = !!(cliente.phone || '').replace(/\D/g, '');
  const gravar = async () => {
    const e = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { setEstado('Esse email não parece certo.'); return; }
    setEstado('a gravar');
    try { await dataService.updateCustomer(cliente.id, { email: e }); setEstado('gravado'); }
    catch (err) { setEstado(err.message || 'Não deu para gravar.'); }
  };
  if (estado === 'gravado') return <div className="sem-email sem-email-ok"><span className="sem-email-ico">✓</span><span>Email guardado. Vai receber a confirmação e o lembrete.</span></div>;
  return (
    <div className={`sem-email${temTel ? '' : ' sem-email-aviso'}`}>
      <div className="sem-email-linha">
        <span className="sem-email-ico" aria-hidden="true">@</span>
        <span className="sem-email-txt">
          <b>Sem email</b>
          <small>{temTel ? 'A confirmação e o lembrete seguem por WhatsApp.' : 'Sem email nem telemóvel, não recebe avisos.'}</small>
        </span>
        {!aberto && <button type="button" className="sem-email-btn" onClick={() => setAberto(true)}>Adicionar</button>}
      </div>
      {aberto && (
        <div className="sem-email-form">
          <input className="input" type="email" inputMode="email" autoFocus placeholder="email@exemplo.com" value={email}
            onChange={e => { setEmail(e.target.value); setEstado(''); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); gravar(); } }} />
          <button type="button" className="sem-email-guardar" disabled={estado === 'a gravar' || !email.trim()} onClick={gravar}>{estado === 'a gravar' ? 'A guardar…' : 'Guardar'}</button>
        </div>
      )}
      {estado && estado !== 'a gravar' && <div className="sem-email-erro">{estado}</div>}
    </div>
  );
}
