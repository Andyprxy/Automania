/* All persisted monetary amounts are integer ZAR cents. A saved document owns
   its recipient snapshot so a later client-directory edit cannot change it. */
export const documentTypes = Object.freeze({
  quotation: 'Quotation', invoice: 'Invoice', 'pro-forma': 'Pro forma invoice',
  receipt: 'Receipt', letter: 'Business letter', proposal: 'Project proposal',
  statement: 'Statement', agreement: 'Service agreement', handover: 'Project handover'
});

const typeCodes = {
  quotation: 'QUO', invoice: 'INV', 'pro-forma': 'PFI', receipt: 'REC', letter: 'LTR',
  proposal: 'PRO', statement: 'STA', agreement: 'AGR', handover: 'HND'
};
const itemised = new Set(['quotation', 'invoice', 'pro-forma']);
const sections = {
  letter: [
    ['salutation', 'Salutation', 'Dear …'],
    ['body', 'Letter', 'Write the message to the recipient.', true],
    ['closing', 'Closing and signature', 'Kind regards, followed by the sender’s name.']
  ],
  proposal: [
    ['summary', 'Project context', 'Describe the operating problem and the outcome sought.', true],
    ['scope', 'Proposed scope', 'Set out the work included and the boundaries.'],
    ['deliverables', 'Deliverables', 'List the outputs the client will receive.'],
    ['delivery', 'Delivery and review', 'Describe milestones, responsibilities and review points.'],
    ['commercial', 'Commercial terms', 'Enter the pricing and payment terms agreed for this proposal.'],
    ['nextStep', 'Next step', 'State what the recipient should review or approve.']
  ],
  agreement: [
    ['parties', 'Parties and purpose', 'Name the parties and describe the agreed purpose.', true],
    ['scope', 'Scope of services', 'Record the services both parties have agreed.'],
    ['responsibilities', 'Responsibilities', 'Record each party’s responsibilities.'],
    ['commercial', 'Fees and payment', 'Enter the agreed commercial terms.'],
    ['duration', 'Duration and changes', 'Record the dates and how the parties will agree changes.'],
    ['approval', 'Approval and signatories', 'Enter the agreed approval method and signatory details.']
  ],
  handover: [
    ['summary', 'Delivery summary', 'Describe what has been delivered.', true],
    ['deliverables', 'Items handed over', 'List deliverables and the locations of supporting materials.'],
    ['ownership', 'Operational ownership', 'Identify the owner of each system or process.'],
    ['openItems', 'Outstanding actions', 'Capture outstanding actions, owners and due dates.'],
    ['acceptance', 'Acceptance and follow-up', 'Document review, acceptance or next steps.']
  ]
};
const logo = new URL('../logos/automania.webp', import.meta.url).href;
const currency = new Intl.NumberFormat('en-ZA', {style: 'currency', currency: 'ZAR', currencyDisplay: 'narrowSymbol'});
const quantityFormat = new Intl.NumberFormat('en-ZA', {maximumFractionDigits: 3});
const dateFormat = new Intl.DateTimeFormat('en-ZA', {day: '2-digit', month: 'short', year: 'numeric'});
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const money = cents => currency.format(cents / 100);
const statusList = type => {
  if (type === 'invoice') return ['Draft', 'Issued', 'Paid', 'Void'];
  if (['quotation', 'proposal', 'agreement', 'handover'].includes(type)) return ['Draft', 'Issued', 'Accepted', 'Void'];
  return ['Draft', 'Issued', 'Void'];
};
function localDate() {
  const pieces = new Intl.DateTimeFormat('en-ZA', {timeZone: 'Africa/Johannesburg', year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date());
  return ['year', 'month', 'day'].map(key => pieces.find(part => part.type === key).value).join('-');
}
function showDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
  const parsed = new Date(value + 'T12:00:00');
  return Number.isNaN(parsed.valueOf()) ? '' : dateFormat.format(parsed);
}
function number(value) {
  const result = Number(value);
  return Number.isFinite(result) ? result : 0;
}
// Out-of-range typing must still render a safe preview; validity is checked
// before saving or printing. The same limits are checked by the write API.
const ledgerLimit = 10000000000000;
const rowLimit = 100;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const toCents = value => Math.round(clamp(number(value), -ledgerLimit / 100, ledgerLimit / 100) * 100);
const fromCents = value => value === undefined || value === null ? '' : (number(value) / 100).toFixed(2);
const textValue = value => value === undefined || value === null ? '' : String(value);
function uuid() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, octet => octet.toString(16).padStart(2, '0')).join('');
  return hex.slice(0,8) + '-' + hex.slice(8,12) + '-' + hex.slice(12,16) + '-' + hex.slice(16,20) + '-' + hex.slice(20);
}
const makeRow = () => ({description: '', quantity: '1', unitPrice: ''});
function makeEntry(date) {
  return {date, description: '', debit: '', credit: ''};
}
function generatedReference(type, date, id) {
  return typeCodes[type] + '-' + date.slice(0, 4) + '-' + id.replace(/[^a-z0-9]/gi, '').slice(-10).toUpperCase();
}
function newDraft(record) {
  const source = record || {};
  const id = textValue(source.id) || uuid();
  const type = has(documentTypes, source.type) ? source.type : 'quotation';
  const date = textValue(source.date) || localDate();
  const items = (Array.isArray(source.items) ? source.items : []).map(row => ({
    description: textValue(row.description), quantity: textValue(row.quantity), unitPrice: fromCents(row.unitCents)
  }));
  const entries = (Array.isArray(source.entries) ? source.entries : []).map(row => ({
    description: textValue(row.description), date: textValue(row.date) || date,
    debit: fromCents(row.debitCents || null), credit: fromCents(row.creditCents || null)
  }));
  const draft = {
    id, type, date, reference: textValue(source.reference) || generatedReference(type, date, id),
    clientId: textValue(source.clientId), recipient: textValue(source.recipient),
    recipientDetails: textValue(source.recipientDetails), subject: textValue(source.subject),
    status: statusList(type).includes(source.status) ? source.status : 'Draft',
    dueDate: textValue(source.dueDate), notes: textValue(source.notes),
    items: items.length ? items : [makeRow()], entries: Array.isArray(source.entries) ? entries : [makeEntry(date)],
    taxRate: number(source.taxBasisPoints) ? String(source.taxBasisPoints / 100) : '',
    paid: fromCents(source.paidCents || null), payment: fromCents(source.amountCents ?? (type === 'receipt' ? source.totalCents : undefined)),
    paymentFor: textValue(source.paymentFor), paymentMethod: textValue(source.paymentMethod),
    paymentReference: textValue(source.paymentReference), opening: fromCents(source.openingCents || null),
    periodStart: textValue(source.periodStart), bodyFields: {}
  };
  for (const group of Object.values(sections)) {
    for (const [key] of group) draft.bodyFields[key] = textValue(source.sections?.[key]);
  }
  return draft;
}

