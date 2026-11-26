# PriceWatch

PriceWatch tracks product prices across Amazon India, Flipkart, Croma, Reliance Digital and other supported listings. The public landing page lives at `/`; sign in and account creation are available at `/login` and `/signup`.

## Setup

```bash
npm install
```

Copy the required environment variables into `.env` for your local setup. The app uses MongoDB; see `src/lib/db.ts` and the API route configuration for the variables required by your environment.

## Run locally

```bash
npm run dev
```

Open `http://localhost:3000`.

## Production build

```bash
npm run build
npm run start
```

The build script uses the Next.js default bundler. If Turbopack fails in your local environment, `npx next build --webpack` runs the production build with Webpack.
