import { lazy, Suspense, useEffect } from 'react';
import AvisoVersao from '@/components/AvisoVersao';
import { moduloIndisponivel, permitidoAoProfissional } from '@/lib/modulos';
import { ESCONDIDOS_EM_DEMO } from '@/components/AdminLayout';
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from '@/lib/AuthContext';
import { ToastProvider } from '@/components/ui/ToastContext';
import ScrollToTop from '@/components/ScrollToTop';
import { PainelPersistente } from '@/components/AdminLayout';
import PageNotFound from '@/lib/PageNotFound';
import LoginPage from '@/pages/LoginPage';
import ReporSenha from '@/pages/ReporSenha';
const DemoPersonalizacao = lazy(() => import('@/pages/DemoPersonalizacao'));
import authService from '@/lib/authService';
import dataService from '@/lib/dataService';
import { useStore, useAuth } from '@/hooks/useStore';
import { useRealtimeNotifications } from '@/hooks/useRealtimeNotifications';

import { applyTheme as applySavedTheme } from '@/lib/temaPainel';
import { usePortao, abertaSemCartao } from '@/hooks/usePortao';

// Lazy-load all admin pages
const Dashboard        = lazy(() => import('@/pages/admin/Dashboard'));
const Agenda           = lazy(() => import('@/pages/admin/Agenda'));
const Orcamentos       = lazy(() => import('@/pages/admin/Orcamentos'));
const AdminAppointments= lazy(() => import('@/pages/admin/AdminAppointments'));
const Customers        = lazy(() => import('@/pages/admin/Customers'));
const Services         = lazy(() => import('@/pages/admin/Services'));
const Professionals    = lazy(() => import('@/pages/admin/Professionals'));
const Equipa           = lazy(() => import('@/pages/admin/Equipa'));
const Hours            = lazy(() => import('@/pages/admin/Hours'));
const Subscricao       = lazy(() => import('@/pages/admin/Subscricao'));
const Settings         = lazy(() => import('@/pages/admin/Settings'));
const Notifications    = lazy(() => import('@/pages/admin/Notifications'));
const Reports          = lazy(() => import('@/pages/admin/Reports'));
const GrupoVisao       = lazy(() => import('@/pages/admin/GrupoVisao'));
const ClientesAVoltar  = lazy(() => import('@/pages/admin/ClientesAVoltar'));
const Cash             = lazy(() => import('@/pages/admin/Cash'));
const Inventory        = lazy(() => import('@/pages/admin/Inventory'));
const Marketing        = lazy(() => import('@/pages/admin/Marketing'));
const RedesSociais     = lazy(() => import('@/pages/admin/RedesSociais'));
const Reviews          = lazy(() => import('@/pages/admin/Reviews'));
const Tipos            = lazy(() => import('@/pages/admin/Tipos'));
const Financeiro       = lazy(() => import('@/pages/admin/Financeiro'));
const Comandas         = lazy(() => import('@/pages/admin/Comandas'));
const AgendaWaitlist   = lazy(() => import('@/pages/admin/AgendaWaitlist'));
const AgendaFitIns     = lazy(() => import('@/pages/admin/AgendaFitIns'));
const AgendaBlocks     = lazy(() => import('@/pages/admin/AgendaBlocks'));
const ClientBirthdays  = lazy(() => import('@/pages/admin/ClientBirthdays'));
const ProSchedules     = lazy(() => import('@/pages/admin/ProSchedules'));
const ProTimeOff       = lazy(() => import('@/pages/admin/ProTimeOff'));
const ProCommissions   = lazy(() => import('@/pages/admin/ProCommissions'));
const ProPerformance   = lazy(() => import('@/pages/admin/ProPerformance'));
const ServiceCategories= lazy(() => import('@/pages/admin/ServiceCategories'));
const ProductStock     = lazy(() => import('@/pages/admin/ProductStock'));
const ProductMovements = lazy(() => import('@/pages/admin/ProductMovements'));
const Suppliers        = lazy(() => import('@/pages/admin/Suppliers'));
const FinCashHistory   = lazy(() => import('@/pages/admin/finance/FinCashHistory'));
const FinIncome        = lazy(() => import('@/pages/admin/finance/FinIncome'));
const FinExpenseMoves  = lazy(() => import('@/pages/admin/finance/FinExpenseMoves'));
const FinRevenue       = lazy(() => import('@/pages/admin/finance/FinRevenue'));
const FinExpenses      = lazy(() => import('@/pages/admin/finance/FinExpenses'));
const FinCommissions   = lazy(() => import('@/pages/admin/finance/FinCommissions'));
const FinCustomerAccount = lazy(() => import('@/pages/admin/finance/FinCustomerAccount'));
const FinProAccount    = lazy(() => import('@/pages/admin/finance/FinProAccount'));
const FinCashFlow      = lazy(() => import('@/pages/admin/finance/FinCashFlow'));
const RepAppointments  = lazy(() => import('@/pages/admin/reports/RepAppointments'));
const RepClients       = lazy(() => import('@/pages/admin/reports/RepClients'));
const RepProfessionals = lazy(() => import('@/pages/admin/reports/RepProfessionals'));
const RepFinance       = lazy(() => import('@/pages/admin/reports/RepFinance'));
const RepServices      = lazy(() => import('@/pages/admin/reports/RepServices'));
const RepProducts      = lazy(() => import('@/pages/admin/reports/RepProducts'));
const RepLoyalty       = lazy(() => import('@/pages/admin/reports/RepLoyalty'));
const RepSubscriptions = lazy(() => import('@/pages/admin/reports/RepSubscriptions'));
const FidelizacaoPrograma   = lazy(() => import('@/pages/admin/FidelizacaoPrograma'));
const Packs            = lazy(() => import('@/pages/admin/Packs'));
const PackMarcacoes    = lazy(() => import('@/pages/admin/PackMarcacoes'));
const MbWay            = lazy(() => import('@/pages/admin/MbWay'));
const PagamentosOnline = lazy(() => import('@/pages/admin/PagamentosOnline'));
const AvaliacoesGoogle = lazy(() => import('@/pages/admin/AvaliacoesGoogle'));
const Coupons          = lazy(() => import('@/pages/admin/Coupons'));
const Definicoes       = lazy(() => import('@/pages/admin/Definicoes'));
const AnamneseForms    = lazy(() => import('@/pages/admin/AnamneseForms'));
const Parametros       = lazy(() => import('@/pages/admin/Parametros'));
const TemaPersonalizacao = lazy(() => import('@/pages/admin/TemaPersonalizacao'));
const Arranque = lazy(() => import('@/pages/admin/Arranque'));
const MeuSite = lazy(() => import('@/pages/admin/MeuSite'));
const Mais = lazy(() => import('@/pages/admin/Mais'));
const Noticias = lazy(() => import('@/pages/admin/Noticias'));
const Indicacoes = lazy(() => import('@/pages/admin/Indicacoes'));
const Suplementos = lazy(() => import('@/pages/admin/Suplementos'));
const Seccao = lazy(() => import('@/pages/admin/Seccao'));

