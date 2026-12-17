# Search topics and page ownership

Each search intent has one primary page. The site uses South African business terminology and describes the geography it can serve without inventing office locations. Case studies provide evidence and refer visitors to a related service.

| Route | Search intent / topic | Page purpose |
| --- | --- | --- |
| `/` | Business email, websites and automation in South Africa | Compare monthly packages and individual services. |
| `/services/` | website design, SaaS and workflow development services | Link to prices and compare custom projects. |
| `/solutions/` | administrative process automation, office workflow solutions | Match an operational problem to a service. |
| `/industries/` | industry-specific business management software | Select an industry-specific application. |
| `/our-background/` | industrial engineering and operational efficiency consulting South Africa | Explain the foundation in Lean, constraints, value streams and human-centred design. |
| `/our-approach/` | process mapping services and digital transformation consulting | Show stages, deliverables, pilots and validation. |
| `/our-work/` | business systems and workflow automation case studies South Africa | Inspect project context, interfaces and status. |
| `/experience/` | approval workflows, automated quotations and stock ledger examples | Try the three sample workflows. |
| `/contact/` | Automania contact, email and WhatsApp | Provide verified contact channels. |
| `/start-a-project/` | automation consultation and software project enquiry | Capture an operational brief. |
| `/services/digital-foundation/` | professional mobile-friendly website development South Africa, Johannesburg and Pretoria | A professional website that gives enquiries a clear destination. |
| `/services/digital-business/` | digital document management, automated quotations and invoices | Connect your website to the records and documents behind it. |
| `/services/business-automation/` | business process automation South Africa, n8n workflow automation | Move requests, approvals and notifications between the right people. |
| `/services/intelligent-business-systems/` | custom business management systems, SaaS development, staff and customer portals | Bring operational records, teams and management reporting together. |
| `/services/ai-intelligent-automation/` | AI business assistants, intelligent document processing, knowledge retrieval | Help staff find information and review documents with human oversight. |
| `/services/custom-enterprise-solutions/` | systems integration, enterprise software and operational process redesign | Redesign complex operations across teams and existing systems. |
| `/industries/student-accommodation/` | student accommodation management software | Track unresolved requests by residence and hand over outstanding work between shifts. |
| `/industries/manufacturing/` | manufacturing material and stock control | Connect a stock balance to the movements that explain it. |
| `/industries/iso-quality/` | ISO consulting software and quotation systems | Keep the commercial record, engagement scope and next action together. |
| `/industries/professional-services/` | digital portals for professional consultants | Give the person handling the account a usable project history. |
| `/industries/facilities-cleaning/` | cleaning business and facilities management software | Prepare the evidence behind a service report without searching through individual messages. |
| `/industries/transport-logistics/` | fleet booking and vehicle handover workflows | Trace the journey from reservation to return from a single reference. |
| `/industries/funeral-services/` | funeral membership, branch collections and coffin stock | Support a respectful conversation with a clear, traceable family record. |
| `/industries/retail-inventory/` | retail inventory management systems | Make a location balance explainable from its stock movements. |
| `/industries/construction-engineering/` | construction variation and project document tracking | Give site and office teams a shared view of approved work and open decisions. |
| `/industries/small-business/` | paperless administration for SMEs | Make it easier for another team member to pick up a customer request. |
| `/our-work/360-quality-solutions/` | 360 Quality Solutions documents project | From client scope to a branded quotation. |
| `/our-work/sh-consulting/` | S&H Consulting bookings project | One record through vehicle handover. |
| `/our-work/rezflow/` | RezFlow service portals project | A shared route for residence requests. |
| `/our-work/billion-group/` | Billion Group approvals project | A traceable route to leave approval. |
| `/our-work/dinaledi/` | Dinaledi Composite Engineering inventory project | Follow materials from receipt to issue. |
| `/our-work/arise/` | Arise Operations and Projects digital presence project | Three service lines under one roof. |
| `/our-work/magle-signs/` | Magle Signs and Fabrications digital presence project | Bring fabrication work into view. |
| `/our-work/makarapa-day/` | Makarapa Day digital presence project | A digital home for event day. |
| `/our-work/residence-questionnaires/` | Phumelela and eKaya service portals project | Two residences, one response register. |
| `/our-work/matjokane/` | Matjokane Funeral Services service portals project | A family record the branch can follow. |
| `/privacy/` | Automania project enquiry privacy notice | Explain collection, use and contact options. |

## Technical setup

Every indexable route has a unique title, description, canonical URL, Open Graph fields, sharing image and semantic heading structure. The organisation schema uses the genuine domain, logo and contact details. Dedicated services include Service schema. Nested pages include breadcrumb schema. The XML sitemap contains only the canonical public pages. Studio has a noindex directive and is excluded from the sitemap. It is crawlable so search engines can read that directive.

To verify the existing domain in Search Console, select the domain property and publish the unique DNS TXT record that Google provides at the authoritative DNS host. For URL-prefix verification, place Google's unmodified HTML verification file beside the homepage and retain it on future releases. Submit `https://automania.cloud/sitemap.xml`. Inspect the homepage and representative service and industry URLs after publishing.

Keep the square favicon images and social sharing image accessible to crawlers. The favicon uses the genuine Automania mark, with a 48px browser reference, ICO alternative and touch icon. Search engines decide when and where to display a new favicon or ranking. Review actual queries and conversions in Search Console as content develops. Public analytics are an optional, separately configured service.

[Google Search Central sitemap guide](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) · [Favicon guidance](https://developers.google.com/search/docs/appearance/favicon-in-search) · [Search Console ownership verification](https://support.google.com/webmasters/answer/9008080)

## After deployment

Check the published homepage title and canonical URL. Submit https://automania.cloud/sitemap.xml in Search Console and request indexing for the homepage. Keep visible prices and the JSON-LD offer catalogue in sync when updating index.html.
