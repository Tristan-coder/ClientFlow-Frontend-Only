<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/clientflow-logo-dark.svg">
    <img src="public/brand/clientflow-logo.svg" alt="ClientFlow: Sales and Relationships" width="380">
  </picture>
</p>

# ClientFlow CRM

A frontend sales workspace for the fictional Nexa Digital Solutions.

ClientFlow follows an inquiry from first contact to a booked sale. It brings leads, customers, deals, tasks, and pipeline reports into one browser app. It starts with 9 demo accounts, 120 leads, 85 contacts, 45 companies, 90 deals, and 250 activities.

> This is a portfolio demo. Role permissions are simulated; data is local to one browser. Do not enter real customer information.

![ClientFlow's sales dashboard](docs/clientflow-dashboard.png)

[Windows quick start](#start-on-windows) · [Demo walkthrough](#try-the-maria-santos-workflow) · [Development](#develop-and-test) · [Brand assets](#brand-assets)

## Start on Windows

1. Install **Node.js 24**.
2. Extract the complete ZIP. Keep the `dist` folder next to **Start ClientFlow.cmd**.
3. Double-click **Start ClientFlow.cmd** and open **http://127.0.0.1:4177**. Leave the launcher running.

The bundled build does not need `npm install`. Open the URL in your browser rather than double-clicking `dist/index.html`. Bookmarks and local records depend on the exact address and browser profile; `localhost` and `127.0.0.1` have separate records.

## Try the Maria Santos workflow

1. Open the account menu in the top right. Select **Isabel Dela Cruz** (Growth Manager).
2. Go to **Leads**, search for **Maria Santos**, open the record, and choose **Assign owner → John Reyes**. The history shows Andrea Cruz → John Reyes.
3. Switch to **John Reyes** (Agent). Open Maria’s lead; choose **Update qualification → Qualified**. Confirm the ₱45,000 budget and save notes about payments and inventory.
4. Select **Convert lead**, keep **Create an initial deal** checked, then confirm. ClientFlow creates or reuses the customer records and links the new deal back to the inquiry.
5. On the deal, **Add activity** to schedule a follow-up. Add an **Email Log** to record that you sent the proposal. This logs an interaction; it does not send a message.
6. **Change stage → Proposal**. The ₱45,000 deal contributes **₱27,000** to the weighted forecast. Try dragging it to **Negotiation** in **Sales Pipeline**, or use the stage selector.
7. Record **Closed Won** with the agreed value and outcome date. The deal leaves the open pipeline and counts toward booked sales. ClientFlow does not record a payment.
8. Switch back to Isabel and view **Reports & Analytics**. Filter by John Reyes to review the updated totals.

The default Admin, **Marco Villanueva**, can edit pipeline stages and probabilities. **Ramon Lim** manages Enterprise, a different team. Only Admin can reset the browser’s data under **Settings → Demo data**.

## Develop and test

From the folder containing `package.json` in VS Code:

```powershell
npm.cmd ci
npm.cmd run dev
```

Use the URL Vite prints. On macOS or Linux, use `npm` and `npx` instead of the `.cmd` wrappers.

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

For the Chromium walkthrough, run `npx.cmd playwright install chromium` once, then `node scripts/serve.mjs`. In a second terminal run `npm.cmd run test:browser`. Screenshots go in `test-results/`. See [implementation and verification notes](docs/VERIFICATION.md).

## Demo roles

| Role | Example account | What this role can do |
| --- | --- | --- |
| Admin | Marco Villanueva | See all records, manage teams, configure stages, and reset the demo |
| Manager | Isabel Dela Cruz | Assign leads to active agents on the Growth team and review team sales |
| Agent | John Reyes | Qualify and convert assigned leads, schedule follow-ups, and record deal outcomes |

## Project structure

| Location | Purpose |
| --- | --- |
| `src/app/` | Responsive workspace shell, role switcher, route guard, and lazy routes |
| `src/features/` | Sales workflows, directories, pipeline, scheduling, and reporting |
| `src/components/` | Reusable forms, dialogs, data tables, activity timelines, and page controls |
| `src/domain/` | Currency and date handling, validations, state transitions, role scoping, and reporting |
| `src/data/` | Dexie/IndexedDB repository, transactional writes, reactive reads, and seed data |
| `tests/` | Vitest and Playwright verification |

Stack: React, TypeScript, Vite, Tailwind utilities, React Router, Dexie, Zod, dnd-kit, and Lucide. The app uses reusable native controls and CSS charts rather than shadcn, React Hook Form, or Recharts.

## Deployment and limits

Publish the contents of `dist/` to a static host if you want an online portfolio demo. Hash routes do not require rewrite rules. This package has not been published. There is no server login, real multi-user sync, email sending, background reminder delivery, payment processing, or cloud backups. CSV import/export, lead scoring, and configurable qualification rules are reserved for a later release.


## Brand assets

| Asset | Files |
| --- | --- |
| Horizontal wordmark for light backgrounds | [Scalable SVG](public/brand/clientflow-logo.svg) · [Transparent PNG](docs/brand/clientflow-logo.png) |
| Horizontal wordmark for dark backgrounds | [Scalable SVG](public/brand/clientflow-logo-dark.svg) · [Transparent PNG](docs/brand/clientflow-logo-dark.png) |
| Square icon and favicon | [Scalable SVG](public/brand.svg) · [Transparent PNG](docs/brand/clientflow-icon.png) |

Core colors: Deep Pine `#123C32`, Pipeline Green `#266A55`, and Citrus `#CEF0A3`. Keep the `public` and `docs` folders with this README so images and relative links work on GitHub.
