import VideoBoasVindas from '@/components/VideoBoasVindas';
import React, { useState, useMemo, useEffect, useRef, useContext, createContext, Suspense } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import PageInfo from '@/components/admin/PageInfo';
import SeparadoresDaFamilia from '@/components/admin/SeparadoresDaFamilia';
import { createPortal } from 'react-dom';
import MbIcon from '@/components/MbIcon';
/* Os icones dos oito grupos antigos sairam com eles: com cinco entradas, os
   icones usados sao cinco. */
import { Bell, ArrowLeft, MoreHorizontal, LayoutGrid, LayoutDashboard, CalendarDays, Users, Star, Menu, LogOut, ChevronDown, Search, HelpCircle, Phone, Mail, Send,
  ListChecks, FileText, Clock, PlusSquare, Ban, Receipt, Wallet, ClipboardList, CreditCard, ArrowDownCircle, ArrowUpCircle, Percent, PiggyBank,
  Cake, Package, Scissors, Tags, Layers, Repeat, Boxes, ArrowLeftRight, Truck, Megaphone, Globe, Heart, Ticket, Instagram, UserCog, UsersRound,
  CalendarRange, Palmtree, TrendingUp, BarChart3, Settings, Gem, Puzzle } from 'lucide-react';
import { useAuth, useStore } from '@/hooks/useStore';
// 02/11/2026: o ícone do Google Reviews no menu é a imagem do Diogo (public/google-reviews/icone-*.png).
const IconeReviews = ({ size = 18, className, style }) => (
  <img src="/google-reviews/icone-64.png" srcSet="/google-reviews/icone-64.png 1x, /google-reviews/icone-192.png 3x" width={size} height={size} alt="" className={className} style={{ borderRadius: Math.round(size * 0.22), ...style }} />
);
import { Modal } from '@/components/ui';

import { moduloIndisponivel, permitidoAoProfissional } from '@/lib/modulos';
import dataService, { atualizarAgora } from '@/lib/dataService';
import { supabase } from '@/lib/supabase';
import TourDemo from '@/components/admin/TourDemo';
import AvisoPush from '@/components/AvisoPush';
import AvisoSubscricao from '@/components/AvisoSubscricao';
import BemVindo from '@/components/BemVindo';
import GuardarNoEcra from '@/components/GuardarNoEcra';
import SinoAvisos from '@/components/SinoAvisos';
import { Sun, Moon, Building2, BellRing } from 'lucide-react';
import { applyTheme, lerModo } from '@/lib/temaPainel';
import dataServiceTema from '@/lib/dataService';

/*
 * Claro ou escuro, sem ir às Definições. A escolha fica guardada na conta
 * (config.theme.modo), por isso segue o barbeiro para o telemóvel; se a
 * gravação falhar, fica pelo menos guardada neste dispositivo.
 */
function BotaoModo() {
  const [modo, setModo] = React.useState(() => lerModo());
  const trocar = async () => {
    const novo = modo === 'claro' ? 'escuro' : 'claro';
    const tema = dataServiceTema.getState().business?.config?.theme || null;
    applyTheme(tema, novo);
    setModo(novo);
    try { await dataServiceTema.updateConfig('theme', { ...(tema || {}), modo: novo }); } catch (e) {}
  };
  return (
    <button className="theme-toggle" onClick={trocar}
      title={modo === 'claro' ? 'Passar para escuro' : 'Passar para claro'}
      aria-label={modo === 'claro' ? 'Passar para escuro' : 'Passar para claro'}>
      {modo === 'claro' ? <Moon size={17} /> : <Sun size={17} />}
    </button>
  );
}
import AcordoRgpd from '@/components/AcordoRgpd';
import ConfirmarPresenca from '@/components/admin/ConfirmarPresenca';
import DiasDeTeste from '@/components/admin/DiasDeTeste';
import LancarAApp from '@/components/admin/LancarAApp';
import { vigiarTabelas } from '@/lib/tabelaMobile';
import PrimeirosPassos from '@/components/PrimeirosPassos';
import { n as nicho, eMisto, lados, ladoActual, nomeDoLado } from '@/lib/nicho';
import { useGrupo, mudarDeNegocio, useCoresDasCasas } from '@/lib/grupo';

