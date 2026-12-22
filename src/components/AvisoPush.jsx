import React, { useEffect, useState } from 'react';
import { Bell, BellOff, Smartphone, Check } from 'lucide-react';
import { estadoPush, ativarPush, garantirPush, enviarPush } from '@/lib/push';
import { n as nicho } from '@/lib/nicho';

/*
 * As notificacoes, do lado de quem as recebe.
 *
 * Esta faixa vive no AdminLayout, por isso corre em TODAS as paginas do
 * painel. Antes estava so na pagina "Marcacoes": um barbeiro que entrasse
 * na Agenda e nunca abrisse essa pagina nunca era sequer perguntado — e
 * ficava sem notificacao nenhuma, sem nada que lho dissesse.
 *
 * Depois de autorizada, a faixa nao desaparece de todo: fica uma linha fina
 * com um botao de teste. O barbeiro carrega, o telemovel toca, e ele sabe.
 * Sem isso, "nao me chegou nada" e uma conversa sem fim — ninguem consegue
 * distinguir "ninguem marcou" de "esta partido".
 *
 * O botao tem de ser carregado por uma pessoa: a permissao nao pode ser
 * pedida sozinha ao abrir a pagina, e num iPhone uma recusa so se desfaz
 * nas definicoes do sistema. Por isso nao insistimos.
 */
// A linha "ligadas neste aparelho" so aparece uma vez por dia depois de um
// teste bem sucedido (o barbeiro nao precisa de a ver em todas as paginas,
// todos os dias). Em Definicoes aparece sempre, para se poder testar outra vez.
const CHAVE_TESTE = 'convecta_push_testado_em';
function hoje() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
function testadoHoje() { try { return localStorage.getItem(CHAVE_TESTE) === hoje(); } catch { return false; } }

