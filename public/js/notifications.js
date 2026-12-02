/**
 * notifications.js — Bell dropdown and notification interactions
 *
 * Handles:
 *  - Bell icon click → open/close dropdown
 *  - Mark all as read (UI only — adds .read class, zeroes badge)
 *  - Close dropdown when clicking outside
 */

/**
 * Mark a single notification as read by adding the .read class.
 * Phase 2: will call API to persist read state.
 * @param {string|number} notificationId
 */
export function markAsRead(notificationId) {
  const item = document.querySelector(`[data-notif-id="${notificationId}"]`);
  if (item) {
    item.classList.add('read');
  }
}

/**
 * Update the badge count on the bell icon.
 * @param {number} count
 */
function updateBadgeCount(count) {
  const badge = document.querySelector('.notif-badge');
  if (!badge) return;
  if (count <= 0) {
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
 * Initialise all notification-related behaviours on the page.
 */
function initNotifications() {
  const bell = document.querySelector('.notif-bell');
  const dropdown = document.querySelector('.notif-dropdown');

  if (!bell || !dropdown) return;

  // Bell click — toggle dropdown
  bell.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdown.classList.toggle('open');
  });

  // Mark-all-read button
  const markReadBtn = dropdown.querySelector('.notif-mark-read');
  if (markReadBtn) {
    markReadBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const items = dropdown.querySelectorAll('.notif-item');
      items.forEach((item) => item.classList.add('read'));
      updateBadgeCount(0);
    });
  }

  // Individual notification read on click
  const items = dropdown.querySelectorAll('.notif-item');
  items.forEach((item) => {
    item.addEventListener('click', () => {
      item.classList.add('read');
      // Recalculate unread count
      const unread = dropdown.querySelectorAll('.notif-item:not(.read)').length;
      updateBadgeCount(unread);
    });
  });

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

document.addEventListener('DOMContentLoaded', initNotifications);
