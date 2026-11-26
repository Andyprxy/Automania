// Public connection settings. Enter only the public HTTPS webhook bases here.
// Example shape: https://YOUR-N8N-HOST/webhook (or /webhook-test for test).
// Staff passwords, database credentials and tokens belong on the backend.
export const config = Object.freeze({
  mode: 'demo',
  // demo | test | production
  bases: {
    test: '',
    production: ''
  },
  paths: {
    enquiry: 'automania/enquiries',
    login: 'automania/studio/login',
    records: 'automania/studio/records',
    save: 'automania/studio/save',
    logout: 'automania/studio/logout'
  },
  timeoutMs: 18000,
  consentVersion: '2026-11-25',
  contact: {
    email: 'info@automania.cloud',
    whatsapp: 'https://wa.me/27616520417'
  }
});