const GROUPS_TODOS = [
  /*
   * O MENU (15/10/2026, à Fresha).
   *
   * Oito secções, as mesmas no telemóvel e no computador. Cada secção é
   * uma caixa com um ícone e duas palavras; dentro, as páginas dela, cada
   * uma com o seu ícone e UMA frase curta. Nada de textos pequenos a
   * explicar: o título diz o que é.
   *
   * `to` numa secção é a página que abre ao tocar-lhe (a agenda, os
   * clientes). Sem `to`, abre a página da secção, com as caixas das páginas
   * dela (/admin/seccao/<id>).
   */
  { type: 'item', to: '/admin/dashboard', label: 'Início', icon: LayoutDashboard, d: 'Como vai o negócio.' },

  { type: 'group', id: 'agenda', to: '/admin/agenda', label: 'Agenda', icon: CalendarDays, d: 'As marcações de cada dia.', items: [
    { to: '/admin/agenda', label: 'Agenda', exact: true, icon: CalendarDays, d: 'O dia, por profissional.' },
    { to: '/admin/agenda/marcacoes', label: 'Marcações', icon: ListChecks, d: 'Por confirmar e confirmadas.' },
    { to: '/admin/orcamentos', label: 'Orçamentos', icon: FileText, d: 'Pedidos sem preço fixo.' },
    { to: '/admin/agenda/lista-espera', label: 'Lista de espera', icon: Clock, d: 'Quem espera por uma vaga.' },
    { to: '/admin/agenda/encaixes', label: 'Encaixes', icon: PlusSquare, d: 'Marcar entre marcações.' },
    { to: '/admin/agenda/bloqueios', label: 'Bloqueios', icon: Ban, d: 'Almoço, folgas, ausências.' },
  ]},

  { type: 'group', id: 'vendas', label: 'Vendas', icon: Receipt, d: 'Caixa, pagamentos e contas.', items: [
    { to: '/admin/financeiro/caixa', label: 'Caixa e pagamentos', icon: Wallet, d: 'Abrir, fechar e cobrar.' },
    { to: '/admin/comandas', label: 'Comandas', icon: ClipboardList, d: 'Contas em aberto.' },
    { to: '/admin/pagamentos-online', label: 'Pagamentos online', icon: CreditCard, d: 'O cliente paga ao marcar.' },
    { to: '/admin/financeiro/entradas', label: 'Entradas', icon: ArrowDownCircle, d: 'O que entrou.' },
    { to: '/admin/financeiro/saidas', label: 'Saídas', icon: ArrowUpCircle, d: 'O que saiu.' },
    { to: '/admin/financeiro/comissoes', label: 'Comissões', icon: Percent, d: 'O que cada um ganhou.' },
    { to: '/admin/financeiro', label: 'Financeiro', exact: true, icon: PiggyBank, d: 'Contas e fluxo de caixa.' },
  ]},

  { type: 'group', id: 'clientes', to: '/admin/clientes', label: 'Clientes', icon: Users, d: 'Quem vem cá.', items: [
    { to: '/admin/clientes', label: 'Clientes', exact: true, icon: Users, d: 'Fichas e histórico.' },
    { to: '/admin/avaliacoes', label: 'Avaliações', icon: Star, d: 'O que dizem de ti.' },
  ]},

  { type: 'group', id: 'catalogo', label: 'Catálogo', icon: Package, d: 'O que vendes.', items: [
    { to: '/admin/servicos', label: 'Serviços', exact: true, icon: Scissors, d: 'Preços e durações.' },
    { to: '/admin/servicos/categorias', label: 'Categorias', icon: Tags, d: 'Como se agrupam.' },
    { to: '/admin/packs', label: 'Packs', icon: Layers, d: 'Vários serviços à cabeça.' },
    { to: '/admin/agenda/pack', label: 'Pack mensal', icon: Repeat, d: 'Quem vem todos os meses.' },
    { to: '/admin/produtos', label: 'Produtos', exact: true, icon: Boxes, d: 'O que está à venda.' },
    { to: '/admin/produtos/stock', label: 'Stock', icon: Package, d: 'Quanto há de cada um.' },
    { to: '/admin/produtos/movimentos', label: 'Entradas e saídas', icon: ArrowLeftRight, d: 'Movimentos de stock.' },
    { to: '/admin/produtos/fornecedores', label: 'Fornecedores', icon: Truck, d: 'A quem compras.' },
  ]},

  /* 18/11/2026: a fidelização tem casa própria — tudo o que faz o cliente
     voltar, num sítio só. */
  { type: 'group', id: 'fidelizacao', label: 'Fidelização', icon: Heart, d: 'Fazer o cliente voltar.', items: [
    { to: '/admin/fidelizacao', label: 'Cartão de fidelidade', exact: true, icon: Heart, d: 'Carimbos e prémio.' },
    { to: '/admin/fidelizacao/voltar', label: 'Clientes a voltar', icon: BellRing, d: 'Notificação a quem não vem há X dias.' },
    { to: '/admin/clientes/aniversarios', label: 'Aniversários', icon: Cake, d: 'Quem faz anos.' },
    { to: '/admin/relatorios/fidelizacao', label: 'Relatório', icon: BarChart3, d: 'Carimbos e prémios dados.' },
  ]},

  { type: 'group', id: 'marketing', label: 'Marketing', icon: Megaphone, d: 'Trazer e manter clientes.', items: [
    { to: '/admin/o-meu-site', label: 'O meu site', icon: Globe, d: 'Logo, cores e fotos da tua app.' },
    { to: '/admin/promocoes', label: 'Promoções e cupões', icon: Ticket, d: 'Descontos com prazo.' },
    { to: '/admin/notificacoes', label: 'Notificações', icon: Bell, d: 'Avisos e promoções no telemóvel.' },
    { to: '/admin/redes-sociais', label: 'Redes sociais', icon: Instagram, d: 'Posts e vídeos prontos.' },
    { to: '/admin/avaliacoes-google', label: 'Google Reviews', icon: IconeReviews, d: 'Mais avaliações no Google, sozinhas.' },
  ]},

  { type: 'group', id: 'equipa', label: 'Equipa', icon: UserCog, d: 'Quem trabalha contigo.', items: [
    { to: '/admin/profissionais', label: 'Profissionais', exact: true, icon: UsersRound, d: 'Fichas e fotos.' },
    { to: '/admin/profissionais/equipa', label: 'Acessos', icon: UserCog, d: 'Quem entra no painel.' },
    { to: '/admin/horarios', label: 'Horário', icon: Clock, d: 'A que horas abres.' },
    { to: '/admin/profissionais/horarios', label: 'Horários da equipa', icon: CalendarRange, d: 'Cada um o seu.' },
    { to: '/admin/profissionais/ferias', label: 'Férias', icon: Palmtree, d: 'Dias fora.' },
    { to: '/admin/profissionais/comissoes', label: 'Comissões', icon: Percent, d: 'A percentagem de cada um.' },
    { to: '/admin/profissionais/desempenho', label: 'Desempenho', icon: TrendingUp, d: 'Quem fez o quê.' },
  ]},

  { type: 'item', to: '/admin/relatorios', label: 'Relatórios', icon: BarChart3, d: 'Números por mês.' },

  { type: 'group', id: 'definicoes', to: '/admin/definicoes', label: 'Definições', icon: Settings, d: 'A conta e o painel.', items: [
    { to: '/admin/definicoes', label: 'Definições', exact: true, icon: Settings, d: 'Dados, agenda, acessos.' },
    { to: '/admin/subscricao', label: 'A minha subscrição', icon: Gem, d: 'Plano, extras e faturas.' },
    { to: '/admin/suplementos', label: 'Suplementos', icon: Puzzle, d: 'Pagamentos online, Google Reviews e mais.' },
  ]},
];

/** A página de uma secção sem `to`: as caixas das páginas dela. */
export const caminhoDaSeccao = g => g.to || `/admin/seccao/${g.id}`;

// Os modulos que ainda nao guardam nada nao aparecem no menu. Um grupo que
// fique sem nenhum item desaparece por inteiro — um cabecalho vazio no menu
// levanta a mesma pergunta que o modulo levantava.
const GROUPS = GROUPS_TODOS
  // Um cabecalho (`titulo`) nao tem endereco e passa sempre. Um cabecalho que
  // fique sem nenhuma linha por baixo desaparece com elas — senao ficava um
  // titulo a anunciar o vazio.
  .map(g => g.items ? { ...g, items: semTitulosOrfaos(g.items.filter(it => it.titulo || !moduloIndisponivel(it.to))) } : g)
  .filter(g => !g.items || g.items.some(it => !it.titulo));

/*
 * Um cabecalho so fica se tiver pelo menos uma linha sua por baixo — ou
 * seja, se antes do cabecalho seguinte houver algo em que se possa carregar.
 * Sem isto, esconder um modulo deixava no menu um titulo a anunciar o nada.
 */
function semTitulosOrfaos(itens) {
  return itens.filter((it, i) => {
    if (!it.titulo) return true;
    for (let k = i + 1; k < itens.length; k++) {
      if (itens[k].titulo) return false;
      return true;
    }
    return false;
  });
}

// Na demonstracao a conta e publica. Se alguem lhe mudar a palavra-passe ou
// apagar utilizadores, tranca a demo a toda a gente ate a proxima reposicao.
export const ESCONDIDOS_EM_DEMO = ['/admin/definicoes/seguranca', '/admin/definicoes/utilizadores'];

// O guia de quem entra na demonstracao como barbeiro. Segue o dia de trabalho:
// a agenda, confirmar, cobrar, o cliente, e o fim do mes.
const PASSOS_DEMO = [
  { rota: '/admin/agenda', alvo: 'agenda', titulo: 'A tua agenda',
    texto: 'Cada coluna é um barbeiro. As marcações que os clientes fazem pelo site entram aqui sozinhas — e o telemóvel toca.' },
  { rota: '/admin/agenda', alvo: 'agenda-vistas', titulo: 'Confirmar em dois toques',
    texto: 'Uma marcação nova chega como Pendente. Um toque nela, outro em Confirmar — e o cliente recebe aviso no telemóvel. Quem preferir liga a confirmação automática e nem isso é preciso.' },
  { rota: '/admin/financeiro/caixa', alvo: 'caixa', titulo: 'Cobrar',
    texto: 'No fim do serviço, checkout: método de pagamento, desconto se houver, gorjeta. A comissão do barbeiro e o carimbo do cliente ficam feitos no mesmo toque.' },
  { rota: '/admin/clientes', alvo: 'clientes', titulo: 'Os teus clientes',
    texto: 'Histórico, o que gastaram, quantos carimbos têm. Quem chega ao décimo corte tem o próximo grátis — e tu vês isso antes de ele entrar pela porta.' },
  { rota: '/admin/relatorios', alvo: 'relatorio', titulo: 'O fim do mês',
    texto: 'Escolhes o mês e descarregas um Excel pronto para o contabilista. Acabou o saco de talões.' },
  { rota: '/admin/agenda', alvo: 'atualizar', titulo: 'É isto',
    texto: 'Agora é teu: marca, confirma, cobra, experimenta tudo. O que fizeres aqui desaparece de hora a hora. Quando quiseres isto para a tua barbearia, fala connosco.' },
];
/*
 * A visita guiada de quem JÁ PAGOU.
 *
 * Não é a da demonstração. A da demonstração acaba em «fala connosco» e avisa
 * que tudo desaparece de hora a hora — dizer isso a quem acabou de dar o
 * cartão era estragar o melhor momento que ele vai ter connosco.
 *
 * Esta arranca sozinha no segundo a seguir ao pagamento, porque é aí que a
 * vontade está toda: a agenda acabou de abrir e ele quer ver o que comprou.
 * Uma hora depois já fechou o separador.
 *
 * Seis passos, e a ordem é a do trabalho dele, não a do nosso menu: primeiro o
 * que vai partilhar, depois o que tem de confirmar, e só no fim onde as
 * marcações caem. O último passo devolve-lhe o endereço — é a única coisa que
 * ele tem mesmo de fazer hoje.
 */
