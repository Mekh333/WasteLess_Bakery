# WasteLess Bakery

WasteLess Bakery helps a single bakery log daily production, sales and discarded units, review historical performance and save a production plan based on same-weekday sales.

## Quick start

Requirements are Node.js 20.19+ or 22.12+ (Node 22 LTS or newer recommended), npm, and a current browser. The first installation downloads dependencies. Use PowerShell, Terminal or a VS Code terminal in the project folder.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. The default demo starts with seven fictional products and 42 days of synthetic records. Demo edits persist in this browser. A separate downloadable demo HTML opens directly in Chrome or Edge. The source development server and the downloaded HTML use separate storage.

### Five-minute demonstration

1. Open **Dashboard** and change the period. Show produced, sold, leftover and discarded totals. Dashboard periods end yesterday so partial records from today do not change comparisons.
2. Open **Daily records → New record**. Choose a product and use today, 100 produced, 80 sold and 5 discarded. Select **Unsold** as the reason. The form shows 20 leftover units. Save the record.
3. Open **Reports**, select that product and set both dates to today. Expected results for this entry are 100 produced, 80 sold, 20% leftover and 5% discarded. Download the filtered report as CSV.
4. Open **Production planner**. Choose a date and a product with history. Change the safety margin, check the comparison dates, then edit and save the final quantity.
5. Add a new product and select it in the planner to show the manual fallback. Under **Products**, archive a product to remove it from future entry options while retaining its history. Enable **Show archived products** to restore it.

## Shared Firebase workspace

The app implements Firebase email/password registration, sign-in, password reset and sign-out. A signed-in account needs bakery membership before it can read records. Firebase Authentication stores the email and authenticates the account. Firestore membership uses the account UID and a role.

1. Create or choose a dedicated Firebase project. In Firebase Console, add a Web App, enable **Authentication → Sign-in method → Email/Password**, and create the default Firestore database.
2. Copy `.env.example` to `.env.local`. Leave `VITE_DATA_MODE=cloud` and fill in the four values from the web app's Firebase configuration. Keep service account credentials out of the frontend and repository.
3. Publish the supplied `firestore.rules` in **Firestore Database → Rules**, or authenticate the Firebase CLI and use `npx firebase deploy --only firestore:rules --project YOUR_PROJECT_ID`. Use the ID for the dedicated project and review the project name before deploying.
4. Restart the app. Register the initial manager. Copy their displayed account ID. In the Firestore console, create `bakeries/main/members/ACCOUNT_UID` with the string field `role` set to `manager`. The console administrator bootstraps manager access. If the console asks you to create the parent bakery document first, an empty document is sufficient.
5. Have each staff member register and provide their account ID. The manager opens **Team access → Add staff** and grants access. Staff can create and edit daily counts and view products, reports and saved plans. Managers can also manage products, delete records, save or delete plans and manage staff access.
6. To serve the built site, run `npm run build` with the desired environment settings and serve the contents of `dist/` over HTTPS. Confirm the host is configured in the Firebase console where required. Rebuild when changing the environment mode.

The repository contains configuration and access rules. A live Firebase project must be provisioned and verified by its owner. The locally tested emulators provide Auth and Firestore for evaluation before deployment.

## Architecture

| Location | Purpose |
| --- | --- |
| `src/App.jsx` | Workspace navigation, access gates, account screens and actions |
| `src/{Dashboard,Records,Products,Reports,Planner}.jsx` | Operational screens and workflow |
| `src/domain.js` | Date handling, validation, aggregation, recommendations and CSV generation |
| `src/firebase.js` | Auth operations, Firestore subscriptions and transactional writes |
| `src/demo.js` | Browser-local sample dataset and CRUD |
| `firestore.rules`, `firebase.json` | Membership rules, quantity checks and emulator ports |
| `tests/` | Unit, emulator rules and browser workflows |
| `docs/` | Verification notes and release information |

Firestore paths start at `bakeries/main`. `products/{id}` stores name, category, archive status and revision. `records/{date_productId}` stores date, product, produced, sold, discarded, reason, early sell-out flag, optional notes and revision. `plans/{date_productId}` stores date, product, buffer, suggested quantity, final quantity and calculation counts. `members/{uid}` stores the role. The app uses the Firebase client SDK and includes no custom HTTP API.

Dates follow Australia/Sydney. Leftover units = produced − sold. Discarded units are the part of the leftovers that actually went to waste. All leftover and discard rates use the total produced units as the denominator and display 0% when production is zero. Any fully sold, non-zero batch is a sell-out. Staff can mark early sell-outs explicitly.

The planner averages sales from up to eight earlier matching weekdays with non-zero production, adds the adjustable 0–100% buffer and rounds up. A single matching date yields a suggestion with a low-history notice. With no comparable history, enter a manual quantity. A sell-out is visible because recorded sales can understate demand. The final quantity is always confirmed by a manager. A saved plan does not create a production record.

## Tests and release

```sh
npm test
npx playwright install chromium
npm run test:browser
npm run test:firebase
npm run build
```

`npm run test:browser` runs the demo workflows by itself. `npm run test:firebase` first starts the Firebase emulators on localhost and then runs rules tests and all browser workflows, including the two-account Firebase workflow. It requires JDK 21 and may download the Firestore emulator on first run. Use a disposable local environment. See [verification notes](docs/verification.md) and [change log](CHANGELOG.md).

## Common issues

| Symptom | Resolution |
| --- | --- |
| Port 5173 is in use | Open the URL Vite prints, or use `npm run dev -- --port 5175`. |
| A duplicate entry is rejected | Look up the original date and product under **Daily records**, then edit the existing record. |
| Staff account is waiting for access | Verify that the UID shown on screen matches the Firestore membership document ID. |
| Firestore denies permission | Verify the deployed rules, matching project ID, correct membership role and relevant operation. |
| There is no recommendation | Log and verify eligible earlier records, or save a manual plan. |
| Cloud connection drops | Use a temporary local log, reconnect, then enter and verify the saved figures. The demo can run offline in the supplied HTML. |
| A record changed while editing | Close the dialog, reopen the latest version and reapply the edit. |
| A filtered export is empty | Broaden the date range or choose **All products**. Export reports regularly for reference. CSV is an extract and supports manual recovery. |

Shared mode is a semester prototype for one bakery with a small catalogue. Cloud setup and a real staff pilot are separate release steps. The system has no measured food-waste reduction result.

## Publish source for assessment

Create or select a GitHub repository for this project and publish the project folder using GitHub Desktop or Git. If it is private, give the assessor the access specified by the course. Verify the link opens the intended repository and add it to the assessment report. Publish source, rules, lockfile and documentation. The supplied ignore file excludes credentials, logs, dependencies and build/test output.
