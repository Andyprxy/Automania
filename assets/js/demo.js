// Synthetic fixtures are loaded only after an explicit demonstration entry.
const id = n => '10000000-0000-4000-8000-' + String(n).padStart(12, '0');
export function sampleWorkspace() {
  const date = (days = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const at = days => date(days) + 'T09:00:00Z';
  const row = (n, days, body) => ({
    id: id(n),
    version: 1,
    createdAt: at(days),
    updatedAt: at(days),
    ...body
  });
  const clients = [row(1, -12, {
    name: 'Sample North Office',
    contact: 'Operations coordinator',
    email: 'north@example.invalid',
    phone: '',
    notes: 'Illustrative client for a document workflow.'
  }), row(2, -7, {
    name: 'Sample Field Services',
    contact: 'Service desk',
    email: 'field@example.invalid',
    phone: '',
    notes: 'Fictional multi-site service team.'
  })];
  const projects = [row(10, -6, {
    name: 'Quotation workflow',
    clientId: id(1),
    status: 'Active',
    deliverables: 'Client register and A4 quotation template.',
    actions: 'Review the quotation layout with the process owner.',
    milestones: [{
      id: id(60),
      title: 'Review quotation layout',
      due: date(4),
      status: 'Open'
    }, {
      id: id(61),
      title: 'Map current process',
      due: date(-3),
      status: 'Done'
    }]
  }), row(11, -4, {
    name: 'Field service intake',
    clientId: id(2),
    status: 'Planned',
    deliverables: 'Mobile service intake and routing.',
    actions: 'Confirm site reporting fields.',
    milestones: []
  })];
  const enq = (n, dt, b, challenge, status) => row(n, dt, {
    submissionId: id(n),
    businessName: b,
    fullName: 'Demo process owner',
    email: 'demo@example.invalid',
    phone: '',
    challenge,
    status,
    service: 'Business Automation',
    industry: 'Professional consulting services',
    preferredContact: 'Email',
    budget: '',
    currentSystems: 'Email and a shared spreadsheet.',
    additional: '',
    consent: true,
    consentVersion: '2026-11-25'
  });
  const enquiries = [enq(20, -1, 'Sample Service Desk', 'Track service requests and outstanding approvals.', 'New'), enq(21, -3, 'Sample North Office', 'Generate a quotation from a reviewed scope.', 'In review')];
  const doc = (n, dt, type, ref, client, status, items) => {
    const sum = items.reduce((s, x) => s + x.quantity * x.unitCents, 0);
    return row(n, dt, {
      type,
      reference: ref,
      clientId: client.id,
      recipient: client.name,
      recipientDetails: client.email,
      date: date(dt),
      status,
      subject: 'Workflow assessment',
      items: items.map(x => ({
        ...x,
        lineCents: x.quantity * x.unitCents
      })),
      totalCents: sum,
      subtotalCents: sum,
      taxBasisPoints: 0,
      taxCents: 0,
      paidCents: 0,
      balanceCents: sum,
      notes: 'Illustrative document.',
      dueDate: date(10)
    });
  };
  const documents = [doc(30, -2, 'quotation', 'QUO-DEMO-018', clients[0], 'Issued', [{
    description: 'Process discovery session',
    quantity: 2,
    unitCents: 95000
  }, {
    description: 'Workflow summary',
    quantity: 1,
    unitCents: 35000
  }]), doc(31, -4, 'invoice', 'INV-DEMO-009', clients[1], 'Issued', [{
    description: 'Intake mapping session',
    quantity: 1,
    unitCents: 150000
  }])];
  const activity = [row(40, -1, {
    collection: 'enquiries',
    recordId: id(20),
    clientId: '',
    description: 'Sample Service Desk enquiry received.'
  }), row(41, -2, {
    collection: 'documents',
    recordId: id(30),
    clientId: id(1),
    description: 'Quotation QUO-DEMO-018 issued.'
  }), row(42, -4, {
    collection: 'documents',
    recordId: id(31),
    clientId: id(2),
    description: 'Invoice INV-DEMO-009 issued.'
  })];
  return {
    clients,
    projects,
    enquiries,
    documents,
    activity
  };
}
