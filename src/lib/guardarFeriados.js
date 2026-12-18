import { supabase } from '@/lib/supabase';
import dataService from '@/lib/dataService';

/*
 * Grava a escolha dos feriados (settings.feriados). Numa marca com várias
 * casas, grava em todas (guardar_feriados_do_grupo, FERIADOS_2026-11-30.sql);
 * sem o SQL, só nesta. Usado no Horário e nas Definições da agenda.
 */
export async function guardarFeriados(feriados, { varias = false } = {}) {
  const hoje = new Date().toISOString().slice(0, 10);
  const limpo = { fechar: false, carnaval: false, municipal: [], abertos: [], fechados: [], ...feriados };
  // Os dias que já passaram saem (não servem para nada).
  limpo.abertos = (limpo.abertos || []).filter(d => d >= hoje);
  limpo.fechados = (limpo.fechados || []).filter(d => d >= hoje);
  // 18/12/2026: os dias especiais que já passaram também saem.
  if (limpo.especiais) limpo.especiais = Object.fromEntries(Object.entries(limpo.especiais).filter(([d]) => d >= hoje));
  if (varias) {
    const { error } = await supabase.rpc('guardar_feriados_do_grupo', { p_feriados: limpo });
    if (error && !/guardar_feriados_do_grupo|function|schema cache/i.test(error.message || '')) throw new Error(error.message);
  }
  await dataService.updateBusiness({ feriados: limpo });
  return limpo;
}