const Spinner = () => (
  <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div className="spinner" />
  </div>
);

function AdminRoute({ children }) {
  const store = useStore();
  const location = useLocation();
  const businessId = store?.business?.id;
  useRealtimeNotifications(businessId);
  const { isAuthLoading, isAdmin } = useAuth();
  const portao = usePortao();
  if (isAuthLoading) return <Spinner />;
  if (!isAdmin) return <Navigate to="/entrar" replace />;
  /* Sem cartao nao se navega: so a Subscricao, a Conta e o Arranque. Ver
     hooks/usePortao.js — enquanto nao sabe nao fecha, e se nao conseguir
     saber deixa passar. */
  if (portao === 'a-ver') return <Spinner />;
  /*
   * Sem cartão, para onde se manda?
   *
   * Para a página da venda, não. Quem entra pela primeira vez cai num ecrã a
   * pedir um cartão antes de ter visto o que compra — e um barbeiro que abre
   * a app pela primeira vez e leva com a factura à frente fecha-a.
   *
   * Vai para o Arranque: vê o que já tem montado, corrige os preços dele e o
   * horário dele, e é NO FIM desse ecrã que lhe perguntamos se quer activar.
   * O cartão passa a ser a resposta a uma pergunta e não a porta de entrada.
   *
   * Depois do arranque feito (ou saltado), aí sim: quem não tem cartão vai
   * para a subscrição, que é onde isso se resolve. Mandá-lo outra vez para o
   * guia era pô-lo a andar à roda.
   */
  /* 15/10/2026, pedido do Diogo: sem cartão vai-se direto à subscrição,
     que abre o Stripe sozinha. O Arranque continua a existir (/admin/arranque)
     mas deixa de ser a porta de entrada. */
  if (portao === 'fechado' && !abertaSemCartao(location.pathname)) {
    return <Navigate to="/admin/subscricao" replace />;
  }
  // Tirar do menu nao chega: um atalho guardado ou um endereco escrito a mao
  // continuava a abrir o modulo. A lista esta em lib/modulos.js.
  if (moduloIndisponivel(location.pathname)) return <Navigate to="/admin" replace />;
  // O barbeiro com acesso proprio so abre a agenda, os clientes e a conta dele.
  if (store?.isProfissional && !permitidoAoProfissional(location.pathname, store?.permissoes)) return <Navigate to="/admin/agenda" replace />;
  if (store?.business?._settings?.demo?.ativo === true && ESCONDIDOS_EM_DEMO.includes(location.pathname)) {
    return <Navigate to="/admin" replace />;
  }
  /* 22/12/2026: um só painel para todas as páginas (ver PainelPersistente). O
     arranque é um ecrã sozinho, sem painel. */
  if (location.pathname === '/admin/arranque') return <Suspense fallback={<Spinner />}>{children}</Suspense>;
  return <PainelPersistente>{children}</PainelPersistente>;
}

