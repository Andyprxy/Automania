# Release quality report

**26 November 2026** · Automania website and Studio · GitHub Pages package

## Verification performed

| Area | Result |
| --- | --- |
| Route coverage | 37 indexable public pages and the Studio entrance. All 38 rendered at 320, 375, 390, 768, 1024 and 1440 CSS pixels, for 228 layout checks. No document-level horizontal overflow was found. |
| Desktop and phone review | Inspected the rendered homepage and device composition on both form factors, the selected project logos, mobile menu and Studio’s mobile overview. Inspected source-derived case imagery and branded print output. |
| Browser interactions | 34 checks passed across the workflow examples, mobile navigation, portfolio filters, enquiry flow, Studio records and document editor. These included empty filters, client/project linking, milestones, document history, dashboard reconciliation, editing and close-demo behaviour. |
| Enquiry and staff API client | Against an isolated mock HTTP transport, tested missing save confirmation, connection failure, preserved answers, repeat submission ID, confirmed receipt, bearer on protected GET, versioned save retry, expiry and logout. No real enquiry, email, WhatsApp message or staff record was transmitted. |
| Studio document layout | The edit and preview controls fit all six viewport widths. Live preview changed when the client, quantity and unit price changed. A saved document appeared in the register and linked client history. |
| A4 print | Browser print fixtures produced single-page A4 quotations, invoices, pro forma invoices, receipts, letters, proposals, statements, agreements and handovers. An 84-line invoice produced six pages. A 60-paragraph letter produced four. All rows/paragraphs appeared exactly once. The invoice repeated column headings on item pages. Measured page size was approximately 595 × 842 points. No tested text block extended beyond the sheet and editor controls were absent. Page counters depend on the print engine. |
| Financial logic | Tested integer-cent round trips, fractional quantities, half-cent rounding, tax, invoice balances, receipts, statement opening balances and document identity preservation. |
| Backend contract | 79 local checks passed for the n8n graph, input validation and financial contracts. The database package includes 26 rollback-only staging assertions. The live n8n instance and PostgreSQL execution were outside this environment. |
| Links and media | Checked 1,398 local HTML URL references, including navigation, images, scripts, metadata and compatibility links. All referenced local files resolved. All 34 image/icon files decoded or passed image-format verification, including both hero sizes. |
| Search infrastructure | Checked uniqueness of public titles, descriptions and canonical URLs; one public H1 per page; social metadata; organisation, service and breadcrumb JSON; public sitemap coverage; and Studio’s noindex directive. Checked 24 legacy marketing/entrance redirects. |
| JavaScript and assets | All nine frontend JS modules passed syntax checks. Local module imports resolved. No application-origin console errors were observed in the completed functional run. The browser shell's own extension messages were excluded. |

## Portfolio evidence

The eight existing public portfolio cases are 360 Quality Solutions, Billion Group, S&H Consulting, RezFlow, Dinaledi Composite Engineering, Arise Operations and Projects, Magle Signs and Fabrications, and Makarapa Day. New case context identifies Phumelela and eKaya as a residence project and Matjokane as a proposal/prototype. Intended improvements are labelled in the cases. No client endorsement, realised saving, contract value or third-party deployment status has been inferred from sample interfaces.

Case images are offline renders of supplied interfaces. The 360 quotation and Dinaledi ledger use fictional examples. Billion Group uses a demo view. S&H shows the vehicle handover form. The residence images show the Phumelela public entry and eKaya student questionnaire; Matjokane shows its proposed plan-selection experience. The RezFlow image shows its public project interface. The desktop and mobile hero show a separately authored illustrative Automania interface projected onto dimensioned device models. No live management tool is embedded.

## Production-dependent checks

Configure the staging database, run the included SQL acceptance script, and import the workflow into a staging n8n instance. Verify HTTPS, CORS preflight, staff creation, an actual committed enquiry and replay, successful and denied staff access, concurrent edits, session expiry and server logout. Test any separately configured acknowledgement provider after confirming the primary database write.

The release was reviewed on the local preview and with print fixtures. Hosted database operations, production email delivery, particular physical printers, Google indexing and production performance scores are unverified. Lighthouse was unavailable in the build environment. No Lighthouse scores are reported. After publishing, audit the final URL with mobile Lighthouse under recorded network and device conditions and check the actual Search Console property.

The uncompressed homepage HTML is approximately 20 KB. The responsive hero variants are approximately 64 KB and 145 KB. The local variable font is approximately 196 KB. Below-the-fold photographs and project previews load lazily.
