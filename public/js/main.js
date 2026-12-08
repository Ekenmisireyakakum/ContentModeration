/**
 * main.js — Global entry point for all pages
 *
 * Responsibilities:
 *  - Import API config
 *  - Mobile nav toggle & sidebar toggle
 *  - Active link highlighting
 *  - Hydrate dashboard user menu & logout links from session
 *  - Lucide icon initialisation
 *  - Toast notifications (available both as named export and window.showToast)
 *  - Global error handler
 */

import { API_BASE_URL, readSession } from './config.js';
import { clearSession } from './auth.js';

window.API_BASE_URL = API_BASE_URL;

export function formatDate(isoString) {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return isoString;
  }
}

export function truncateText(str, maxLen) {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen) + '…';
}

export function showToast(message, type = 'info', duration = 3400) {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', 'alert');
  toast.textContent = message;

  const existing = document.querySelectorAll('.toast');
  const offset = existing.length * (54 + 8);
  toast.style.bottom = `${24 + offset}px`;

  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    setTimeout(() => toast.remove(), 280);
  }, duration);
}

window.showToast = showToast;

function initMobileNav() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.querySelector('.public-nav');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', () => {
    nav.classList.toggle('nav-open');
    const isOpen = nav.classList.contains('nav-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  nav.querySelectorAll('.nav-links a').forEach((link) => {
    link.addEventListener('click', () => {
      nav.classList.remove('nav-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

function initActiveLinks() {
  const path = window.location.pathname;
  const filename = path.split('/').pop() || 'index.html';

  document.querySelectorAll('.public-nav .nav-links a').forEach((link) => {
    const href = link.getAttribute('href') || '';
    const hrefFilename = href.split('/').pop();
    if (
      hrefFilename === filename ||
      (filename === '' && hrefFilename === 'index.html') ||
      (filename === 'index.html' && href === './')
    ) {
      link.classList.add('active');
    }
  });
}

function initSidebarToggle() {
  const toggle = document.querySelector('.sidebar-toggle');
  const layout = document.querySelector('.dashboard-layout');
  if (!toggle || !layout) return;

  let overlay = layout.querySelector('.sidebar-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    layout.appendChild(overlay);
  }

  const setOpen = (open) => {
    layout.classList.toggle('sidebar-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  };

  toggle.addEventListener('click', () => {
    setOpen(!layout.classList.contains('sidebar-open'));
  });

  overlay.addEventListener('click', () => setOpen(false));

  layout.querySelectorAll('.sidebar-nav-link').forEach((link) => {
    link.addEventListener('click', () => {
      if (window.innerWidth <= 1024) setOpen(false);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && layout.classList.contains('sidebar-open')) {
      setOpen(false);
    }
  });
}

function hydrateDashboardShell() {
  const session = readSession();
  if (session && session.user) {
    const u = session.user;
    const name = u.full_name || u.email || 'Account';
    const initials = name
      .split(/\s+/)
      .map((p) => p[0] || '')
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';

    const avatarEl = document.querySelector('.user-avatar');
    if (avatarEl && (!avatarEl.textContent.trim() || ['--', 'U'].includes(avatarEl.textContent.trim()))) {
      avatarEl.textContent = initials;
    }

    const nameEl = document.querySelector('.user-menu-name');
    if (nameEl && (!nameEl.textContent.trim() || ['Loading...', 'Account'].includes(nameEl.textContent.trim()))) {
      nameEl.textContent = name;
    }
  }

  // Ensure logout links always clear session cleanly
  document.querySelectorAll('.sidebar-footer a[href*="login.html"], .user-dropdown a.danger[href*="login.html"]').forEach((link) => {
    if (link.dataset.logoutWired) return;
    link.dataset.logoutWired = '1';
    link.addEventListener('click', (e) => {
      e.preventDefault();
      fetch(`${API_BASE_URL}/api/v1/auth/logout`, { method: 'POST' }).catch(() => {});
      clearSession();
      window.location.href = '/public/login.html';
    });
  });
}

window.onerror = function (message, source, lineno, colno, error) {
  console.error('[GlobalError]', { message, source, lineno, colno, error });
  return false;
};

document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();
  initActiveLinks();
  initSidebarToggle();
  hydrateDashboardShell();

  if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
    lucide.createIcons();
  }
});
