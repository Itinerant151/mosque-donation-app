# SadaqahHub

A mosque membership and donation app for Android. Donors choose a mosque and give; mosques manage campaigns, members, events and reports.

## Roles
- **Donor:** gives to campaigns, gets receipts, requests to give Zakat, joins a mosque and sets reminders.
- **Mosque admin (Imam) and committee member:** separate logins with equal rights on Zakat approvals and offline donations. Only the representative manages the bank account.
- **General admin:** approves mosques and confirms bank accounts on the web page `/admin.html`.

## Features
- Campaigns with updates, search, and early closing
- Online donations through Paystack split payments (test mode), anonymous giving, offline donation records
- Receipts (email and image) and monthly financial reports
- Zakat calculator and approval requests
- Members, departments, events and services
- Messaging between donors and mosques
- Jumu'ah, Eid and giving reminders
- Sign up, login, forgot password, profile, light and dark mode

## Stack
| Part | Technology |
|---|---|
| App | React Native with Expo (JavaScript) |
| Backend | Spring Boot (Java), Spring Security |
| Database | PostgreSQL (Neon when hosted) |
| Payments / email | Paystack / Brevo |
| Delivery | GitHub Actions, Docker, Kubernetes, Render, EAS |

## Run locally
Create a PostgreSQL database called `mosque_donation`, then set the variables below.

| Variable | Purpose |
|---|---|
| `DB_PASSWORD` | Database password (required) |
| `PAYSTACK_SECRET_KEY` | Paystack test key |
| `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` | Email sending |
| `EMAIL_MODE` | `log` (default) or `brevo` |

```
cd backend
mvnw spring-boot:run

cd frontend
npm install
npx expo start
```

The backend listens on port 8081. Set the server address in `frontend/config.js`.

## Tests and CI/CD
Run backend tests with `mvnw verify` in `backend/`. On pushes and pull requests to `main` and `develop`, GitHub Actions tests the backend, bundles the app, builds the Docker image and validates the Kubernetes files. The hosted backend runs on Render from the `develop` branch.

## Kubernetes (Docker Desktop)
`k8s/postgres.yaml` holds Postgres and its storage; `k8s/backend.yaml` holds the backend, its Service and health probes. Secrets are never committed. On a new cluster:

```
kubectl create secret generic sadaqahhub-secrets --from-literal=DB_PASSWORD=... --from-literal=PAYSTACK_SECRET_KEY=...
kubectl apply -f k8s/
```

Add the Brevo values to the same secret to send email. On Windows, `deploy.bat` rebuilds the image, restarts the backend and opens a tunnel on port 8081. Health check: `/actuator/health/readiness`.

## Build the APK
```
cd frontend
eas build -p android --profile preview
```