export type MarketplaceType = "retail" | "wholesale";

export interface MarketplaceDefinition {
  id: string;
  name: string;
  domains: readonly string[];
  type: MarketplaceType;
}

/** Domains accepted by product URLs, manual sources, and marketplace discovery. */
export const MARKETPLACES: readonly MarketplaceDefinition[] = [
  { id: "amazon-india", name: "Amazon India", domains: ["amazon.in"], type: "retail" },
  { id: "flipkart", name: "Flipkart", domains: ["flipkart.com"], type: "retail" },
  { id: "meesho", name: "Meesho", domains: ["meesho.com"], type: "retail" },
  { id: "jiomart", name: "JioMart", domains: ["jiomart.com"], type: "retail" },
  { id: "snapdeal", name: "Snapdeal", domains: ["snapdeal.com"], type: "retail" },
  { id: "shopsy", name: "Shopsy", domains: ["shopsy.in"], type: "retail" },
  { id: "tata-cliq", name: "Tata CLiQ", domains: ["tatacliq.com"], type: "retail" },
  { id: "shopclues", name: "ShopClues", domains: ["shopclues.com"], type: "retail" },
  { id: "paytm-mall", name: "Paytm Mall", domains: ["paytmmall.com"], type: "retail" },
  { id: "bigbasket", name: "BigBasket", domains: ["bigbasket.com"], type: "retail" },
  { id: "ebay-india", name: "eBay India", domains: ["ebay.in", "ebay.com"], type: "retail" },
  { id: "udaan", name: "Udaan", domains: ["udaan.com"], type: "wholesale" },
  { id: "indiamart", name: "IndiaMART", domains: ["indiamart.com"], type: "wholesale" },
  { id: "moglix", name: "Moglix", domains: ["moglix.com"], type: "wholesale" },
  { id: "industrybuying", name: "IndustryBuying", domains: ["industrybuying.com"], type: "wholesale" },
  { id: "metro-wholesale", name: "METRO Wholesale", domains: ["metro.co.in"], type: "wholesale" },
  { id: "reliance-digital", name: "Reliance Digital", domains: ["reliancedigital.in"], type: "retail" },
];

/** Matches the exact registered domain or one of its subdomains. */
export function getMarketplaceForUrl(input: string): MarketplaceDefinition | null {
  try {
    const url = new URL(input);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    return (
      MARKETPLACES.find((marketplace) =>
        marketplace.domains.some((domain) => host === domain || host.endsWith(`.${domain}`)),
      ) ?? null
    );
  } catch {
    return null;
  }
}
