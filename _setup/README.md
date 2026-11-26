# Automania website and Studio

The ZIP opens directly at the publishing root. The public website, workflow finder, interactive examples, case studies and Automania Studio run as static HTML, CSS and JavaScript. Use the package as supplied to explore the demonstration. No frontend installation or compilation is needed.

| What you want to do | Where to go |
| --- | --- |
| Put the website on GitHub Pages or preview it locally | [Deployment and cutover](DEPLOYMENT.md) |
| Connect the public form and staff workspace | [Webhook reference](WEBHOOKS.md) and [backend installation](backend/README.md) |
| Import the five HTTP routes into n8n | [Importable workflow](backend/automania-n8n.json) |
| Install the database or check the integration | [Database schema](backend/schema.sql) and [rollback-only staging tests](backend/acceptance.sql) |
| Find a search topic or verification instructions | [Keyword and page map](SEO.md) |
| Review the release checks and outstanding live tests | [Quality report](QA.md) |

## Edit the website

Each public route has a complete, editable `index.html`. Edit shared styles in `assets/css/site.css`. The public navigation and footer are present in each static page for accessibility and search indexing. Keep those repeated links consistent when changing the navigation. Page links and local assets use relative paths so the build also works under a repository subpath. Canonical and sharing URLs point to the existing custom domain.

Use `assets/js/config.js` for public connection settings. The shared request and response checks are in `assets/js/api.js`. The public enquiry, the staff session, Studio's register and its document editor have separate modules. All images and the Inter font are served locally. The project uses the existing Automania wordmark, favicon and contact information.

## Walk through the demonstration

1. Open **Solutions**. Choose a challenge in the workflow finder and select **Discuss this workflow**. The project form carries through the selected service and challenge. Its demo action prepares a brief you can send by email or WhatsApp.
2. Open **Studio**, then **Open demo workspace**. Choose the new-enquiry tile, change the status, and return to Overview to see the new count.
3. Add a client, create a linked project and add a milestone. Open the client record to see the linked project and its activity.
4. In **Documents**, choose **Create document**, select a type, and enter a recipient and the required content. Check the live sheet, save the example or choose **Print / Save PDF**. Use A4 portrait at 100% and disable the browser’s own headers and footers. On narrow screens use the **Edit details** and **A4 preview** controls.
5. Close the demo or refresh to discard its fictional records. Staff sessions in connected mode also require a new sign-in after a page reload. Saved production records remain on the configured backend.

Quotations, invoices and pro forma invoices use line items in ZAR. Invoices track payments and balance due. Receipts record actual payments. Statements carry forward opening balances and debit/credit entries. Letters, proposals, service agreements and handovers use different editable sections. Enter applicable tax and business terms for the specific engagement. The templates do not assume a VAT registration number, banking details or agreed contractual terms.
