import React, { useMemo, useRef, useState } from 'react';
import { Ban, Plus, Trash2, AlertTriangle } from 'lucide-react';
import AdminPage from '@/components/admin/AdminPage';
import PageInfo from '@/components/admin/PageInfo';
import { Card, Button, EmptyState, Badge, Modal } from '@/components/ui';
import { useStore } from '@/hooks/useStore';
import dataService from '@/lib/dataService';
import { useToast } from '@/components/ui/ToastContext';
import { todayStr, addDays } from '@/lib/format';

function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }

/*
 * BLOQUEIOS À PROVA DE ENGANO (02/12/2026).
 *
 * O Rui (RastaVillage) quis fechar sábado à tarde e ficou gravado na sexta:
 * a data vinha preenchida com o dia de hoje e ele só mudou as horas. Quis o
 * 31/12 e ficou 31/01/2027. Nada lhe disse nada, e os clientes marcaram.
 *
 * Agora:
 *  - a data começa VAZIA — tem de ser escolhida;
 *  - aparece por extenso, em grande ("Sábado, 28 de novembro de 2026");
 *  - no passado não grava; a mais de 45 dias pede confirmação;
 *  - "Dia inteiro" e "Até ao dia" (vários dias de uma vez);
 *  - avisa das marcações que já existem nesse período — o bloqueio só
 *    impede marcações NOVAS;
 *  - depois de gravar diz exatamente o que ficou bloqueado.
 */
const DIA_LONGE = 45;
const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/*
 * «Dia inteiro» = do abrir ao fechar desse dia (o da casa, alargado pelo do
 * profissional). Não 00:00–23:59: a agenda desenha a partir da hora de abrir
 * e um bloco à meia-noite saía por cima da grelha.
 */
function horasDoDiaInteiro(dateStr, business, pro) {
  const dia = DAY_NAMES[new Date(dateStr + 'T12:00:00').getDay()];
  const lista = [business?.openingHours?.find(h => h.day === dia), Array.isArray(pro?.schedule) ? pro.schedule.find(h => h.day === dia) : null]
    .filter(h => h && h.isOpen !== false && h.open && h.close);
  const todas = (business?.openingHours || []).filter(h => h.isOpen !== false && h.open && h.close);
  const base = lista.length ? lista : todas;
  if (!base.length) return { inicio: '00:00', fim: '23:59' };
  return { inicio: base.map(h => h.open).sort()[0], fim: base.map(h => h.close).sort().slice(-1)[0] };
}

export function porExtenso(dateStr, { ano = true } = {}) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T12:00:00');
  if (isNaN(d.getTime())) return dateStr;
  const t = d.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long', ...(ano ? { year: 'numeric' } : {}) });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
function curto(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  if (isNaN(d.getTime())) return dateStr;
  const dia = d.toLocaleDateString('pt-PT', { weekday: 'short' }).replace('.', '');
  return `${dia.charAt(0).toUpperCase() + dia.slice(1)}, ${dateStr.slice(8, 10)}/${dateStr.slice(5, 7)}/${dateStr.slice(0, 4)}`;
}
function diasEntre(a, b) {
  return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 86400000);
}

const VAZIO = { professionalId: '', date: '', ate: '', variosDias: false, diaInteiro: false, startTime: '09:00', endTime: '13:00', label: '' };

