import type { Confidence, DealAnalysis, DealStats, PricePoint, Verdict } from "@/types";
import { formatINR } from "@/lib/utils/format";

export const DISCLAIMER = "This is an estimate based on historical data, not a guarantee.";

const DAY_MS = 86_400_000;

export interface DealAnalysisInput {
  /** Best-price series, ascending by time. */
  series: PricePoint[];
  targetPrice: number;
  /** Number of raw price history records (drives confidence). */
  dataPoints?: number;
  /** Defaults to the last point of the series. */
  currentPrice?: number;
  now?: Date;
}

export function computeStats(input: DealAnalysisInput): DealStats | null {
  const { series } = input;
  if (series.length === 0 && input.currentPrice === undefined) return null;
  const now = (input.now ?? new Date()).getTime();
  const current = input.currentPrice ?? series[series.length - 1].price;

  const recent = series.filter((p) => now - new Date(p.checkedAt).getTime() <= 30 * DAY_MS);
  const pool = recent.length > 0 ? recent : series;
  const avg =
    pool.length > 0 ? pool.reduce((sum, p) => sum + p.price, 0) / pool.length : current;

  const prices = series.map((p) => p.price);
  const lowest = prices.length ? Math.min(...prices, current) : current;
  const highest = prices.length ? Math.max(...prices, current) : current;

  // previous *different* price, walking back from the latest point
  let previous = current;
  for (let i = series.length - 1; i >= 0; i--) {
    if (series[i].price !== current) {
      previous = series[i].price;
      break;
    }
  }

  return {
    currentPrice: current,
    average30d: Math.round(avg),
    lowest,
    highest,
    discountVsAvgPercent: avg > 0 ? round1(((avg - current) / avg) * 100) : 0,
    dropVsPreviousPercent: previous > 0 ? round1(((previous - current) / previous) * 100) : 0,
    dataPoints: input.dataPoints ?? series.length,
  };
}

export function decideVerdict(stats: DealStats, targetPrice: number): Verdict {
  const { currentPrice: cur, average30d: avg, lowest, discountVsAvgPercent } = stats;
  if (cur <= targetPrice || discountVsAvgPercent >= 10 || cur <= lowest * 1.02) return "Good Deal";
  if (cur > avg * 1.05) return "Overpriced";
  return "Wait";
}

export function decideConfidence(dataPoints: number): Confidence {
  if (dataPoints < 7) return "low";
  if (dataPoints <= 20) return "medium";
  return "high";
}

/**
 * Explanation text is isolated here so an LLM-backed implementation can replace it later
 * without touching the verdict logic.
 */
export function buildExplanation(
  verdict: Verdict,
  stats: DealStats,
  targetPrice: number,
): string {
  const cur = formatINR(stats.currentPrice);
  const avg = formatINR(stats.average30d);
  const lines: string[] = [];
  const pctVsAvg = Math.abs(stats.discountVsAvgPercent).toFixed(1);

  if (verdict === "Good Deal") {
    lines.push(
      stats.discountVsAvgPercent > 0
        ? `The current price ${cur} is ${pctVsAvg}% below the 30-day average of ${avg}.`
        : `The current price ${cur} is in line with the 30-day average of ${avg}.`,
    );
    if (stats.currentPrice <= targetPrice) {
      lines.push(`It is at or below your target of ${formatINR(targetPrice)}.`);
    }
    if (stats.currentPrice <= stats.lowest * 1.02) {
      lines.push(`This is within 2% of the lowest recorded price (${formatINR(stats.lowest)}).`);
    }
  } else if (verdict === "Overpriced") {
    lines.push(`The current price ${cur} is ${pctVsAvg}% above the 30-day average of ${avg}.`);
    lines.push(
      `The lowest recorded price is ${formatINR(stats.lowest)}, so waiting for a dip could save you ${formatINR(stats.currentPrice - stats.lowest)}.`,
    );
  } else {
    lines.push(`The current price ${cur} is close to the 30-day average of ${avg}.`);
    lines.push(
      `It is ${formatINR(stats.currentPrice - targetPrice)} above your target of ${formatINR(targetPrice)}; no strong signal to buy yet.`,
    );
  }
  if (stats.dropVsPreviousPercent !== 0) {
    lines.push(
      stats.dropVsPreviousPercent > 0
        ? `It dropped ${stats.dropVsPreviousPercent.toFixed(1)}% since the previous price.`
        : `It rose ${Math.abs(stats.dropVsPreviousPercent).toFixed(1)}% since the previous price.`,
    );
  }
  return lines.slice(0, 3).join(" ");
}

export function analyzeDeal(input: DealAnalysisInput): DealAnalysis | null {
  const stats = computeStats(input);
  if (!stats) return null;
  const verdict = decideVerdict(stats, input.targetPrice);
  return {
    verdict,
    explanation: buildExplanation(verdict, stats, input.targetPrice),
    confidence: decideConfidence(stats.dataPoints),
    stats,
    disclaimer: DISCLAIMER,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
