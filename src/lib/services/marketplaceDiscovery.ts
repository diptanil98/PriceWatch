import { ApiError } from "@/lib/api";
import { isIP } from "node:net";
import { MARKETPLACES, getMarketplaceForUrl } from "@/lib/utils/marketplaces";
import { sanitizeUrl } from "@/lib/utils/url";
import { Product, type IProduct } from "@/models/Product";
import { ProductSource, type IProductSource } from "@/models/ProductSource";

const SERP_API = "https://serpapi.com/search.json";
const MAX_DISCOVERED_STORES = 20;

interface ShoppingResult {
  product_id?: string;
  title?: string;
  immersive_product_page_token?: string;
  source?: string;
  link?: string;
  price?: string;
  extracted_price?: number;
  second_hand_condition?: string;
}

interface StoreOffer {
  name?: string;
  link?: string;
  title?: string;
  price?: string;
  extracted_price?: number;
  condition?: string;
}

interface OrganicResult {
  title?: string;
  link?: string;
  snippet?: string;
}

interface ProviderResponse {
  error?: string;
  search_information?: { product_results_state?: string };
  shopping_results?: ShoppingResult[];
  organic_results?: OrganicResult[];
  product_results?: {
    title?: string;
    brand?: unknown;
    product_details?: Record<string, unknown>;
    item_specifications?: Record<string, unknown>;
    stores?: StoreOffer[];
  };
}

export interface AmazonProductFingerprint {
  name: string | null;
  brand: string;
  model: string;
  variant: string;
  gtin: string;
  mpn: string;
}

interface DiscoveredListing {
  store: string;
  price: number | null;
  url: string;
}

type PricedOffer = DiscoveredListing & { price: number };

export interface DiscoveryResult {
  added: number;
  matchedProduct: string | null;
  stores: DiscoveredListing[];
}

