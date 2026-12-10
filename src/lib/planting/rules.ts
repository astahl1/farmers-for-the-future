/**
 * Planting rules for the New York pilot. Starting points taken from Cornell's
 * Certified Crop Adviser study guide (corn ~50°F, soybeans 50-55°F, spring
 * grains limited by field conditions rather than temperature) and typical NY
 * planting windows. Tune these with a local agronomist before launch.
 */

export interface DailyWeather {
  /** Local date, YYYY-MM-DD. */
  date: string;
  /** Average soil temperature at about 2 inches (6 cm), °F. */
  soilF: number | null;
  airMinF: number | null;
  airMaxF: number | null;
  /** Rain and melted snow, inches. */
  rainIn: number | null;
  /** Highest hourly chance of rain that day, percent. */
  rainChance: number | null;
}

export interface CropRule {
  crop: string;
  /** Minimum average soil temperature at seed depth, °F. 0 means temperature isn't the limit. */
  minSoilF: number;
  /** Usual planting window, as MM-DD. */
  windowStart: string;
  windowEnd: string;
  note: string;
}

export const CROP_RULES: CropRule[] = [
  { crop: "Corn", minSoilF: 50, windowStart: "04-20", windowEnd: "06-10", note: "Corn wants 50°F soil and no cold rain in the first 2 days after planting." },
  { crop: "Corn silage", minSoilF: 50, windowStart: "04-20", windowEnd: "06-10", note: "Same as grain corn: 50°F soil and no cold rain right after planting." },
  { crop: "Soybeans", minSoilF: 54, windowStart: "05-01", windowEnd: "06-20", note: "Soybeans want soil in the mid 50s and are hurt by cold water in the first day or two." },
  { crop: "Oats", minSoilF: 40, windowStart: "04-01", windowEnd: "05-15", note: "Plant oats as early as the field can be worked; cold isn't the problem, wet soil is." },
  { crop: "Barley", minSoilF: 40, windowStart: "04-01", windowEnd: "05-15", note: "Spring barley goes in as soon as the field can be worked." },
  { crop: "Wheat", minSoilF: 0, windowStart: "09-20", windowEnd: "10-20", note: "Winter wheat: plant after the Hessian fly-free date, into soil that isn't wet." },
  { crop: "Alfalfa", minSoilF: 45, windowStart: "04-10", windowEnd: "05-31", note: "Spring-seeded alfalfa wants warming soil and a firm, not wet, seedbed." },
  { crop: "Hay", minSoilF: 45, windowStart: "04-10", windowEnd: "05-31", note: "Spring-seeded grass and clover want warming soil and a firm seedbed." },
];

export const ruleFor = (crop: string) => CROP_RULES.find((r) => r.crop === crop) ?? null;

export type PlantingStatus = "plant" | "soon" | "wait" | "season";

export interface Recommendation {
  status: PlantingStatus;
  headline: string;
  reason: string;
  /** The date a "soon" field should be ready. */
  readyOn?: string;
}

/** Rain that makes a field too wet to plant, inches over two days. */
export const WET_INCHES = 0.75;
/** A soil reading this far under the minimum, or an air frost, is a cold snap. */
const COLD_MARGIN_F = 5;
const FROST_F = 28;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const parse = (d: string) => new Date(`${d}T12:00:00Z`);
export const shortDate = (d: string) => `${MONTHS[parse(d).getUTCMonth()]} ${parse(d).getUTCDate()}`;
export const dayName = (d: string) => `${WEEKDAYS[parse(d).getUTCDay()]}, ${shortDate(d)}`;
const mmdd = (d: string) => d.slice(5);
const sum = (xs: (number | null)[]) => xs.reduce<number>((a, x) => a + (x ?? 0), 0);
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * What to do today for one crop, given daily weather and the index of today in
 * `days` (earlier entries are observed, later ones are forecast).
 */
export function recommend(rule: CropRule, days: DailyWeather[], today: number): Recommendation {
  const now = days[today];
  if (!now) return { status: "wait", headline: "No weather data", reason: "The forecast couldn't be loaded for this field." };
  const md = mmdd(now.date);
  const window = `${shortDate(`2000-${rule.windowStart}`)} to ${shortDate(`2000-${rule.windowEnd}`)}`;

  if (md < rule.windowStart || md > rule.windowEnd) {
    // Up to 6 weeks after the window it's "late"; after that, wait for next season.
    const sinceEnd = (parse(now.date).getTime() - parse(`${now.date.slice(0, 4)}-${rule.windowEnd}`).getTime()) / 86_400_000;
    const before = md < rule.windowStart || sinceEnd > 42;
    return {
      status: "season",
      headline: before ? "Not planting season yet" : "Past the usual planting window",
      reason: before
        ? `${rule.crop} usually goes in from ${window} in New York.`
        : `${rule.crop} usually goes in from ${window}. Planting later than that tends to cost yield.`,
    };
  }

  const recentRain = sum(days.slice(Math.max(0, today - 2), today).map((d) => d.rainIn));
  if (recentRain >= WET_INCHES) {
    return { status: "wait", headline: "Too wet", reason: `${round1(recentRain)} in of rain fell in the last 2 days. Let the field dry before planting.` };
  }
  const comingRain = sum(days.slice(today, today + 2).map((d) => d.rainIn));
  if (comingRain >= WET_INCHES) {
    return { status: "wait", headline: "Heavy rain coming", reason: `${round1(comingRain)} in of rain is forecast for today and tomorrow.` };
  }

  const warm = (d: DailyWeather | undefined) => !!d && d.soilF != null && d.soilF >= rule.minSoilF;
  const holds = (i: number) => days.slice(i, i + 3).length === 3 && days.slice(i, i + 3).every(warm);
  const soilNow = now.soilF == null ? "unknown" : `${Math.round(now.soilF)}°F`;

  // A warm field with a sharp drop or a frost coming: seed planted now could be chilled.
  if (rule.minSoilF > 0 && warm(now)) {
    const cold = days
      .slice(today, today + 3)
      .find((d) => (d.soilF != null && d.soilF < rule.minSoilF - COLD_MARGIN_F) || (d.airMinF != null && d.airMinF <= FROST_F));
    if (cold) {
      const what =
        cold.airMinF != null && cold.airMinF <= FROST_F
          ? `a frost (${Math.round(cold.airMinF)}°F)`
          : `soil at ${Math.round(cold.soilF ?? 0)}°F`;
      return { status: "wait", headline: "Cold snap coming", reason: `The forecast has ${what} on ${dayName(cold.date)}. Seed planted now could be chilled.` };
    }
  }

  if (rule.minSoilF === 0 || holds(today)) {
    return {
      status: "plant",
      headline: "Good to plant",
      reason:
        rule.minSoilF === 0
          ? "In the planting window and the field should be dry enough."
          : `Soil is ${soilNow} and stays at or above ${rule.minSoilF}°F for the next 3 days.`,
    };
  }

  for (let i = today + 1; i < days.length; i++) {
    if (holds(i) || (i >= days.length - 2 && days.slice(i).every(warm))) {
      return {
        status: "soon",
        headline: `Likely ready ${dayName(days[i].date)}`,
        reason: `Soil is ${soilNow} now and should reach ${rule.minSoilF}°F by then.`,
        readyOn: days[i].date,
      };
    }
  }
  return {
    status: "wait",
    headline: "Soil too cold",
    reason: `Soil is ${soilNow}. ${rule.crop} needs about ${rule.minSoilF}°F, and the 7-day forecast doesn't get there.`,
  };
}
