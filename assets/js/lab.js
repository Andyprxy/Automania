const workflows = {
  approvals: {
    title: 'Give an approval a clear owner.',
    story: 'A request arrives by email. Someone forwards it, then follows up to find out who signed off.',
    steps: ['Capture the request once', 'Route it to a reviewer', 'Record the decision'],
    ref: 'REQUEST / REQ-104',
    record: 'Supply order request',
    states: ['In review', 'Approved'],
    fields: [['Requested by', 'Stores team'], ['Approver', 'Operations lead']],
    after: [['Decision', 'Approved'], ['Record history', 'Decision recorded']],
    events: ['Awaiting the operations lead’s decision.', 'Decision saved to the example register. The requester can now see the outcome.'],
    action: 'Approve request'
  },
  documents: {
    title: 'Create a quotation from its scope.',
    story: 'A consultant has the brief and prices. Copying them into another template creates a second version to check.',
    steps: ['Capture the scope and fees', 'Prepare the branded quotation', 'Keep the reference on the record'],
    ref: 'DOCUMENT / QUO-018',
    record: 'Process assessment quotation',
    states: ['Draft scope', 'Prepared'],
    fields: [['Assessment', '2 × R950'], ['Document preparation', 'R350']],
    after: [['Quotation total', 'R2,250.00'], ['Document reference', 'QUO-018']],
    events: ['The line items are ready for document preparation.', 'Quotation QUO-018 is prepared from the two agreed line items.'],
    action: 'Generate quotation'
  },
  inventory: {
    title: 'Trace the movement behind a balance.',
    story: 'A storekeeper issues material. If the ledger is updated later, colleagues may plan the next job against yesterday’s stock.',
    steps: ['Select a stock item', 'Record the material issue', 'Update the balance and ledger'],
    ref: 'MATERIAL / MAT-042',
    record: 'Composite sheet issue',
    states: ['Ready to issue', 'Issue recorded'],
    fields: [['Balance on hand', '18 sheets'], ['Requested quantity', '4 sheets']],
    after: [['Balance on hand', '14 sheets'], ['Movement recorded', '4 issued']],
    events: ['Four sheets are requested for the workshop.', 'The ledger lists the issue and the available balance is now 14 sheets.'],
    action: 'Record stock issue'
  }
};
for (const lab of document.querySelectorAll('[data-lab]')) {
  const el = n => lab.querySelector('[data-' + n + ']');
  const buttons = Array.from(lab.querySelectorAll('input[name="workflow"]'));
  const chosen = new URLSearchParams(location.search).get('workflow');
  let id = Object.hasOwn(workflows, chosen) ? chosen : 'approvals',
    complete = false;
  function render() {
    const w = workflows[id];
    buttons.forEach(x => x.checked = x.value === id);
    el('lab-title').textContent = w.title;
    el('lab-story').textContent = w.story;
    el('lab-steps').replaceChildren(...w.steps.map(label => {
      const li = document.createElement('li');
      li.textContent = label;
      return li;
    }));
    el('sim-id').textContent = w.ref;
    el('sim-title').textContent = w.record;
    el('sim-status').textContent = w.states[Number(complete)];
    el('sim-status').classList.toggle('done', complete);
    el('sim-fields').replaceChildren(...(complete ? w.after : w.fields).map(([name, value]) => {
      const box = document.createElement('div'),
        label = document.createElement('small'),
        text = document.createElement('strong');
      label.textContent = name;
      text.textContent = value;
      box.append(label, text);
      return box;
    }));
    el('sim-event').textContent = w.events[Number(complete)];
    el('sim-action').textContent = w.action;
    el('sim-action').hidden = complete;
    el('sim-reset').hidden = !complete;
  }
  buttons.forEach(b => b.addEventListener('change', () => {
    id = b.value;
    complete = false;
    render();
  }));
  el('sim-action').addEventListener('click', () => {
    complete = true;
    render();
    el('sim-reset').focus();
  });
  el('sim-reset').addEventListener('click', () => {
    complete = false;
    render();
    el('sim-action').focus();
  });
  render();
}