const PASSOS_BARBEIRO = [
  { rota: '/admin/servicos', alvo: 'servicos-lista', titulo: 'Confirma os teus preços',
    texto: 'Criámos alguns serviços para arrancares. Apaga os que não fazes, muda os preços e a duração — a duração é o que decide as horas que o cliente vê.' },
  { rota: '/admin/horarios', alvo: 'horarios-lista', titulo: 'A que horas abres',
    get texto() { return `Põe o horário real ${nicho().da} e os dias de folga. Fora disto ninguém consegue marcar.`; } },
  { rota: '/admin/mais', alvo: 'link-barbearia', titulo: 'Este é o teu endereço',
    get texto() { return `O site ${nicho().da} já está no ar. É este link que vais pôr no Instagram e mandar aos clientes — copia-se com um toque.`; } },
  { rota: '/admin/o-meu-site', alvo: 'meu-site', titulo: 'Põe a tua cara',
    texto: 'Logótipo, cores, capa e fotos. Mudas aqui e vês o resultado antes de publicar.' },
  { rota: '/admin/notificacoes', alvo: 'notificacoes-aviso', titulo: 'Para o telemóvel tocar',
    texto: 'Liga as notificações neste telemóvel. É assim que sabes de uma marcação no segundo em que ela entra.' },
  { rota: '/admin/agenda', alvo: 'agenda', titulo: 'É aqui que elas caem',
    texto: 'Agora falta uma coisa só: partilhar o teu link. Sem isso a agenda fica bonita e vazia.' },
];

/* Exportada: a pagina «Mais» desenha o menu inteiro e tem de ser o MESMO
   menu. Duas listas escritas a mao divergem sempre. */
export function gruposPara(demo, profissional, permissoes) {
  let gs = GROUPS;
  if (profissional) {
    // O barbeiro ve so o que pode abrir; a conta dele ganha um nome que diz o que e.
    gs = gs
      .map(g => g.items ? { ...g, items: g.items.filter(it => permitidoAoProfissional(it.to, permissoes)).map(it => it.to === '/admin/financeiro/conta-profissional' ? { ...it, label: 'A minha conta' } : it) } : g)
      .filter(g => g.items ? g.items.length > 0 : permitidoAoProfissional(g.to, permissoes));
  }
  if (!demo) return gs;
  return gs
    .map(g => g.items ? { ...g, items: g.items.filter(it => !ESCONDIDOS_EM_DEMO.includes(it.to)) } : g)
    .filter(g => !g.items || g.items.length > 0);
}

/*
 * A BARRA DE BAIXO, no telemovel.
 *
 * O menu tem oito grupos que abrem para perto de trinta sitios. Isso e
 * arrumacao boa para quem ja conhece a casa — e e exactamente o que faz um
 * barbeiro dizer «e confusa» no primeiro dia. Quem olhou para a concorrencia
 * ve a mesma coisa do outro lado: nao tem menos funcionalidades, tem menos
 * ESCOLHAS A PRIMEIRA VISTA. Cinco destinos na barra de baixo, e o resto
 * atras de um botao.
 *
 * Nao se apaga nada: o menu inteiro continua a um toque, no «Mais». O que
 * muda e o que ele ve sem pedir.
 *
 * Sao os mesmos quatro do menu do computador, e pela mesma razao: sao os que
 * se abrem todos os dias. «O meu site» monta-se uma vez e depois so se
 * mostra, por isso foi para a gaveta com os outros.
 */
/*
 * O Dinheiro saiu da barra: fechar a caixa e uma vez por dia, ao fim do dia,
 * e vive bem atras do «Mais». No lugar dele entram as Avaliacoes — e o que a
 * concorrencia poe la, e por uma razao que vale para nos: a nota no Google
 * e o que traz clientes novos, e um barbeiro que ve as avaliacoes todos os
 * dias pede mais e responde mais depressa.
 */
/*
 * O TITULO DA PAGINA, para a barra de cima no telemovel. Procura-se no menu
 * todo a entrada cuja rota e a mais comprida que ainda encaixa no caminho
 * actual, para que /admin/servicos/categorias de «Serviços» e nao «Mais».
 */
function tituloDaPagina(pathname) {
  const sec = pathname.match(/^\/admin\/seccao\/([a-z]+)$/);
  if (sec) return GROUPS_TODOS.find(g => g.id === sec[1])?.label || '';
  const fixos = { '/admin/noticias': 'Notícias', '/admin/subscricao': 'A minha subscrição', '/admin/indicacoes': 'Traz um amigo', '/admin/suplementos': 'Suplementos' };
  if (fixos[pathname]) return fixos[pathname];
  let melhor = null;
  const ve = (it) => {
    if (!it || !it.to) return;
    const base = it.to.split('?')[0];
    if ((pathname === base || pathname.startsWith(base + '/')) && (!melhor || base.length > melhor.to.length)) melhor = { to: base, label: it.label };
  };
  GROUPS_TODOS.forEach(g => { ve(g); (g.items || []).forEach(ve); });
  return melhor?.label || '';
}

const BAIXO = [
  { to: '/admin/clientes', label: 'Clientes', icon: Users },
  { to: '/admin/seccao/vendas', label: 'Vendas', icon: Receipt },
  { to: '/admin/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/admin/seccao/catalogo', label: 'Catálogo', icon: Package },
];

function BarraDeBaixo({ aberto }) {
  const location = useLocation();
  // O profissional só vê na barra o que pode abrir (Vendas e Catálogo são do
  // dono: tocar-lhes devolvia-o à agenda sem explicação).
  const { isProfissional, permissoes } = useStore();
  const itens = isProfissional ? BAIXO.filter(b => permitidoAoProfissional(b.to, permissoes)) : BAIXO;
  /* Activo pelo inicio do endereco: dentro da Agenda ha Marcacoes, Encaixes
     e Bloqueios, e todos continuam a ser «Hoje». */
  const activo = (to) => location.pathname === to || location.pathname.startsWith(to + '/');
  /* A lente (22/12/2026, «Glass Lens»): um vidro que desliza para o separador tocado. */
  const iAct = itens.findIndex(b => activo(b.to));
  const idx = iAct < 0 ? itens.length : iAct;
  /* Pendurada directamente no <body> (15/10/2026): assim nenhum embrulho da
     pagina (animacao, overflow, transform) pode mudar o sitio dela. No
     iPhone ficava a meio do ecra depois de rolar — a frente de clientes. */
  return createPortal(
    <nav className={`bnav${aberto ? ' bnav-escondida' : ''}`} aria-label="Principal"
      style={{ '--n': itens.length + 1, '--i': idx, ...(itens.length !== BAIXO.length ? { gridTemplateColumns: `repeat(${itens.length + 1}, 1fr)` } : {}) }}>
      <span className="bnav-lente" aria-hidden="true" />
      {itens.map(b => (
        /* 23/10/2026: a Agenda é o botão principal — o ícone vive numa bola
           amarela, levantada, para se ver e tocar sem procurar. */
        <Link key={b.to} to={b.to} className={`bnav-item${activo(b.to) ? ' activo' : ''}${b.to === '/admin/agenda' ? ' bnav-principal' : ''}`}>
          <b.icon size={21} />
          <span>{b.label}</span>
        </Link>
      ))}
      {/* «Mais» e um ecra, nao uma gaveta. Uma gaveta sobre a pagina esconde
          onde ele estava e fecha-se por engano ao tocar fora; um ecra tem
          endereco proprio, o botao «voltar» do telemovel funciona, e cabe
          tudo o que a casa tem sem ficar espremido. */}
      <Link to="/admin/mais" className={`bnav-item${!itens.some(b => activo(b.to)) ? ' activo' : ''}`}>
        {/* 22/12/2026: «Menu» e não «Mais» — ao telefone «clica no mais»
            levava a pessoa ao «+» amarelo da agenda. */}
        <LayoutGrid size={21} />
        <span>Menu</span>
      </Link>
    </nav>,
    document.body,
  );
}

