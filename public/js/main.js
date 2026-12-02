/**
 * main.js — Global entry point for all pages
 *
 * Responsibilities:
 *  - Import API config
 *  - Mobile nav toggle
 *  - Active link highlighting
 *  - Lucide icon initialisation
 *  - Toast notifications
 *  - Global error handler
 *
 * Exported utilities: formatDate, truncateText, showToast
 */

import { API_BASE_URL } from './config.js';

// Make API_BASE_URL available globally for inline scripts that can't import
window.API_BASE_URL = API_BASE_URL;

/* ─────────────────────────────────────────────────────
   Utility: formatDate
───────────────────────────────────────────────────── */
/**
 * Format an ISO date string into a human-readable locale date.
 * @param {string} isoString  e.g. "2024-03-15T10:30:00Z"
 * @returns {string}          e.g. "March 15, 2024"
 */
export function formatDate(isoString) {
  if (!isoString) return '—';
  try {
    return new Date(isoString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  } catch {
    return isoString;
  }
}

/* ─────────────────────────────────────────────────────
   Utility: truncateText
───────────────────────────────────────────────────── */
/**
 * Truncate a string to maxLen characters, appending "…" if truncated.
 * @param {string} str
 * @param {number} maxLen
 * @returns {string}
 */
export function truncateText(str, maxLen) {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen) + '…';
}

/* ─────────────────────────────────────────────────────
   Utility: showToast
───────────────────────────────────────────────────── */
/**
 * Display a dismissible toast notification at the bottom-right of the screen.
 * @param {string} message
 * @param {'info'|'success'|'warning'|'error'} type
 * @param {number} duration  milliseconds before auto-remove (default 3000)
 */
export function showToast(message, type = 'info', duration = 3000) {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', 'alert');
  toast.textContent = message;

  // Stack toasts if multiple exist
  const existing = document.querySelectorAll('.toast');
  const offset = existing.length * (52 + 8);
  toast.style.bottom = `${24 + offset}px`;

  document.body.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.3s ease';
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 320);
  }, duration);
}

/* ─────────────────────────────────────────────────────
   Mobile Nav Toggle
───────────────────────────────────────────────────── */
function initMobileNav() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.querySelector('.public-nav');
  if (!toggle || !nav) return;

  toggle.addEventListener('click', () => {
    nav.classList.toggle('nav-open');
    const isOpen = nav.classList.contains('nav-open');
    toggle.setAttribute('aria-expanded', String(isOpen));
  });

  // Close nav when a link is clicked
  nav.querySelectorAll('.nav-links a').forEach((link) => {
    link.addEventListener('click', () => {
      nav.classList.remove('nav-open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

/* ─────────────────────────────────────────────────────
   Active Link Highlighting
───────────────────────────────────────────────────── */
function initActiveLinks() {
  const path = window.location.pathname;
  const filename = path.split('/').pop() || 'index.html';

  const navLinks = document.querySelectorAll('.public-nav .nav-links a');
  navLinks.forEach((link) => {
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

/* ─────────────────────────────────────────────────────
   Sidebar Toggle (dashboard pages)
───────────────────────────────────────────────────── */
function initSidebarToggle() {
  const toggle = document.querySelector('.sidebar-toggle');
  const layout = document.querySelector('.dashboard-layout');
  if (!toggle || !layout) return;

  // Create overlay if it doesn't exist
  let overlay = layout.querySelector('.sidebar-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'sidebar-overlay';
    layout.appendChild(overlay);
  }

  toggle.addEventListener('click', () => {
    layout.classList.toggle('sidebar-open');
  });

  overlay.addEventListener('click', () => {
    layout.classList.remove('sidebar-open');
  });
}

/* ─────────────────────────────────────────────────────
   Global Error Handler
───────────────────────────────────────────────────── */
window.onerror = function (message, source, lineno, colno, error) {
  console.error('[GlobalError]', { message, source, lineno, colno, error });
  showToast('An unexpected error occurred', 'error');
  return false; // let the browser also log it
};

/* ─────────────────────────────────────────────────────
   DOMContentLoaded Init
───────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  initMobileNav();
  initActiveLinks();
  initSidebarToggle();

  // Initialise Lucide icons if the library is loaded
  if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
    lucide.createIcons();
  }
});
