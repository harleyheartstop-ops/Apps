# Apps (public, GitHub Pages)

Three installable apps. No personal data lives in this repository: each app saves its data on the device using it.

- `sky/` My Sky: birth chart, daily card and reading, tonight's sky, astrology news
- `inspector/` Unit Inspector: inspections with photos, signatures and a PDF report
- `reading/` Reading Shelf: yearly reading goal tracker with a shareable wrap-up image
- `.github/workflows/sky-daily.yml` the morning job for My Sky

Setup steps are in the setup guide Claude made for you. In short:
1. Create a public repository named `apps` and upload everything in this folder (including `.github`).
2. Settings > Pages: Deploy from a branch, `main`, `/ (root)`.
3. Settings > Actions > General > Workflow permissions: Read and write.
4. Optional secrets (Settings > Secrets and variables > Actions):
   - `CHART_JSON` your birth details, for your personal daily reading, for example
     `{"date":"YYYY-MM-DD","time":"HH:MM","tz":"America/Los_Angeles","lat":44.0521,"lon":-123.0868}`
   - `ANTHROPIC_API_KEY` for the written reading and news digest
5. Actions > Sky morning update > Run workflow.

Your links: `https://YOUR-USERNAME.github.io/apps/sky/`, `/apps/inspector/`, `/apps/reading/`.
