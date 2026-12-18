import React, { useEffect, useState } from 'react'

/*
 * HÁ UMA VERSÃO NOVA (18/12/2026, auditoria).
 * A 17/12 o botão «Enviar marcação para…» não aparecia porque o telemóvel
 * tinha a versão anterior aberta. Isto vê, de 5 em 5 minutos e sempre que se
 * volta à app, se o site publicado já é outro (o nome do ficheiro principal
 * muda a cada publicação) e, se for, mostra uma faixa para atualizar.
 */
const atual = () => {
  const s = [...document.querySelectorAll('script[type="module"][src]')].map(x => x.getAttribute('src')).find(x => /\/assets\/index-[\w-]+\.js/.test(x || ''))
  return s ? s.match(/index-[\w-]+\.js/)[0] : null
}

export default function AvisoVersao() {
  const [nova, setNova] = useState(false)
  useEffect(() => {
    const minha = atual()
    if (!minha) return   // em desenvolvimento não há nome com código
    let vivo = true
    const ver = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        const r = await fetch(`/?v=${Date.now()}`, { cache: 'no-store' })
        const html = await r.text()
        const m = html.match(/index-[\w-]+\.js/)
        if (vivo && m && m[0] !== minha) setNova(true)
      } catch { /* sem rede: tenta-se depois */ }
    }
    const t = setInterval(ver, 5 * 60 * 1000)
    document.addEventListener('visibilitychange', ver)
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', ver) }
  }, [])
  if (!nova) return null
  return (
    <div role="status" style={{ position: 'fixed', left: 12, right: 12, bottom: 'calc(96px + env(safe-area-inset-bottom, 0px))', zIndex: 9999,
      display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
      <button type="button" onClick={() => window.location.reload()}
        style={{ pointerEvents: 'auto', display: 'inline-flex', alignItems: 'center', gap: 10, padding: '12px 18px', borderRadius: 999, border: 'none',
          background: '#18181B', color: '#fff', fontSize: 14, fontWeight: 600, fontFamily: 'inherit', cursor: 'pointer',
          boxShadow: '0 12px 30px -10px rgba(0,0,0,.5)' }}>
        <span style={{ width: 8, height: 8, borderRadius: 4, background: '#FEE96D' }} />
        Há uma versão nova — tocar para atualizar
      </button>
    </div>
  )
}
