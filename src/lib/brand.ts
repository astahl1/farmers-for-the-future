/**
 * The site's name and wording, used by page titles, the logo, and the welcome and sign-in pages.
 * "Grow Forward" is a trademark that is applied for, not registered: write ™, never ®.
 */
export const BRAND = {
  name: "Grow Forward™ Farming",
  tagline: "Everything Your Farm Needs to Grow Forward in One Place.",
  /** What search results show. */
  description:
    "From crop planning and field management to finances, resource planning, and employee task management, Grow Forward™ Farming brings every aspect of your farming operation together in one platform.",
  /** The two lines above the feature tiles on the welcome page. */
  platform: "Grow Forward™ Farming brings every aspect of your farming operation together in one platform.",
  covers: "From crop planning and field management to finances, resource planning, and employee task management.",
  /** Bullets under the tagline on the welcome page. `emphasis` ends the bullet and stands out. */
  benefits: [
    {
      text: "Maintain complete visibility and control over your farming operations while reducing the time spent on manual paperwork, disconnected systems, and administrative tasks.",
      emphasis: "",
    },
    {
      text: "Spend less time managing the business of farming and more time doing what you do best:",
      emphasis: "farming.",
    },
  ],
} as const;