export default function AvisoPush({ businessId, userId, papel, texto, comTeste = false, sempre = false }) {
  const [estado, setEstado] = useState('indisponivel');
  const [aPedir, setAPedir] = useState(false);
  const [erro, setErro] = useState('');
  const [teste, setTeste] = useState(null);   // null | 'a-enviar' | {ok, msg}

  useEffect(() => {
    const e = estadoPush();
    setEstado(e);
    // Ja autorizado noutra altura? Entao a faixa nao pergunta nada — mas a
    // inscricao pode nao existir (browser limpo, aparelho novo, linha
    // apagada). Garante-se em silencio, em cada pagina.
    if (e === 'concedido') garantirPush({ businessId, userId, papel });
  }, [businessId, userId, papel]);

  if (!businessId || !userId) return null;
  if (estado === 'indisponivel') return null;

  async function ligar() {
    setAPedir(true); setErro('');
    try { setEstado(await ativarPush({ businessId, userId, papel })); }
    catch (e) { setErro(e.message); }
    finally { setAPedir(false); }
  }

  async function testar() {
    setTeste('a-enviar');
    try {
      const r = await enviarPush({
        businessId, para: papel,
        titulo: '\u{1F514} Teste da Convecta',
        mensagem: 'Se estas a ler isto no telemovel, as notificacoes estao a funcionar.',
        url: '/admin/agenda', tag: 'teste',
      });
      if (r.enviadas > 0) {
        try { localStorage.setItem(CHAVE_TESTE, hoje()); } catch {}
        setTeste({ ok: true, msg: `Enviada para ${r.enviadas} aparelho${r.enviadas > 1 ? 's' : ''}.` });
      } else if (r.inscricoes > 0) {
        // Ha aparelhos inscritos e mesmo assim nao foi: isto e uma avaria,
        // nao e falta de gente. O motivo vem do servidor.
        setTeste({ ok: false, msg: `${r.inscricoes} aparelho(s) inscrito(s) mas o envio falhou. ${r.motivos?.[0] || ''} (chave ${r.chavePublica || '?'})` });
      } else {
        setTeste({ ok: false, msg: `Nenhum aparelho ligado ${nicho().f === 'a' ? 'nesta' : 'neste'} ${nicho().casa}. Liga as notificações no telemóvel onde as queres receber.` });
      }
    } catch (e) {
      setTeste({ ok: false, msg: e.message });
    }
  }

  /* ── Já autorizado: linha fina, com o botão de teste ──────────────── */
  if (estado === 'concedido') {
    if (!comTeste) return null;
    if (!sempre && testadoHoje() && !teste) return null;
    return (
      <div className="push-linha">
        <Check size={15} />
        <span>Notificações ligadas neste aparelho.</span>
        <button type="button" onClick={testar} disabled={teste === 'a-enviar'}>
          {teste === 'a-enviar' ? 'A enviar…' : 'Testar'}
        </button>
        {teste && teste !== 'a-enviar' && (
          <span className={teste.ok ? 'push-linha-ok' : 'push-linha-mal'}>{teste.msg}</span>
        )}
      </div>
    );
  }

  const noIPhone = estado === 'precisa-ecra';
  const recusado = estado === 'negado';

  /* 22/12/2026 (Diogo: «muito texto»): no painel é uma linha curta —
     sino, três palavras e o botão. */
  if (papel === 'admin' && !texto) {
    return (
      <div className={`aviso-curto${recusado ? ' bloqueado' : ''}`}>
        <span className="aviso-curto-ico">{recusado ? <BellOff size={18} /> : <Bell size={18} />}</span>
        <span className="aviso-curto-txt">
          <b>{recusado ? 'Avisos bloqueados' : 'Avisos desligados'}</b>
          <small>{recusado ? 'Liga nas definições do browser' : noIPhone ? 'Guarda a app no ecrã principal' : 'Liga para saberes na hora'}</small>
          {erro && <small className="aviso-push-erro">{erro}</small>}
        </span>
        {!recusado && (
          <button type="button" className="aviso-curto-btn" disabled={aPedir}
            onClick={noIPhone ? () => window.dispatchEvent(new Event('convecta-guardar-ecra')) : ligar}>
            {aPedir ? '…' : 'Ligar'}
          </button>
        )}
      </div>
    );
  }

  /* No iPhone a faixa inteira e o botao: abre o tutorial. */
  if (noIPhone) {
    return (
      <button type="button" className="aviso-push aviso-push-preto"
        onClick={() => window.dispatchEvent(new Event('convecta-guardar-ecra'))}>
        <span className="aviso-push-txt">
          <b>{papel === 'admin' ? 'Não estás a receber avisos neste iPhone' : 'Guarda no ecrã principal'}</b>
          <span>{papel === 'admin' ? 'Toca aqui e guarda a app no ecrã principal (1 minuto). Sem isto o iPhone não toca — os avisos chegam só por email.' : 'Sem isto o iPhone não toca.'}</span>
        </span>
        <Smartphone size={22} className="aviso-push-seta" />
      </button>
    );
  }

  return (
    <div className="aviso-push" style={papel === 'admin' && !texto ? { borderColor: 'rgba(220,38,38,.55)', background: 'rgba(220,38,38,.07)' } : undefined}>
      <span className="aviso-push-ico">
        {recusado ? <BellOff size={19} /> : <Bell size={19} />}
      </span>
      <div className="aviso-push-txt">
        {recusado ? (
          <>
            <b>Notificações bloqueadas neste aparelho</b>
            <span>Foram recusadas antes. Para as reactivar é nas definições do browser,
              em notificações — daqui já não é possível pedir outra vez.</span>
          </>
        ) : (
          <>
            {/* 02/12/2026: «Ligue as notificações» era fácil de ignorar — a
                Dulce passou meses sem nenhuma. Diz-se o que se está a perder. */}
            <b>{texto?.titulo || (papel === 'admin' ? 'Não estás a receber avisos neste aparelho' : 'Ligue as notificações')}</b>
            <span>{texto?.corpo || (papel === 'admin' ? 'Marcações novas e cancelamentos chegam só por email. Liga as notificações para seres avisada na hora, neste telemóvel.' : 'Assim que entrar uma marcação, recebe um aviso no telemóvel. Sem isto, só a vê quando abrir o painel.')}</span>
            {erro && <span className="aviso-push-erro">{erro}</span>}
          </>
        )}
      </div>
      {!recusado && (
        <button type="button" className="aviso-push-btn" onClick={ligar} disabled={aPedir}>
          {aPedir ? 'A ligar…' : (papel === 'admin' ? 'Ligar agora' : 'Ligar')}
        </button>
      )}
    </div>
  );
}
