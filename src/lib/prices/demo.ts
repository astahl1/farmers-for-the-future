import type { CommodityId, MarketPrices, Quote } from "./prices";

/** Made-up prices, for trying the widget without a USDA key (PRICE_DEMO_DATA=1). */
export function demoPrices(today: string): MarketPrices {
  const quote = (commodity: CommodityId, sourceId: number, daysOld: number, average: number, spread: number, change: number | null): Quote => ({
    commodity,
    sourceId,
    date: new Date(Date.parse(today) - daysOld * 86_400_000).toISOString().slice(0, 10),
    average,
    low: average - spread,
    high: average + spread,
    change,
  });
  return {
    configured: true,
    demo: true,
    today,
    failed: [],
    quotes: [
      quote("corn", 2851, 1, 4, 0.1, 0.03),
      quote("corn", 3091, 6, 4.5, 0.4, -0.05),
      quote("soybeans", 2851, 1, 11, 0.2, -0.12),
      quote("soybeans", 3091, 6, 11.25, 0.3, 0.08),
      quote("wheat", 2851, 1, 5.5, 0.1, 0),
      quote("wheat", 3091, 6, 5.75, 0.4, null),
      quote("grass-hay", 1716, 1, 250, 40, 5),
      quote("alfalfa-hay", 1716, 1, 240, 40, -10),
      quote("milk", 3351, 40, 20, 0, 0.5),
      quote("steers", 2011, 3, 190, 8, 2),
      quote("steers", 1919, 3, 195, 15, -1.5),
      quote("cull-cows", 2011, 3, 100, 10, 1),
      quote("cull-cows", 1919, 3, 105, 12, 0),
      quote("hogs", 3633, 7, 65, 5, -2),
      quote("lambs", 1913, 1, 350, 25, 10),
      quote("goats", 1913, 1, 300, 30, 12),
      quote("eggs", 2734, 1, 1.5, 0.05, -0.1),
      quote("urea", 3159, 11, 700, 60, 0),
      quote("liquid-nitrogen", 3159, 11, 500, 80, 5),
      quote("dap", 3159, 11, 900, 50, 0),
      quote("potash", 3159, 11, 500, 40, 0),
      quote("diesel", 3159, 11, 3.5, 0.3, -0.2),
    ],
  };
}
