/**
 * notifications.js — Bell dropdown with live API data
 *
 * Fetches notifications from /api/v1/users/notifications, renders them
 * into the .notif-list, and persists read state through the API.
 * Pages without a session are handled gracefully (empty list, no errors).
 */

import { apiFetch } from './config.js';
import { getStoredSession } from './auth.js';

const SESSION_KEY = 'cm_session';

function hasSession() {
  return !!getStoredSession();
}

/**
 * Fetch the current user's notifications from the API.
 * @returns {Promise<Array>} notifications array (empty when unauthenticated)
 */
async function fetchNotifications() {
  const response = await apiFetch('/api/v1/users/notifications');
  const body = await response.json().catch(() => null);
  if (!response.ok || !body || !body.success) return [];
  const data = body.data || {};
  return { notifications: data.notifications || [], unreadCount: data.unreadCount || 0 };
}

/**
 * Format a timestamp as a short relative time string.
 * @param {string} iso - ISO timestamp
 * @returns {string}
 */
function relativeTime(iso) {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Math.floor((Date.now() - then) / 1000);

  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

/**
 * Render a list of notifications into the .notif-list element.
 * @param {Array} notifications
 */
function renderNotifications(notifications) {
  const list = document.querySelector('.notif-list');
  if (!list) return;

  list.innerHTML = '';

  if (!notifications || notifications.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'notif-empty';
    empty.textContent = 'No notifications yet';
    list.appendChild(empty);
    return;
  }

  notifications.forEach((n) => {
    const item = document.createElement('div');
    item.className = 'notif-item' + (n.is_read ? ' read' : '');
    item.dataset.notifId = n.id;

    const title = document.createElement('div');
    title.className = 'notif-item-title';
    title.textContent = n.title;

    const bodyEl = document.createElement('div');
    bodyEl.className = 'notif-item-body';
    bodyEl.textContent = n.body;

    const time = document.createElement('div');
    time.className = 'notif-item-time';
    time.textContent = relativeTime(n.created_at);

    item.append(title, bodyEl, time);
    list.appendChild(item);
  });
}

/**
 * Update the unread badge on the bell icon.
 * @param {number} count
 */
function updateBadgeCount(count) {
  const badge = document.querySelector('.notif-badge');
  if (!badge) return;
  if (!count || count <= 0) {
    badge.textContent = '0';
    badge.style.display = 'none';
  } else {
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.style.display = '';
  }
}

/**
 * Close the notification dropdown.
 */
function closeDropdown() {
  const dropdown = document.querySelector('.notif-dropdown');
  if (dropdown) {
    dropdown.classList.remove('open');
  }
}

/**
 * Initialise all notification behaviours on the page.
 */
async function initNotifications() {
  const bell = document.querySelector('.notif-bell');
  const dropdown = document.querySelector('.notif-dropdown');

  if (!bell || !dropdown) return;

  // Load real data when a session exists; otherwise render an empty list
  let unread = 0;
  if (hasSession()) {
    try {
      const result = await fetchNotifications();
      renderNotifications(result.notifications);
      unread = result.unreadCount;
    } catch (e) {
      renderNotifications([]);
    }
  } else {
    renderNotifications([]);
  }
  updateBadgeCount(unread);

  // Bell click — toggle dropdown
  bell.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdown.classList.toggle('open');
  });

  // Mark-all-read button — persist via API when logged in
  const markReadBtn = dropdown.querySelector('.notif-mark-read');
  if (markReadBtn) {
    markReadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const items = dropdown.querySelectorAll('.notif-item');
      items.forEach((item) => item.classList.add('read'));
      updateBadgeCount(0);
      if (hasSession()) {
        apiFetch('/api/v1/users/notifications/read-all', { method: 'PATCH' }).catch(() => {});
      }
    });
  }

  // Individual notification read on click
  const list = dropdown.querySelector('.notif-list');
  if (list) {
    list.addEventListener('click', (e) => {
      const item = e.target.closest('.notif-item');
      if (!item) return;
      const wasUnread = !item.classList.contains('read');
      item.classList.add('read');
      if (wasUnread) {
        const remaining = dropdown.querySelectorAll('.notif-item:not(.read)').length;
        updateBadgeCount(remaining);
      }
      const id = item.dataset.notifId;
      if (id && hasSession()) {
        apiFetch(`/api/v1/users/notifications/${id}/read`, { method: 'PATCH' }).catch(() => {});
      }
    });
  }

  // Close when clicking outside
  document.addEventListener('click', (e) => {
    if (!bell.contains(e.target) && !dropdown.contains(e.target)) {
      closeDropdown();
    }
  });

  // Close on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDropdown();
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initNotifications().catch(() => {});
});

export { fetchNotifications, renderNotifications, updateBadgeCount, initNotifications };