function serialise(d, original) {
  const record = {
    id: d.id, type: d.type, reference: d.reference.trim(), clientId: d.clientId,
    recipient: d.recipient.trim(), recipientDetails: d.recipientDetails.trim(), date: d.date,
    status: d.status, subject: d.subject.trim(), totalCents: 0
  };
  // The API may use a revision precondition when persisting an existing record.
  for (const key of ['version', 'revision', 'createdAt', 'updatedAt', 'projectId']) {
    if (original && has(original, key)) record[key] = original[key];
  }
  if (itemised.has(d.type)) {
    record.items = d.items.map(row => {
      const quantity = Math.round(clamp(number(row.quantity), 0, 10000) * 1000) / 1000;
      const unitCents = clamp(toCents(row.unitPrice), 0, 100000000);
      const lineCents = Math.round(Math.round(quantity * 1000) * unitCents / 1000);
      return {description: row.description.trim(), quantity, unitCents, lineCents};
    });
    record.subtotalCents = record.items.reduce((sum, row) => sum + row.lineCents, 0);
    record.taxBasisPoints = clamp(toCents(d.taxRate), 0, 10000);
    record.taxCents = Number((BigInt(record.subtotalCents) * BigInt(record.taxBasisPoints) + 5000n) / 10000n);
    record.totalCents = record.subtotalCents + record.taxCents;
    record.dueDate = d.dueDate;
    record.notes = d.notes.trim();
    if (d.type === 'invoice') {
      record.paidCents = toCents(d.paid);
      record.balanceCents = record.totalCents - record.paidCents;
    }
  } else if (d.type === 'receipt') {
    record.amountCents = toCents(d.payment);
    record.totalCents = record.amountCents;
    record.paymentFor = d.paymentFor.trim();
    record.paymentMethod = d.paymentMethod.trim();
    record.paymentReference = d.paymentReference.trim();
    record.notes = d.notes.trim();
  } else if (d.type === 'statement') {
    record.openingCents = toCents(d.opening);
    record.periodStart = d.periodStart;
    record.entries = d.entries.map(row => ({
      date: row.date, description: row.description.trim(), debitCents: toCents(row.debit), creditCents: toCents(row.credit)
    })).sort((a, b) => a.date.localeCompare(b.date));
    record.totalCents = record.entries.reduce((sum, row) => sum + row.debitCents - row.creditCents, record.openingCents);
    record.notes = d.notes.trim();
  } else {
    record.sections = Object.fromEntries(sections[d.type].map(([key]) => [key, d.bodyFields[key].trim()]));
  }
  return record;
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined && content !== '') node.textContent = content;
  return node;
}
function button(label, className, action) {
  const control = element('button', className, label);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}
