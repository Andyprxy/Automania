import { connectionMode, uuid } from './api.js';
import { signIn, signOut, staffRequest, closeLocally } from './auth.js';
import { documentTypes, mountDocumentEditor } from './documents.js';
const $ = s => document.querySelector(s);
const host = $('#studio-view'),
  alertBox = $('#studio-alert'),
  gate = $('#studio-gate'),
  workspace = $('#studio-workspace');
const sections = {
  overview: 'Overview',
  enquiries: 'Enquiries',
  clients: 'Clients',
  projects: 'Projects',
  documents: 'Documents',
  activity: 'Activity'
};
const statuses = {
  enquiries: ['New', 'In review', 'Contacted', 'Closed'],
  projects: ['Planned', 'Active', 'On hold', 'Complete'],
  documents: ['Draft', 'Issued', 'Accepted', 'Paid', 'Void']
};
const note = {
  overview: 'The current register, upcoming milestones and recent decisions.',
  enquiries: 'Review project briefs received through the public enquiry form.',
  clients: 'Contact details, related projects, documents and activity for each client.',
  projects: 'Track delivery, milestones and the actions still open.',
  documents: 'Prepare, revise and print branded A4 business documents.',
  activity: 'Changes recorded across the workspace.'
};
const blank = () => ({
  enquiries: [],
  clients: [],
  projects: [],
  documents: [],
  activity: []
});
const money = cents => new Intl.NumberFormat('en-ZA', {
  style: 'currency',
  currency: 'ZAR'
}).format((Number(cents) || 0) / 100);
const date = value => {
  if (!value) return 'No date';
  const d = new Date(value.length === 10 ? value + 'T12:00:00Z' : value);
  return Number.isNaN(d.getTime()) ? 'No date' : new Intl.DateTimeFormat('en-ZA', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Africa/Johannesburg'
  }).format(d);
};
const escapeText = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
const esc = escapeText;
let data = blank(),
  demo = false,
  active = false,
  view = 'overview',
  generation = 0,
  filterState = {
    q: '',
    status: ''
  };
let currentDetail = null,
  saving = false,
  loading = false;
