import type { CropPrices } from "./prices";

/** Made-up prices, for trying the widget without a USDA key (PRICE_DEMO_DATA=1). */
export function demoPrices(today: string): CropPrices {
  const daysAgo = (n: number) => new Date(Date.parse(today) - n * 86_400_000).toISOString().slice(0, 10);
  return {
    configured: true,
    demo: true,
    today,
    failed: [],
    quotes: [
      { crop: "corn", sourceId: 2851, date: daysAgo(1), average: 4, low: 3.9, high: 4.1, change: 0.03 },
      { crop: "corn", sourceId: 3091, date: daysAgo(6), average: 4.5, low: 4.1, high: 4.9, change: -0.05 },
      { crop: "soybeans", sourceId: 2851, date: daysAgo(1), average: 11, low: 10.8, high: 11.2, change: -0.12 },
      { crop: "soybeans", sourceId: 3091, date: daysAgo(6), average: 11.25, low: 10.9, high: 11.5, change: 0.08 },
      { crop: "wheat", sourceId: 2851, date: daysAgo(1), average: 5.5, low: 5.4, high: 5.6, change: 0 },
      { crop: "wheat", sourceId: 3091, date: daysAgo(6), average: 5.75, low: 5.3, high: 6.2, change: null },
      { crop: "grass-hay", sourceId: 1716, date: daysAgo(1), average: 250, low: 210, high: 290, change: 5 },
      { crop: "alfalfa-hay", sourceId: 1716, date: daysAgo(1), average: 240, low: 200, high: 280, change: -10 },
    ],
  };
}