function productSlug(url: string): string | null {
  try {
    const path = new URL(url).pathname;
    if (!/\/(?:dp|gp\/product)\/[A-Z0-9]{10}/i.test(path)) return null;
    const beforeAsin = path.split(/\/(?:dp|gp\/product)\//i)[0];
    const slug = beforeAsin.split("/").filter(Boolean).at(-1);
    if (!slug || /^[A-Z0-9]{8,}$/i.test(slug)) return null;
    const title = decodeURIComponent(slug).replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    return tokens(title).length >= 2 ? title : null;
  } catch {
    return null;
  }
}

function tokens(value: string): string[] {
  const ignored = new Set(["the", "and", "for", "with", "from", "new", "store", "online", "buy", "india"]);
  return [...new Set((value.toLowerCase().match(/[a-z0-9]+/g) ?? []).map((token) => token === "moto" ? "motorola" : token))].filter(
    (token) => token.length > 1 && !ignored.has(token),
  );
}

function titleMatchScore(query: string, title: string): number {
  const wanted = tokens(query);
  const actual = new Set(tokens(title));
  if (wanted.length === 0 || actual.size === 0) return 0;
  const overlap = wanted.filter((word) => actual.has(word)).length;
  return overlap / wanted.length;
}

/**
 * Similar titles are not enough when the product has a known model number.
 * Require the model's letter/number signature (for example, Go 3 -> go3) in
 * the retailer title so a nearby model such as Go 2 cannot become an offer.
 */
function hasRequiredModel(model: string | null | undefined, title: string): boolean {
  if (!model?.trim()) return true;
  const parts = model.toLowerCase().match(/[a-z]+|\d+/g) ?? [];
  const compactTitle = title.toLowerCase().replace(/[^a-z0-9]/g, "");
  const signatures = new Set<string>();

  for (let index = 0; index < parts.length; index++) {
    if (!/^\d+$/.test(parts[index])) continue;
    const previous = parts[index - 1];
    if (previous && /^[a-z]+$/.test(previous)) {
      // Retailer titles often prepend the brand to a model (JBL Go 3), so
      // accept the model word plus number as well as the full model string.
      for (let length = 2; length <= previous.length; length++) {
        signatures.add(`${previous.slice(-length)}${parts[index]}`);
      }
    } else {
      signatures.add(parts[index]);
    }
  }

  if (signatures.size === 0) return true;
  return [...signatures].some((signature) => compactTitle.includes(signature));
}

function compactProductQuery(title: string, sourceTitle: string | null): string {
  const words = tokens(title);
  const identifiers = words.filter((word) => /\d/.test(word) && word.length >= 3).slice(0, 5);
  const genericSourceWords = new Set(["octa", "core", "processor", "dimensity"]);
  const sourceSpecific = tokens(sourceTitle ?? "")
    .filter((word) => !words.includes(word) && !genericSourceWords.has(word))
    .slice(0, 2);
  return [...new Set([...words.slice(0, 5), ...identifiers, ...sourceSpecific])].slice(0, 10).join(" ");
}

function productTitleScore(productName: string, sourceTitle: string | null, title: string): number {
  const nameTokens = tokens(productName);
  const actualTokens = new Set(tokens(title));
  if (nameTokens.length >= 3) {
    const score = titleMatchScore(productName, title);
    const identifiers = nameTokens.filter((token) => /\d/.test(token) && token.length >= 3);
    const matchedIdentifiers = identifiers.filter((token) => actualTokens.has(token)).length;
    // Retailer titles may translate descriptive words or omit specs. Matching
    // the brand plus multiple model/variant identifiers is stronger evidence.
    const brandMatches = !nameTokens[0] || actualTokens.has(nameTokens[0]);
    return brandMatches && matchedIdentifiers >= 2 ? Math.max(score, 0.5) : score;
  }

  // Short names (often just a brand) need the source URL's model/variant
  // wording as a fallback. Don't divide by every SEO word in a long URL slug:
  // that made valid listings fail when retailers used different wording.
  const sourceTokens = tokens(sourceTitle ?? "");
  if (sourceTokens.length === 0) return titleMatchScore(productName, title);
  const overlap = sourceTokens.filter((token) => actualTokens.has(token));
  const brandMatches = nameTokens.length === 0 || nameTokens.some((token) => actualTokens.has(token));
  if (!brandMatches || overlap.length < Math.min(2, sourceTokens.length)) return 0;
  return Math.max(0.5, overlap.length / Math.max(sourceTokens.length, 1));
}

function parsePrice(offer: StoreOffer): number | null {
  const raw = offer.price?.trim() ?? "";
  if (/\$|€|£|\bUSD\b|\bEUR\b|\bGBP\b|\/mo\b|per month/i.test(raw)) return null;
  if (typeof offer.extracted_price === "number" && Number.isFinite(offer.extracted_price) && offer.extracted_price > 0) {
    return offer.extracted_price;
  }
  if (!raw) return null;
  const match = raw.match(/[\d,]+(?:\.\d+)?/);
  if (!match) return null;
  const value = Number(match[0].replaceAll(",", ""));
  return Number.isFinite(value) && value > 0 ? value : null;
}

function hostKey(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}

async function fetchProvider(
  params: Record<string, string>,
  allowEmptyProduct = false,
): Promise<ProviderResponse> {
  const apiKey = process.env.SERPAPI_API_KEY;
  if (!apiKey) {
    throw new ApiError(
      503,
      "Marketplace discovery is not configured yet. Add SERPAPI_API_KEY to the server environment.",
      "discovery_not_configured",
    );
  }

  const url = new URL(SERP_API);
  url.searchParams.set("api_key", apiKey);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);

  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(20_000), cache: "no-store" });
  } catch {
    throw new ApiError(502, "Marketplace search timed out. Please try again.", "discovery_timeout");
  }
  if (!response.ok) {
    throw new ApiError(502, "Marketplace search provider returned an error.", "discovery_provider_error");
  }

  const body = (await response.json()) as ProviderResponse;
  if (body.error) {
    // Google Shopping can return a valid product_id whose product page has no
    // details. Treat that as a miss so discovery can try another catalog item.
    if (
      allowEmptyProduct &&
      params.engine === "google_product" &&
      /hasn't returned any results|fully empty/i.test(body.error)
    ) {
      return body;
    }
    throw new ApiError(502, "Marketplace search provider could not complete this search.", "discovery_provider_error");
  }
  return body;
}