function AppRoutes() {
  const location = useLocation();
  /* 22/12/2026: as páginas da barra de baixo descarregam-se em segundo plano
     logo à entrada — tocar num separador abre na hora. */
  useEffect(() => {
    if (!location.pathname.startsWith('/admin')) return undefined;
    const t = setTimeout(() => {
      [() => import('@/pages/admin/Agenda'), () => import('@/pages/admin/Customers'),
        () => import('@/pages/admin/Seccao'), () => import('@/pages/admin/Mais')].forEach(f => f().catch(() => {}));
    }, 1200);
    return () => clearTimeout(t);
  }, [location.pathname.startsWith('/admin')]); // eslint-disable-line react-hooks/exhaustive-deps
  const isAdminPage = location.pathname.startsWith('/admin');
  return (
    /*
     * Isto era um <motion.div> do framer-motion: 112 kB de biblioteca
     * carregados em todas as aberturas do painel para fazer subir a pagina
     * 28 pixeis. Passa a ser uma animacao de CSS (.pagina-entra no
     * index.css), que o browser ja sabe fazer sozinho.
     *
     * A `key` continua a ser o caminho: e o que faz a animacao recomecar a
     * cada mudanca de pagina.
     *
     * Comeca visivel: em opacity 0, se a animacao nao corresse a pagina
     * ficava em branco ate se recarregar.
     */
    /* 22/12/2026: no painel a key já não é o caminho — remontava a app inteira
       a cada página (o «refresh» que o Diogo via). O painel fica montado e só
       o meio desliza (.pagina-desliza no AdminLayout). */
    <div
      key={isAdminPage ? 'painel' : location.pathname}
      className={isAdminPage ? 'pagina-entra' : 'pagina-entra pagina-entra-curta'}
    >
      <Routes location={location}>
        <Route path="/entrar" element={<LoginPage adminOnly />} />
        <Route path="/repor-senha" element={<ReporSenha />} />
        {/* Pública: a demonstração da personalização que o site convecta.pt mostra. */}
        <Route path="/personalizar" element={<Suspense fallback={<Spinner />}><DemoPersonalizacao /></Suspense>} />
        <Route path="/" element={<Navigate to="/admin" replace />} />

        {/* Admin com layout */}
        {/* A agenda e a casa: e o primeiro ecra que ele abre de manha e o
            que quer ver o dia todo. O dashboard continua inteiro, em
            /admin/dashboard e no menu — so deixou de ser a porta de entrada. */}
        <Route path="/admin" element={<Navigate to="/admin/agenda" replace />} />
        {/* O arranque nao leva AdminLayout: e um ecra so, com uma coisa para
            fazer. O menu ao lado so lhe daria vinte sitios para onde fugir. */}
        <Route path="/admin/arranque" element={<AdminRoute><Arranque /></AdminRoute>} />
        <Route path="/admin/dashboard" element={<AdminRoute><Dashboard /></AdminRoute>} />
        <Route path="/admin/agenda" element={<AdminRoute><Agenda /></AdminRoute>} />
        <Route path="/admin/orcamentos" element={<AdminRoute><Orcamentos /></AdminRoute>} />
        <Route path="/admin/agenda/marcacoes" element={<AdminRoute><AdminAppointments /></AdminRoute>} />
        <Route path="/admin/agenda/lista-espera" element={<AdminRoute><AgendaWaitlist /></AdminRoute>} />
        <Route path="/admin/agenda/encaixes" element={<AdminRoute><AgendaFitIns /></AdminRoute>} />
        <Route path="/admin/agenda/bloqueios" element={<AdminRoute><AgendaBlocks /></AdminRoute>} />
        <Route path="/admin/marcacoes" element={<AdminRoute><AdminAppointments /></AdminRoute>} />
        <Route path="/admin/clientes" element={<AdminRoute><Customers /></AdminRoute>} />
        <Route path="/admin/clientes/aniversarios" element={<AdminRoute><ClientBirthdays /></AdminRoute>} />
        <Route path="/admin/servicos" element={<AdminRoute><Services /></AdminRoute>} />
        <Route path="/admin/servicos/categorias" element={<AdminRoute><ServiceCategories /></AdminRoute>} />
        <Route path="/admin/profissionais" element={<AdminRoute><Professionals /></AdminRoute>} />
        <Route path="/admin/profissionais/equipa" element={<AdminRoute><Equipa /></AdminRoute>} />
        <Route path="/admin/profissionais/horarios" element={<AdminRoute><ProSchedules /></AdminRoute>} />
        <Route path="/admin/profissionais/ferias" element={<AdminRoute><ProTimeOff /></AdminRoute>} />
        <Route path="/admin/profissionais/comissoes" element={<AdminRoute><ProCommissions /></AdminRoute>} />
        <Route path="/admin/profissionais/desempenho" element={<AdminRoute><ProPerformance /></AdminRoute>} />
        <Route path="/admin/horarios" element={<AdminRoute><Hours /></AdminRoute>} />
        <Route path="/admin/notificacoes" element={<AdminRoute><Notifications /></AdminRoute>} />
        <Route path="/admin/caixa" element={<AdminRoute><Cash /></AdminRoute>} />
        <Route path="/admin/inventario" element={<AdminRoute><Inventory /></AdminRoute>} />
        <Route path="/admin/produtos" element={<AdminRoute><Inventory /></AdminRoute>} />
        <Route path="/admin/produtos/stock" element={<AdminRoute><ProductStock /></AdminRoute>} />
        <Route path="/admin/produtos/movimentos" element={<AdminRoute><ProductMovements /></AdminRoute>} />
        <Route path="/admin/produtos/fornecedores" element={<AdminRoute><Suppliers /></AdminRoute>} />
        <Route path="/admin/marketing" element={<AdminRoute><Marketing /></AdminRoute>} />
        <Route path="/admin/redes-sociais" element={<AdminRoute><RedesSociais /></AdminRoute>} />
        <Route path="/admin/avaliacoes" element={<AdminRoute><Reviews /></AdminRoute>} />
        <Route path="/admin/tipos" element={<AdminRoute><Tipos /></AdminRoute>} />
        <Route path="/admin/financeiro" element={<AdminRoute><Financeiro /></AdminRoute>} />
        <Route path="/admin/financeiro/caixa" element={<AdminRoute><Cash /></AdminRoute>} />
        <Route path="/admin/financeiro/historico" element={<AdminRoute><FinCashHistory /></AdminRoute>} />
        <Route path="/admin/financeiro/entradas" element={<AdminRoute><FinIncome /></AdminRoute>} />
        <Route path="/admin/financeiro/saidas" element={<AdminRoute><FinExpenseMoves /></AdminRoute>} />
        <Route path="/admin/financeiro/receitas" element={<AdminRoute><FinRevenue /></AdminRoute>} />
        <Route path="/admin/financeiro/despesas" element={<AdminRoute><FinExpenses /></AdminRoute>} />
        <Route path="/admin/financeiro/comissoes" element={<AdminRoute><FinCommissions /></AdminRoute>} />
        <Route path="/admin/financeiro/conta-cliente" element={<AdminRoute><FinCustomerAccount /></AdminRoute>} />
        <Route path="/admin/financeiro/conta-profissional" element={<AdminRoute><FinProAccount /></AdminRoute>} />
        <Route path="/admin/financeiro/fluxo" element={<AdminRoute><FinCashFlow /></AdminRoute>} />
        <Route path="/admin/comandas" element={<AdminRoute><Comandas /></AdminRoute>} />
        <Route path="/admin/comandas/:tab" element={<AdminRoute><Comandas /></AdminRoute>} />
        <Route path="/admin/grupo" element={<AdminRoute><GrupoVisao /></AdminRoute>} />
        <Route path="/admin/relatorios" element={<AdminRoute><Reports /></AdminRoute>} />
        <Route path="/admin/relatorios/marcacoes" element={<AdminRoute><RepAppointments /></AdminRoute>} />
        <Route path="/admin/relatorios/clientes" element={<AdminRoute><RepClients /></AdminRoute>} />
        <Route path="/admin/relatorios/profissionais" element={<AdminRoute><RepProfessionals /></AdminRoute>} />
        <Route path="/admin/relatorios/financeiro" element={<AdminRoute><RepFinance /></AdminRoute>} />
        <Route path="/admin/relatorios/servicos" element={<AdminRoute><RepServices /></AdminRoute>} />
        <Route path="/admin/relatorios/produtos" element={<AdminRoute><RepProducts /></AdminRoute>} />
        <Route path="/admin/relatorios/fidelizacao" element={<AdminRoute><RepLoyalty /></AdminRoute>} />
        <Route path="/admin/relatorios/subscricoes" element={<AdminRoute><RepSubscriptions /></AdminRoute>} />
        <Route path="/admin/fidelizacao" element={<AdminRoute><FidelizacaoPrograma /></AdminRoute>} />
        <Route path="/admin/fidelizacao/voltar" element={<AdminRoute><ClientesAVoltar /></AdminRoute>} />
        <Route path="/admin/fidelizacao/programa" element={<AdminRoute><FidelizacaoPrograma /></AdminRoute>} />
        {/* Pontos, Recompensas e Cartao de Visitas: viviam na memoria do browser
            ou duplicavam o Programa. Uma pagina so — o que ficar no historico
            do browser cai la. */}
        <Route path="/admin/fidelizacao/pontos" element={<Navigate to="/admin/fidelizacao" replace />} />
        <Route path="/admin/fidelizacao/recompensas" element={<Navigate to="/admin/fidelizacao" replace />} />
        <Route path="/admin/fidelizacao/cartao" element={<Navigate to="/admin/fidelizacao" replace />} />
        {/* O antigo «Subscrições» guardava tudo so na memoria do browser — um
            plano criado desaparecia ao recarregar. Deu lugar aos Packs, que
            ficam gravados; os enderecos velhos vao la ter. */}
        <Route path="/admin/packs" element={<AdminRoute><Packs /></AdminRoute>} />
        <Route path="/admin/packs/clientes" element={<AdminRoute><Packs /></AdminRoute>} />
        <Route path="/admin/packs/pedidos" element={<AdminRoute><Packs /></AdminRoute>} />
        <Route path="/admin/agenda/pack" element={<AdminRoute><PackMarcacoes /></AdminRoute>} />
        <Route path="/admin/mbway" element={<AdminRoute><MbWay /></AdminRoute>} />
        <Route path="/admin/pagamentos-online" element={<AdminRoute><PagamentosOnline /></AdminRoute>} />
        <Route path="/admin/avaliacoes-google" element={<AdminRoute><AvaliacoesGoogle /></AdminRoute>} />
        <Route path="/admin/subscricoes" element={<Navigate to="/admin/packs" replace />} />
        <Route path="/admin/subscricoes/:tab" element={<Navigate to="/admin/packs" replace />} />
        <Route path="/admin/promocoes" element={<AdminRoute><Marketing /></AdminRoute>} />
        <Route path="/admin/promocoes/cupoes" element={<AdminRoute><Coupons /></AdminRoute>} />
        <Route path="/admin/definicoes" element={<Navigate to="/admin/definicoes/negocio" replace />} />
        <Route path="/admin/definicoes/negocio" element={<AdminRoute><Settings /></AdminRoute>} />
        <Route path="/admin/definicoes/anamnese" element={<AdminRoute><AnamneseForms /></AdminRoute>} />
        <Route path="/admin/definicoes/parametros" element={<AdminRoute><Parametros /></AdminRoute>} />
        <Route path="/admin/subscricao" element={<AdminRoute><Subscricao /></AdminRoute>} />
        <Route path="/admin/o-meu-site" element={<AdminRoute><MeuSite /></AdminRoute>} />
        {/* O menu inteiro, num ecra. E a porta de tudo o que nao esta na barra
            de baixo do telemovel. */}
        <Route path="/admin/mais" element={<AdminRoute><Mais /></AdminRoute>} />
        <Route path="/admin/noticias" element={<AdminRoute><Noticias /></AdminRoute>} />
        <Route path="/admin/indicacoes" element={<AdminRoute><Indicacoes /></AdminRoute>} />
        <Route path="/admin/suplementos" element={<AdminRoute><Suplementos /></AdminRoute>} />
        <Route path="/admin/seccao/:id" element={<AdminRoute><Seccao /></AdminRoute>} />
        <Route path="/admin/definicoes/tema" element={<AdminRoute><TemaPersonalizacao /></AdminRoute>} />
        <Route path="/admin/definicoes/notificacoes" element={<AdminRoute><Notifications /></AdminRoute>} />
        <Route path="/admin/definicoes/:tab" element={<AdminRoute><Definicoes /></AdminRoute>} />
        <Route path="*" element={<PageNotFound />} />
      </Routes>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    // Sempre: sem tema guardado aplica-se o «Convecta». As variáveis derivadas
    // (texto sobre o destaque, transparências) só existem depois disto.
    // O tema guardado traz também o modo (claro/escuro). Enquanto os dados
    // não chegam, vale o que este dispositivo escolheu da última vez — é o
    // applyTheme que o vai buscar sozinho.
    applySavedTheme(dataService.getState().business?.config?.theme || null);
  }, []);

  /*
   * ARRASTAR UMA FOTO PARA FORA DA ZONA NÃO PODE ABRIR O FICHEIRO.
   *
   * Por omissão, o browser trata uma imagem largada em qualquer sítio da
   * página como «abre-me isto»: sai do painel e mostra o ficheiro sozinho
   * no separador. Quem falha a zona por dois dedos perde a página, e com
   * ela o que ainda não tinha gravado — e fica com a ideia, justíssima, de
   * que arrastar não funciona aqui.
   *
   * As zonas que recebem fotos continuam a receber: elas chamam
   * preventDefault primeiro e isto nunca chega a ver o evento.
   */
  useEffect(() => {
    const engolir = (e) => { e.preventDefault(); };
    window.addEventListener('dragover', engolir);
    window.addEventListener('drop', engolir);
    return () => {
      window.removeEventListener('dragover', engolir);
      window.removeEventListener('drop', engolir);
    };
  }, []);

  const { loading } = useStore();
  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--bg)' }}><p style={{ color: 'var(--gold-tinta)' }}>A carregar...</p></div>;

  /*
   * O QueryClientProvider e o <Toaster/> sairam daqui a 28/09/2026.
   *
   * Nao havia um unico useQuery nem useMutation no projeto: o react-query
   * estava a ser carregado inteiro para envolver a app e mais nada. E o
   * Toaster e o do modelo shadcn, que traz o radix atras — ninguem chamava
   * o use-toast dele, porque os avisos do painel passam todos pelo
   * ToastContext, que e nosso e ja esta aqui em baixo.
   */
  return (
    <AuthProvider>
      {/* 22/12/2026: v7_startTransition — ao mudar de página fica a anterior
          até a nova estar pronta, em vez de piscar o ecrã com a roda. */}
      <Router future={{ v7_startTransition: true }}>
        <ScrollToTop />
        <AvisoVersao />
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </Router>
    </AuthProvider>
  );
}
