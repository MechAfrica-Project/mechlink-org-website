/**
 * When the festive season runs: 20 December to 2 January inclusive, every year.
 *
 * Dates are read in UTC, which is Ghana's time zone all year round, so every
 * visitor sees the season start and end at midnight in Accra. The pages are
 * cached as static HTML, so this runs in the browser rather than at build time:
 * nothing has to be redeployed, scheduled or edited from one year to the next.
 */
export type FestivePhase = "christmas" | "newyear";

const DECEMBER = 11;
const JANUARY = 0;
const FIRST_DAY = 20; // December
const NEW_YEAR_FROM = 27; // December: greetings move from Christmas to New Year
const LAST_DAY = 2; // January

export function getFestivePhase(now: Date): FestivePhase | null {
  const month = now.getUTCMonth();
  const day = now.getUTCDate();

  if (month === DECEMBER && day >= FIRST_DAY) {
    return day >= NEW_YEAR_FROM ? "newyear" : "christmas";
  }
  if (month === JANUARY && day <= LAST_DAY) return "newyear";
  return null;
}

/** The year being welcomed: next year in December, this year in January. */
export function getNewYear(now: Date): number {
  return now.getUTCFullYear() + (now.getUTCMonth() === DECEMBER ? 1 : 0);
}

/** Names a season by the December it starts in, so saved choices reset yearly. */
export function getSeasonId(now: Date): number {
  return getNewYear(now) - 1;
}

/** Milliseconds until the next midnight in Accra, when the phase could change. */
export function msUntilNextDay(now: Date): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return next - now.getTime();
}
