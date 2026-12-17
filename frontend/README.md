# ProExpense frontend

Angular web app for ProExpense, built from the Claude Design prototype. One responsive app: desktop layouts with a sidebar, phone layouts with a floating tab bar.

## Running

```bash
npm install
npm start          # http://localhost:4200
npm run build      # dist/proexpense/browser
```

The backend doesn't enable CORS, so the app always calls `/api` on its own origin:

- **Development:** `proxy.conf.json` forwards `/api` to `https://proexpense-backend.onrender.com`. Point it to `http://localhost:8090` to use a local backend.
- **Vercel:** `vercel.json` rewrites `/api/*` to the same backend and sends every other path to `index.html`.

If the Render backend was asleep, the first request can take a few seconds.

## What is wired to the backend

| Area | Endpoints used |
|---|---|
| Sign in, create account, sign out, token refresh | `/auth/signin`, `/auth/signup`, `/auth/logout`, `/auth/refresh` |
| Accounts | list by user, create, add member by email, active members, deactivate member |
| Cards | list, create, edit (name, accepts, limit, active) |
| Categories | list, create, edit (name, active) |
| Expenses | list, get, create (with monthly installments on credit), edit, delete |

The token subject is the email, so the signed in user is found in `/users` by email. `/expenses` returns every expense, so the app keeps only the ones of the account in use.

## Not ready yet

Anything the backend doesn't support opens the "feature that isn't ready yet" popup: income, invoices and payments, statement and balance, reports and budgets, AI insights, export, repeat expenses, closing and due days, member roles, rename, delete or leave an account, profile, photo, password, notifications, delete user and password reset.

## Structure

```
src/app/
  core/       API client, session, auth interceptor, account data, formatting
  shared/     icon, logo, tile, toast, not-ready popup
  layout/     shell: sidebar, account switcher, phone tab bar
  pages/      auth, dashboard, transactions (list and form), cards, categories, accounts, settings, more
```