function option(value, label) {
  const node = element('option', '', label);
  node.value = value;
  return node;
}
function paragraphs(value) {
  return value.split(/\n\s*\n/).filter(Boolean).map(text => element('p', 'doc-prose', text));
}
function textBlock(target, heading, value) {
  if (!value) return;
  const block = element('section', 'doc-content-block');
  if (heading) block.append(element('h4', '', heading));
  block.append(...paragraphs(value));
  target.append(block);
}
function sheetTable(headings, widths) {
  const table = element('table', 'doc-table');
  const colgroup = element('colgroup');
  for (const width of widths) {
    const col = element('col');
    col.style.width = width + '%';
    colgroup.append(col);
  }
  const head = table.createTHead().insertRow();
  for (const [i, label] of headings.entries()) {
    const th = element('th', i >= headings.length - 3 ? 'doc-num' : '', label);
    th.scope = 'col';
    head.append(th);
  }
  table.prepend(colgroup);
  return table;
}
function addRow(body, cells, numericFrom) {
  const row = body.insertRow();
  cells.forEach((value, i) => row.append(element('td', i >= numericFrom ? 'doc-num' : '', value)));
  return row;
}
function totalPanel(label, pairs, value) {
  const block = element('div', 'doc-summary');
  for (const [name, amount] of pairs) {
    const line = element('div', 'doc-sumline');
    line.append(element('span', '', name), element('span', '', money(amount)));
    block.append(line);
  }
  const line = element('div', 'doc-sumline doc-final-total');
  line.append(element('strong', '', label), element('strong', '', money(value)));
  block.append(line);
  return block;
}
function addMeta(container, label, value) {
  if (!value) return;
  const box = element('div', 'doc-meta-item');
  box.append(element('span', 'doc-kicker', label), element('strong', '', value));
  container.append(box);
}
function paintSheet(sheet, doc, demo) {
  sheet.textContent = '';
  const top = element('div', 'doc-letterhead');
  const mark = element('img', 'doc-brand');
  mark.src = logo;
  mark.alt = 'Automania';
  mark.width = 550;
  mark.height = 207;
  const sender = element('div', 'doc-sender');
  sender.append(element('strong', '', 'Automania'), element('span', '', 'info@automania.cloud'), element('span', '', '+27 61 652 0417'));
  top.append(mark, sender);
  const title = element('div', 'doc-page-title');
  if (demo) title.append(element('div', 'doc-specimen', 'Demonstration document'));
  title.append(element('h3', '', documentTypes[doc.type]));
  const details = element('div', 'doc-address-block');
  const to = element('div', 'doc-recipient');
  to.append(element('span', 'doc-kicker', doc.type === 'receipt' ? 'Received from' : 'Prepared for'));
  to.append(element('strong', '', doc.recipient || 'Recipient'));
  if (doc.recipientDetails) to.append(element('div', 'doc-prose', doc.recipientDetails));
  const meta = element('div', 'doc-meta');
  const reference = demo && !/^DEMO[-\s]/i.test(doc.reference) ? ('DEMO-' + doc.reference) : doc.reference;
  addMeta(meta, 'Reference', reference);
  addMeta(meta, doc.type === 'receipt' ? 'Date received' : 'Issue date', showDate(doc.date));
  addMeta(meta, 'Status', doc.status);
  if (doc.dueDate) addMeta(meta, doc.type === 'invoice' ? 'Due date' : 'Valid until', showDate(doc.dueDate));
  if (doc.periodStart) addMeta(meta, 'Period from', showDate(doc.periodStart));
  details.append(to, meta);
  sheet.append(top, title, details);
  if (doc.subject) sheet.append(element('h4', 'doc-subject', doc.subject));
  if (itemised.has(doc.type)) {
    const table = sheetTable(['Description', 'Qty', 'Unit (ZAR)', 'Amount (ZAR)'], [45, 10, 22, 23]);
    const body = table.createTBody();
    for (const row of doc.items) addRow(body, [row.description || 'Line item', quantityFormat.format(row.quantity), money(row.unitCents), money(row.lineCents)], 1);
    const summary = [];
    if (doc.taxBasisPoints) summary.push(['Subtotal', doc.subtotalCents], ['Tax (' + (doc.taxBasisPoints / 100) + '%)', doc.taxCents]);
    const balance = doc.type === 'invoice' && doc.paidCents > 0;
    if (balance) summary.push(['Invoice total', doc.totalCents], ['Payments received', -doc.paidCents]);
    sheet.append(table, totalPanel(balance ? 'Balance due' : 'Total', summary, balance ? doc.balanceCents : doc.totalCents));
    textBlock(sheet, 'Notes and terms', doc.notes);
  } else if (doc.type === 'receipt') {
    const payment = element('div', 'doc-payment');
    addMeta(payment, 'Payment for', doc.paymentFor);
    addMeta(payment, 'Payment method', doc.paymentMethod);
    addMeta(payment, 'Payment reference', doc.paymentReference);
    sheet.append(payment, totalPanel('Amount received', [], doc.amountCents));
    textBlock(sheet, 'Notes', doc.notes);
  } else if (doc.type === 'statement') {
    const table = sheetTable(['Date', 'Description', 'Debit', 'Credit', 'Balance'], [17, 30, 17, 17, 19]);
    const body = table.createTBody();
    let running = doc.openingCents;
    addRow(body, [showDate(doc.periodStart), 'Opening balance', '', '', money(running)], 2);
    for (const row of doc.entries) {
      running += row.debitCents - row.creditCents;
      addRow(body, [showDate(row.date), row.description || 'Entry', row.debitCents ? money(row.debitCents) : '', row.creditCents ? money(row.creditCents) : '', money(running)], 2);
    }
    sheet.append(table, totalPanel('Closing balance', [], doc.totalCents));
    textBlock(sheet, 'Notes', doc.notes);
  } else {
    for (const [key, label] of sections[doc.type]) textBlock(sheet, doc.type === 'letter' ? '' : label, doc.sections[key]);
  }
  const footer = element('div', 'doc-imprint');
  footer.append(element('b', '', 'Automania'), element('span', '', 'automania.cloud'));
  sheet.append(footer);
}