const mutationIds = new Map();
const find = (collection, id) => data[collection]?.find(x => x.id === id);
const clientName = id => find('clients', id)?.name || 'Unlinked';
const sorted = rows => [...rows].sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''));
const recordName = (c, r) => ({
  enquiries: r.businessName,
  clients: r.name,
  projects: r.name,
  documents: r.reference,
  activity: r.description
})[c] || 'Record';
const flag = s => '<span class="badge' + (['Complete', 'Paid', 'Accepted', 'Closed', 'Done'].includes(s) ? ' good' : '') + '">' + esc(s) + '</span>';
function recButton(c, id, title) {
  return '<button type="button" class="record-button" data-collection="' + esc(c) + '" data-record="' + esc(id) + '">' + esc(title) + '</button>';
}
function notice(s = '', error = false) {
  alertBox.textContent = s;
  alertBox.className = s ? error ? 'inline-error' : 'notice' : '';
}
function gateMessage(s, error = false) {
  const b = $('#gate-feedback');
  b.textContent = s;
  b.className = error ? 'studio-error' : '';
}
function showGate(message = '', error = false) {
  active = false;
  demo = false;
  generation++;
  data = blank();
  currentDetail = null;
  mutationIds.clear();
  saving = false;
  loading = false;
  host.replaceChildren();
  workspace.hidden = true;
  gate.hidden = false;
  $('#leave-studio').hidden = true;
  $('#session-name').textContent = '';
  $('#staff-password').value = '';
  notice();
  gateMessage(message, error);
  let mode;
  try {
    mode = connectionMode();
  } catch (e) {
    $('#gate-note').textContent = e.message;
    return;
  }
  const d = mode === 'demo';
  $('#gate-title').textContent = d ? 'Explore the demo' : 'Staff sign-in';
  $('#gate-note').textContent = d ? 'Open an example workspace with fictional records. Edits last until this tab is refreshed or the demo is closed.' : mode === 'test' ? 'Test environment. Sign in with a test staff account.' : 'Use your authorised Automania staff account.';
  $('#enter-demo').hidden = !d;
  $('#login-form').hidden = d;
}
function validSnapshot(snapshot) {
  return snapshot && ['enquiries', 'clients', 'projects', 'documents', 'activity'].every(c => Array.isArray(snapshot[c]) && snapshot[c].every(row => row && typeof row.id === 'string'));
}
function shell(name) {
  active = true;
  gate.hidden = true;
  workspace.hidden = false;
  $('#leave-studio').hidden = false;
  $('#leave-studio').textContent = demo ? 'Close demo' : 'Sign out';
  $('#session-name').textContent = name;
  $('#studio-mode').textContent = demo ? 'Demo · fictional records' : connectionMode() === 'test' ? 'Test workspace' : 'Staff workspace';
  $('#reload-records').hidden = demo;
  show('overview', true);
}
$('#enter-demo').addEventListener('click', async () => {
  const button = $('#enter-demo');
  button.disabled = true;
  try {
    const {
      sampleWorkspace
    } = await import('./demo.js');
    data = sampleWorkspace();
    demo = true;
    shell('Demo workspace');
  } catch {
    gateMessage('The example records could not be opened. Reload the page and try again.', true);
  } finally {
    button.disabled = false;
  }
});
$('#login-form').addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget,
    button = form.querySelector('button');
  if (button.disabled) return;
  button.disabled = true;
  gateMessage('Signing in and loading the register…');
  try {
    const user = await signIn($('#staff-email').value.trim(), $('#staff-password').value);
    $('#staff-password').value = '';
    const snapshot = await staffRequest('records');
    if (!validSnapshot(snapshot)) throw new Error('The register response is incomplete.');
    data = snapshot;
    demo = false;
    shell(user.name || user.email);
  } catch (e) {
    try {
      await signOut();
    } catch {}
    gateMessage(e.message, true);
  } finally {
    button.disabled = false;
  }
});
$('#leave-studio').addEventListener('click', async () => {
  const wasDemo = demo;
  showGate(wasDemo ? 'Demo closed.' : 'Signing out…');
  if (wasDemo) {
    closeLocally();
    return;
  }
  try {
    await signOut();
    gateMessage('Signed out.');
  } catch {
    gateMessage('This tab has closed your workspace. Server sign-out could not be confirmed. The server session will expire automatically.', true);
  }
});
window.addEventListener('studio-expired', () => {
  showGate('Your staff session has expired or access has changed. Sign in again.', true);
  $('#staff-email').focus();
});
window.addEventListener('pagehide', () => {
  if (active && !demo) {
    closeLocally();
    showGate();
  }
});
function heading(title, description = '', action = '') {
  return '<div class="view-heading"><div><h1>' + esc(title) + '</h1>' + (description ? '<p>' + esc(description) + '</p>' : '') + '</div>' + action + '</div>';
}
const makeButton = (text, attr, cls = 'btn primary slim') => '<button type="button" ' + attr + ' class="' + cls + '">' + esc(text) + '</button>';
const newButton = label => makeButton(label, 'data-new="true"');
function setNavigation() {
  for (const b of document.querySelectorAll('button[data-view]')) {
    if (b.dataset.view === view) b.setAttribute('aria-current', 'page');else b.removeAttribute('aria-current');
  }
  $('#mobile-view').value = view;
}
function show(next, focus = false, preset = {}) {
  if (!active || !Object.hasOwn(sections, next)) return;
  view = next;
  filterState = {
    q: '',
    status: '',
    ...preset
  };
  currentDetail = null;
  notice();
  setNavigation();
  if (view === 'overview') overview();else register();
  if (focus) host.focus({
    preventScroll: true
  });
}
function listMarkup(items, empty) {
  return items.length ? '<ul class="mini-list">' + items.map(x => '<li>' + x + '</li>').join('') + '</ul>' : '<p class="empty">' + esc(empty) + '</p>';
}
function panel(title, contents) {
  return '<section class="studio-panel"><h2>' + esc(title) + '</h2>' + contents + '</section>';
}
function overview() {
  const issued = type => data.documents.filter(x => x.type === type && x.status === 'Issued' && (type !== 'invoice' || (x.balanceCents ?? x.totalCents) > 0));
  const metrics = [['New enquiries', data.enquiries.filter(x => x.status === 'New').length, 'enquiries', 'New', ''], ['Active projects', data.projects.filter(x => x.status === 'Active').length, 'projects', 'Active', ''], ['Clients', data.clients.length, 'clients', '', ''], ['Open quotations', issued('quotation').length, 'documents', 'Issued', 'quotation'], ['Outstanding invoices', issued('invoice').length, 'documents', 'Issued', 'invoice']];
  const m = metrics.map(([l, v, c, s, t]) => '<button class="metric" type="button" data-metric="' + c + '" data-filter="' + s + '" data-type="' + t + '"><strong>' + v + '</strong><span>' + esc(l) + '</span></button>').join('');
  const milestones = data.projects.flatMap(p => (p.milestones || []).filter(x => x.status !== 'Done').map(x => ({
    ...x,
    project: p
  }))).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).slice(0, 5);
  const doc = sorted(data.documents).slice(0, 5).map(r => recButton('documents', r.id, r.reference) + '<span class="sub">' + esc((documentTypes[r.type] || 'Document') + ' · ' + r.recipient + ' · ' + date(r.updatedAt || r.date)) + '</span>');
  const timeline = sorted(data.activity).slice(0, 6).map(a => esc(a.description) + '<span class="sub">' + esc(date(a.createdAt)) + '</span>');
  const pending = sorted(data.enquiries.filter(x => x.status === 'New' || x.status === 'In review')).slice(0, 5).map(r => recButton('enquiries', r.id, r.businessName) + '<span class="sub">' + esc(r.status + ' · ' + (r.service || 'Service to scope')) + '</span>');
  host.innerHTML = heading('Workspace overview', note.overview) + '<div class="metrics">' + m + '</div><div class="studio-panels">' + panel('Upcoming milestones', listMarkup(milestones.map(x => recButton('projects', x.project.id, x.title) + '<span class="sub">' + esc(x.project.name + ' · ' + date(x.due)) + '</span>'), 'There are no open milestones.')) + panel('Recent documents', listMarkup(doc, 'No documents have been saved.')) + panel('Enquiries awaiting follow-up', listMarkup(pending, 'There are no enquiries awaiting review.')) + panel('Recent activity', listMarkup(timeline, 'No activity has been recorded.')) + '</div>';
}
const columns = {
  enquiries: ['Business', 'Contact', 'Service', 'Status'],
  clients: ['Client', 'Contact', 'Email', 'Projects'],
  projects: ['Project', 'Client', 'Milestones', 'Status'],
  documents: ['Reference', 'Recipient', 'Type', 'Status', 'Value'],
  activity: ['Activity', 'Register', 'Date']
};
function rowCells(c, r) {
  const ref = recButton(c, r.id, recordName(c, r));
  if (c === 'enquiries') return [ref, esc(r.fullName), esc(r.service || 'To scope'), flag(r.status)];
  if (c === 'clients') return [ref, esc(r.contact || '—'), esc(r.email || '—'), String(data.projects.filter(p => p.clientId === r.id).length)];
  if (c === 'projects') return [ref, esc(clientName(r.clientId)), String((r.milestones || []).filter(x => x.status === 'Done').length) + ' / ' + (r.milestones || []).length, flag(r.status)];
  if (c === 'documents') return [ref, esc(r.recipient), esc(documentTypes[r.type] || r.type), flag(r.status), ['quotation', 'invoice', 'pro-forma', 'receipt', 'statement'].includes(r.type) ? esc(money(r.totalCents)) : '—'];
  return [find(r.collection, r.recordId) ? recButton(r.collection, r.recordId, r.description) : esc(r.description), esc(sections[r.collection] || r.collection), esc(date(r.createdAt))];
}
function optionList(vals, selected) {
  return vals.map(x => '<option value="' + esc(x) + '"' + (x === selected ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
}
function register() {
  const action = ['clients', 'projects', 'documents'].includes(view) ? newButton({
    clients: 'Add client',
    projects: 'Add project',
    documents: 'Create document'
  }[view]) : '';
  const values = statuses[view] || (view === 'activity' ? ['enquiries', 'clients', 'projects', 'documents'] : null);
  const subtype = view === 'documents' ? '<label>Document type<select id="record-type"><option value="">All types</option>' + Object.entries(documentTypes).map(([k, v]) => '<option value="' + k + '"' + (filterState.type === k ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select></label>' : '';
  host.innerHTML = heading(sections[view], note[view], action) + '<div class="record-filter"><label>Search ' + view + '<input id="record-search" type="search" value="' + esc(filterState.q) + '" placeholder="Search this register"></label>' + (values ? '<label>' + (view === 'activity' ? 'Register' : 'Status') + '<select id="record-status"><option value="">Show all</option>' + optionList(values, filterState.status) + '</select></label>' : '') + subtype + '</div><p class="record-count" id="record-count" aria-live="polite"></p><div class="register" id="record-table"></div>';
  $('#record-search').oninput = e => {
    filterState.q = e.target.value;
    rows();
  };
  if ($('#record-status')) $('#record-status').onchange = e => {
    filterState.status = e.target.value;
    rows();
  };
  if ($('#record-type')) $('#record-type').onchange = e => {
    filterState.type = e.target.value;
    rows();
  };
  rows();
}
function rows() {
  const q = filterState.q.trim().toLowerCase();
  const items = sorted(data[view]).filter(r => {
    if (filterState.status && (r.status || r.collection) !== filterState.status) return false;
    if (filterState.type && r.type !== filterState.type) return false;
    if (filterState.type === 'invoice' && filterState.status === 'Issued' && (r.balanceCents ?? r.totalCents) <= 0) return false;
    return [recordName(view, r), r.fullName, r.email, r.phone, r.contact, r.service, r.challenge, r.recipient, r.subject, r.id, r.clientId ? clientName(r.clientId) : ''].some(x => String(x || '').toLowerCase().includes(q));
  });
  $('#record-count').textContent = items.length + ' ' + (items.length === 1 ? 'record' : 'records');
  const cols = columns[view];
  $('#record-table').innerHTML = items.length ? '<table><thead><tr>' + cols.map(c => '<th scope="col">' + c + '</th>').join('') + '</tr></thead><tbody>' + items.map(r => '<tr>' + rowCells(view, r).map((c, i) => '<td data-label="' + cols[i] + '">' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>' : '<p class="empty">No records match this view.</p>';
}
function navCollection(c) {
  if (view !== c) {
    view = c;
    filterState = {
      q: '',
      status: ''
    };
    setNavigation();
  }
}
function backLink() {
  return '<div class="record-breadcrumb">' + makeButton('Back to ' + view, 'data-back', 'plain') + '</div>';
}
function detailsList(items) {
  return '<dl class="record-fields">' + items.map(([key, v]) => '<div><dt>' + esc(key) + '</dt><dd>' + esc(v || '—') + '</dd></div>').join('') + '</dl>';
}
function inputLabel(label, name, value = '', {
  type = 'text',
  max = 160,
  required = false,
  wide = false,
  area = false
} = {}) {
  const attrs = ' name="' + esc(name) + '" maxlength="' + max + '"' + (required ? ' required' : '');
  return '<label' + (wide ? ' class="wide"' : '') + '>' + esc(label) + (area ? '<textarea rows="3"' + attrs + '>' + esc(value) + '</textarea>' : '<input type="' + type + '"' + attrs + ' value="' + esc(value) + '">') + '</label>';
}
function selectLabel(label, name, values, selected) {
  return '<label>' + esc(label) + '<select name="' + name + '">' + optionList(values, selected) + '</select></label>';
}
function saveButton() {
  return '<div class="actions"><button type="submit" class="btn primary slim">Save changes</button></div><p class="form-error studio-error" role="status"></p>';
}
function clientDetails(r) {
  const related = c => listMarkup(sorted(data[c].filter(x => x.clientId === r.id)).map(x => recButton(c, x.id, recordName(c, x)) + '<span class="sub">' + esc(x.status) + '</span>'), 'No linked ' + c + '.');
  const logs = sorted(data.activity.filter(x => x.clientId === r.id || x.collection === 'clients' && x.recordId === r.id)).map(x => esc(x.description) + '<span class="sub">' + esc(date(x.createdAt)) + '</span>');
  return panel('Contact details', detailsList([['Contact person', r.contact], ['Email', r.email], ['Phone', r.phone], ['Notes', r.notes]])) + '<div class="studio-panels">' + panel('Projects', related('projects')) + panel('Document history', related('documents')) + '</div>' + panel('Client activity', listMarkup(logs, 'No linked activity.'));
}
function showRecord(c, id) {
  const r = find(c, id);
  if (!r) return;
  navCollection(c);
  currentDetail = {
    c,
    id
  };
  notice();
  if (c === 'documents') {
    docEditor(r);
    return;
  }
  let inner = '';
  if (c === 'clients') inner = clientDetails(r);
  if (c === 'projects') {
    inner = panel('Project record', detailsList([['Client', clientName(r.clientId)], ['Status', r.status], ['Deliverables', r.deliverables], ['Outstanding actions', r.actions]])) + panel('Milestones', listMarkup((r.milestones || []).map(m => esc(m.title) + ' ' + flag(m.status) + '<span class="sub">' + esc(date(m.due)) + '</span>'), 'No milestones have been entered.'));
  }
  if (c === 'enquiries') {
    const fields = [['Contact', r.fullName], ['Business', r.businessName], ['Email', r.email], ['Phone', r.phone], ['Preferred contact', r.preferredContact], ['Industry', r.industry], ['Service', r.service], ['Budget', r.budget], ['Challenge', r.challenge], ['Current systems', r.currentSystems], ['Additional information', r.additional], ['Reference', r.submissionId || r.id], ['Received', date(r.createdAt)], ['Enquiry consent', r.consent ? 'Recorded · ' + (r.consentVersion || '') : 'Unrecorded']];
    inner = panel('Project brief', detailsList(fields)) + '<form id="staff-editor" class="staff-form"><h2>Review status</h2><div class="form-grid">' + selectLabel('Enquiry status', 'status', statuses.enquiries, r.status) + '</div>' + saveButton() + '</form>';
  }
  host.innerHTML = backLink() + heading(recordName(c, r), sections[c] + ' register', c === 'enquiries' ? '' : makeButton('Edit ' + (c === 'clients' ? 'client' : 'project'), 'data-edit', 'btn secondary slim')) + '<div class="record-detail">' + inner + '</div>';
  if (c === 'enquiries') bindSave(r, form => ({
    ...r,
    status: form.elements.status.value
  }));
  host.focus({
    preventScroll: true
  });
}
function startEditor(c, existing) {
  navCollection(c);
  notice();
  currentDetail = {
    c,
    id: existing?.id || null,
    editing: true
  };
  if (c === 'documents') {
    docEditor(existing);
    return;
  }
  const r = existing || {
    id: uuid(),
    name: '',
    contact: '',
    email: '',
    phone: '',
    notes: '',
    clientId: '',
    status: 'Planned',
    deliverables: '',
    actions: '',
    milestones: []
  };
  const isClient = c === 'clients';
  let formFields = inputLabel(isClient ? 'Client name' : 'Project name', 'name', r.name, {
    required: true,
    wide: true
  });
  if (isClient) {
    formFields += inputLabel('Contact person', 'contact', r.contact, {
      max: 100
    }) + inputLabel('Email', 'email', r.email, {
      type: 'email',
      max: 254
    }) + inputLabel('Phone', 'phone', r.phone, {
      type: 'tel',
      max: 40
    }) + inputLabel('Notes', 'notes', r.notes, {
      wide: true,
      area: true,
      max: 3000
    });
  } else {
    if (!data.clients.length) {
      host.innerHTML = backLink() + heading('Add project') + panel('A client is required', '<p>Add the client this project belongs to first.</p>' + makeButton('Add client', 'data-add-client', 'plain'));
      return;
    }
    formFields += '<label>Client<select name="clientId" required><option value="">Choose a client</option>' + sorted(data.clients).map(x => '<option value="' + esc(x.id) + '"' + (x.id === r.clientId ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></label>' + selectLabel('Project status', 'status', statuses.projects, r.status) + inputLabel('Deliverables', 'deliverables', r.deliverables, {
      wide: true,
      area: true,
      max: 3000
    }) + inputLabel('Outstanding actions', 'actions', r.actions, {
      wide: true,
      area: true,
      max: 3000
    }) + '<div class="milestones"><h2>Milestones</h2><div id="milestone-rows"></div>' + makeButton('Add milestone', 'data-add-milestone', 'plain') + '</div>';
  }
  host.innerHTML = backLink() + heading((existing ? 'Edit ' : 'Add ') + (isClient ? 'client' : 'project')) + '<form id="staff-editor" class="staff-form"><div class="form-grid">' + formFields + '</div>' + saveButton() + '</form>';
  if (!isClient) {
    (r.milestones || []).forEach(m => milestoneRow(m));
    host.querySelector('[data-add-milestone]').onclick = () => {
      if ($('#milestone-rows').children.length < 50) {
        const row = milestoneRow({
          id: uuid(),
          title: '',
          due: '',
          status: 'Open'
        });
        row.querySelector('input').focus();
      } else notice('A project can contain up to 50 milestones.', true);
    };
  }
  bindSave(r, form => {
    const val = n => form.elements[n].value.trim();
    if (!val('name')) throw new Error('Enter a name before saving.');
    if (isClient && val('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val('email'))) throw new Error('Enter an email address with a valid domain.');
    if (isClient && val('phone') && (!/^[+()\d\s.-]+$/.test(val('phone')) || val('phone').replace(/\D/g, '').length < 6)) throw new Error('Enter a phone number with at least six digits.');
    if (isClient) return {
      id: r.id,
      name: val('name'),
      contact: val('contact'),
      email: val('email'),
      phone: val('phone'),
      notes: val('notes')
    };
    const milestones = Array.from(form.querySelectorAll('.mini-row')).map(box => ({
      id: box.dataset.mid,
      title: box.querySelector('[name=milestoneTitle]').value.trim(),
      due: box.querySelector('[name=milestoneDue]').value,
      status: box.querySelector('select').value
    }));
    if (milestones.some(x => !x.title)) throw new Error('Enter a title for each milestone.');
    return {
      id: r.id,
      name: val('name'),
      clientId: val('clientId'),
      status: val('status'),
      deliverables: val('deliverables'),
      actions: val('actions'),
      milestones
    };
  }, existing?.version || 0);
  host.focus({
    preventScroll: true
  });
}
function milestoneRow(m) {
  const row = document.createElement('div');
  row.className = 'mini-row';
  row.dataset.mid = m.id;
  row.innerHTML = inputLabel('Milestone title', 'milestoneTitle', m.title, {
    required: true,
    max: 200
  }) + inputLabel('Due date', 'milestoneDue', m.due, {
    type: 'date'
  }) + selectLabel('Milestone status', 'milestoneStatus', ['Open', 'Done'], m.status) + makeButton('Remove', 'data-remove-milestone', 'plain');
  row.querySelector('button').onclick = () => row.remove();
  $('#milestone-rows').append(row);
  return row;
}
function docEditor(r) {
  host.innerHTML = '<div class="doc-host"></div>';
  mountDocumentEditor(host.querySelector('.doc-host'), {
    document: r || null,
    clients: data.clients,
    demo,
    onBack: () => show('documents', true),
    onSave: async rec => {
      const saved = await save('documents', rec, rec.version || 0);
      currentDetail = {
        c: 'documents',
        id: saved.id,
        editing: true
      };
      return saved;
    }
  });
}
function bindSave(r, read, version = r.version || 0) {
  const form = $('#staff-editor');
  form.onsubmit = async e => {
    e.preventDefault();
    if (saving) return;
    const message = form.querySelector('.form-error'),
      button = form.querySelector('button[type=submit]');
    message.textContent = '';
    button.disabled = true;
    button.textContent = 'Saving…';
    try {
      const c = view,
        record = read(form);
      form.inert = true;
      const saved = await save(c, record, version);
      if (active) {
        showRecord(c, saved.id);
        notice(demo ? 'Saved to the demo workspace.' : 'Changes saved.');
      }
    } catch (error) {
      message.textContent = error.message;
    } finally {
      form.inert = false;
      button.disabled = false;
      button.textContent = 'Save changes';
    }
  };
}
async function save(collection, record, expectedVersion) {
  if (!active || saving || loading) throw new Error('Another operation is in progress. Try again when it finishes.');
  const stamp = generation;
  saving = true;
  try {
    let saved, activity;
    if (demo) {
      const prior = find(collection, record.id);
      if ((prior?.version || 0) !== expectedVersion) throw new Error('This example has changed. Reopen the record.');
      const now = new Date().toISOString();
      saved = {
        ...prior,
        ...record,
        createdAt: prior?.createdAt || now,
        updatedAt: now,
        version: expectedVersion + 1
      };
      activity = {
        id: uuid(),
        createdAt: now,
        collection,
        recordId: saved.id,
        clientId: collection === 'clients' ? saved.id : saved.clientId || '',
        description: (prior ? 'Updated ' : 'Created ') + recordName(collection, saved) + '.'
      };
    } else {
      const key = collection + '/' + record.id + '/' + expectedVersion,
        signature = JSON.stringify(record);
      let pending = mutationIds.get(key);
      if (!pending || pending.signature !== signature) {
        pending = {
          signature,
          id: uuid()
        };
        mutationIds.set(key, pending);
      }
      const result = await staffRequest('save', {
        body: {
          collection,
          record,
          expectedVersion,
          mutationId: pending.id
        }
      });
      if (result.saved !== true || result.record?.id !== record.id || result.record.version !== expectedVersion + 1 || !result.activity?.id) throw new Error('The server did not confirm this change. Retry without changing the record.');
      saved = result.record;
      activity = result.activity;
      mutationIds.delete(key);
    }
    if (stamp !== generation || !active) throw new Error('The workspace has closed.');
    data[collection] = [saved, ...data[collection].filter(x => x.id !== saved.id)];
    data.activity = [activity, ...data.activity.filter(x => x.id !== activity.id)];
    return saved;
  } finally {
    if (stamp === generation) saving = false;
  }
}
$('#mobile-view').onchange = e => show(e.target.value, true);
document.querySelector('.studio-sidebar').onclick = e => {
  const b = e.target.closest('button[data-view]');
  if (b) show(b.dataset.view, true);
};
host.addEventListener('click', event => {
  const b = event.target.closest('button');
  if (!b || !host.contains(b) || saving) return;
  if (b.hasAttribute('data-back')) {
    show(view, true);
    return;
  }
  if (b.hasAttribute('data-add-client')) {
    startEditor('clients', null);
    return;
  }
  if (b.hasAttribute('data-new')) {
    startEditor(view, null);
    return;
  }
  if (b.hasAttribute('data-edit') && currentDetail) {
    startEditor(view, find(view, currentDetail.id));
    return;
  }
  if (b.hasAttribute('data-metric')) {
    show(b.dataset.metric, true, {
      status: b.dataset.filter,
      type: b.dataset.type
    });
    return;
  }
  if (b.dataset.collection && b.dataset.record && find(b.dataset.collection, b.dataset.record)) showRecord(b.dataset.collection, b.dataset.record);
});
$('#reload-records').onclick = async () => {
  if (demo || saving || loading || !active) return;
  // Reloading explicitly discards an unsaved edit, so leave that choice to the editor.
  if (currentDetail?.editing || $('#staff-editor') || host.querySelector('.doc-host')) {
    notice('Return to the register before refreshing so your open editor stays intact.');
    return;
  }
  const gen = generation;
  loading = true;
  $('#reload-records').disabled = true;
  notice('Loading records…');
  try {
    const snapshot = await staffRequest('records');
    if (gen !== generation || !active) return;
    if (!validSnapshot(snapshot)) throw new Error('The server returned an incomplete register.');
    data = snapshot;
    if (currentDetail && find(currentDetail.c, currentDetail.id)) showRecord(currentDetail.c, currentDetail.id);else show(view, true, filterState);
    notice('Records refreshed.');
  } catch (e) {
    if (active) notice(e.message, true);
  } finally {
    if (gen === generation) loading = false;
    $('#reload-records').disabled = false;
  }
};
showGate();
