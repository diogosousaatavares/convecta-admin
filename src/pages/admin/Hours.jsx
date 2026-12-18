import PageInfo from '@/components/admin/PageInfo';
import React, { useEffect, useState } from 'react';
import { Clock, Plus, X } from 'lucide-react';
import { useStore } from '@/hooks/useStore';
import AdminLayout from '@/components/AdminLayout';
import { Card, Button } from '@/components/ui';
import dataService from '@/lib/dataService';
import { useToast } from '@/components/ui/ToastContext';
import { proximosFeriados } from '@/lib/feriados';
import { useGrupo } from '@/lib/grupo';
import { guardarFeriados } from '@/lib/guardarFeriados';

const DAYS = ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
const DAY_LABELS = { monday:'Segunda', tuesday:'Terça', wednesday:'Quarta', thursday:'Quinta', friday:'Sexta', saturday:'Sábado', sunday:'Domingo' };

export default function Hours() {
  const data = useStore();
  const toast = useToast();

  // Rascunho local: mexer num relógio já não grava a cada tecla (e duas
  // gravações seguidas já não se atropelam). Só o «Guardar» grava — a sério.
  const original = data.business?.openingHours || [];
  const [horas, setHoras] = useState(original);
  const [mexido, setMexido] = useState(false);
  const [aGravar, setAGravar] = useState(false);
  useEffect(() => { if (!mexido) setHoras(original); /* eslint-disable-next-line */ }, [data.business?.openingHours]);

  const update = (day, field, value) => {
    setMexido(true);
    setHoras(prev => {
      const existe = prev.some(h => h.day === day);
      const base = existe ? prev : [...prev, { day, isOpen: false, open: '09:00', close: '19:00', breaks: [] }];
      return base.map(h => h.day === day ? { ...h, [field]: value } : h);
    });
  };

  const guardar = async () => {
    for (const h of horas) {
      if (!h.isOpen) continue;
      if (h.close <= h.open) { toast.error('Horário inválido', `${DAY_LABELS[h.day]}: o fecho tem de ser depois da abertura.`); return; }
      for (const b of (h.breaks || [])) {
        if (b.end <= b.start || b.start < h.open || b.end > h.close) { toast.error('Pausa inválida', `${DAY_LABELS[h.day]}: a pausa tem de caber dentro do horário.`); return; }
      }
    }
    setAGravar(true);
    try {
      await dataService.updateBusiness({ openingHours: horas });
      setMexido(false);
      toast.success('Horários guardados', 'O site de marcações já usa o horário novo.');
    } catch (e) {
      toast.error('Não ficou gravado', (e && e.message) || 'Verifica a internet e tenta outra vez.');
    } finally { setAGravar(false); }
  };

  const addBreak = day => {
    const h = horas.find(x => x.day === day);
    const breaks = [...(h?.breaks || []), { start: '13:00', end: '14:00' }];
    update(day, 'breaks', breaks);
  };

  const updateBreak = (day, idx, field, value) => {
    const h = horas.find(x => x.day === day);
    const breaks = (h?.breaks || []).map((b, i) => i === idx ? { ...b, [field]: value } : b);
    update(day, 'breaks', breaks);
  };

  const removeBreak = (day, idx) => {
    const h = horas.find(x => x.day === day);
    const breaks = (h?.breaks || []).filter((_, i) => i !== idx);
    update(day, 'breaks', breaks);
  };

  return (
    <AdminLayout>
      <div className="page-head" data-tour="horarios">
        <div className="h1-com-ajuda"><h1>Horário</h1><PageInfo /></div>
      </div>

      <Card className="card-pad" data-tour="horarios-lista">
        {DAYS.map(day => {
          const h = horas.find(x => x.day === day) || { isOpen: false, open: '09:00', close: '19:00', breaks: [] };
          const breaks = h.breaks || [];
          return (
            <div key={day} style={{ padding: '16px 0', borderBottom: '1px solid var(--border)' }}>
              <div className="flex items-center gap-16" style={{ flexWrap: 'wrap', gap: 12 }}>
                <div style={{ width: 100 }} className="fw-600">{DAY_LABELS[day]}</div>
                <label className="flex items-center gap-8 text-sm"><input type="checkbox" checked={h.isOpen} onChange={e => update(day, 'isOpen', e.target.checked)} /> Aberto</label>
                {h.isOpen ? <>
                  <div className="flex items-center gap-8">
                    <input className="input" type="time" value={h.open} onChange={e => update(day, 'open', e.target.value)} style={{ width: 110 }} />
                    <span className="text-sec">—</span>
                    <input className="input" type="time" value={h.close} onChange={e => update(day, 'close', e.target.value)} style={{ width: 110 }} />
                  </div>
                  <button className="btn btn-ghost btn-sm" onClick={() => addBreak(day)} style={{ fontSize: 14, color: 'var(--text-sec)' }}><Plus size={13} /> Pausa</button>
                </> : <span className="badge badge-default">Fechado</span>}
              </div>

              {h.isOpen && breaks.length > 0 && <div style={{ marginTop: 10, paddingLeft: 116, display: 'flex', flexDirection: 'column', gap: 6 }}>
                {breaks.map((b, idx) => <div key={idx} className="flex items-center gap-8">
                  <span className="text-sec text-xs" style={{ width: 80 }}>{idx === 0 ? 'Pausa almoço' : `Pausa ${idx + 1}`}</span>
                  <input className="input" type="time" value={b.start} onChange={e => updateBreak(day, idx, 'start', e.target.value)} style={{ width: 100 }} />
                  <span className="text-sec">—</span>
                  <input className="input" type="time" value={b.end} onChange={e => updateBreak(day, idx, 'end', e.target.value)} style={{ width: 100 }} />
                  <button onClick={() => removeBreak(day, idx)} aria-label="Remover pausa" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--error)', display: 'flex', padding: 4 }}><X size={13} /></button>
                </div>)}
              </div>}
            </div>
          );
        })}
        <div className="mt-24"><Button variant="primary" onClick={guardar} disabled={aGravar || !mexido}><Clock size={16} /> {aGravar ? 'A guardar…' : mexido ? 'Guardar horários' : 'Guardado'}</Button></div>
      </Card>

      <Feriados />
    </AdminLayout>
  );
}

