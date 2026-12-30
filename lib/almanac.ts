// The named days an Icelandic almanac prints. Iceland keeps UTC all year, so
// the UTC date is the local date.

const DAY_MS = 86_400_000;

// Gregorian Easter Sunday, by the anonymous (Meeus/Jones/Butcher) algorithm.
const easter = (year: number): number => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(year, Math.floor(n / 31) - 1, (n % 31) + 1);
};

const FIXED: Record<string, string> = {
  "1-1": "Nýársdagur",
  "1-6": "Þrettándinn",
  "6-17": "Þjóðhátíðardagurinn",
  "11-16": "Dagur íslenskrar tungu",
  "12-1": "Fullveldisdagurinn",
  "12-23": "Þorláksmessa",
  "12-24": "Aðfangadagur",
  "12-25": "Jóladagur",
  "12-26": "Annar í jólum",
  "12-31": "Gamlársdagur",
};

const FROM_EASTER: Record<number, string> = {
  [-48]: "Bolludagur",
  [-47]: "Sprengidagur",
  [-46]: "Öskudagur",
  [-3]: "Skírdagur",
  [-2]: "Föstudagurinn langi",
  0: "Páskadagur",
  1: "Annar í páskum",
};

// The first given weekday on or after a date. The old calendar's months slip a
// week in a rímspillisár, the next of which starts in 2051.
const FIRST_WEEKDAY = [
  { month: 1, from: 19, weekday: 5, name: "Bóndadagur" },
  { month: 2, from: 18, weekday: 0, name: "Konudagur" },
  { month: 4, from: 19, weekday: 4, name: "Sumardagurinn fyrsti" },
  { month: 8, from: 1, weekday: 1, name: "Frídagur verslunarmanna" },
  { month: 10, from: 21, weekday: 6, name: "Fyrsti vetrardagur" },
];

export const almanacDay = (now = new Date()): string | null => {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth() + 1;
  const date = now.getUTCDate();

  const fromEaster = Math.round((Date.UTC(year, month - 1, date) - easter(year)) / DAY_MS);
  const moving = FIRST_WEEKDAY.find(
    (day) =>
      day.month === month &&
      day.weekday === now.getUTCDay() &&
      date >= day.from &&
      date < day.from + 7,
  );
  return FIXED[`${month}-${date}`] ?? FROM_EASTER[fromEaster] ?? moving?.name ?? null;
};