async function amazonProductResult(url: string): Promise<NonNullable<ProviderResponse["product_results"]> | null> {
  try {
    const parsed = new URL(url);
    if (!/(^|\.)amazon\.(in|com)$/i.test(parsed.hostname)) return null;
    const asin = parsed.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:\/|$)/i)?.[1];
    if (!asin) return null;
    const response = await fetchProvider({
      engine: "amazon_product",
      asin,
      amazon_domain: parsed.hostname.endsWith("amazon.in") ? "amazon.in" : "amazon.com",
      language: parsed.hostname.endsWith("amazon.in") ? "en_IN" : "en_US",
    });
    return response.product_results ?? null;
  } catch {
    // Product discovery can still fall back to the saved product name and URL.
    return null;
  }
}

async function amazonProductTitle(url: string): Promise<string | null> {
  return (await amazonProductResult(url))?.title?.trim() || null;
}

function metadataText(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).replace(/^\s*(brand|model|mpn|gtin|ean|upc)\s*:\s*/i, "").trim();
  return text && !/^(unknown|n\/a|not applicable)$/i.test(text) ? text : null;
}

function brandFromAmazonTitle(title: string | null | undefined): string {
  if (!title) return "";
  const first = title.trim().split(/[\s,|:()[\]–—-]+/).find(Boolean) ?? "";
  return /^(visit|the|buy|new|amazon|product)$/i.test(first) ? "" : first;
}

function cleanAmazonBrand(value: unknown, title: string | null | undefined): string {
  const brand = metadataText(value);
  // SerpApi can expose Amazon's “Visit the <brand> Store” link as the brand.
  // That is UI copy, not a manufacturer name; derive the lead brand from title.
  if (!brand || /^(?:visit\s+)?(?:the\s+)?\S+\s+store$/i.test(brand)) return brandFromAmazonTitle(title);
  return brand;
}

function modelFromAmazonTitle(title: string | null | undefined, brand: string): string {
  if (!title) return "";
  const firstSegment = title.split(/[,|]/, 1)[0]?.trim() ?? "";
  const withoutBrand = brand && firstSegment.toLowerCase().startsWith(brand.toLowerCase())
    ? firstSegment.slice(brand.length).trim()
    : firstSegment;
  // Keep only the first two title tokens to avoid filling this field with
  // marketing specs such as Bluetooth, battery capacity, or feature lists.
  return withoutBrand.split(/\s+/).filter(Boolean).slice(0, 2).join(" ");
}

function variantFromAmazonTitle(title: string | null | undefined): string {
  if (!title) return "";
  // Amazon titles commonly put the selected color/size in the final brackets,
  // for example “... Headphone with Mic (White Sabre)”.
  const match = title.match(/\(([^()]{2,80})\)\s*$/);
  return match?.[1]?.trim() ?? "";
}

function findDetail(details: Record<string, unknown> | undefined, aliases: string[]): string {
  if (!details) return "";
  const wanted = new Set(aliases.map((key) => key.toLowerCase().replace(/[^a-z0-9]/g, "")));
  for (const [key, value] of Object.entries(details)) {
    if (wanted.has(key.toLowerCase().replace(/[^a-z0-9]/g, ""))) {
      const text = metadataText(value);
      if (text) return text;
    }
  }
  return "";
}

