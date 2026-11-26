import type { Store } from "@/types";
import { getMarketplaceForUrl } from "@/lib/utils/marketplaces";

/** Returns a normalised http(s) URL or null if invalid / unsafe. */
export function sanitizeUrl(input: string): string | null {
  try {
    const u = new URL(input.trim());
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export function detectStore(url: string): Store {
  const marketplace = getMarketplaceForUrl(url);
  if (marketplace) return marketplace.name;

  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "Other";
  }
  if (host.includes("amazon.")) return "Amazon";
  if (host.includes("flipkart.")) return "Flipkart";
  if (host.includes("croma.")) return "Croma";
  if (host.includes("reliancedigital.") || host.includes("jiomart.")) return "Reliance";
  const label = host.replace(/^www\./, "").split(".")[0]?.replace(/[-_]+/g, " ").trim();
  return label ? label.replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Other";
}
