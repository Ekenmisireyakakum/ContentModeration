/**
 * notificationsPage.js
 * Full-page notifications list with pagination, mark-read, and delete.
 * Drop this module into any notifications page and call initNotificationsPage().
 */

import { apiFetch } from './config.js';

const LIMIT = 20;
let currentPage = 1;
let totalItems = 0;

function relativeTime(iso) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

function typeIcon(type) {
  const map = {
    info: 'info',
    decision: 'check-circle',
    appeal: 'alert-circle',
    appeal_resolved: 'check-circle',
    evidence_request: 'file-question',
    evidence_response: 'file-check',
    takedown: 'shield-off',
    report: 'file-text'
  };
  return map[type] || 'bell';
}

async function fetchPage(offset) {
  const res = await apiFetch(`/api/v1/users/notifications?limit=${LIMIT}&offset=${offset}`);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || !body.success) throw new Error((body && body.message) || 'Failed to load notifications');
  return body.data;
}

async function markAllRead() {
  await apiFetch('/api/v1/users/notifications/read-all', { method: 'PATCH' });
}

async function markOneRead(id) {
  await apiFetch(`/api/v1/users/notifications/${id}/read`, { method: 'PATCH' });
}

async function deleteOne(id) {
  await apiFetch(`/api/v1/users/notifications/${id}`, { method: 'DELETE' });
}

async function clearRead() {
  await apiFetch('/api/v1/users/notifications', { method: 'DELETE' });
}

function render(notifications, container) {
  container.innerHTML = '';
  if (!notifications || notifications.length === 0) {
    container.innerHTML = `
      <div style="padding:var(--spacing-xl); text-align:center; color:var(--color-text-muted);">
        <i data-lucide="bell-off" style="width:40px;height:40px;display:block;margin:0 auto var(--spacing-md);"></i>
        No notifications yet.
      </div>`;
    if (typeof lucide !== 'undefined') lucide.createIcons();
    return;
  }

  notifications.forEach(n => {
    const item = document.createElement('div');
    item.dataset.id = n.id;
    item.style.cssText = `
      display:flex; align-items:flex-start; gap:var(--spacing-md);
      padding:var(--spacing-md) var(--spacing-lg);
      border-bottom:1px solid var(--color-border);
      background:${n.is_read ? 'transparent' : 'var(--color-bg-alt, #f8fafc)'};
      cursor:pointer;
      transition: background 0.15s;
    `;

    // Icon
    const icon = document.createElement('div');
    icon.style.cssText = `
      width:36px; height:36px; border-radius:50%;
      background:${n.is_read ? 'var(--color-border)' : 'var(--color-primary,#1e3a5f)'};
      color:${n.is_read ? 'var(--color-text-muted)' : '#fff'};
      display:flex; align-items:center; justify-content:center;
      flex-shrink:0; margin-top:2px;
    `;
    icon.innerHTML = `<i data-lucide="${typeIcon(n.type)}" style="width:16px;height:16px;"></i>`;

    // Body
    const body = document.createElement('div');
    body.style.cssText = 'flex:1; min-width:0;';
    body.innerHTML = `
      <div style="font-weight:${n.is_read ? '400' : '600'}; font-size:var(--font-size-sm); margin-bottom:2px;">${esc(n.title)}</div>
      <div style="color:var(--color-text-muted); font-size:var(--font-size-sm);">${esc(n.body)}</div>
    `;

    // Meta
    const meta = document.createElement('div');
    meta.style.cssText = 'display:flex; flex-direction:column; align-items:flex-end; gap:6px; flex-shrink:0;';
    meta.innerHTML = `
      <span style="font-size:var(--font-size-xs); color:var(--color-text-muted); white-space:nowrap;">${relativeTime(n.created_at)}</span>
      <div style="display:flex; gap:4px;">
        ${!n.is_read ? `<button class="btn-read" data-id="${n.id}" title="Mark read" style="background:none;border:none;cursor:pointer;color:var(--color-text-muted);padding:2px;">
          <i data-lucide="check" style="width:14px;height:14px;"></i>
        </button>` : ''}
        <button class="btn-delete" data-id="${n.id}" title="Delete" style="background:none;border:none;cursor:pointer;color:var(--color-text-muted);padding:2px;">
          <i data-lucide="x" style="width:14px;height:14px;"></i>
        </button>
      </div>
    `;

    item.append(icon, body, meta);
    container.appendChild(item);
  });

  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

export async function initNotificationsPage() {
  const container = document.getElementById('notif-page-list');
  const loading = document.getElementById('notif-page-loading');
  const errorEl = document.getElementById('notif-page-error');
  const countEl = document.getElementById('notif-page-count');
  const markAllBtn = document.getElementById('notif-mark-all');
  const clearReadBtn = document.getElementById('notif-clear-read');
  const prevBtn = document.getElementById('notif-prev');
  const nextBtn = document.getElementById('notif-next');
  const pageInfo = document.getElementById('notif-page-info');

  if (!container) return;

  async function load(page) {
    currentPage = page;
    const offset = (page - 1) * LIMIT;
    if (loading) loading.style.display = '';
    container.style.display = 'none';
    if (errorEl) errorEl.style.display = 'none';

    try {
      const data = await fetchPage(offset);
      const notifications = data.notifications || [];
      // We don't get total from this endpoint so derive from what we got
      totalItems = notifications.length < LIMIT ? offset + notifications.length : offset + LIMIT + 1;

      if (loading) loading.style.display = 'none';
      container.style.display = '';

      render(notifications, container);

      const unread = notifications.filter(n => !n.is_read).length;
      if (countEl) {
        countEl.textContent = unread > 0 ? `${unread} unread` : 'All read';
      }

      if (prevBtn) prevBtn.disabled = currentPage <= 1;
      if (nextBtn) nextBtn.disabled = notifications.length < LIMIT;
      if (pageInfo) pageInfo.textContent = `Page ${currentPage}`;
    } catch (e) {
      if (loading) loading.style.display = 'none';
      container.style.display = '';
      if (errorEl) {
        errorEl.textContent = e.message || 'Failed to load notifications.';
        errorEl.style.display = '';
      }
    }
  }

  // Event delegation — mark read / delete buttons inside list
  container.addEventListener('click', async e => {
    const readBtn = e.target.closest('.btn-read');
    const delBtn = e.target.closest('.btn-delete');

    if (readBtn) {
      e.stopPropagation();
      const id = readBtn.dataset.id;
      try {
        await markOneRead(id);
        load(currentPage);
      } catch (err) { /* silent */ }
    }

    if (delBtn) {
      e.stopPropagation();
      const id = delBtn.dataset.id;
      try {
        await deleteOne(id);
        load(currentPage);
      } catch (err) { /* silent */ }
    }
  });

  if (markAllBtn) {
    markAllBtn.addEventListener('click', async () => {
      markAllBtn.disabled = true;
      try { await markAllRead(); load(currentPage); }
      catch (e) { /* silent */ }
      finally { markAllBtn.disabled = false; }
    });
  }

  if (clearReadBtn) {
    clearReadBtn.addEventListener('click', async () => {
      if (!confirm('Delete all read notifications?')) return;
      clearReadBtn.disabled = true;
      try { await clearRead(); load(1); }
      catch (e) { /* silent */ }
      finally { clearReadBtn.disabled = false; }
    });
  }

  if (prevBtn) prevBtn.addEventListener('click', () => load(currentPage - 1));
  if (nextBtn) nextBtn.addEventListener('click', () => load(currentPage + 1));

  load(1);
}
