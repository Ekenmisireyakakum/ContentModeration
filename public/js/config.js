// Replace YOUR-RENDER-APP with your actual Render service name before Phase 2 deploy
const isDev = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const API_BASE_URL = isDev
  ? 'http://localhost:3000'
  : 'https://YOUR-RENDER-APP.onrender.com';

export { API_BASE_URL };
