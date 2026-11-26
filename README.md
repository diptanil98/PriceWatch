# PriceWatch

PriceWatch tracks product prices across supported Indian marketplaces. The public landing page lives at `/`; sign in and account creation are available at `/login` and `/signup`.

## Run with Docker Compose

Requirements: Docker Desktop (or Docker Engine) with the Compose plugin.

1. Copy `.env.docker.example` to `.env.docker`.
2. Set strong, different values for `JWT_SECRET` and `INTERNAL_API_KEY`. You can generate a random value with:

   ```bash
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Start the app and MongoDB:

   ```bash
   docker compose --env-file .env.docker up --build -d
   ```

4. Open [http://localhost:3000](http://localhost:3000). To use another local port, change `APP_PORT` in `.env.docker`.

The app waits for MongoDB to become healthy. MongoDB data is stored in the named `pricewatch-mongodb` volume and survives container restarts. Check service status with `docker compose ps`, and logs with `docker compose logs -f app`.

Stop the containers while preserving database data:

```bash
docker compose --env-file .env.docker down
```

## Environment variables

`.env.docker.example` lists the app settings used by Compose. `SERPAPI_API_KEY` is optional unless you want automatic marketplace discovery. Keep `.env.docker` private; it is excluded from Git and the Docker build context.

For a hosted production deployment, set the same secrets in the hosting provider’s environment configuration and use a managed MongoDB connection string with authentication and network restrictions. The included Compose MongoDB service is intended for local containerized development, not an internet-exposed database.

## Product-only price checks through n8n

The product page has a **Check prices now** button. It sends only that product's ID to n8n; the workflow fetches that product's store links and reuses the normal price extraction/update steps. The scheduled trigger still checks all products that are due.

To enable the button:

1. Import `WF1_Price_Checker_17_Store_Routed.json` into n8n (or update the existing 17-store workflow with it).
2. In the **On-demand Product Check** Webhook node, create/select an HTTP Header Auth credential with header name `x-pricewatch-webhook-secret` and the same value as `N8N_PRICE_CHECK_WEBHOOK_SECRET` in `.env.docker`.
3. Ensure the workflow's internal API requests use the same `INTERNAL_API_KEY` configured in the app. Update their base URL for your setup: `http://host.docker.internal:3000` for Docker Desktop on the same machine, or the deployed HTTPS app URL in production.
4. Publish/activate the workflow and set `N8N_PRICE_CHECK_WEBHOOK_URL` to its **Production URL** in `.env.docker`, then recreate the app container:

   ```bash
   docker compose --env-file .env.docker up -d --force-recreate app
   ```

If n8n is in another container on the same Compose network, its app URL is `http://app:3000`. In production, keep both API secrets in server/n8n credentials, never in browser code or a committed workflow export.

## Run without Docker

Install Node.js 22 and run:

```bash
npm install
npm run dev
```

Configure `MONGODB_URI` and `JWT_SECRET` in `.env` before starting. The app is available at [http://localhost:3000](http://localhost:3000).

## Production build without Docker

```bash
npm run build
npm run start
```

Next.js is configured to produce a standalone server for the Docker image.