/**
 * Mount within the Studio content pane. The server write belongs to onSave;
 * a rejected Promise keeps the entire draft and its id available for retry.
 */
export function mountDocumentEditor(host, {document: stored = null, clients = [], demo = false, onSave, onBack}) {
  const draft = newDraft(stored);
  let original = stored;
  let pristineRef = !original?.reference;
  let busy = false;
  const tool = element('section', 'doc-tool');
  tool.dataset.view = 'edit';
  const actions = element('div', 'doc-actions');
  const heading = element('div', 'doc-editor-heading');
  heading.append(button('Back to documents', 'doc-back', () => onBack?.()), element('h1', '', stored ? 'Edit document' : 'New document'));
  const actionButtons = element('div', 'doc-action-buttons');
  const print = button('Print / Save PDF', 'doc-btn doc-secondary', () => {
    if (!validate()) return;
    const previousTitle = document.title;
    document.title = (demo ? 'DEMO-' : '') + draft.reference.trim() + ' — ' + documentTypes[draft.type];
    markPrintPath();
    window.addEventListener('afterprint', () => {
      document.title = previousTitle;
      completePrint();
    }, {once: true});
    window.print();
  });
  const save = button('Save document', 'doc-btn doc-primary', () => form.requestSubmit());
  actionButtons.append(print, save);
  actions.append(heading, actionButtons);
  const notice = element('p', 'doc-notice');
  notice.setAttribute('role', 'status');
  notice.setAttribute('aria-live', 'polite');
  const views = element('div', 'doc-switcher');
  views.setAttribute('aria-label', 'Document editor view');
  const editTab = button('Edit details', 'doc-view', () => setView('edit'));
  const previewTab = button('A4 preview', 'doc-view', () => setView('preview'));
  views.append(editTab, previewTab);
  const layout = element('div', 'doc-workspace');
  const form = element('form', 'doc-form');
  form.noValidate = true;
  const general = element('div');
  const recipient = element('div');
  const content = element('div');
  form.append(general, recipient, content);
  const aside = element('div', 'doc-preview');
  const bar = element('div', 'doc-preview-bar');
  bar.append(element('strong', '', 'Live preview'), element('span', '', 'A4 portrait'));
  const canvas = element('div', 'doc-canvas');
  const sheet = element('article', 'doc-sheet');
  sheet.setAttribute('aria-label', 'Document preview');
  canvas.append(sheet);
  aside.append(bar, canvas);
  layout.append(form, aside);
  tool.append(actions, notice, views, layout);
  host.textContent = '';
  host.append(tool);

  function markPrintPath() {
    // Mark ancestors for print engines that cannot select a parent with :has().
    for (let node = sheet.parentElement; node; node = node.parentElement) {
      node.classList.add('doc-print-path');
    }
  }
  function completePrint() {
    document.querySelectorAll('.doc-print-path').forEach(node => node.classList.remove('doc-print-path'));
  }
  window.addEventListener('beforeprint', function prepare() {
    if (!sheet.isConnected) {
      window.removeEventListener('beforeprint', prepare);
      return;
    }
    markPrintPath();
    window.addEventListener('afterprint', completePrint, {once: true});
  });
  function setView(view) {
    tool.dataset.view = view;
    editTab.setAttribute('aria-pressed', String(view === 'edit'));
    previewTab.setAttribute('aria-pressed', String(view === 'preview'));
  }
  function render() {
    paintSheet(sheet, serialise(draft, original), demo);
  }
  function message(text, error = false) {
    notice.textContent = text;
    notice.dataset.error = String(error);
  }
  function changed() {
    if (notice.textContent) message('');
    render();
  }
  function group(box, title) {
    const fields = element('fieldset', 'doc-fields');
    fields.append(element('legend', '', title));
    box.append(fields);
    return fields;
  }
  function rowOf(target, children) {
    const row = element('div', 'doc-control-pair');
    row.append(...children);
    target.append(row);
  }
  function field(model, key, label, options = {}) {
    const wrapper = element('label', 'doc-field');
    wrapper.append(element('span', 'doc-label', label));
    let input;
    if (options.choices) {
      input = element('select');
      for (const [value, name] of options.choices) input.append(option(value, name));
    } else if (options.lines) {
      input = element('textarea');
      input.rows = options.lines;
      input.maxLength = options.maxLength || 12000;
    } else {
      input = element('input');
      input.type = options.type || 'text';
      if (input.type === 'text') input.maxLength = options.maxLength || 200;
    }
    if (options.required) input.required = true;
    if (options.placeholder) input.placeholder = options.placeholder;
    for (const attr of ['min', 'max', 'step']) if (options[attr] !== undefined) input.setAttribute(attr, String(options[attr]));
    input.value = model[key] ?? '';
    input.name = key;
    input.addEventListener(options.choices ? 'change' : 'input', () => {
      input.setCustomValidity('');
      model[key] = input.value;
      if (options.onEdit) options.onEdit(input.value);
      changed();
    });
    wrapper.append(input);
    return wrapper;
  }
  function selectionChanged(type) {
    if (pristineRef) draft.reference = generatedReference(type, draft.date || localDate(), draft.id);
    if (!statusList(type).includes(draft.status)) draft.status = 'Draft';
    paintGeneral();
    paintContent();
    general.querySelector('[name=type]').focus();
  }
  function paintGeneral() {
    general.textContent = '';
    const fields = group(general, 'Document details');
    fields.append(field(draft, 'type', 'Document type', {choices: Object.entries(documentTypes), onEdit: selectionChanged}));
    fields.append(field(draft, 'reference', 'Reference', {required: true, maxLength: 80, onEdit: () => { pristineRef = false; }}));
    rowOf(fields, [
      field(draft, 'date', draft.type === 'receipt' ? 'Date received' : 'Issue date', {type: 'date', required: true}),
      field(draft, 'status', 'Status', {choices: statusList(draft.type).map(value => [value, value])})
    ]);
    if (itemised.has(draft.type)) fields.append(field(draft, 'dueDate', draft.type === 'invoice' ? 'Due date (optional)' : 'Valid until (optional)', {type: 'date'}));
  }
  function paintRecipient() {
    recipient.textContent = '';
    const fields = group(recipient, 'Recipient');
    const options = [['', 'Enter recipient manually'], ...clients.map(c => [textValue(c.id), textValue(c.name)])];
    if (draft.clientId && !options.some(([id]) => id === draft.clientId)) options.push([draft.clientId, 'Previously linked client']);
    fields.append(field(draft, 'clientId', 'Client record', {choices: options, onEdit: value => {
      const linked = clients.find(c => textValue(c.id) === value);
      if (linked) {
        draft.recipient = textValue(linked.name);
        draft.recipientDetails = [linked.contact, linked.email, linked.phone].filter(Boolean).join('\n');
        paintRecipient();
        recipient.querySelector('[name=clientId]').focus();
      }
    }}));
    fields.append(field(draft, 'recipient', 'Recipient name or business', {required: true, maxLength: 180}));
    fields.append(field(draft, 'recipientDetails', 'Contact details (optional)', {lines: 2, maxLength: 700, placeholder: 'Contact person, email or address'}));
  }
  function currencyField(model, key, label, options = {}) {
    return field(model, key, label, {type: 'number', step: '.01', min: '0', max: '100000000000', ...options});
  }
  function linesEditor(target, ledger) {
    const list = ledger ? draft.entries : draft.items;
    const rowGroup = element('div', 'doc-item-list');
    list.forEach((row, index) => {
      const editor = element('div', 'doc-item-editor');
      const rowHead = element('div', 'doc-item-head');
      rowHead.append(element('strong', '', (ledger ? 'Entry ' : 'Item ') + (index + 1)));
      if (list.length > 1 || ledger) {
        const remove = button('Remove', 'doc-remove', () => {
          list.splice(index, 1);
          paintContent();
          const nearby = content.querySelectorAll('.doc-item-editor input, .doc-add');
          nearby[Math.min(index * (ledger ? 4 : 3), nearby.length - 1)]?.focus();
          changed();
        });
        remove.setAttribute('aria-label', 'Remove ' + (ledger ? 'entry ' : 'item ') + (index + 1));
        rowHead.append(remove);
      }
      editor.append(rowHead);
      if (ledger) editor.append(field(row, 'date', 'Entry date', {type: 'date', required: true}));
      editor.append(field(row, 'description', 'Description', {required: true, maxLength: 500}));
      if (ledger) {
        rowOf(editor, [currencyField(row, 'debit', 'Debit (R)'), currencyField(row, 'credit', 'Credit (R)')]);
      } else {
        rowOf(editor, [
          field(row, 'quantity', 'Quantity', {type: 'number', required: true, min: '.001', max: '10000', step: '.001'}),
          currencyField(row, 'unitPrice', 'Unit price (R)', {required: true, max: '1000000'})
        ]);
      }
      rowGroup.append(editor);
    });
    target.append(rowGroup);
    const add = button(ledger ? 'Add entry' : 'Add line item', 'doc-btn doc-add', () => {
      list.push(ledger ? makeEntry(draft.date) : makeRow());
      paintContent();
      content.querySelector('.doc-item-editor:last-child input')?.focus();
      changed();
    });
    add.disabled = list.length >= rowLimit;
    if (add.disabled) add.textContent = 'Maximum of 100 rows';
    target.append(add);
  }
  function paintContent() {
    content.textContent = '';
    if (itemised.has(draft.type)) {
      const items = group(content, 'Line items');
      linesEditor(items, false);
      const totals = group(content, 'Totals and terms');
      totals.append(field(draft, 'taxRate', 'Tax rate, if applicable (%)', {type: 'number', min: '0', max: '100', step: '.01', placeholder: '0'}));
      if (draft.type === 'invoice') totals.append(currencyField(draft, 'paid', 'Payments received (R)', {placeholder: '0.00'}));
      totals.append(field(draft, 'notes', 'Notes and terms (optional)', {lines: 3}));
    } else if (draft.type === 'receipt') {
      const fields = group(content, 'Payment received');
      fields.append(currencyField(draft, 'payment', 'Amount received (R)', {required: true, min: '.01'}));
      fields.append(field(draft, 'paymentFor', 'Payment for', {required: true, placeholder: 'Invoice reference or purpose'}));
      fields.append(field(draft, 'paymentMethod', 'Payment method', {required: true, placeholder: 'For example, EFT'}));
      fields.append(field(draft, 'paymentReference', 'Payment reference (optional)'));
      fields.append(field(draft, 'notes', 'Notes (optional)', {lines: 3}));
    } else if (draft.type === 'statement') {
      const period = group(content, 'Statement period');
      period.append(field(draft, 'periodStart', 'Period from (optional)', {type: 'date'}));
      period.append(currencyField(draft, 'opening', 'Opening balance (R)', {min: '-100000000000', placeholder: '0.00'}));
      const ledger = group(content, 'Account movements');
      linesEditor(ledger, true);
      ledger.append(field(draft, 'notes', 'Notes (optional)', {lines: 3}));
    } else {
      const body = group(content, 'Document content');
      body.append(field(draft, 'subject', draft.type === 'letter' ? 'Subject' : 'Project or engagement', {required: true}));
      for (const [key, name, placeholder, required] of sections[draft.type]) {
        body.append(field(draft.bodyFields, key, name + (required ? '' : ' (optional)'), {
          lines: key === 'salutation' ? 1 : 3, placeholder, required
        }));
      }
    }
  }
  function validate() {
    function invalid(input, explanation) {
      if (!input) return false;
      setView('edit');
      if (explanation) input.setCustomValidity(explanation);
      input.focus();
      input.reportValidity();
      message(explanation || input.validationMessage || 'Check the highlighted field.', true);
      return false;
    }
    for (const input of form.elements) {
      if (typeof input.setCustomValidity !== 'function') continue;
      input.setCustomValidity('');
      if (input.required && !input.value.trim()) return invalid(input, 'Complete this field before continuing.');
      if (!input.checkValidity()) return invalid(input);
    }
    const record = serialise(draft, original);
    if (draft.dueDate && itemised.has(draft.type) && draft.dueDate < draft.date) return invalid(form.elements.dueDate, 'Choose a date on or after the issue date.');
    if (draft.type === 'invoice') {
      if (record.balanceCents < 0) return invalid(form.elements.paid, 'Payments received cannot exceed the invoice total.');
      if (draft.status === 'Paid' && (record.totalCents === 0 || record.balanceCents !== 0)) return invalid(form.elements.paid, 'Enter the full payment received before marking this invoice Paid.');
    }
    if (draft.type === 'statement') {
      if (draft.periodStart && draft.periodStart > draft.date) return invalid(form.elements.periodStart, 'The statement period must start on or before the issue date.');
      if (Math.abs(record.totalCents) > ledgerLimit) return invalid(form.elements.opening, 'The absolute closing balance exceeds the supported range.');
      const rows = form.querySelectorAll('.doc-item-editor');
      for (const [i, entry] of draft.entries.entries()) {
        if (entry.date > draft.date || (draft.periodStart && entry.date < draft.periodStart)) return invalid(rows[i].querySelector('[name=date]'), 'Use an entry date within the statement period.');
        const debit = toCents(entry.debit) > 0;
        const credit = toCents(entry.credit) > 0;
        if (debit === credit) return invalid(rows[i].querySelector('[name=debit]'), 'Enter one positive debit or one positive credit for this entry.');
      }
    }
    return true;
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !validate()) return;
    busy = true;
    save.disabled = true;
    const oldInert = form.inert;
    form.inert = true;
    save.textContent = 'Saving…';
    message('');
    try {
      const data = serialise(draft, original);
      const result = await onSave(data);
      original = result?.id === data.id ? {...data, ...result} : data;
      message('Document saved.');
    } catch (err) {
      message('Could not save the document. ' + (err?.message || 'Try again.'), true);
    } finally {
      save.disabled = false;
      form.inert = oldInert;
      save.textContent = 'Save document';
      busy = false;
    }
  });
  setView('edit');
  paintGeneral();
  paintRecipient();
  paintContent();
  render();
}
