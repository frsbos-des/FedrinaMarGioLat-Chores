/**
 * ==========================================================================
 * Family Chore Manager — App Configuration
 * ==========================================================================
 * Paste your Firebase Web App config below and set your Admin Gmail before
 * deploying to Netlify Drop or GitHub Pages.
 *
 * Leave apiKey as "YOUR_FIREBASE_API_KEY" to run in Local Preview Mode
 * (or configure dynamically in the app's "Setup" modal for quick testing).
 */
(function (global) {
  'use strict';

  const DEFAULT_FIREBASE_CONFIG = {
    apiKey: 'AIzaSyBnE5kyiooBul03A2YOl9wC5e47a7hddes',
    authDomain: 'fedrinamargiolat-chore-app.firebaseapp.com',
    projectId: 'fedrinamargiolat-chore-app',
    storageBucket: 'fedrinamargiolat-chore-app.firebasestorage.app',
    messagingSenderId: '518236996502',
    appId: '1:518236996502:web:a81fe76ddcacfdc7d993b7'
  };

  // Replace with Federico's Gmail address before publishing
  const DEFAULT_ADMIN_EMAIL = 'frs.boston@gmail.com';

  const LS_CLOUD_OVERRIDE_KEY = 'fcm_cloud_override_v1';

  function getOverride() {
    try {
      const raw = localStorage.getItem(LS_CLOUD_OVERRIDE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function saveOverride(firebaseConfig, adminEmail) {
    localStorage.setItem(
      LS_CLOUD_OVERRIDE_KEY,
      JSON.stringify({ firebaseConfig, adminEmail })
    );
  }

  function clearOverride() {
    localStorage.removeItem(LS_CLOUD_OVERRIDE_KEY);
  }

  function isValidFirebaseConfig(cfg) {
    return Boolean(
      cfg &&
      cfg.apiKey &&
      cfg.projectId &&
      cfg.apiKey !== 'AIzaSyBnE5kyiooBul03A2YOl9wC5e47a7hddes' &&
      cfg.projectId !== 'fedrinamargiolat-chore-app'
    );
  }

  function getActiveConfig() {
    const override = getOverride();
    if (override && isValidFirebaseConfig(override.firebaseConfig)) {
      return {
        firebaseConfig: override.firebaseConfig,
        adminEmail: (override.adminEmail || DEFAULT_ADMIN_EMAIL).trim().toLowerCase(),
        source: 'override'
      };
    }
    return {
      firebaseConfig: DEFAULT_FIREBASE_CONFIG,
      adminEmail: DEFAULT_ADMIN_EMAIL.trim().toLowerCase(),
      source: 'default'
    };
  }

  global.ChoreApp = global.ChoreApp || {};
  global.ChoreApp.Config = {
    SYNTHETIC_EMAIL_DOMAIN: 'choreapp.family',
    FAMILY_DOC_ID: 'default-family',
    DEFAULT_MEMBERS: [
      { id: 'member-federico', name: 'Federico', role: 'admin', avatar: '🧑‍💼', color: '#FF8A5B', active: true, loginHandle: 'federico' },
      { id: 'member-cristina', name: 'Cristina', role: 'member', avatar: '🌸', color: '#EC4899', active: true, loginHandle: 'cristina' },
      { id: 'member-marcos', name: 'Marcos', role: 'member', avatar: '🚀', color: '#3B82F6', active: true, loginHandle: 'marcos' },
      { id: 'member-diego', name: 'Diego', role: 'member', avatar: '🦖', color: '#10B981', active: true, loginHandle: 'diego' },
      { id: 'member-latte', name: 'Latte', role: 'member', avatar: '🐾', color: '#F59E0B', active: true, loginHandle: 'latte' }
    ],
    getActiveConfig,
    isValidFirebaseConfig,
    saveOverride,
    clearOverride
  };
})(window);
