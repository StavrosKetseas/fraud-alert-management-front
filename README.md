# Fraud Alert Management · Angular dashboard

Investigate a flagged transaction, review the customer’s recent alerts, and record a decision. A small local API supplies five fictional cases so you can explore the interface without a backend account.

[Agent workshop](https://github.com/StavrosKetseas/azure-trust-agents) · [API client](./src/app/services/alert.service.ts) · [Portfolio](https://stavrosketseas.com/#works)

## Run the demo

Use Node.js 22.12+ or 24 LTS and npm. Start both commands from the repository root in separate terminals.

**Terminal 1 · Local test data**

```sh
node demo.mjs
```

**Terminal 2 · Angular UI**

```sh
npm ci
npm start
```

Open [localhost:4200](http://localhost:4200). The default development configuration connects to `http://localhost:8080/v1`. Leave the local key empty. If you have configured a different service in `src/assets/env.js`, use a fresh checkout for this demo.

### A short walkthrough

1. Look at the dashboard. The sample starts with five alerts, two open.
2. Filter the list to **CRITICAL** and open **DEMO-1**. Compare the transaction amount and the reason for the flag.
3. Add a note, change the status and revisit the dashboard. The counts update when you return to the dashboard.
4. Restart the demo server to restore all five records.

The demo binds only to the loopback interface and stores changes in memory. It supports the dashboard, pagination, filtering, details, notes, status updates, customer history and a basic export. It does not create alerts, authenticate users, score real transactions or persist changes.

## Checks

```sh
node --test demo.test.mjs
npm run build
```

The first command runs with Node alone. It starts a disposable instance on a free port, checks a complete review flow and confirms that a failed bulk edit leaves the first record intact. The second compiles the Angular production bundle. The local demo runs independently of the production server.

### Angular checks

```sh
npm test -- --watch=false --browsers ChromeHeadless
```

With Chrome installed this checks component creation and the title displayed in the navigation bar. Both component tests, the API round trip and the Angular development and production builds passed locally with Node 24. The production build reports a stylesheet budget warning for the dashboard.

## Where to make changes

| Question | File |
| --- | --- |
| Which URL opens the detail view? | [Routes](src/app/app.routes.ts) |
| How does the dashboard calculate its counts? | [Dashboard component](src/app/components/dashboard/dashboard.component.ts) |
| Which filters reach the server? | [HTTP service](src/app/services/alert.service.ts) |
| What state is reset between demos? | [Fixtures and routes](demo.mjs) |

## Connect a real service

The [service](./src/app/services/alert.service.ts) and [types](./src/app/models/alert.models.ts) define the HTTP contract. The browser reads runtime settings from [env.js](./src/assets/env.js) before bootstrapping. Angular development uses `npm start`. Docker has a separate [entrypoint](./docker-entrypoint.sh) that writes the runtime settings. Values shipped to a browser are public. Keep long-lived credentials on the server.

This project is a fork of the workshop frontend. The local fixtures exercise the UI without requiring access to the original deployment.

## Ελληνικά

Με το `node demo.mjs` και το `npm start` μπορείτε να εξετάσετε πέντε υποθετικές περιπτώσεις. Η επανεκκίνηση της τοπικής υπηρεσίας επαναφέρει τις αρχικές εγγραφές.
