/**
 * ==========================================================================
 * UI Helpers: Escaping, Palettes, Formatting & Toasts
 * ==========================================================================
 */
(function (global) {
  'use strict';

  const TASK_ICONS = ['🧹', '🛏️', '🍽️', '🗑️', '🧺', '🐶', '🐾', '🪴', '🧽', '🚿', '📚', '🛒', '🧼', '🚗', '🌱', '✨'];
  const AVATAR_ICONS = ['🧑‍💼', '🌸', '🚀', '🦖', '🐾', '🦊', '🐼', '🦁', '🦋', '⚽', '🎨', '🌟'];
  const MEMBER_COLORS = ['#FF8A5B', '#EC4899', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#14B8A6', '#EF4444'];

  const FREQ_META = {
    daily: { label: 'Today', fullLabel: 'Daily', icon: '☀️', badgeClass: 'badge-daily' },
    weekly: { label: 'Weekly', fullLabel: 'Weekly', icon: '📅', badgeClass: 'badge-weekly' },
    monthly: { label: 'Monthly', fullLabel: 'Monthly', icon: '🗓️', badgeClass: 'badge-monthly' },
    seasonal: { label: 'Seasonal', fullLabel: 'Seasonal', icon: '🍂', badgeClass: 'badge-seasonal' }
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function hexToSoftBg(hex) {
    if (!hex || !hex.startsWith('#') || hex.length !== 7) return '#FFF0E8';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, 0.16)`;
  }

  function formatTimeShort(ts) {
    if (!ts) return '';
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit'
    });
  }

  function showToast(message, variant) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast ${variant ? 'toast-' + variant : ''}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-6px)';
      toast.style.transition = 'all 0.2s ease';
      setTimeout(() => toast.remove(), 220);
    }, 3200);
  }

  function slugifyHandle(name) {
    const clean = String(name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '');
    return clean || 'member' + Math.floor(Math.random() * 1000);
  }

  global.ChoreApp = global.ChoreApp || {};
  global.ChoreApp.UI = {
    TASK_ICONS,
    AVATAR_ICONS,
    MEMBER_COLORS,
    FREQ_META,
    escapeHtml,
    hexToSoftBg,
    formatTimeShort,
    showToast,
    slugifyHandle
  };
})(window);
