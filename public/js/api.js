export async function api(path, options = {}) {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function esc(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function money(val) {
  const num = Number(val || 0);
  return '$' + num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

export function statusPill(status) {
  const s = String(status || '');
  if (['Open', 'Available', 'Shortlisted'].includes(s)) {
    return `<span class="pill pill-blue">${esc(s)}</span>`;
  }
  if (['Completed', 'Accepted', 'Paid', 'Settled', 'Resolved', 'Active'].includes(s)) {
    return `<span class="pill pill-emerald">${esc(s)}</span>`;
  }
  if (['In Progress', 'Under Review', 'Pending', 'Partial', 'Partially Paid', 'Investigating', 'Busy'].includes(s)) {
    return `<span class="pill pill-amber">${esc(s)}</span>`;
  }
  if (['Rejected', 'Cancelled', 'Suspended', 'Failed', 'Refunded', 'Disputed', 'Unavailable'].includes(s)) {
    return `<span class="pill pill-danger">${esc(s)}</span>`;
  }
  return `<span class="pill">${esc(s)}</span>`;
}

export function toast(message, isError = false) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${isError ? 'error' : ''}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3800);
}

export function openModal(title, bodyHtml, onMount) {
  const root = document.getElementById('modal-root');
  document.getElementById('modal-title').textContent = title;
  const body = document.getElementById('modal-body');
  body.innerHTML = bodyHtml;
  root.classList.remove('hidden');
  if (onMount) onMount(body, closeModal);
}

export function closeModal() {
  document.getElementById('modal-root').classList.add('hidden');
}

document.getElementById('modal-close')?.addEventListener('click', closeModal);
document.getElementById('modal-root')?.addEventListener('click', (e) => {
  if (e.target.id === 'modal-root') closeModal();
});