/** Resolve Amazon title and cross-store identity fields from the product page data. */
export async function resolveAmazonProductFingerprint(url: string): Promise<AmazonProductFingerprint> {
  const parsed = new URL(url);
  if (!/(^|\.)amazon\.in$/i.test(parsed.hostname)) {
    return { name: null, brand: "", model: "", variant: "", gtin: "", mpn: "" };
  }

  const result = await amazonProductResult(url);
  const details = result?.product_details;
  const specifications = result?.item_specifications;
  const title = result?.title?.trim() || productSlug(url);
  const detailBrand = findDetail(details, ["brand", "brand_name"]);
  const brand = cleanAmazonBrand(result?.brand ?? detailBrand, title) || brandFromAmazonTitle(title);
  const model =
    findDetail(details, ["item_model_number", "model_number", "model", "model_name"]) ||
    findDetail(specifications, ["item_model_number", "model_number", "model", "model_name"]) ||
    modelFromAmazonTitle(title, brand);
  const variant =
    findDetail(details, ["color", "size", "style_name", "style"]) ||
    findDetail(specifications, ["color", "size", "style_name", "style"]) ||
    variantFromAmazonTitle(title);
  const gtin =
    findDetail(details, ["gtin", "gtin12", "gtin13", "gtin14", "ean", "upc", "barcode"]) ||
    findDetail(specifications, ["gtin", "gtin12", "gtin13", "gtin14", "ean", "upc", "barcode"]);
  const mpn =
    findDetail(details, ["mpn", "manufacturer_part_number", "manufacturer_part_no"]) ||
    findDetail(specifications, ["mpn", "manufacturer_part_number", "manufacturer_part_no"]);

  return {
    name: title,
    brand,
    model,
    variant,
    gtin,
    mpn,
  };
}

function extractOffers(stores: StoreOffer[]): PricedOffer[] {
  const byHost = new Map<string, PricedOffer>();
  for (const offer of stores) {
    // SerpApi's `condition` field can also contain availability text such as
    // "Contact for online availability". Reject only explicitly used items;
    // treating every non-"new" value as used drops valid retailer offers.
    if (offer.condition && /\b(used|pre-owned|refurbished|renewed|open[ -]box|second[ -]hand)\b/i.test(offer.condition)) {
      continue;
    }
    const safeUrl = offer.link ? sanitizeUrl(offer.link) : null;
    const price = parsePrice(offer);
    const marketplace = safeUrl ? getMarketplaceForUrl(safeUrl) : null;
    const host = safeUrl ? hostKey(safeUrl) : null;
    const parsedUrl = safeUrl ? new URL(safeUrl) : null;
    if (
      !safeUrl ||
      !host ||
      !marketplace ||
      !parsedUrl ||
      parsedUrl.protocol !== "https:" ||
      isIP(parsedUrl.hostname) ||
      parsedUrl.hostname === "localhost" ||
      parsedUrl.hostname.endsWith(".local") ||
      host === "google.com" ||
      host.endsWith(".google.com") ||
      host === "serpapi.com" ||
      host.endsWith(".serpapi.com") ||
      !price
    ) continue;
    const candidate = { store: marketplace.name, price, url: safeUrl };
    const prior = byHost.get(host);
    if (!prior || candidate.price < prior.price) byHost.set(host, candidate);
  }
  return [...byHost.values()].slice(0, MAX_DISCOVERED_STORES);
}

function extractOrganicListings(
  results: OrganicResult[],
  productName: string,
  sourceTitle: string | null,
  requiredModel: string | null,
): DiscoveredListing[] {
  const byHost = new Map<string, DiscoveredListing>();
  const threshold = tokens(productName).length >= 3 ? 0.45 : 0.5;
  for (const result of results) {
    const resultText = `${result.title ?? ""} ${result.snippet ?? ""}`;
    if (
      !result.title ||
      !hasRequiredModel(requiredModel, resultText) ||
      productTitleScore(productName, sourceTitle, resultText) < threshold
    ) continue;
    const safeUrl = result.link ? sanitizeUrl(result.link) : null;
    const marketplace = safeUrl ? getMarketplaceForUrl(safeUrl) : null;
    const host = safeUrl ? hostKey(safeUrl) : null;
    if (!safeUrl || !marketplace || !host || new URL(safeUrl).protocol !== "https:") continue;
    if (!byHost.has(host)) byHost.set(host, { store: marketplace.name, price: null, url: safeUrl });
  }
  return [...byHost.values()].slice(0, MAX_DISCOVERED_STORES);
}

function chunks<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) result.push(values.slice(index, index + size));
  return result;
}

