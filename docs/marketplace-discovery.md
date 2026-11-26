# Automatic marketplace discovery

PriceWatch can use SerpApi's Google Shopping and Google Product results to find matching store offers for a tracked product. The app only searches when a product is created or when the user clicks **Find stores**.

## Configure the provider

1. Create a SerpApi account and obtain an API key.
2. Add `SERPAPI_API_KEY=your_key` to the local server's `.env.local` file. Keep the key server-side; do not prefix it with `NEXT_PUBLIC_`.
3. Restart the Next.js development server.

If the key is missing, product tracking still works, but discovery returns a setup error.

## Matching and persistence

For Amazon URLs, discovery uses the product slug before `/dp/<ASIN>` as the search phrase; for other URLs it uses the saved product name. It selects the closest Google Shopping product result, then imports its store offers and prices. Existing stores are de-duplicated by hostname. The authenticated endpoint is `POST /api/products/:id/discover`; it only allows the signed-in owner to search their product.

Provider matches can be imperfect, especially when size, color, storage, or other variants differ. Review the retailer and listing before purchase. Manual store links remain available in the comparison table.

The imported price is an initial snapshot. The existing n8n checker still needs a retailer-aware extraction rule for each new store before it can keep those prices refreshed on its schedule.
