import { config } from './config.js';
import { connectionMode, request, uuid } from './api.js';
const form = document.getElementById('enquiry-form');
const feedback = document.getElementById('form-feedback'),
  result = document.getElementById('enquiry-result');
const modeNote = document.getElementById('form-mode'),
  submit = document.getElementById('submit-enquiry');
const params = new URLSearchParams(location.search);
const keys = ['fullName', 'businessName', 'email', 'phone', 'industry', 'service', 'challenge', 'currentSystems', 'preferredContact', 'budget', 'additional'];
for (const name of ['service', 'industry']) {
  const select = form.elements[name],
    found = Array.from(select.options).find(o => o.dataset.slug === params.get(name));
  if (found) select.value = found.value;
}
const focus = params.get('focus');
if (focus && ['Approvals', 'Document preparation', 'Inventory visibility', 'Online enquiries', 'Knowledge retrieval', 'Systems integration'].includes(focus)) form.elements.challenge.value = focus + ' — ';
let mode;
try {
  mode = connectionMode();
} catch (e) {
  mode = 'invalid';
  feedback.textContent = e.message;
}
if (mode === 'demo' || mode === 'test') {
  modeNote.hidden = false;
  modeNote.textContent = mode === 'demo' ? 'Demo mode. You can prepare a project brief here and send it through your own email or WhatsApp.' : 'Test mode. Submissions go to the configured test workflow.';
  if (mode === 'demo') submit.textContent = 'Prepare my brief';
}
function phoneRule() {
  form.elements.phone.required = form.elements.preferredContact.value !== 'Email';
  form.elements.phone.setCustomValidity('');
}
form.elements.preferredContact.addEventListener('change', phoneRule);
phoneRule();
for (const name of ['fullName', 'businessName', 'challenge', 'phone', 'email']) {
  const input = form.elements[name];
  input.addEventListener('input', () => input.setCustomValidity(''));
}
let busy = false,
  submissionId = null;
const retryKey = 'automania.pending-enquiry.' + mode;
function retryId() {
  if (submissionId) return submissionId;
  try {
    submissionId = sessionStorage.getItem(retryKey);
  } catch {}
  if (!submissionId) {
    submissionId = uuid();
    try {
      sessionStorage.setItem(retryKey, submissionId);
    } catch {}
  }
  return submissionId;
}
function clearRetry() {
  submissionId = null;
  try {
    sessionStorage.removeItem(retryKey);
  } catch {}
}
function add(parent, tag, value, cls) {
  const n = document.createElement(tag);
  n.textContent = value;
  if (cls) n.className = cls;
  parent.append(n);
  return n;
}
function action(parent, label, href) {
  const a = add(parent, 'a', label, 'btn secondary');
  a.href = href;
  return a;
}
function showResult(title, copy) {
  form.hidden = true;
  result.hidden = false;
  result.replaceChildren();
  add(result, 'h2', title);
  add(result, 'p', copy);
  result.focus();
}
function draft(data) {
  const labels = ['Full name', 'Business', 'Email', 'Phone', 'Industry', 'Service', 'Challenge', 'Current systems', 'Preferred contact', 'Budget', 'Additional information'];
  const body = 'Project enquiry for Automania\n\n' + keys.map((k, i) => data[k] ? labels[i] + ': ' + data[k] : null).filter(Boolean).join('\n');
  showResult('Your brief is ready.', 'Send it using the contact method below. This demonstration has prepared the text on your device.');
  const box = add(result, 'div', '', 'actions');
  action(box, 'Open email', 'mailto:' + config.contact.email + '?subject=' + encodeURIComponent('Automania project enquiry – ' + data.businessName) + '&body=' + encodeURIComponent(body));
  action(box, 'Open WhatsApp', config.contact.whatsapp + '?text=' + encodeURIComponent(body));
  const pre = add(result, 'pre', body),
    edit = add(result, 'button', 'Edit my brief', 'plain');
  edit.type = 'button';
  edit.onclick = () => {
    result.hidden = true;
    form.hidden = false;
    form.elements.fullName.focus();
  };
  pre.tabIndex = 0;
}
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || mode === 'invalid') return;
  for (const n of ['fullName', 'businessName', 'challenge', 'phone', 'email']) {
    const i = form.elements[n];
    i.setCustomValidity(i.required && !i.value.trim() ? 'Enter a value for this field.' : '');
  }
  const tel = form.elements.phone.value.trim(),
    email = form.elements.email.value.trim();
  if (tel && (!/^[+()\d\s.-]+$/.test(tel) || tel.replace(/\D/g, '').length < 6)) form.elements.phone.setCustomValidity('Enter a phone number with at least six digits.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) form.elements.email.setCustomValidity('Enter an email address with a valid domain.');
  if (!form.reportValidity()) return;
  const data = Object.fromEntries(keys.map(k => [k, form.elements[k].value.trim()]));
  if (mode === 'demo') {
    draft(data);
    return;
  }
  busy = true;
  submit.disabled = true;
  submit.textContent = 'Sending…';
  feedback.className = '';
  feedback.textContent = 'Waiting for confirmation…';
  let locked = [];
  try {
    const id = retryId(),
      body = {
        ...data,
        consent: form.elements.consent.checked,
        consentVersion: config.consentVersion,
        submissionId: id
      };
    locked = Array.from(form.querySelectorAll('input,select,textarea')).filter(x => !x.disabled);
    locked.forEach(x => x.disabled = true);
    const r = await request('enquiry', {
      body
    });
    if (r.saved !== true || r.submissionId !== id) throw new Error('We did not receive a matching save confirmation. Your answers are still here for a retry.');
    clearRetry();
    showResult(mode === 'test' ? 'Test enquiry saved.' : 'Your enquiry has been received.', 'Your reference is ' + id + '. Automania can use your chosen contact method to follow up.');
    feedback.textContent = '';
  } catch (error) {
    feedback.className = 'inline-error';
    feedback.replaceChildren();
    add(feedback, 'span', error.status === 409 ? 'This reference already belongs to a saved enquiry with different details. Contact us with reference ' + submissionId + ' to check it.' : error.message);
    if (error.status === 409) {
      const newBtn = add(feedback, 'button', 'Use a new reference for a separate enquiry', 'plain');
      newBtn.type = 'button';
      newBtn.onclick = () => {
        clearRetry();
        feedback.textContent = 'A new reference will be assigned when you send.';
      };
    }
    feedback.focus();
  } finally {
    locked.forEach(x => x.disabled = false);
    busy = false;
    submit.disabled = false;
    submit.textContent = 'Send enquiry';
  }
});