export async function discoverMarketplaceSources(product: IProduct): Promise<DiscoveryResult> {
  const originalSource = await ProductSource.findOne({ productId: product._id }).lean<IProductSource>();
  // A short saved name and an Amazon slug can omit the model number. When
  // possible, resolve the canonical Amazon title from its ASIN first.
  const sourceTitle = originalSource ? productSlug(originalSource.url) : null;
  const canonicalTitle = originalSource && tokens(product.name).length < 3
    ? await amazonProductTitle(originalSource.url)
    : null;
  const searchTitle = canonicalTitle || product.name;
  const requiredModel = product.model?.trim() || null;
  const explicitIdentity = [product.brand, product.model, product.variant].filter(Boolean).join(" ");
  // Keep matching anchored to the short identity when the user has one; a long
  // marketing title otherwise penalizes valid retailer titles that omit specs.
  const matchTitle = tokens(explicitIdentity).length >= 2
    ? explicitIdentity
    : [explicitIdentity, searchTitle].filter(Boolean).join(" ");
  const searchIdentity = [product.brand, product.model, product.variant, product.gtin, product.mpn, searchTitle]
    .filter(Boolean)
    .join(" ");
  const nameIsSpecific = tokens(matchTitle).length >= 3;
  const query = compactProductQuery(searchIdentity, sourceTitle);
  const search = await fetchProvider({ engine: "google_shopping", q: query, gl: "in", hl: "en" });
  // Search regular Google results with a short model/variant query, then keep
  // only direct product pages on supported marketplace domains.
  let webSearch: ProviderResponse = {};
  try {
    webSearch = await fetchProvider({ engine: "google", q: query, gl: "in", hl: "en" });
  } catch {
    // Shopping and Google Product results can still provide usable links.
  }
  const organicListings = extractOrganicListings(webSearch.organic_results ?? [], matchTitle, sourceTitle, requiredModel);
  const organicMatchedTitle = webSearch.organic_results?.find((item) =>
    item.title && hasRequiredModel(requiredModel, `${item.title} ${item.snippet ?? ""}`) &&
    productTitleScore(matchTitle, sourceTitle, `${item.title} ${item.snippet ?? ""}`) >=
      (nameIsSpecific ? 0.45 : 0.5),
  )?.title ?? null;
  const ranked = (search.shopping_results ?? [])
    .filter((item): item is ShoppingResult & { product_id: string; title: string } =>
      Boolean(item.product_id && item.title && hasRequiredModel(requiredModel, item.title)),
    )
    .map((item) => ({ ...item, score: productTitleScore(matchTitle, sourceTitle, item.title) }))
    .sort((a, b) => b.score - a.score);
  const candidates = ranked.filter((item) => item.score >= (nameIsSpecific ? 0.45 : 0.5)).slice(0, 3);

  // Google Shopping results themselves often include a priced, direct
  // retailer offer. Use them as well as the Google Product details endpoint;
  // that endpoint may omit stores even when Shopping has valid offers.
  const directOffers = extractOffers(
    (search.shopping_results ?? [])
      .filter((item) => item.title && hasRequiredModel(requiredModel, item.title) &&
        productTitleScore(matchTitle, sourceTitle, item.title) >= (nameIsSpecific ? 0.45 : 0.5))
      .map((item) => ({
        name: item.source,
        title: item.title,
        link: item.link,
        price: item.price,
        extracted_price: item.extracted_price,
        condition: item.second_hand_condition,
      })),
  );

  // Generic Google/Shopping searches often surface only the source retailer.
  // Search still-missing marketplace domains in short groups: putting a full
  // product title and all 17 domains in one query can make Google return zero.
  const alreadyFoundMarketplaceIds = new Set(
    [...organicListings, ...directOffers].flatMap((listing) => {
      const marketplace = getMarketplaceForUrl(listing.url);
      return marketplace ? [marketplace.id] : [];
    }),
  );
  const primaryMarketplaceId = originalSource ? getMarketplaceForUrl(originalSource.url)?.id : null;
  const targetedDomains = MARKETPLACES
    .filter((marketplace) =>
      marketplace.id !== primaryMarketplaceId && !alreadyFoundMarketplaceIds.has(marketplace.id),
    )
    .flatMap((marketplace) => marketplace.domains);
  const targetedResponses = await Promise.all(
    chunks(targetedDomains, 4).map(async (domains) => {
      try {
        const siteQuery = domains.map((domain) => `site:${domain}`).join(" OR ");
        return await fetchProvider({
          engine: "google",
          q: `${query} (${siteQuery})`,
          gl: "in",
          hl: "en",
        });
      } catch {
        // One failed marketplace search should not discard other results.
        return {} as ProviderResponse;
      }
    }),
  );
  const targetedOrganicListings = targetedResponses.flatMap((response) =>
    extractOrganicListings(response.organic_results ?? [], matchTitle, sourceTitle, requiredModel),
  );
  const allOrganicListings = [...organicListings, ...targetedOrganicListings];

  const detailOffersByHost = new Map<string, PricedOffer>();
  let matchedTitle: string | null = null;
  for (const candidate of allOrganicListings.length >= 2 ? [] : candidates) {
    const byProductId = await fetchProvider(
      {
        engine: "google_product",
        product_id: candidate.product_id,
        gl: "in",
        hl: "en",
        offer_view: "true",
      },
      true,
    );
    const productOffers = extractOffers(byProductId.product_results?.stores ?? []);
    if (productOffers.length > 0 && !matchedTitle) {
      matchedTitle = byProductId.product_results?.title ?? candidate.title;
    }
    for (const offer of productOffers) {
      const host = hostKey(offer.url);
      if (host && (!detailOffersByHost.has(host) || offer.price < detailOffersByHost.get(host)!.price)) {
        detailOffersByHost.set(host, offer);
      }
    }
    // One product detail page usually contains all stores Google knows. If it
    // only contains one approved store, check the next matching catalog item
    // so a second retailer listing is not hidden by the first result.
    if (detailOffersByHost.size >= 2) break;

    // If the catalog page had no usable approved offers, try its exact offer
    // token, then continue to the next matching catalog candidate.
    if (productOffers.length === 0 && candidate.immersive_product_page_token) {
      const byToken = await fetchProvider(
        {
          engine: "google_product",
          page_token: candidate.immersive_product_page_token,
          gl: "in",
          hl: "en",
        },
        true,
      );
      const tokenOffers = extractOffers(byToken.product_results?.stores ?? []);
      if (tokenOffers.length > 0 && !matchedTitle) {
        matchedTitle = byToken.product_results?.title ?? candidate.title;
      }
      for (const offer of tokenOffers) {
        const host = hostKey(offer.url);
        if (host && (!detailOffersByHost.has(host) || offer.price < detailOffersByHost.get(host)!.price)) {
          detailOffersByHost.set(host, offer);
        }
      }
      if (detailOffersByHost.size >= 2) break;
    }
  }
  const detailOffers = [...detailOffersByHost.values()];
  const offersByHost = new Map<string, DiscoveredListing>();
  for (const offer of [...allOrganicListings, ...directOffers, ...detailOffers]) {
    const host = hostKey(offer.url);
    const prior = host ? offersByHost.get(host) : null;
    if (host && (!prior || (offer.price !== null && (prior.price === null || offer.price < prior.price)))) {
      offersByHost.set(host, offer);
    }
  }
  const offers = [...offersByHost.values()];
  if (!offers.length) return { added: 0, matchedProduct: matchedTitle, stores: [] };
  const existingSources = await ProductSource.find({ productId: product._id }).lean<IProductSource[]>();
  const existingByHost = new Map<string, IProductSource>();
  for (const source of existingSources) {
    const host = hostKey(source.url);
    if (host) existingByHost.set(host, source);
  }
  const newOffers = offers.filter((offer) => !existingByHost.has(hostKey(offer.url) ?? ""));

  const created = newOffers.length
    ? await ProductSource.insertMany(
        newOffers.map((offer) => ({
          productId: product._id,
          store: offer.store,
          url: offer.url,
        })),
      )
    : [];

  // Google Shopping prices can be stale or differ from the exact linked
  // variant. Treat discovery as link-finding only and let WF1 verify the
  // merchant page before writing current prices or price history.
  await Product.updateOne({ _id: product._id }, { $set: { nextCheckAt: new Date() } });

  return {
    added: created.length,
    matchedProduct: matchedTitle ?? organicMatchedTitle,
    // Discovery quotes are not written as current prices; WF1 verifies each
    // direct merchant URL before the comparison table displays a price.
    stores: offers.map((offer) => ({ ...offer, price: null })),
  };
}
