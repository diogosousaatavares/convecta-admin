import React from 'react';
import { Modal, Button } from '@/components/ui';

/*
 * `extra` é a saída. Um diálogo com duas portas — fazer e não fazer —
 * obriga a escolher entre o que se queria e nada; `extra` é o terceiro
 * botão, para a coisa que resolve o problema sem a consequência (re-agendar
 * em vez de cancelar, por exemplo).
 */
export default function ConfirmDialog({ open, onClose, onConfirm, title = 'Confirmar', message, details, extra, confirmLabel = 'Confirmar', cancelLabel = 'Voltar', danger = false }) {
  /* 22/12/2026 (Diogo: «premium»): um resumo limpo em cartão, uma frase
     curta, e os botões empilhados — a ação, a alternativa e o «voltar». */
  return (
    <Modal open={open} onClose={onClose} title={title}
      footer={
        <div className="cd-botoes">
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>{confirmLabel}</Button>
          {extra}
          <button type="button" className="cd-voltar" onClick={onClose}>{cancelLabel}</button>
        </div>
      }>
      {details && <div className="cd-resumo ag-detail">{details}</div>}
      {message && <p className={`cd-msg${danger ? ' perigo' : ''}`}>{message}</p>}
    </Modal>
  );
}
