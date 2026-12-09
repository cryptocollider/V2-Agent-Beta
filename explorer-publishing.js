(() => {
  'use strict';
  const modal = document.getElementById('settingsModal');
  if (!modal) return;
  const panel = document.createElement('section');
  panel.id = 'explorerPublishingSettings';
  panel.style.cssText = 'padding:16px;margin:16px 0;border:1px solid #28516b;border-radius:12px;background:#081525';
  panel.innerHTML = `
    <h3>Gamechain.info · HPS publishing</h3>
    <label><input id="explorerPublishEnabled" type="checkbox" disabled> Publish new settled reveals automatically</label>
    <p>Off by default. Use the button to share eligible reveals from before publishing was enabled.</p>
    <button id="explorerExportExisting" type="button" disabled>Send up to 100 existing reveals</button>
    <p id="explorerExportStatus" role="status" hidden></p>
    <p id="explorerPublishStatus" role="status">Reading publisher status…</p>
    <small>Received means Gamechain.info accepted the reveal for verification. Verified HPS is counted separately.</small>`;
  modal.querySelector('.modal-head')?.after(panel);

  const status = panel.querySelector('#explorerPublishStatus');
  const exportStatus = panel.querySelector('#explorerExportStatus');
  const check = panel.querySelector('input');
  const button = panel.querySelector('button');
  let busy = false;
  let refreshId = 0;

  async function api(path, body) {
    const response = await fetch('/api/publisher/' + path, body ? {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
    } : { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok || data.ok === false) throw Error(data.error || 'Publishing unavailable');
    return data;
  }

  function render(state) {
    check.checked = state.enabled;
    check.disabled = busy;
    button.disabled = busy || !state.enabled;
    const counts = [
      state.enabled ? 'Enabled' : 'Off',
      `${state.pending} queued locally`, `${state.delivered} received`, `${state.verified} HPS verified`,
    ];
    if (state.held || state.validationHeld) counts.push(`${state.held + state.validationHeld} need review`);
    const detail = [];
    if (state.enabled) {
      if (state.lastError) detail.push(state.lastError + '.');
      if (/^HTTP 409 awaiting_(chain|settlement)$/.test(state.lastDeliveryError || '')) {
        detail.push('Gamechain.info is waiting to index the throw or its settlement. Agent1 keeps the reveal and retries automatically.');
      } else if (state.lastDeliveryError) {
        detail.push('Last delivery attempt: ' + state.lastDeliveryError + '.');
      }
      if (state.scanningPaused) detail.push('New reveals will enter the queue as space becomes available.');
    }
    status.textContent = counts.join(' · ') + (detail.length ? ' — ' + detail.join(' ') : '');
  }

  async function refresh() {
    if (busy) return;
    const requestId = ++refreshId;
    try {
      const state = await api('status');
      if (requestId === refreshId) render(state);
    } catch (error) {
      if (requestId === refreshId) status.textContent = error.message;
    }
  }

  function actionInProgress(value) {
    busy = value;
    ++refreshId;
    check.disabled = value;
    button.disabled = value || !check.checked;
  }

  check.onchange = async () => {
    const enabled = check.checked;
    actionInProgress(true);
    try {
      const { status: updated } = await api('config', { enabled });
      render(updated);
    } catch (error) {
      status.textContent = error.message;
      check.checked = !enabled;
    } finally {
      actionInProgress(false);
    }
  };

  button.onclick = async () => {
    actionInProgress(true);
    exportStatus.hidden = false;
    exportStatus.textContent = 'Checking settled history…';
    try {
      const { queued, duplicates, held } = await api('export-existing', { limit: 100 });
      exportStatus.textContent = `${queued} queued for delivery · ${duplicates} already queued or sent · ${held} need review`;
    } catch (error) {
      exportStatus.textContent = error.message;
    } finally {
      actionInProgress(false);
      void refresh();
    }
  };

  const opened = () => !modal.classList.contains('hidden');
  new MutationObserver(() => { if (opened()) void refresh(); }).observe(modal, { attributeFilter: ['class'] });
  setInterval(() => { if (opened()) void refresh(); }, 5000);
  void refresh();
})();
