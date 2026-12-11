import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useStore'
import { supabase, sessaoPersistente, aplicarPreferenciaSessao } from '@/lib/supabase'
import FormularioDemo, { jaPediuDemo } from '@/components/admin/FormularioDemo'
import { useEntrarCom, entrarCom, IconeApple } from '@/lib/entrarCom'

const GOLD = '#C9A227'

/* ── Ícones ──────────────────────────────────────────────────────────────── */
const Ico = ({ d, size = 16, stroke = 1.6, fill = 'none', ...p }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor"
       strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" {...p}>{d}</svg>
)
const IcoMail = p => <Ico {...p} d={<><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/></>}/>
const IcoLock = p => <Ico {...p} d={<><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>}/>
const IcoEye = p => <Ico {...p} d={<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></>}/>
const IcoEyeOff = p => <Ico {...p} d={<><path d="M10.6 6.2A9.9 9.9 0 0 1 12 6c6.4 0 10 6 10 6a17 17 0 0 1-3.2 3.9M6.3 6.4A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 4.2-.9"/><path d="m2 2 20 20"/></>}/>
const IcoX = p => <Ico {...p} d={<><path d="M18 6 6 18M6 6l12 12"/></>}/>

const GoogleIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink:0 }}>
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
  </svg>
)

/* ── Página ──────────────────────────────────────────────────────────────── */
export default function LoginPage() {
  const { login, isAuthenticated, isAdmin, isAuthLoading } = useAuth()
  const navigate = useNavigate()
  /* Já com sessão (15/10/2026): quem vem do registo no site, ou do link do
     email, chega aqui já autenticado — a sessão vem no endereço e o
     supabase-js guarda-a sozinho. Não se pede a palavra-passe outra vez. */
  useEffect(() => {
    if (!isAuthLoading && isAuthenticated && isAdmin) navigate('/admin', { replace: true })
  }, [isAuthLoading, isAuthenticated, isAdmin])

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [verPass, setVerPass] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingGoogle, setLoadingGoogle] = useState(false)
  const [lembrar, setLembrar] = useState(sessaoPersistente)

  // A barbearia de demonstracao tem as credenciais no settings publico. Se
  // existir, aparece um botao; se nao, nada muda neste ecra.
  const [demo, setDemo] = useState(null)
  const [loadingDemo, setLoadingDemo] = useState(false)
  useEffect(() => {
    // 01/11/2026: o link que o comercial manda na reunião diz qual é a barbearia
    // de demonstração (?b=demonstracao-2); sem ?b= é a demo pública de sempre.
    const b = new URLSearchParams(window.location.search).get('b') || ''
    const slugDemo = /^[a-z0-9-]{2,60}$/.test(b) ? b : 'demo'
    supabase.from('businesses_public').select('settings').eq('slug', slugDemo).maybeSingle()
      .then(({ data }) => { const d = data?.settings?.demo; if (d?.ativo && d.adminEmail && d.adminPassword) setDemo(d) })
      .catch(() => {})
  }, [])

  const [pedirDados, setPedirDados] = useState(false)
  const location = useLocation()
  async function entrarNaDemo() {
    if (!jaPediuDemo()) { setPedirDados(true); return }
    setError(''); setLoadingDemo(true)
    try {
      const s = await login(demo.adminEmail, demo.adminPassword)
      if (s.role !== 'admin') throw new Error('A conta de demonstração não está configurada.')
      navigate('/admin')
    } catch (err) {
      setError('A demonstração não está disponível neste momento.')
    } finally { setLoadingDemo(false) }
  }

  // Vindo do site da demo depois de marcar: entra sozinho. O contacto ja foi
  // deixado la — nao se pede duas vezes.
  useEffect(() => {
    if (!demo) return
    const q = new URLSearchParams(location.search)
    if (q.get('demo') !== '1') return
    if (q.get('contacto') === 'ok') { try { localStorage.setItem('convecta_demo_pedido', '1') } catch {} }
    // A agenda abre no dia da marcacao que a pessoa acabou de fazer no site —
    // e a marcacao dela que ela quer ver, nao a de hoje.
    const dia = q.get('dia')
    if (dia && /^\d{4}-\d{2}-\d{2}$/.test(dia)) { try { sessionStorage.setItem('convecta_agenda_dia', dia) } catch {} }
    entrarNaDemo()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo])

  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotEmail, setForgotEmail] = useState('')
  const [forgotLoading, setForgotLoading] = useState(false)
  const [forgotSent, setForgotSent] = useState(false)
  const [forgotError, setForgotError] = useState('')


  async function submit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const s = await login(email, password)
      if (!s || (s.role !== 'admin' && s.role !== 'profissional')) {
        setError('Esta conta não tem permissões de administrador.')
        return
      }
      if (lembrar !== sessaoPersistente) {
        // A sessão muda de sítio, e isso só vale depois de o cliente Supabase
        // ser criado de novo — daí recarregar em vez de navegar.
        aplicarPreferenciaSessao(lembrar)
        window.location.replace('/admin')
        return
      }
      navigate('/admin')
    } catch (err) {
      setError(err.message || 'Credenciais inválidas.')
    } finally {
      setLoading(false)
    }
  }

  async function sendReset(e) {
    e.preventDefault()
    setForgotError('')
    setForgotLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim().toLowerCase(), {
      redirectTo: window.location.origin + '/repor-senha',
    })
    setForgotLoading(false)
    if (error) { setForgotError(error.message || 'Erro ao enviar email.'); return }
    setForgotSent(true)
  }

  const closeForgot = () => { setForgotOpen(false); setForgotSent(false); setForgotEmail(''); setForgotError('') }

  // Apple (12/10/2026): só aparece quando está ligado no Supabase.
  const fornecedores = useEntrarCom()
  const [loadingApple, setLoadingApple] = useState(false)
  async function loginWithApple() {
    setLoadingApple(true)
    setError('')
    try { await entrarCom('apple', window.location.origin + '/admin') }
    catch (err) { setError(err.message); setLoadingApple(false) }
  }

  async function loginWithGoogle() {
    setLoadingGoogle(true)
    setError('')
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin + '/admin' },
      })
      if (error) { setError(error.message || 'Erro ao entrar com Google.'); setLoadingGoogle(false) }
    } catch (err) {
      setError(err.message || 'Erro ao entrar com Google.')
      setLoadingGoogle(false)
    }
  }

  const campo = {
    width:'100%', padding:'13px 14px 13px 44px', borderRadius:11,
    border:'1px solid #E2E2E7', background:'#FFFFFF',
    color:'#17171B', fontSize:14.5, outline:'none', boxSizing:'border-box',
  }
  const iconeCampo = {
    position:'absolute', left:15, top:'50%', transform:'translateY(-50%)',
    color:'#8A8A93', pointerEvents:'none', display:'flex',
  }
  const ultimo = (() => { try { return localStorage.getItem('cv-admin-entrou-com') || '' } catch { return '' } })()
  const guardarUltimo = v => { try { localStorage.setItem('cv-admin-entrou-com', v) } catch {} }
  // 'inicio' = os botões; 'email' = o formulário (abre ao carregar em «Continuar com email»).
  const [passo, setPasso] = useState('inicio')
  const Ultima = ({ v }) => ultimo === v ? <span className="en-ultimo">Última vez</span> : null

  return (
    <div className="en">
      <style>{`
        /* ENTRAR (11/12/2026, Diogo): fotografia a sério, Google e Apple
           primeiro, o email é um botão, nada de texto de enchimento, os
           botões em baixo (ao alcance do polegar), «Última vez» no caminho
           usado da última vez, termos e privacidade no fundo. */
        .en { position:relative; min-height:100vh; min-height:100dvh; display:flex; flex-direction:column; justify-content:flex-end; background:#0B0B0D; overflow:hidden; font-family:inherit }
        .en-foto { position:absolute; inset:0; background:url(/entrar-foto.jpg) center 30% / cover no-repeat }
        .en-foto::after { content:''; position:absolute; inset:0; background:linear-gradient(180deg, rgba(0,0,0,.2) 0%, rgba(0,0,0,.2) 30%, rgba(0,0,0,.8) 58%, rgba(0,0,0,.94) 100%) }
        .en-marca { position:relative; z-index:1; flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12px; padding:48px 24px 20px; text-align:center }
        .en-marca img { width:68px; height:68px; object-fit:contain; filter:drop-shadow(0 8px 24px rgba(0,0,0,.5)) }
        .en-marca h1 { margin:0; font-size:30px; font-weight:700; letter-spacing:-.022em; color:#fff; text-shadow:0 2px 18px rgba(0,0,0,.5) }
        .en-marca p { margin:0; font-size:14.5px; color:rgba(255,255,255,.72) }
        .en-folha { position:relative; z-index:1; width:100%; padding:20px 20px calc(18px + env(safe-area-inset-bottom,0px)) }
        .en-col { display:flex; flex-direction:column; gap:10px }
        .en-btn { position:relative; width:100%; min-height:54px; display:flex; align-items:center; justify-content:center; gap:10px; padding:0 18px; border-radius:14px; font:inherit; font-size:15.5px; font-weight:600; cursor:pointer; border:1px solid transparent; transition:transform .12s, filter .15s, background .2s }
        .en-btn:active:not(:disabled) { transform:scale(.985) }
        .en-btn:disabled { opacity:.6; cursor:default }
        .en-branco { background:#fff; color:#111 }
        .en-vidro { background:rgba(255,255,255,.08); color:#fff; border-color:rgba(255,255,255,.22); backdrop-filter:blur(10px) }
        .en-vidro:hover { background:rgba(255,255,255,.14) }
        .en-ouro { background:#C9A227; color:#100E0B; font-weight:700 }
        .en-ouro:hover:not(:disabled) { filter:brightness(1.06) }
        .en-ultimo { position:absolute; top:-8px; right:14px; padding:2px 8px; border-radius:999px; background:#FEE96D; color:#141414; font-size:10.5px; font-weight:700; box-shadow:0 2px 8px rgba(0,0,0,.3) }
        .en-cartao { background:#FFFFFF; border-radius:20px; padding:18px 16px 16px; box-shadow:0 20px 50px rgba(0,0,0,.45) }
        .en-topo { display:flex; align-items:center; gap:8px; margin-bottom:4px }
        .en-voltar { width:36px; height:36px; display:grid; place-items:center; border-radius:10px; border:1px solid #E2E2E7; background:#fff; color:#17171B; cursor:pointer; flex-shrink:0; font-size:18px }
        .en-topo h2 { margin:0; font-size:17px; font-weight:700; color:#17171B }
        .en-campo { width:100%; min-height:52px; padding:0 16px; border-radius:12px; border:1px solid #E2E2E7; background:#F7F7F8; color:#17171B; font:inherit; font-size:16px; outline:none; box-sizing:border-box }
        .en-campo:focus { border-color:#C9A227; background:#fff }
        .en-pass { position:relative }
        .en-pass .en-campo { padding-right:48px }
        .en-olho { position:absolute; right:8px; top:50%; transform:translateY(-50%); width:36px; height:36px; display:grid; place-items:center; border:0; background:none; color:#8A8A93; cursor:pointer }
        .en-linha { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px 12px; font-size:14px }
        .en-linha label { display:flex; align-items:center; gap:9px; cursor:pointer; color:#5A5A63 }
        .en-linha button { background:none; border:0; padding:6px 0; font:inherit; color:#8A6D0A; font-weight:600; cursor:pointer }
        .en-erro { padding:11px 13px; border-radius:10px; background:#FEF2F2; border:1px solid #FECACA; color:#B91C1C; font-size:13.5px; line-height:1.45 }
        .en-folha > .en-erro { margin-top:12px }
        .en-legal { margin:16px 0 0; text-align:center; font-size:12px; line-height:1.5; color:rgba(255,255,255,.6) }
        .en-legal a { color:rgba(255,255,255,.85); text-decoration:underline; text-underline-offset:2px }
        @media (min-width:720px) {
          .en { justify-content:center; align-items:center }
          .en-foto::after { background:linear-gradient(180deg, rgba(0,0,0,.4), rgba(0,0,0,.75)) }
          .en-marca { flex:0 0 auto; padding:0 0 26px }
          .en-folha { max-width:420px; padding:0 0 32px }
        }
      `}</style>

      <div className="en-foto" aria-hidden="true"/>

      <div className="en-marca">
        <img src="/admin-logo-escuro.png?v=2" alt=""/>
        <h1>Convecta</h1>
        <p>O painel da tua barbearia</p>
      </div>

      <div className="en-folha">
        {pedirDados && (
          <FormularioDemo origem="painel" titulo="Antes de veres o painel" onFechar={() => setPedirDados(false)}
            onConcluido={() => { setPedirDados(false); entrarNaDemo() }} />
        )}

        {passo === 'inicio' && (
          <div className="en-col">
            {demo && (
              <button type="button" onClick={entrarNaDemo} disabled={loadingDemo || loading} className="en-btn en-ouro">
                {loadingDemo ? 'A entrar…' : 'Ver demonstração'}
              </button>
            )}
            {fornecedores.apple && (
              <button type="button" onClick={() => { guardarUltimo('apple'); loginWithApple() }} disabled={loadingApple || loading} className="en-btn en-branco">
                {loadingApple ? 'A abrir…' : <><IconeApple size={19}/> Continuar com Apple</>}<Ultima v="apple"/>
              </button>
            )}
            <button type="button" onClick={() => { guardarUltimo('google'); loginWithGoogle() }} disabled={loadingGoogle || loading} className="en-btn en-branco">
              {loadingGoogle ? 'A abrir…' : <><GoogleIcon size={19}/> Continuar com Google</>}<Ultima v="google"/>
            </button>
            <button type="button" onClick={() => { setPasso('email'); setError('') }} className="en-btn en-vidro">
              <IcoMail size={18}/> Continuar com email<Ultima v="email"/>
            </button>
          </div>
        )}

        {passo === 'email' && (
          <form onSubmit={e => { guardarUltimo('email'); submit(e) }} className="en-cartao en-col">
            <div className="en-topo">
              <button type="button" className="en-voltar" onClick={() => { setPasso('inicio'); setError('') }} aria-label="Outras formas de entrar">←</button>
              <h2>Entrar com email</h2>
            </div>
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                   placeholder="Email" aria-label="Email" autoComplete="email" className="en-campo" autoFocus/>
            <div className="en-pass">
              <input type={verPass ? 'text' : 'password'} required value={password} onChange={e => setPassword(e.target.value)}
                     placeholder="Palavra-passe" aria-label="Palavra-passe" autoComplete="current-password" className="en-campo"/>
              <button type="button" className="en-olho" onClick={() => setVerPass(v => !v)} aria-label={verPass ? 'Esconder palavra-passe' : 'Mostrar palavra-passe'}>
                {verPass ? <IcoEyeOff size={17}/> : <IcoEye size={17}/>}
              </button>
            </div>
            <div className="en-linha">
              <label>
                <input type="checkbox" checked={lembrar} onChange={e => setLembrar(e.target.checked)}
                       style={{ width:16, height:16, accentColor:GOLD, cursor:'pointer', flexShrink:0 }}/>
                Manter sessão iniciada
              </label>
              <button type="button" onClick={() => setForgotOpen(true)}>Esqueci-me da palavra-passe</button>
            </div>
            {error && <div className="en-erro">{error}</div>}
            <button type="submit" disabled={loading} className="en-btn en-ouro">{loading ? 'A entrar…' : 'Entrar'}</button>
          </form>
        )}

        {passo === 'inicio' && error && <div className="en-erro">{error}</div>}

        <p className="en-legal">
          Ao continuar aceitas os <a href="https://convecta.pt/termos" target="_blank" rel="noopener noreferrer">Termos</a> e
          a <a href="https://convecta.pt/privacidade" target="_blank" rel="noopener noreferrer">Política de privacidade</a>.
        </p>
      </div>

      {/* Modal recuperar palavra-passe */}
      {forgotOpen && (
        <div onClick={closeForgot} style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.78)', display:'flex',
                                            alignItems:'center', justifyContent:'center', zIndex:1000, padding:24 }}>
          <div onClick={e => e.stopPropagation()} style={{ width:'100%', maxWidth:400, borderRadius:19, padding:1.2,
            background:`linear-gradient(152deg, ${GOLD} 0%, rgba(201,162,39,.34) 18%, #F4F4F6 46%, #F4F4F6 100%)`,
            boxShadow:'0 0 60px #E2E2E7, 0 30px 70px rgba(0,0,0,.7)' }}>
            <div style={{ borderRadius:18, padding:'28px 28px 24px',
                          background:'#FFFFFF' }}>
              <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:20 }}>
                <h2 style={{ fontSize:17, fontWeight:700, margin:0, color:'#17171B' }}>Recuperar palavra-passe</h2>
                <button onClick={closeForgot} aria-label="Fechar"
                        style={{ background:'none', border:'none', color:'#8A8A93', cursor:'pointer', padding:4, display:'flex' }}>
                  <IcoX size={18}/>
                </button>
              </div>

              {!forgotSent ? (
                <form onSubmit={sendReset}>
                  <p style={{ fontSize:13.5, color:'#5A5A63', marginTop:0, marginBottom:20, lineHeight:1.55 }}>
                    Indica o teu email e enviamos um link para criares uma nova palavra-passe.
                  </p>
                  <label style={{ fontSize:13, color:'#5A5A63', marginBottom:8, display:'block', fontWeight:500 }}>Email</label>
                  <div style={{ position:'relative', marginBottom:16 }}>
                    <span style={iconeCampo}><IcoMail size={17}/></span>
                    <input type="email" required autoFocus value={forgotEmail}
                           onChange={e => setForgotEmail(e.target.value)}
                           placeholder="admin@exemplo.pt" style={campo}/>
                  </div>
                  {forgotError && (
                    <div style={{ padding:'11px 13px', borderRadius:10, background:'#FEF2F2',
                                  border:'1px solid #FECACA', color:'#B91C1C', fontSize:13.5, marginBottom:16 }}>
                      {forgotError}
                    </div>
                  )}
                  <button type="submit" disabled={forgotLoading} className="cv-entrar" style={{
                    width:'100%', padding:'13px', borderRadius:11, border:'none',
                    background:GOLD,
                    color:'#100E0B', fontSize:14.5, fontWeight:700,
                    cursor: forgotLoading ? 'wait' : 'pointer', opacity: forgotLoading ? .65 : 1,
                    boxShadow:'0 8px 26px #E2E2E7',
                  }}>
                    {forgotLoading ? 'A enviar…' : 'Enviar link de recuperação'}
                  </button>
                </form>
              ) : (
                <div style={{ textAlign:'center', padding:'8px 0' }}>
                  <div style={{ width:56, height:56, borderRadius:16, margin:'0 auto 16px', display:'grid', placeItems:'center',
                    background:'linear-gradient(160deg, #E2E2E7, rgba(201,162,39,.05))',
                    border:'1px solid #E2E2E7', color:GOLD }}>
                    <IcoMail size={24}/>
                  </div>
                  <div style={{ fontSize:15.5, fontWeight:600, marginBottom:8, color:'#17171B' }}>Email enviado</div>
                  <div style={{ fontSize:13.5, color:'#5A5A63', marginBottom:22, lineHeight:1.55 }}>
                    Verifica a caixa de entrada de <strong style={{ color:'#5A5A63' }}>{forgotEmail}</strong> e clica no link para redefinir a palavra-passe.
                  </div>
                  <button onClick={closeForgot} style={{
                    width:'100%', padding:'13px', borderRadius:11, cursor:'pointer',
                    border:'1px solid #E2E2E7', background:'#FFFFFF',
                    color:'#5A5A63', fontSize:14.5, fontWeight:600,
                  }}>
                    Fechar
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
