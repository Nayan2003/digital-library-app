/**
 * Modal system — uses CSS classes from components.css
 */
window.Modal = (() => {
  let _onCloseCallback = null;

  function getEls() {
    return {
      container: document.getElementById('modalContainer'),
      content: document.getElementById('modalContent'),
    };
  }

  function open() {
    const { container, content } = getEls();
    if (!container) return;
    container.classList.remove('hidden');
    container.classList.add('modal-visible');
    setTimeout(() => content.classList.add('modal-content-visible'), 10);
  }

  function close() {
    const { container, content } = getEls();
    if (!container) return;
    content.classList.remove('modal-content-visible');
    setTimeout(() => {
      container.classList.remove('modal-visible');
      container.classList.add('hidden');
      content.innerHTML = '';
      if (_onCloseCallback) { _onCloseCallback(); _onCloseCallback = null; }
    }, 200);
  }

  // Wire escape and backdrop click (once)
  document.addEventListener('DOMContentLoaded', () => {
    const backdrop = document.querySelector('.modal-backdrop');
    backdrop?.addEventListener('click', () => close());
    document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  });

  return {
    show({ title, body, footer, onClose }) {
      _onCloseCallback = onClose || null;
      const { content } = getEls();
      content.innerHTML = `
        <div class="modal-header">
          <h3 class="modal-title">${title || ''}</h3>
          <button class="btn btn-ghost btn-icon modal-close-btn" id="modalCloseBtn">
            ${window.icons.close}
          </button>
        </div>
        <div class="modal-body">${body || ''}</div>
        ${footer ? `<div class="modal-footer">${footer}</div>` : ''}
      `;
      open();
      document.getElementById('modalCloseBtn')?.addEventListener('click', () => close());
    },

    confirm({ title, message, confirmText = 'Confirm', cancelText = 'Cancel', onConfirm, onCancel, danger = false }) {
      this.show({
        title,
        body: `<p class="modal-message">${message}</p>`,
        footer: `
          <button class="btn btn-secondary" id="modalCancelBtn">${cancelText}</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modalConfirmBtn">${confirmText}</button>
        `,
      });
      document.getElementById('modalCancelBtn')?.addEventListener('click', () => {
        close();
        onCancel?.();
      });
      document.getElementById('modalConfirmBtn')?.addEventListener('click', () => {
        close();
        onConfirm?.();
      });
    },

    prompt({ title, label, placeholder = '', value = '', confirmText = 'Confirm', onConfirm, onCancel }) {
      this.show({
        title,
        body: `
          <div class="form-group">
            <label class="form-label">${label || ''}</label>
            <input type="text" id="modalPromptInput" class="form-input" placeholder="${placeholder}" value="${(value||'').replace(/"/g,'&quot;')}" autocomplete="off" />
          </div>
        `,
        footer: `
          <button class="btn btn-secondary" id="modalCancelBtn">Cancel</button>
          <button class="btn btn-primary" id="modalConfirmBtn">${confirmText}</button>
        `,
      });

      const input = document.getElementById('modalPromptInput');
      setTimeout(() => { input?.focus(); input?.select(); }, 50);

      const handleConfirm = () => {
        const val = input?.value || '';
        close();
        onConfirm?.(val);
      };

      input?.addEventListener('keydown', e => { if (e.key === 'Enter') handleConfirm(); });
      document.getElementById('modalConfirmBtn')?.addEventListener('click', handleConfirm);
      document.getElementById('modalCancelBtn')?.addEventListener('click', () => {
        close();
        onCancel?.();
      });
    },

    close,
  };
})();
