/*
 * AS LETRAS (05/12/2026, Diogo: «quero mais estilos de letra»).
 * Todas do Google Fonts, com acentos portugueses. O mesmo ficheiro está no
 * super admin, no painel e na app do cliente — mudar num é mudar nos três.
 *
 * Os pesos são os que cada letra TEM: o Google recusa o pedido inteiro se se
 * pedir um peso que não existe (a Bebas Neue só tem 400, por exemplo).
 */
const P5 = [400, 500, 600, 700, 800]
const P4 = [400, 500, 600, 700]
const P1 = [400]

export const GRUPOS_FONTES = [
  { grupo: 'Modernas (sem serifa)', fontes: [
    ['Inter', P5], ['Poppins', P5], ['Montserrat', P5], ['DM Sans', P5], ['Manrope', P5], ['Outfit', P5],
    ['Plus Jakarta Sans', P5], ['Figtree', P5], ['Urbanist', P5], ['Sora', P5], ['Lexend', P5], ['Raleway', P5],
    ['Nunito', P5], ['Work Sans', P5], ['Rubik', P5], ['Archivo', P5], ['Barlow', P5], ['Space Grotesk', P4], ['Josefin Sans', P4],
  ] },
  { grupo: 'Clássicas e elegantes (com serifa)', fontes: [
    ['Playfair Display', P5], ['Cormorant Garamond', P4], ['EB Garamond', P5], ['Lora', P4], ['Fraunces', P5],
    ['Bodoni Moda', P5], ['Cinzel', P5], ['Libre Baskerville', [400, 700]], ['Merriweather', [400, 700]],
    ['DM Serif Display', P1], ['Prata', P1], ['Marcellus', P1],
  ] },
  { grupo: 'Fortes (títulos)', fontes: [
    ['Bebas Neue', P1], ['Anton', P1], ['Oswald', P4], ['Archivo Black', P1], ['Abril Fatface', P1], ['Unbounded', P5],
    ['Syne', P5], ['Big Shoulders Display', P5], ['Teko', P4], ['Righteous', P1], ['Bungee', P1], ['Russo One', P1],
  ] },
  { grupo: 'Manuscritas', fontes: [
    ['Dancing Script', P4], ['Great Vibes', P1], ['Pacifico', P1], ['Satisfy', P1], ['Sacramento', P1], ['Allura', P1],
    ['Parisienne', P1], ['Caveat', P4], ['Kaushan Script', P1], ['Lobster', P1], ['Yellowtail', P1],
  ] },
]

export const FONTES = GRUPOS_FONTES.flatMap(g => g.fontes.map(([f]) => f))
const PESOS = Object.fromEntries(GRUPOS_FONTES.flatMap(g => g.fontes))

/** O endereço do Google Fonts para uma letra, só com os pesos que ela tem. */
export function urlFonte(nome) {
  const fam = encodeURIComponent(nome).replace(/%20/g, '+')
  const pesos = PESOS[nome]
  return pesos ? `https://fonts.googleapis.com/css2?family=${fam}:wght@${pesos.join(';')}&display=swap`
    : `https://fonts.googleapis.com/css2?family=${fam}&display=swap`
}

/** Carrega a letra (uma vez). Se o pedido falhar, tenta só o peso normal. */
export function carregarFonteGoogle(nome, id) {
  if (!nome || typeof document === 'undefined') return
  const chave = id || 'fonte-' + nome.replace(/\s/g, '')
  if (document.getElementById(chave)) return
  const l = document.createElement('link')
  l.id = chave; l.rel = 'stylesheet'; l.href = urlFonte(nome)
  l.onerror = () => { l.onerror = null; l.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(nome).replace(/%20/g, '+')}&display=swap` }
  document.head.appendChild(l)
}