/*
 * FERIADOS (30/11/2026, a Dulce). Com «Fechar nos feriados» ligado, o site de
 * marcações não mostra horas nesses dias. O painel continua a deixar marcar à
 * mão (abrir num feriado para um cliente é decisão do dono).
 * Numa marca com várias casas, grava-se em todas (a dona fecha a marca, não
 * uma casa de cada vez) — guardar_feriados_do_grupo, FERIADOS_2026-11-30.sql.
 */
const fmtDia = ds => new Date(ds + 'T12:00:00').toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });

function Feriados() {
  const data = useStore();
  const toast = useToast();
  const grupo = useGrupo();
  const atual = data.business?.feriados || {};
  const [f, setF] = useState(() => ({ fechar: false, carnaval: false, municipal: [], abertos: [], fechados: [], especiais: {}, ...atual }));
  const [novoFechado, setNovoFechado] = useState('');
  const [mexido, setMexido] = useState(false);
  const [aGravar, setAGravar] = useState(false);
  const [mun, setMun] = useState('');
  // 18/12/2026 (auditoria): dias especiais — um dia com horário próprio (Natal da Rasta).
  const [esp, setEsp] = useState({ dia: '', modo: 'normal', open: '09:00', close: '20:00', semPausa: true });
  useEffect(() => { if (!mexido) setF({ fechar: false, carnaval: false, municipal: [], abertos: [], fechados: [], ...(data.business?.feriados || {}) }); /* eslint-disable-next-line */ }, [data.business?.feriados]);
  const hojeStr = new Date().toISOString().slice(0, 10);
  const fechadosFuturos = (f.fechados || []).filter(d => d >= hojeStr).sort();
  const juntarFechado = () => { if (novoFechado && !f.fechados.includes(novoFechado)) mudar({ fechados: [...f.fechados, novoFechado].sort() }); setNovoFechado(''); };
  const mudar = campos => { setMexido(true); setF(x => ({ ...x, ...campos })); };
  const proximos = proximosFeriados(f, 8);
  const varias = !data.isProfissional && grupo.ligado && grupo.lista.length > 1;

  const juntarMunicipal = () => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(mun);
    if (!m) return;
    const md = `${m[2]}-${m[3]}`;
    if (!f.municipal.includes(md)) mudar({ municipal: [...f.municipal, md].sort() });
    setMun('');
  };
  const especiais = Object.entries(f.especiais || {}).filter(([d]) => d >= hojeStr).sort(([a], [b]) => a.localeCompare(b));
  const juntarEspecial = () => {
    if (!esp.dia) return;
    if (esp.modo === 'proprio' && !(esp.open && esp.close && esp.close > esp.open)) return;
    const v = esp.modo === 'normal' ? { normal: true } : { open: esp.open, close: esp.close };
    if (esp.semPausa) v.semPausa = true;
    mudar({ especiais: { ...(f.especiais || {}), [esp.dia]: v }, fechados: (f.fechados || []).filter(x => x !== esp.dia) });
    setEsp(x => ({ ...x, dia: '' }));
  };
  const tirarEspecial = ds => { const n = { ...(f.especiais || {}) }; delete n[ds]; mudar({ especiais: n }); };
  const descEspecial = v => `${v.normal ? 'Horário habitual' : `${v.open}–${v.close}`}${v.semPausa ? ' · sem pausa de almoço' : ''}`;
  const alternarAberto = ds => mudar({ abertos: f.abertos.includes(ds) ? f.abertos.filter(x => x !== ds) : [...f.abertos, ds] });

  const guardar = async () => {
    setAGravar(true);
    try {
      const limpo = await guardarFeriados(f, { varias });
      setMexido(false);
      toast.success('Feriados guardados', limpo.fechar
        ? `Nos feriados o site de marcações não mostra horas${varias ? ', em todas as casas' : ''}.`
        : 'Os feriados ficam abertos para marcações, como um dia normal.');
    } catch (e) {
      toast.error('Não ficou gravado', (e && e.message) || 'Verifica a internet e tenta outra vez.');
    } finally { setAGravar(false); }
  };

  return (
    <Card className="card-pad mt-24">
      <div className="fw-600" style={{ fontSize: 17, marginBottom: 4 }}>Feriados</div>
      <div className="text-sec" style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 14 }}>
        Fechado nos feriados, o site de marcações não mostra horas nesses dias. Tu continuas a poder marcar à mão na agenda.
      </div>
      <label className="flex items-center gap-8" style={{ fontSize: 15, fontWeight: 600, marginBottom: 10 }}>
        <input type="checkbox" checked={!!f.fechar} onChange={e => mudar({ fechar: e.target.checked })} /> Fechar nos feriados nacionais
      </label>
      {f.fechar && <>
        <label className="flex items-center gap-8 text-sm" style={{ marginBottom: 14 }}>
          <input type="checkbox" checked={!!f.carnaval} onChange={e => mudar({ carnaval: e.target.checked })} /> Também no Carnaval
        </label>
        <div style={{ marginBottom: 14 }}>
          <div className="text-sm fw-600" style={{ marginBottom: 6 }}>Feriado municipal</div>
          <div className="flex items-center gap-8" style={{ flexWrap: 'wrap' }}>
            {f.municipal.map(md => (
              <span key={md} className="badge badge-default" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {new Date(`2000-${md}T12:00:00`).toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' })}
                <button onClick={() => mudar({ municipal: f.municipal.filter(x => x !== md) })} aria-label="Tirar" style={{ background: 'none', border: 0, cursor: 'pointer', display: 'flex', padding: 0, color: 'inherit' }}><X size={12} /></button>
              </span>
            ))}
            <input className="input" type="date" value={mun} onChange={e => setMun(e.target.value)} style={{ width: 160 }} aria-label="Dia do feriado municipal" />
            <Button variant="ghost" size="sm" onClick={juntarMunicipal} disabled={!mun}><Plus size={13} /> Juntar</Button>
          </div>
          <div className="text-xs text-sec" style={{ marginTop: 4 }}>Só conta o dia e o mês: repete-se todos os anos.</div>
        </div>
        <div className="text-sm fw-600" style={{ marginBottom: 6 }}>Próximos feriados</div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {proximos.map(({ data: ds, nome }) => {
            const abre = f.abertos.includes(ds);
            return (
              <div key={ds} className="flex items-center" style={{ justifyContent: 'space-between', gap: 10, padding: '9px 0', borderTop: '1px solid var(--border)' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 600 }}>{nome}</div>
                  <div className="text-xs text-sec" style={{ textTransform: 'capitalize' }}>{fmtDia(ds)}</div>
                </div>
                <label className="flex items-center gap-8 text-sm" style={{ whiteSpace: 'nowrap' }}>
                  <input type="checkbox" checked={abre} onChange={() => alternarAberto(ds)} /> Abro neste
                </label>
              </div>
            );
          })}
        </div>
      </>}
      <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
        <div className="fw-600" style={{ fontSize: 15.5, marginBottom: 4 }}>Dias fechados</div>
        <div className="text-sec" style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 10 }}>
          Dias em que a casa fecha e que não são feriados (24 de dezembro, uma formação). Também se fecha na agenda, com «Fechar este dia».
        </div>
        {fechadosFuturos.map(ds => (
          <div key={ds} className="flex items-center" style={{ justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: '1px solid var(--border)' }}>
            <span style={{ fontSize: 14.5, fontWeight: 600, textTransform: 'capitalize' }}>{fmtDia(ds)}</span>
            <Button variant="ghost" size="sm" onClick={() => mudar({ fechados: f.fechados.filter(x => x !== ds) })}>Reabrir</Button>
          </div>
        ))}
        <div className="flex items-center gap-8" style={{ flexWrap: 'wrap', marginTop: 6 }}>
          <input className="input" type="date" min={hojeStr} value={novoFechado} onChange={e => setNovoFechado(e.target.value)} style={{ width: 170 }} aria-label="Dia a fechar" />
          <Button variant="ghost" size="sm" onClick={juntarFechado} disabled={!novoFechado}><Plus size={13} /> Fechar este dia</Button>
        </div>
      </div>
      <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
        <div className="fw-600" style={{ fontSize: 15.5, marginBottom: 4 }}>Dias especiais</div>
        <div className="text-sec" style={{ fontSize: 14, lineHeight: 1.5, marginBottom: 10 }}>
          Um dia com horário diferente do habitual (véspera de Natal, abrir num dia em que costumas fechar). Ganha ao horário da semana e aos feriados.
        </div>
        {especiais.map(([ds, v]) => (
          <div key={ds} className="flex items-center" style={{ justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: '1px solid var(--border)' }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14.5, fontWeight: 600, textTransform: 'capitalize' }}>{fmtDia(ds)}</div>
              <div className="text-xs text-sec">{descEspecial(v)}</div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => tirarEspecial(ds)}>Tirar</Button>
          </div>
        ))}
        <div style={{ display: 'grid', gap: 8, marginTop: 6 }}>
          <div className="flex items-center gap-8" style={{ flexWrap: 'wrap' }}>
            <input className="input" type="date" min={hojeStr} value={esp.dia} onChange={e => setEsp(x => ({ ...x, dia: e.target.value }))} style={{ width: 170 }} aria-label="Dia especial" />
            <select className="input" value={esp.modo} onChange={e => setEsp(x => ({ ...x, modo: e.target.value }))} style={{ width: 'auto' }} aria-label="Horário desse dia">
              <option value="normal">Horário habitual</option>
              <option value="proprio">Outro horário</option>
            </select>
            {esp.modo === 'proprio' && <>
              <input className="input" type="time" value={esp.open} onChange={e => setEsp(x => ({ ...x, open: e.target.value }))} style={{ width: 120 }} aria-label="Abre" />
              <span className="text-sec">até</span>
              <input className="input" type="time" value={esp.close} onChange={e => setEsp(x => ({ ...x, close: e.target.value }))} style={{ width: 120 }} aria-label="Fecha" />
            </>}
          </div>
          <label className="flex items-center gap-8 text-sm">
            <input type="checkbox" checked={esp.semPausa} onChange={e => setEsp(x => ({ ...x, semPausa: e.target.checked }))} /> Sem pausa de almoço
          </label>
          <div><Button variant="ghost" size="sm" onClick={juntarEspecial} disabled={!esp.dia}><Plus size={13} /> Juntar dia especial</Button></div>
        </div>
      </div>
      {varias && <div className="text-xs text-sec" style={{ marginTop: 12 }}>Fica igual em todas as casas.</div>}
      <div className="mt-24"><Button variant="primary" onClick={guardar} disabled={aGravar || !mexido}><Clock size={16} /> {aGravar ? 'A guardar…' : mexido ? 'Guardar feriados' : 'Guardado'}</Button></div>
    </Card>
  );
}
