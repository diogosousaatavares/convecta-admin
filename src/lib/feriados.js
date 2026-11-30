/*
 * FERIADOS (30/11/2026, a Dulce: «os feriados estão a aparecer aos clientes
 * como disponibilidade para marcação»).
 *
 * Os feriados nacionais de Portugal calculam-se sozinhos, ano a ano (os
 * móveis a partir da Páscoa). O dono escolhe em Horário › Feriados:
 *   settings.feriados = {
 *     fechar:    true,              // fechar nos feriados nacionais
 *     carnaval:  false,             // também no Carnaval (não é obrigatório)
 *     municipal: ['06-24'],         // o feriado do concelho (dia-mês)
 *     abertos:   ['2026-12-08'],    // feriados em que abre na mesma
 *     fechados:  ['2026-12-24'],    // dias fechados à mão (não são feriados)
 *   }
 * Nesses dias o site de marcações não mostra horas. O dono continua a poder
 * marcar à mão no painel (pode abrir num feriado para um cliente).
 * O mesmo ficheiro está no painel e no site de marcações.
 */
const p2 = n => String(n).padStart(2, '0')
const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher, calendário gregoriano). */
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(ano, mes - 1, dia, 12)
}
const mais = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

const FIXOS = [
  ['01-01', 'Ano Novo'], ['04-25', 'Dia da Liberdade'], ['05-01', 'Dia do Trabalhador'],
  ['06-10', 'Dia de Portugal'], ['08-15', 'Assunção de Nossa Senhora'], ['10-05', 'Implantação da República'],
  ['11-01', 'Dia de Todos os Santos'], ['12-01', 'Restauração da Independência'],
  ['12-08', 'Imaculada Conceição'], ['12-25', 'Natal'],
]

/** { 'AAAA-MM-DD': nome } dos feriados nacionais desse ano (com o Carnaval, se pedido). */
export function feriadosNacionais(ano, { carnaval = false } = {}) {
  const P = pascoa(ano)
  const out = {}
  for (const [md, nome] of FIXOS) out[`${ano}-${md}`] = nome
  out[ymd(mais(P, -2))] = 'Sexta-feira Santa'
  out[ymd(P)] = 'Páscoa'
  out[ymd(mais(P, 60))] = 'Corpo de Deus'
  if (carnaval) out[ymd(mais(P, -47))] = 'Carnaval'
  return out
}

/** O nome do feriado nesse dia, se houver (só os que contam para esta casa). */
export function feriadoEm(dateStr, cfg) {
  if (!dateStr) return null
  const ano = Number(String(dateStr).slice(0, 4))
  const nac = feriadosNacionais(ano, { carnaval: !!cfg?.carnaval })
  if (nac[dateStr]) return nac[dateStr]
  if ((cfg?.municipal || []).includes(String(dateStr).slice(5, 10))) return 'Feriado municipal'
  return null
}

/**
 * Fechado para marcações nesse dia? Devolve o motivo («Natal», «Fechado»), ou null.
 * Dois casos: um dia fechado à mão («Fechar este dia» na agenda, cfg.fechados,
 * 30/11/2026) — conta sempre; e um feriado com «fechar nos feriados» ligado.
 */
export function fechadoPorFeriado(dateStr, cfg) {
  if (!cfg) return null
  if ((cfg.fechados || []).includes(dateStr)) return 'Fechado'
  if (cfg.fechar !== true) return null
  if ((cfg.abertos || []).includes(dateStr)) return null
  return feriadoEm(dateStr, cfg)
}
export const fechadoNoDia = fechadoPorFeriado

/** Os próximos feriados a partir de hoje (para o ecrã do Horário). */
export function proximosFeriados(cfg, n = 8, desde = new Date()) {
  const hoje = ymd(desde), ano = desde.getFullYear()
  const todos = { ...feriadosNacionais(ano, { carnaval: !!cfg?.carnaval }), ...feriadosNacionais(ano + 1, { carnaval: !!cfg?.carnaval }) }
  for (const md of cfg?.municipal || []) { todos[`${ano}-${md}`] = 'Feriado municipal'; todos[`${ano + 1}-${md}`] = 'Feriado municipal' }
  return Object.entries(todos).filter(([d]) => d >= hoje).sort(([a], [b]) => a.localeCompare(b)).slice(0, n).map(([data, nome]) => ({ data, nome }))
}
