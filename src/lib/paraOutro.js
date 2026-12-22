/*
 * Marcação feita para OUTRA pessoa (22/12/2026, Diogo).
 *
 * O barbeiro tem de saber quem vem e quem marcou, para poder ligar a um ou
 * ao outro. Há dois casos na base de dados:
 *  - antes de PARA_OUTRA_PESSOA_FICHA.sql: a marcação está na ficha de quem
 *    marcou, e quem vem está em metadata.paraOutro { nome, telefone };
 *  - depois: a marcação está na ficha de quem vem, e quem marcou está em
 *    metadata.marcadoPor (o id da ficha dele).
 * Devolve sempre { vem, marcou } — marcou é null numa marcação normal.
 */
export function quemVem(appt, customers = []) {
  const ficha = customers.find(c => c.id === appt?.customerId) || null;
  const pessoa = c => c ? { id: c.id, nome: c.name || 'Cliente', tel: c.phone || '', email: c.email || '' } : null;
  if (!appt) return { vem: null, marcou: null };
  if (appt.marcadoPor) {
    const quem = customers.find(c => c.id === appt.marcadoPor);
    return { vem: pessoa(ficha), marcou: quem ? pessoa(quem) : { id: appt.marcadoPor, nome: 'Outro cliente', tel: '', email: '' } };
  }
  if (appt.paraOutro && (appt.paraOutro.nome || appt.paraOutro.telefone)) {
    return {
      vem: { id: null, nome: String(appt.paraOutro.nome || '').trim() || 'Outra pessoa', tel: appt.paraOutro.telefone || '', email: '' },
      marcou: pessoa(ficha),
    };
  }
  return { vem: pessoa(ficha), marcou: null };
}

export const primeiroNome = (n) => String(n || '').trim().split(/\s+/)[0] || '';
