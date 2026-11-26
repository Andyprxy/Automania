# Publish to GitHub Pages

## Extract at the publishing root

1. Unzip **Automania-Flagship-GitHub-Pages.zip** locally. For the existing Automania GitHub repository using the **main** branch and **/(root)** for Pages, copy the **contents of the ZIP directly into the repository root**. At the same level you should see `index.html`, `CNAME`, `.nojekyll`, `assets/`, `services/`, `industries/`, `studio/` and `_setup/`. If your ZIP utility creates a wrapper folder, copy the files from inside it. For a repository explicitly configured to publish from `/docs`, put the same contents inside `docs/` instead.
2. If this replaces a running site, stage the new package on a branch first. Retain a private backup of the previous release and any business records. Review the migration notes below before changing the production publishing source.
3. Commit the static site to the selected publishing branch. In **Settings → Pages → Build and deployment**, select **Deploy from a branch** and the intended branch/folder. The bundled `CNAME` already specifies `automania.cloud`. For the existing working custom domain, retain its Pages/DNS configuration and check HTTPS after deployment.
4. Open the homepage, a deep service link, a case study and `/studio/` through the published site. Check a mobile menu, the enquiry form and the A4 print preview.
5. Demo mode can be used immediately. For live enquiries and staff data, complete the staging and production setup in [the backend guide](backend/README.md). The owner supplies the n8n URL, database and staff credentials. Keep database passwords, signing material, API keys and private records outside the repository.

[GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Preview locally

Use any static web server from the extracted publishing root. On Windows with Python available, run `py -m http.server 8000`. On macOS or Linux with Python available, run `python3 -m http.server 8000`. Open `http://localhost:8000/` and `http://localhost:8000/studio/`. Serving over HTTP locally enables JavaScript modules and accurately resolves the folder routes. GitHub Pages serves these same files over HTTPS.

## Bring across the existing site carefully

The ZIP rebuilds the public consultancy site and replaces the public entrance to the previous Gemini workspace. Marketing URLs such as `/work/`, `/plans/` and the former `/admin/` and `/gemini/` entrances have small redirect pages. The official business contact remains **info@automania.cloud** and **+27 61 652 0417**.

The earlier archives also contained operational applications with independent integrations, including `/dinaledi-v2/` and standalone stock, approval and dashboard files. The new portfolio publishes sanitised previews. It does not migrate those applications, their webhook configuration, or old browser-local owner records. Before a production cutover, identify any operational URLs that teams actively use. Keep those applications running at their existing destinations or explicitly migrate them and test the replacement. Preserve original data privately. Remove obsolete public copies of the earlier workspace, vault and scripts from the publishing branch after a verified backup. Simply overlaying a ZIP leaves old files reachable by their original URLs.

The eight established portfolio entries use identities already present in the supplied public portfolio. Phumelela and eKaya are credited together as a residence project. Matjokane is presented as a proposal and prototype. Verify any additional client publication permissions with their owners before expanding the showcase. The S&H and RezFlow external public links are carried from the supplied project files.

## Operate the connected site

Keep test and production URLs, staff accounts and data stores separate. Review who handles privacy enquiries, any cross-border processing, provider terms and the retention schedule. Adjust the public privacy notice to the organisation’s actual arrangements before collecting production data. The setup files contain unconfigured templates and may be stored privately by the operator. With `.nojekyll`, GitHub Pages can serve files under `_setup/` by URL, so never put filled-in credentials or records there.