/*
 * O TRILHO (15/10/2026, à Fresha). No computador o menu é uma coluna de
 * ícones. Passar o rato diz o nome; carregar numa secção abre, ao lado, a
 * lista das páginas dela; carregar outra vez (ou fora) fecha. O menu fica
 * sempre limpo: uma linha de ícones e mais nada.
 */
function Trilho({ grupos, isActive, onApoio, onSair }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [aberto, setAberto] = useState(null);   // id da secção com a lista aberta
  const caixa = useRef(null);
  /* O nome ao passar o rato (18/10/2026, como na Fresha). Antes estava
     dentro do botão, mas a coluna dos ícones rola (overflow) e cortava-o:
     nunca se via. Agora desenha-se por cima de tudo, à altura do ícone. */
  const [dica, setDica] = useState(null);       // { texto, y }
  const mostrar = (e, texto) => { const r = e.currentTarget.getBoundingClientRect(); setDica({ texto, y: r.top + r.height / 2 }); };
  const esconder = () => setDica(null);
  const comDica = texto => ({ onMouseEnter: e => mostrar(e, texto), onMouseLeave: esconder, onFocus: e => mostrar(e, texto), onBlur: esconder });
  useEffect(() => { setAberto(null); }, [location.pathname]);
  useEffect(() => {
    if (!aberto) return;
    const fora = e => { if (caixa.current && !caixa.current.contains(e.target)) setAberto(null); };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [aberto]);
  const g = grupos.find(x => x.id === aberto);
  const activoNoGrupo = x => x.type === 'group' ? x.items.some(isActive) || location.pathname === caminhoDaSeccao(x) : isActive(x);
  return (
    <aside className="trilho" ref={caixa}>
      <Link to="/admin" className="trilho-marca" aria-label="Início" {...comDica('Início')}>
        <img src="/admin-icon-192.png" alt="" />
      </Link>
      <nav className="trilho-nav">
        {grupos.map(x => {
          const Ic = x.icon;
          const on = activoNoGrupo(x);
          const ir = () => {
            if (x.type !== 'group') { setAberto(null); navigate(x.to); return; }
            esconder();
            setAberto(a => (a === x.id ? null : x.id));
          };
          return (
            <button key={x.id || x.to} type="button" onClick={ir} className={`trilho-btn${on ? ' on' : ''}${aberto === x.id ? ' aberto' : ''}`} aria-label={x.label} aria-expanded={x.type === 'group' ? aberto === x.id : undefined} {...comDica(x.label)}>
              <Ic size={22} strokeWidth={1.8} />
            </button>
          );
        })}
      </nav>
      <div className="trilho-fundo">
        <button type="button" className="trilho-btn" onClick={onApoio} aria-label="Apoio ao cliente" {...comDica('Apoio ao cliente')}><HelpCircle size={22} strokeWidth={1.8} /></button>
        <button type="button" className="trilho-btn" onClick={onSair} aria-label="Terminar sessão" {...comDica('Terminar sessão')}><LogOut size={22} strokeWidth={1.8} /></button>
      </div>
      {dica && !g && <div className="trilho-dica" style={{ top: dica.y }} role="tooltip">{dica.texto}</div>}
      {g && (
        <div className="trilho-lista" role="menu" aria-label={g.label}>
          <div className="trilho-lista-h">{g.label}</div>
          {/* «Ver tudo» só quando a secção tem página própria que não é já
              um dos itens (senão ficavam duas linhas acesas: Clientes e Clientes). */}
          {g.to && !g.items.some(it => it.to === g.to) && <Link to={g.to} className={`trilho-item${location.pathname === g.to ? ' on' : ''}`}>Ver tudo</Link>}
          {g.items.map(it => (
            <Link key={it.to} to={it.to} className={`trilho-item${isActive(it) ? ' on' : ''}`} role="menuitem">{it.label}</Link>
          ))}
        </div>
      )}
    </aside>
  );
}

/*
 * O ECRÃ QUE FICA «SUBIDO» NO IPHONE (23/10/2026).
 *
 * Ao escrever num campo, o Safari do iPhone empurra a página para cima para
 * o teclado caber. Quando o teclado fecha, nem sempre a traz de volta: a
 * barra de baixo fica a meio do ecrã e o cabeçalho debaixo da hora. Guarda-se
 * onde a página estava quando o campo ganhou o foco e repõe-se quando o perde.
 */
function useRepoeEcraAposTeclado() {
  useEffect(() => {
    let guardado = 0;
    const campo = el => el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
    const aoFocar = e => { if (campo(e.target)) guardado = window.scrollY; };
    const aoLargar = e => {
      if (!campo(e.target)) return;
      setTimeout(() => {
        if (document.activeElement && campo(document.activeElement)) return;   // passou para outro campo
        window.scrollTo(0, guardado);
        const vv = window.visualViewport;
        if (vv && (vv.offsetTop > 0 || vv.offsetLeft > 0)) window.scrollTo(0, Math.max(0, guardado));
      }, 120);
    };
    document.addEventListener('focusin', aoFocar);
    document.addEventListener('focusout', aoLargar);
    return () => { document.removeEventListener('focusin', aoFocar); document.removeEventListener('focusout', aoLargar); };
  }, []);
}

function LinkDaApp({ slug }) {
  const [copiado, setCopiado] = useState(false);
  const url = `https://${slug}.marcacoes.app`;
  const copiar = async () => { try { await navigator.clipboard.writeText(url); setCopiado(true); setTimeout(() => setCopiado(false), 1500); } catch { /* copia à mão */ } };
  return (
    <div className="link-da-app" title="O link da tua app — é este que os clientes usam para marcar">
      <span className="link-da-app-url">{slug}.marcacoes.app</span>
      <button type="button" className="btn btn-ghost" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar'}</button>
      <a className="btn btn-ghost" href={url} target="_blank" rel="noreferrer">Abrir</a>
    </div>
  );
}

/*
 * O PAINEL FICA MONTADO (22/12/2026, pedido do Diogo: «sempre que troca dá
 * refresh»). Cada página embrulha-se no seu <AdminLayout>, e trocar de página
 * desmontava o painel inteiro (barra de cima, menu, avisos) e montava outro —
 * parecia um refresh. Agora o AdminRoute (App.jsx) monta UM painel que fica, e
 * o <AdminLayout> de cada página, ao ver que já está dentro de um, só devolve
 * o conteúdo. Só muda o meio, com o deslize.
 */
export const DentroDoPainel = createContext(false);

/*
 * A SAUDAÇÃO (22/12/2026, Diogo). Ao abrir o painel: «Bom dia / Boa tarde /
 * Boa noite» pela hora do telemóvel, e o nome de quem entra (o profissional,
 * ou o nome da conta, ou a casa). Uma vez por abertura da app; um toque fecha.
 */
function saudacaoAgora(d = new Date()) {
  const h = d.getHours();
  if (h >= 6 && h < 12) return 'Bom dia';
  if (h >= 12 && h < 20) return 'Boa tarde';
  return 'Boa noite';
}
function Saudacao({ data, user }) {
  const [fase, setFase] = useState(() => {
    try { return sessionStorage.getItem('convecta_saudacao') ? 'fim' : 'espera'; } catch { return 'fim'; }
  });
  const pronto = !!data.business?.id;
  useEffect(() => {
    if (fase !== 'espera' || !pronto) return undefined;
    try { sessionStorage.setItem('convecta_saudacao', '1'); } catch { /* sem memória */ }
    setFase('dentro');
    const t1 = setTimeout(() => setFase('sair'), 1700);
    const t2 = setTimeout(() => setFase('fim'), 2200);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [fase, pronto]);
  if (fase === 'fim' || fase === 'espera') return null;
  const pro = data.isProfissional ? (data.professionals || []).find(p => p.id === data.meuProfissionalId) : null;
  const daConta = user?.name && !String(user.name).includes('@') ? user.name : '';
  const nome = String(pro?.name || daConta || data.business?.name || '').trim().split(/\s+/)[0] || '';
  const casa = data.business?.name || '';
  const logo = data.business?.logoUrl;
  return createPortal(
    <div className={`saudacao${fase === 'sair' ? ' sai' : ''}`} onClick={() => setFase('fim')} role="status" aria-live="polite">
      <div className="saudacao-centro">
        {logo
          ? <img className="saudacao-logo" src={logo} alt="" />
          : <div className="saudacao-logo saudacao-inicial">{(casa || nome || 'C').charAt(0).toUpperCase()}</div>}
        <h1 className="saudacao-titulo">{saudacaoAgora()}</h1>
        {nome && <div className="saudacao-nome">{nome}</div>}
        <span className="saudacao-linha" aria-hidden="true" />
      </div>
    </div>,
    document.body,
  );
}
export function PainelPersistente({ children }) {
  return <PainelReal persistente>{children}</PainelReal>;
}
export default function AdminLayout({ children }) {
  const dentro = useContext(DentroDoPainel);
  if (dentro) return <>{children}</>;
  return <PainelReal>{children}</PainelReal>;
}

function PainelReal({ children, persistente = false }) {
  useRepoeEcraAposTeclado();
  const data = useStore();
  const location = useLocation();
  const tipoDeNavegacao = useNavigationType();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  // Modo demo do PAINEL desligado (20/10/2026): a demonstração passou a ser só
  // do lado do cliente (demonstracao.marcacoes.app). No painel, a barbearia da
  // demo comporta-se como qualquer outra — sem tutorial, sem banner, menu normal.
  const emDemo = false;

  /*
   * A visita arranca quando ele passa a ter subscricao e ainda nao a viu.
   * Como isso acontece no instante em que o Stripe o devolve ao painel, o
   * efeito pratico e: paga, volta, e o guia comeca.
   *
   * A pergunta ao localStorage vem PRIMEIRO de proposito: depois de a visita
   * estar feita, isto nunca mais toca na rede — e este componente volta a
   * montar-se a cada mudanca de pagina.
   */
  const [visitaBarbeiro, setVisitaBarbeiro] = useState(false);
  useEffect(() => {
    let vivo = true;
    try { if (localStorage.getItem('convecta_visita_barbeiro') === 'feito') return; } catch { /* sem memoria: mostra-se */ }
    (async () => {
      try {
        const s = await dataService.subscricao();
        if (!vivo) return;
        if (s && ['em_teste', 'activa', 'gratis'].includes(s.estado)) setVisitaBarbeiro(true);
      } catch { /* sem subscricao legivel, nao se comeca nada */ }
    })();
    return () => { vivo = false; };
  }, []);
  const grupo = useGrupo();
  /* A dona do grupo, na casa principal, tem «Todas as casas» logo a seguir
     ao Início (12/11/2026). Os profissionais e as outras casas nao. */
  const donaDoGrupo = grupo.ligado && !!grupo.actual?.principal && !data.isProfissional && !emDemo;
  const casaLigada = grupo.ligado && !!grupo.actual && !grupo.actual.principal;
  // 27/11/2026: os avisos de conta (RGPD, boas-vindas, primeiros passos, experiência,
  // subscrição) são da dona — quem é da equipa nunca os vê.
  const soDona = !casaLigada && !data.isProfissional;
  const gruposBase = gruposPara(emDemo, data.isProfissional, data.permissoes);
  const grupos = donaDoGrupo
    ? [gruposBase[0], { type: 'item', to: '/admin/grupo', label: 'Todas as casas', icon: Building2, d: 'Números e equipa de cada casa.' }, ...gruposBase.slice(1)]
    : gruposBase;
  const [open, setOpen] = useState(false);
  // Agora o painel fica montado entre páginas: a gaveta fecha-se ao mudar.
  useEffect(() => { setOpen(false); setSearchOpen(false); }, [location.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  const [collapsed, setCollapsed] = useState(false);
  /*
   * O hamburguer so existe no computador, onde serve para encolher a barra
   * lateral. Ja estava escondido por CSS; passa a nao ser DESENHADO, porque
   * esconder por CSS depende de o CSS novo ter chegado ao browser — e a
   * pergunta «porque e que ainda la esta?» e sempre essa.
   *
   * Ouve o redimensionamento: rodar o telemovel ou abrir as ferramentas do
   * browser muda a largura, e uma leitura feita so a entrada ficava errada
   * para o resto da sessao.
   */
  const [aTrocar, setATrocar] = useState(false);
  const [casasAbertas, setCasasAbertas] = useState(false);
  const [noComputador, setNoComputador] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 768,
  );
  useEffect(() => {
    const ver = () => setNoComputador(window.innerWidth >= 768);
    window.addEventListener('resize', ver);
    return () => window.removeEventListener('resize', ver);
  }, []);
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportForm, setSupportForm] = useState({ name: '', email: '', message: '' });
  const [supportEstado, setSupportEstado] = useState('');   // '' | 'a-enviar' | 'enviado'
  const searchRef = useRef(null);
  const zonaConteudo = useRef(null);

  // Telemovel: as tabelas viram cartoes e precisam do nome da coluna em cada celula.
  useEffect(() => vigiarTabelas(zonaConteudo.current), []);

  // Telemovel (15/10/2026): o botao «Atualizar» saiu do ecra. Puxar a pagina
  // para baixo, ja no topo, vai buscar as marcacoes — como em qualquer app.
  useEffect(() => {
    if (!window.matchMedia('(max-width: 767px)').matches) return undefined;
    let y0 = null;
    // No telemovel quem rola e o .admin-layout (16/10/2026), nao a janela.
    const topo = () => (document.querySelector('.admin-layout')?.scrollTop || 0) + window.scrollY;
    const inicio = (e) => { y0 = topo() <= 0 ? e.touches[0].clientY : null; };
    const fim = (e) => {
      if (y0 == null) return;
      const dy = e.changedTouches[0].clientY - y0; y0 = null;
      if (dy > 90 && topo() <= 0 && !document.querySelector('.modal-overlay')) atualizarAgora();
    };
    window.addEventListener('touchstart', inicio, { passive: true });
    window.addEventListener('touchend', fim, { passive: true });
    return () => { window.removeEventListener('touchstart', inicio); window.removeEventListener('touchend', fim); };
  }, []);


  const isActive = (it) => {
    // Um cabecalho (`titulo`) nao tem endereco nenhum. E como nao tem, nunca
    // pode estar activo — mas sem esta linha a pergunta era feita na mesma e
    // o painel inteiro rebentava com "Cannot read properties of undefined".
    // Aconteceu em producao a 28/09/2026, no dia em que os cabecalhos
    // entraram: o menu percorre TODOS os itens para saber que grupo deve
    // abrir, e um deles ja nao era um link.
    if (!it || !it.to) return false;
    if (it.exact) return location.pathname === it.to;
    if (it.to.includes('?')) {
      const [path, query] = it.to.split('?');
      const params = new URLSearchParams(query);
      return location.pathname === path && location.search.includes(`tab=${params.get('tab')}`);
    }
    return location.pathname.startsWith(it.to);
  };

  const initialExpanded = useMemo(() => {
    const exp = {};
    GROUPS.forEach((g, i) => { if (g.type === 'group' && g.items.some(isActive)) exp[i] = true; });
    return exp;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [expanded, setExpanded] = useState(initialExpanded);

  const toggle = (i) => setExpanded(e => ({ ...e, [i]: !e[i] }));

  const handleLogout = async () => { await logout(); navigate('/entrar'); };
  /*
   * O pedido vai direto para o suporte da Convecta (fica registado e chega
   * como notificação ao telemóvel do Diogo). Se por algum motivo não der —
   * sem rede, SQL por correr — abre o email como antes, para nunca se perder.
   */
  const handleSupportSubmit = async (event) => {
    event.preventDefault();
    setSupportEstado('a-enviar');
    const { error } = await supabase.rpc('pedir_suporte', {
      p_mensagem: supportForm.message, p_nome: supportForm.name, p_email: supportForm.email,
    });
    if (!error) {
      setSupportEstado('enviado');
      setSupportForm(form => ({ ...form, message: '' }));
      return;
    }
    setSupportEstado('');
    const subject = encodeURIComponent(`Problema no painel Convecta${supportForm.name ? ` - ${supportForm.name}` : ''}`);
    const body = encodeURIComponent(`Nome: ${supportForm.name}\nEmail: ${supportForm.email}\n\nProblema:\n${supportForm.message}`);
    window.location.href = `mailto:geral@convecta.pt?subject=${subject}&body=${body}`;
  };
  const searchResults = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (normalizedQuery.length < 2) return [];
    const customers = data.customers
      .filter(c => c.name.toLowerCase().includes(normalizedQuery) || c.email.toLowerCase().includes(normalizedQuery))
      .map(c => ({ id: c.id, name: c.name, detail: c.email, type: 'cliente', to: '/admin/clientes' }));
    const services = data.services
      .filter(s => s.name.toLowerCase().includes(normalizedQuery))
      .map(s => ({ id: s.id, name: s.name, detail: 'Serviço', type: 'serviço', to: '/admin/servicos' }));
    return [...customers, ...services].slice(0, 6);
  }, [data.customers, data.services, query]);
  const unreadNotifications = (data.notifications || []).filter(n => n.read === false).length;
  // Quantas marcacoes esperam resposta. E o unico numero que o barbeiro
  // precisa de ver de relance, esteja em que pagina estiver.
  const porConfirmar = (data.appointments || []).filter(a => a.status === 'pending' && !a.blocked).length;
  const userInitials = (user?.name || user?.email || 'U').split(/\s+/).filter(Boolean).slice(0, 2).map(value => value[0]).join('').toUpperCase();

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const active = document.querySelector('.nav-sub-item.active, .admin-nav-item.active');
    if (active) active.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [location.pathname]);

  const selectSearchResult = (result) => {
    setQuery('');
    setSearchOpen(false);
    navigate(result.to);
  };

  const sidebar = (
    <>
      <div className="admin-sidebar-head">
        <div className="admin-sidebar-marca-linha">
          <img src="/admin-logo.png?v=2" alt="" className="admin-sidebar-marca marca-claro" />
          <img src="/admin-logo-escuro.png?v=2" alt="" className="admin-sidebar-marca marca-escuro" />
          {/* O nome escrito saiu a 05/10/2026: o logotipo ao lado ja o diz,
              e dize-lo duas vezes na mesma linha nao e marca, e repeticao. */}
          <div className="admin-sidebar-marca-texto">
            <div className="sub">Painel de gestão</div>
          </div>
        </div>
      </div>
      {/* Os dias que faltam da experiencia, no topo do menu: e o sitio por
          onde ele passa varias vezes por dia. */}
      {soDona && <DiasDeTeste />}
      {soDona && <LancarAApp onIr={() => setOpen(false)} />}
      <nav className="admin-nav">
        {grupos.map((g, i) => {
          if (g.type === 'item') {
            const Icon = g.icon;
            return (
              <Link key={g.to} to={g.to} className={`admin-nav-item ${isActive(g) ? 'active' : ''}`} onClick={() => setOpen(false)}>
                <Icon size={g.iconSize || 18} /> {g.label}
              </Link>
            );
          }
          const isExp = !!expanded[i] || g.items.some(it => isActive(it));
          return (
            <div className="nav-group" key={g.label}>
              <Link to={caminhoDaSeccao(g)} className={`nav-group-head ${isExp ? 'open' : ''}`}
                onClick={() => { setOpen(false); if (!isExp) toggle(i); }} aria-expanded={isExp}>
                {g.icon ? <g.icon size={17} /> : <span className="chev">»</span>}
                {g.label}
                <ChevronDown size={14} className="arrow" />
              </Link>
              {isExp && (
                <div className="nav-sub">
                  {g.items.map(it => (
                    <Link key={it.to} to={it.to} className={`nav-sub-item ${isActive(it) ? 'active' : ''}`} onClick={() => setOpen(false)}>
                      <span className="bullet" />
                      {it.label}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <button className="admin-support-link" onClick={() => setSupportOpen(true)}
        title="Apoio ao cliente" aria-label="Abrir apoio ao cliente">
        <HelpCircle size={16} /> Apoio ao cliente
      </button>
      <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)' }}>
        
        <button className="btn btn-ghost btn-sm btn-block" onClick={handleLogout}
          title="Terminar sessão" aria-label="Terminar sessão">
          <LogOut size={16} /> Terminar sessão
        </button>
      </div>
    </>
  );

  // Espaço misto: a loja é uma, a gestão é por lado. O lado aberto decide
  // os serviços, os profissionais, a agenda e as palavras.
  //
  // Desde 12/10/2026 um espaço com dois tipos são DOIS NEGÓCIOS LIGADOS:
  // o seletor troca de negócio (o painel recarrega já no outro, com o site,
  // os clientes e os serviços dele). O «misto» antigo, de um negócio com
  // dois lados, continua a funcionar para quem o tem.
  /* 12/11/2026: com várias casas do mesmo tipo (ou mais de duas), o nome do
     tipo dava «Barbearia · Barbearia · Barbearia…». O rótulo é o NOME da casa
     quando os tipos se repetem; e com 3 ou mais casas passa a grelha. */
  const tiposRepetem = new Set(grupo.lista.map(g => g.tipo)).size < grupo.lista.length;
  const [coresCasas] = useCoresDasCasas();
  const ponto = id => (coresCasas[id] ? <span className="casa-ponto" style={{ background: coresCasas[id] }} aria-hidden="true" /> : null);
  const rotuloCasa = g => (tiposRepetem ? (g.name || g.localidade) : (nomeDoLado(g.tipo) || g.name));
  const trocarPara = async g => {
    if (g.actual) { setCasasAbertas(false); return; }
    setATrocar(true);
    try { await mudarDeNegocio(g.id); } catch (e) { setATrocar(false); alert('Não foi possível trocar: ' + e.message); }
  };
  /* 12/11/2026 (Diogo): com 3 ou mais casas, em vez de uma grelha de botões,
     um só botão com a casa aberta — toca-se e escolhe-se noutra lista. */
  const seletorDeLado = grupo.ligado && grupo.lista.length > 2 ? (
    <div className="casa-menu">
      <button type="button" className="casa-menu-btn" onClick={() => setCasasAbertas(v => !v)} aria-expanded={casasAbertas} disabled={aTrocar}>
        <span className="casa-menu-rot">Casa</span>
        {grupo.actual && ponto(grupo.actual.id)}
        <b>{aTrocar ? 'A trocar…' : (grupo.actual?.name || 'Escolher')}</b>
        <span className="casa-menu-n">{grupo.lista.length}</span>
        <span className={`casa-menu-seta${casasAbertas ? ' on' : ''}`} aria-hidden="true">▾</span>
      </button>
      {casasAbertas && (
        <>
          <div className="casa-menu-fundo" onClick={() => setCasasAbertas(false)} />
          <div className="casa-menu-lista" role="listbox" aria-label="Escolher a casa">
            {grupo.lista.map(g => (
              <button key={g.id} type="button" role="option" aria-selected={g.actual} className={g.actual ? 'on' : ''} onClick={() => trocarPara(g)}>
                {ponto(g.id)}
                <span className="casa-menu-txt"><b>{g.name}</b>{nomeDoLado(g.tipo) && <small>{nomeDoLado(g.tipo)}{g.principal ? ' · principal' : ''}</small>}</span>
                {g.actual && <span className="casa-menu-ok" aria-hidden="true">✓</span>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  ) : grupo.ligado ? (
    <div className="lado-seletor" role="tablist" aria-label="Negócio aberto">
      {grupo.lista.map(g => (
        <button key={g.id} type="button" role="tab" aria-selected={g.actual}
          className={g.actual ? 'on' : ''} disabled={aTrocar}
          onClick={() => trocarPara(g)} title={g.name}>{ponto(g.id)}{rotuloCasa(g)}</button>
      ))}
    </div>
  ) : eMisto() ? (
    <div className="lado-seletor" role="tablist" aria-label="Lado do espaço">
      {lados().map(l => (
        <button key={l} type="button" role="tab" aria-selected={ladoActual() === l}
          className={ladoActual() === l ? 'on' : ''} onClick={() => dataService.mudarLado(l)}>{nomeDoLado(l)}</button>
      ))}
    </div>
  ) : null;

  return (
    <div className={`admin-layout${noComputador ? ' com-trilho' : ''}`}>
      {noComputador
        ? <Trilho grupos={grupos} isActive={isActive} onApoio={() => setSupportOpen(true)} onSair={handleLogout} />
        : <aside className={`admin-sidebar ${open ? 'open' : ''}`}>{sidebar}</aside>}
      {open && <div onClick={() => setOpen(false)} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.5)', zIndex:99 }} />}
      {/* No «O meu site» o menu de baixo e o do editor; volta-se pela seta. */}
      {location.pathname !== '/admin/o-meu-site' && <BarraDeBaixo aberto={open} />}
      <Modal open={supportOpen} onClose={() => setSupportOpen(false)} title="Apoio ao cliente">
        <div className="support-contact-list">
          <a href="tel:+351914874725" className="support-contact"><Phone size={17} /> <span><strong>Ligar</strong><small>914 874 725</small></span></a>
          <a href="mailto:geral@convecta.pt" className="support-contact"><Mail size={17} /> <span><strong>Email</strong><small>geral@convecta.pt</small></span></a>
        </div>
        <p className="text-sec text-sm" style={{ marginBottom: 16 }}>Encontraste um erro? Envia-nos os detalhes e entraremos em contacto.</p>
        <form onSubmit={handleSupportSubmit}>
          <div className="field">
            <label className="label" htmlFor="support-name">Nome</label>
            <input id="support-name" className="input" value={supportForm.name} onChange={event => setSupportForm(form => ({ ...form, name: event.target.value }))} />
          </div>
          <div className="field">
            <label className="label" htmlFor="support-email">Email</label>
            <input id="support-email" type="email" required className="input" value={supportForm.email} onChange={event => setSupportForm(form => ({ ...form, email: event.target.value }))} />
          </div>
          <div className="field">
            <label className="label" htmlFor="support-message">Descreve o problema</label>
            <textarea id="support-message" required className="input" rows="4" value={supportForm.message} onChange={event => setSupportForm(form => ({ ...form, message: event.target.value }))} />
          </div>
          {supportEstado === 'enviado' && (
            <p className="text-sm" style={{ color: '#22C55E', margin: '0 0 12px' }}>Pedido enviado. A Convecta já foi avisada e responde-te o mais depressa possível.</p>
          )}
          <button type="submit" className="btn btn-primary" disabled={supportEstado === 'a-enviar'}>
            <Send size={16} /> {supportEstado === 'a-enviar' ? 'A enviar…' : 'Enviar pedido'}
          </button>
        </form>
      </Modal>
      <main className={`admin-content${!noComputador && !BAIXO.some(b => location.pathname === b.to) && location.pathname !== '/admin/mais' ? ' dentro' : ''}${location.pathname === '/admin/o-meu-site' ? ' sem-barra' : ''}${!noComputador && BAIXO.some(b => location.pathname === b.to) ? ' base-tel' : ''}`} ref={zonaConteudo}>
        {emDemo && <TourDemo passos={PASSOS_DEMO} chave="convecta_tour_painel" />}
        {/* 17/12/2026: no fim de cada serviço, «o cliente apareceu?» (e como pagou). */}
        {!emDemo && <ConfirmarPresenca />}
        {/* 01/11/2026 (Diogo): na primeira entrada, o vídeo-tutorial dele (public/boas-vindas.mp4). */}
        {!emDemo && !data.isProfissional && soDona && <VideoBoasVindas />}
        {/* Nunca as duas: numa barbearia de demonstracao manda a da demonstracao. */}
        {/* 27/11/2026: só a dona. Na equipa o guia ia para Serviços, a guarda mandava
            de volta para a Agenda, e o guia voltava a ir: o painel piscava sem parar (Diana). */}
        {!emDemo && soDona && <TourDemo passos={PASSOS_BARBEIRO} chave="convecta_visita_barbeiro" ativo={visitaBarbeiro && soDona}
          aoTerminar={() => { try { window.dispatchEvent(new CustomEvent('convecta-guardar-ecra', { detail: { forcar: true } })); } catch { /* sem eventos */ } }} />}
        {emDemo && (
          <div style={{
            background: 'var(--gold)', color: 'var(--on-gold)', fontSize: 15, fontWeight: 700,
            textAlign: 'center', padding: '7px 12px', borderRadius: 8, marginBottom: 14,
          }}>
            Demonstração — mexe à vontade. Os dados voltam ao início de hora a hora.
          </div>
        )}
        {/* No telemovel, uma pagina que nao e uma das cinco de baixo e uma
            pagina «de dentro»: tem seta para voltar e o nome em cima, como
            num ecra nativo. Voltar e voltar mesmo — para onde se estava. */}
        {!noComputador && !BAIXO.some(b => location.pathname === b.to) && location.pathname !== '/admin/mais' ? (
        <div className="admin-topbar admin-topbar-dentro">
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Voltar"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/admin/mais'))}>
            <ArrowLeft size={22} />
          </button>
          <span className="admin-topbar-titulo"><span className="admin-topbar-nome">{tituloDaPagina(location.pathname)}</span><PageInfo /></span>
          <div className="admin-topbar-right">
            <SinoAvisos businessId={data.business?.id} porConfirmar={porConfirmar} />
          </div>
        </div>
        ) : (
        !noComputador ? (
        /* Telemóvel, páginas da barra de baixo (18/10/2026, pedido do Diogo):
           sem logo nem «Founder» (o selo vive no «Mais»), o nome da página
           ao centro e, na Agenda, o menu hambúrguer — só para a agenda. */
        <div className="admin-topbar admin-topbar-tel">
          <div className="admin-topbar-tel-lado">
            {location.pathname === '/admin/agenda' && (
              <button type="button" className="btn btn-ghost btn-icon" aria-label="Menu da agenda"
                onClick={() => window.dispatchEvent(new Event('convecta:menu-agenda'))}>
                <Menu size={22} />
              </button>
            )}
          </div>
          <span className="admin-topbar-tel-titulo">{location.pathname === '/admin/mais' ? 'Menu' : tituloDaPagina(location.pathname)}</span>
          <div className="admin-topbar-right">
            <BotaoModo />
            <SinoAvisos businessId={data.business?.id} porConfirmar={porConfirmar} />
            <button className="btn btn-ghost btn-icon" onClick={handleLogout} title="Terminar sessão" aria-label="Terminar sessão">
              <LogOut size={16} />
            </button>
          </div>
        </div>
        ) : (
        <div className="admin-topbar">
          <div className="admin-topbar-left">

            {/* O nome (ou logo). Com o seletor de lado na faixa de baixo, no
                telemóvel há espaço: um nome comprido corta-se com «…». */}
            {(data.business?.logoUrl
              ? <img className="admin-topbar-logo-img" src={data.business.logoUrl} alt={data.business.name} />
              : <span className="fw-600 admin-topbar-nome">{data.business?.name || 'Convecta'}</span>
            )}
            {data.business?.founder && (
              <span className="founder-selo" title="Fazes parte do Programa Founders da Convecta">Founder</span>
            )}
            {/* Espaço misto: a loja é uma, a gestão é por lado. O lado aberto
                decide os serviços, os profissionais, a agenda e as palavras. */}
            {/* No telemovel não cabe ao lado do nome (espremia-o letra a
                letra): vai para uma faixa própria, por baixo da barra. */}
            {noComputador && seletorDeLado}
            {noComputador && soDona && <div className="dias-teste-topo"><DiasDeTeste /></div>}
            <div className="admin-search-wrap" ref={searchRef}>
              <Search className="admin-search-icon" size={16} />
              {/* Escape fecha a lista, e uma segunda vez limpa o que esta
                  escrito. Era a unica caixa do painel de onde nao se saia
                  sem ir com o rato a outro sitio. */}
              <input className="admin-search-input" value={query}
                onChange={event => { setQuery(event.target.value); setSearchOpen(true); }}
                onFocus={() => setSearchOpen(true)}
                onKeyDown={event => { if (event.key === 'Escape') { if (searchOpen) setSearchOpen(false); else { setQuery(''); event.currentTarget.blur(); } } }}
                placeholder="Pesquisar clientes ou serviços..." aria-label="Pesquisa global" />
              {searchOpen && query.trim().length >= 2 && <div className="admin-search-dropdown">
                {searchResults.length === 0 ? <div className="admin-search-empty">Sem resultados</div> : searchResults.map(result => (
                  <button key={`${result.type}-${result.id}`} className="admin-search-result" onClick={() => selectSearchResult(result)}>
                    <span className="flex-1" style={{ textAlign: 'left' }}><strong>{result.name}</strong><small>{result.detail}</small></span>
                    <span className="admin-search-badge">{result.type}</span>
                  </button>
                ))}
              </div>}
            </div>
            {/* 26/10/2026: o link público da app, sempre à mão no computador —
                copiar para mandar a um cliente, ou abrir para ver como está. */}
            {noComputador && data.business?.slug && <LinkDaApp slug={data.business.slug} />}
          </div>
          <div className="admin-topbar-right">
            {/* O sino abre a lista do que aconteceu (marcações novas, canceladas,
                packs, avaliações, Convecta) — o mesmo que chega por push. */}
            <BotaoModo />
            <SinoAvisos businessId={data.business?.id} porConfirmar={porConfirmar} />
            {/* A bola com a inicial saiu a 02/10/2026. Nao se clicava nela,
                nao abria nada, e so havia uma conta a sessao: dizia a quem
                estava ligado a uma pessoa que ja sabia. */}
            <button className="btn btn-ghost btn-icon" onClick={handleLogout} title="Terminar sessão" aria-label="Terminar sessão">
              <LogOut size={16} />
            </button>
          </div>
        </div>
        ))}
        {!noComputador && seletorDeLado && <div className="lado-faixa">{seletorDeLado}</div>}
        {/* A FAIXA DO LINK vive no «O meu site», e so la.
            Esteve em todas as paginas, e a razao era boa: e a coisa que ele
            mais partilha e no Dashboard ninguem a encontrava. Mas uma faixa
            fixa em todos os ecras e uma linha que ele ve cem vezes por dia e
            usa uma — e ao telemovel rouba uma linha inteira a agenda. Fica
            onde o assunto e o site dele. */}
        {/* A faixa do link passou para a pagina Mais (por baixo do email). */}

        {/* As notificacoes pedem-se em todas as paginas, nao so na de
            Marcacoes: quem entra na Agenda e fica por la nunca era sequer
            perguntado — e ficava sem campainha nenhuma. */}
        {/* Pedir para ligar: em todas as paginas, enquanto estiverem
            desligadas. Quando ja estao ligadas o painel cala-se — dizer «as
            notificacoes estao ligadas» todos os dias no topo do Dashboard e
            ocupar o melhor sitio do ecra com uma coisa que nao pede nada.
            Quem quiser testar tem o botao em Definicoes e em Avisos. */}
        {location.pathname !== '/admin/subscricao' && <AvisoPush businessId={data.business?.id} userId={user?.id} papel="admin" />}
        {/* A subscricao vem DEPOIS das notificacoes de proposito: a campainha
            e o que faz o produto funcionar no primeiro dia; o cartao e o que
            o faz durar. Por esta ordem, e nao ao contrario. Na propria pagina
            da subscricao a faixa nao aparece — seria dizer-lhe para ir onde
            ja esta. */}
        {location.pathname !== '/admin/subscricao' && soDona && <AvisoSubscricao />}
        {/* O acordo RGPD (art. 28.º): uma vez por barbearia, até ser aceite. */}
        {/* Numa casa ligada a dona ja aceitou tudo na principal: nada de
            «Li e aceito» nem de boas-vindas como se fosse conta nova. */}
        {soDona && <AcordoRgpd />}
        {/* A primeira entrada: tres ecras a ocupar o ecra inteiro, uma vez
            por barbearia. Depois disso e a faixa de cima que lembra. */}
        {soDona && <BemVindo />}
        {/* Depois do Bem-vindo: no telemóvel, ensina a guardar o painel no
            ecrã principal — sem isso, no iPhone não há notificações. */}
        <GuardarNoEcra />
        {/* A lista de "o que faco agora?" vivia so no Dashboard. Desde que a
            Agenda passou a ser a porta de entrada, quem entra deixava de a
            ver — e era precisamente a quem acabou de chegar que ela servia.
            Fica nos dois sitios, escrita num lado so. */}
        {(location.pathname === '/admin/agenda' || location.pathname === '/admin/dashboard') && soDona && <PrimeirosPassos />}
        {/* A página entra a deslizar (18/10/2026): para a frente vem da
            direita, ao voltar vem da esquerda — como numa app. A barra de
            cima não se mexe; só o conteúdo. */}
        {/* A saudação (Bom dia…) saiu a 22/12/2026, a pedido do Diogo. */}
        <SeparadoresDaFamilia doPainel />
        <DentroDoPainel.Provider value={true}>
          <Suspense fallback={<div style={{ minHeight: '50vh', display: 'grid', placeItems: 'center' }}><div className="spinner" /></div>}>
            <div key={location.pathname} className={`pagina-desliza${tipoDeNavegacao === 'POP' ? ' volta' : ''}`}>
              {children}
            </div>
          </Suspense>
        </DentroDoPainel.Provider>
      </main>
    </div>
  );
}