export default function AgendaBlocks() {
  const data = useStore();
  const toast = useToast();
  const falhou = (e) => toast.error('Não ficou gravado', (e && e.message) || 'Verifica a internet e tenta outra vez.');
  const ativos = (data.professionals || []).filter(p => p.isActive !== false);
  const novoForm = () => ({ ...VAZIO, professionalId: ativos.length === 1 ? ativos[0].id : '' });
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState(novoForm);
  const [confirmaLonge, setConfirmaLonge] = useState(false);
  const [aGravar, setAGravar] = useState(false);
  const aGravarRef = useRef(false);
  // Tirar um bloqueio abre a hora a quem quiser marcar. Pergunta-se primeiro.
  const [aApagar, setAApagar] = useState(null);
  const hoje = todayStr();
  const muda = (campos) => { setConfirmaLonge(false); setForm(f => ({ ...f, ...campos })); };
  const abrir = () => { setForm(novoForm()); setConfirmaLonge(false); setModal(true); };

  const todos = (data.appointments || []).filter(a => a.blocked || a.status === 'blocked');
  const proximos = todos.filter(b => b.date >= hoje).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  const passados = todos.filter(b => b.date < hoje).sort((a, b) => (b.date + b.startTime).localeCompare(a.date + a.startTime)).slice(0, 10);

  // Os dias que o bloqueio vai cobrir.
  const dias = useMemo(() => {
    if (!form.date) return [];
    const fim = form.variosDias && form.ate ? form.ate : form.date;
    if (fim < form.date) return [];
    const n = diasEntre(form.date, fim);
    if (n > 62) return [];
    return Array.from({ length: n + 1 }, (_, i) => addDays(form.date, i));
  }, [form.date, form.ate, form.variosDias]);

  const pro = (data.professionals || []).find(p => p.id === form.professionalId);
  const horasDe1 = (d) => form.diaInteiro ? horasDoDiaInteiro(d, data.business, pro) : { inicio: form.startTime, fim: form.endTime };
  const inicio = form.diaInteiro ? '00:00' : form.startTime;
  const fim = form.diaInteiro ? '23:59' : form.endTime;

  // Marcações que já lá estão: o bloqueio NÃO as tira.
  const jaMarcadas = useMemo(() => {
    if (!form.professionalId || !dias.length || !inicio || !fim) return [];
    const ini = toMin(inicio), fi = toMin(fim);
    return (data.appointments || []).filter(a =>
      !a.blocked && a.status !== 'blocked' && ['pending', 'confirmed'].includes(a.status)
      && a.professionalId === form.professionalId && dias.includes(a.date)
      && a.startTime && a.endTime
      && (form.diaInteiro || (toMin(a.startTime) < fi && toMin(a.endTime) > ini))
    ).sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
  }, [data.appointments, form.professionalId, dias, inicio, fim]);

  const noPassado = !!form.date && form.date < hoje;
  const longe = !!form.date && diasEntre(hoje, form.date) > DIA_LONGE;
  const fimAntes = form.variosDias && form.ate && form.ate < form.date;
  const demasiados = form.variosDias && form.ate && !fimAntes && dias.length === 0;
  const horasMal = !form.diaInteiro && form.startTime && form.endTime && toMin(form.endTime) <= toMin(form.startTime);
  const pronto = form.professionalId && form.date && dias.length && !noPassado && !horasMal && !fimAntes;

  const add = async () => {
    if (aGravarRef.current) return;
    if (!form.professionalId) { toast.error('Falta o profissional'); return; }
    if (!form.date) { toast.error('Falta a data', 'Escolhe o dia que queres bloquear.'); return; }
    if (!pronto) return;
    if (longe && !confirmaLonge) { setConfirmaLonge(true); return; }
    aGravarRef.current = true; setAGravar(true);
    const feitos = [];
    try {
      for (const d of dias) {
        const h = horasDe1(d);
        await dataService.createAppointment({ blocked: true, status: 'blocked', professionalId: form.professionalId, date: d, startTime: h.inicio, endTime: h.fim, label: form.label.trim() || (form.diaInteiro ? 'Dia fechado' : 'Bloqueado') });
        feitos.push(d);
      }
      const horas = form.diaInteiro ? 'o dia inteiro' : `das ${inicio} às ${fim}`;
      toast.success(feitos.length === 1 ? 'Bloqueado' : `${feitos.length} dias bloqueados`,
        feitos.length === 1 ? `${porExtenso(feitos[0])}, ${horas}.` : `De ${porExtenso(feitos[0], { ano: false }).toLowerCase()} a ${porExtenso(feitos[feitos.length - 1]).toLowerCase()}, ${horas}.`);
      setModal(false); setForm(novoForm()); setConfirmaLonge(false);
    } catch (e) {
      if (feitos.length) toast.error('Só ficou parte gravada', `Ficaram bloqueados: ${feitos.map(d => porExtenso(d, { ano: false })).join(', ')}. ${(e && e.message) || ''}`);
      else falhou(e);
    } finally { aGravarRef.current = false; setAGravar(false); }
  };

  const linha = (b, passado) => ({ ...b, _passado: passado });
  const lista = [...proximos.map(b => linha(b, false)), ...passados.map(b => linha(b, true))];
  const nomePro = (id) => data.professionals.find(p => p.id === id)?.name || '—';
  const horasDe = (b) => `${b.startTime} – ${b.endTime}`;

  return (
    <AdminPage title="Bloqueios" subtitle="Horas e dias em que não atendes."
      info={{ description: 'Marca períodos em que um profissional não está disponível: férias, folga, uma tarde fora. Nessas horas ninguém consegue marcar pela app. As marcações que já existiam ficam — o bloqueio só impede marcações novas.', impact: 'Confirma sempre o dia por extenso antes de gravar. Para fechar a casa toda num dia, também podes usar «Fechar este dia» na Agenda.', links: ['Agenda', 'Profissionais', 'Horários'] }}
      actions={<Button variant="primary" onClick={abrir}><Plus size={16} /> Novo bloqueio</Button>}>
      {lista.length === 0 ? (
        <Card className="card-pad"><EmptyState icon={() => <Ban />} title="Sem bloqueios" /></Card>
      ) : (
        <>
        <div className="so-telemovel" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {lista.map((b, i) => (
            <React.Fragment key={b.id}>
              {b._passado && (i === 0 || !lista[i - 1]._passado) && <div className="text-sec text-sm" style={{ margin: '10px 2px 0' }}>Já passaram</div>}
              <div className="card card-pad" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', opacity: b._passado ? 0.55 : 1 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="fw-600">{curto(b.date)}</div>
                  <div className="text-sec" style={{ fontSize: 14 }}>{horasDe(b)} · {nomePro(b.professionalId)}{b.label ? ` · ${b.label}` : ''}</div>
                </div>
                {!b._passado && <Button size="sm" variant="secondary" onClick={() => setAApagar(b)}><Trash2 size={14} /> Tirar</Button>}
              </div>
            </React.Fragment>
          ))}
        </div>
        <Card className="so-pc">
          <table className="table">
            <thead><tr><th>Dia</th><th>Hora</th><th>Profissional</th><th>Motivo</th><th></th></tr></thead>
            <tbody>
              {lista.map(b => (
                <tr key={b.id} style={{ opacity: b._passado ? 0.55 : 1 }}>
                  <td className="fw-600">{curto(b.date)}{b._passado ? <span className="text-sec text-sm"> · já passou</span> : null}</td>
                  <td>{horasDe(b)}</td>
                  <td>{nomePro(b.professionalId)}</td>
                  <td className="text-sec">{b.label || '—'}</td>
                  <td>{!b._passado && <button className="btn btn-ghost btn-icon" aria-label="Tirar bloqueio" title="Tirar bloqueio" onClick={() => setAApagar(b)}><Trash2 size={15} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </>
      )}

      <Modal open={!!aApagar} onClose={() => setAApagar(null)} title="Tirar este bloqueio?"
        footer={<>
          <Button variant="secondary" onClick={() => setAApagar(null)}>Cancelar</Button>
          <Button variant="danger" onClick={async () => {
            try { await dataService.deleteAppointment(aApagar.id); toast.success('Bloqueio removido'); setAApagar(null); }
            catch (e) { falhou(e); }
          }}>Tirar bloqueio</Button>
        </>}>
        {aApagar && <p><b>{porExtenso(aApagar.date)}</b>, {horasDe(aApagar)}. A hora volta a ficar livre e qualquer cliente pode marcar nela.</p>}
      </Modal>

      <Modal open={modal} onClose={() => setModal(false)} title="Novo bloqueio">
        {ativos.length > 1 && (
          <div className="field"><label className="label">Profissional</label>
            <select className="select" value={form.professionalId} onChange={e => muda({ professionalId: e.target.value })}><option value="">Escolher…</option>{ativos.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        )}
        <div className="field"><label className="label">{form.variosDias ? 'Do dia' : 'Dia'}</label>
          <input type="date" className="input" min={hoje} value={form.date} onChange={e => muda({ date: e.target.value })} /></div>
        <label className="flex items-center gap-8" style={{ margin: '-4px 0 12px', fontSize: 14 }}>
          <input type="checkbox" checked={form.variosDias} onChange={e => muda({ variosDias: e.target.checked, ate: '' })} /> Vários dias seguidos
        </label>
        {form.variosDias && (
          <div className="field"><label className="label">Até ao dia</label>
            <input type="date" className="input" min={form.date || hoje} value={form.ate} onChange={e => muda({ ate: e.target.value })} /></div>
        )}
        <label className="flex items-center gap-8" style={{ margin: '0 0 12px', fontSize: 14 }}>
          <input type="checkbox" checked={form.diaInteiro} onChange={e => muda({ diaInteiro: e.target.checked })} /> Dia inteiro
        </label>
        {!form.diaInteiro && (
          <div className="grid-2">
            <div className="field"><label className="label">Das</label><input type="time" className="input" value={form.startTime} onChange={e => muda({ startTime: e.target.value })} /></div>
            <div className="field"><label className="label">Às</label><input type="time" className="input" value={form.endTime} onChange={e => muda({ endTime: e.target.value })} /></div>
          </div>
        )}
        <div className="field"><label className="label">Motivo (opcional)</label><input className="input" value={form.label} onChange={e => muda({ label: e.target.value })} placeholder="Ex: Férias, folga, formação" /></div>

        {/* O que vai ficar bloqueado, por extenso. É aqui que se apanha o engano. */}
        {form.date && (
          <div style={{ padding: '12px 14px', borderRadius: 10, marginBottom: 12, background: noPassado || fimAntes || horasMal ? 'rgba(220,38,38,.08)' : 'var(--elevated)', border: '1px solid var(--border)' }}>
            {noPassado ? (
              <div style={{ color: 'var(--danger, #dc2626)', fontWeight: 600 }}>{porExtenso(form.date)} já passou. Escolhe outro dia.</div>
            ) : fimAntes ? (
              <div style={{ color: 'var(--danger, #dc2626)', fontWeight: 600 }}>O último dia tem de ser depois do primeiro.</div>
            ) : demasiados ? (
              <div style={{ color: 'var(--danger, #dc2626)', fontWeight: 600 }}>No máximo 2 meses de cada vez.</div>
            ) : horasMal ? (
              <div style={{ color: 'var(--danger, #dc2626)', fontWeight: 600 }}>A hora do fim tem de ser depois da hora do início.</div>
            ) : (
              <>
                <div className="text-sec text-sm">Vai ficar bloqueado</div>
                <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.35, marginTop: 2 }}>
                  {dias.length > 1 ? <>De {porExtenso(dias[0], { ano: false }).toLowerCase()}<br />a {porExtenso(dias[dias.length - 1]).toLowerCase()}</> : porExtenso(form.date)}
                </div>
                <div style={{ fontSize: 15, marginTop: 2 }}>{form.diaInteiro ? (dias.length === 1 ? `O dia inteiro (${horasDe1(dias[0]).inicio}–${horasDe1(dias[0]).fim})` : 'O dia inteiro, do abrir ao fechar') : `Das ${form.startTime} às ${form.endTime}`}{dias.length > 1 ? ` · ${dias.length} dias` : ''}</div>
                {longe && <div style={{ marginTop: 8, fontSize: 14, color: 'var(--warning, #b45309)', fontWeight: 600 }}>Atenção: é daqui a {diasEntre(hoje, form.date)} dias. Confirma que o mês está certo.</div>}
              </>
            )}
          </div>
        )}
        {jaMarcadas.length > 0 && !noPassado && (
          <div style={{ padding: '12px 14px', borderRadius: 10, marginBottom: 12, background: 'rgba(245,158,11,.12)', border: '1px solid rgba(245,158,11,.4)', fontSize: 14 }}>
            <div className="flex items-center gap-8" style={{ fontWeight: 700 }}><AlertTriangle size={16} /> Já tens {jaMarcadas.length === 1 ? '1 marcação' : `${jaMarcadas.length} marcações`} neste período</div>
            <div style={{ marginTop: 4 }}>{jaMarcadas.slice(0, 8).map(a => `${dias.length > 1 ? a.date.slice(8, 10) + '/' + a.date.slice(5, 7) + ' ' : ''}${a.startTime}`).join(' · ')}{jaMarcadas.length > 8 ? ' …' : ''}</div>
            <div className="text-sec" style={{ marginTop: 4 }}>O bloqueio não as tira. Desmarca ou muda essas na Agenda — o cliente é avisado.</div>
          </div>
        )}
        <div className="flex gap-12" style={{ justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={() => setModal(false)}>Cancelar</Button>
          <Button variant={confirmaLonge ? 'danger' : 'primary'} onClick={add} disabled={aGravar || !pronto}>
            {aGravar ? 'A gravar…' : confirmaLonge ? `Sim, é ${porExtenso(form.date).toLowerCase()}` : dias.length > 1 ? `Bloquear ${dias.length} dias` : 'Bloquear'}
          </Button>
        </div>
      </Modal>
    </AdminPage>
  );
}
