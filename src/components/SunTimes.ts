import { Command, Subscription, UiSchema } from "@effect/ui";
import { Html, HtmlSubscription } from "@effect/ui/html";
import { Effect, Schema, Stream } from "effect";
import { almanacDay } from "@/lib/almanac";
import { isNight, REYKJAVIK, sunAltitude, sunTimes } from "@/lib/sun";
import { apply, printEdition, readPref } from "./EditionToggle.ts";

const MINUTES = 1440;

// Iceland keeps UTC all year, so minutes into the UTC day are the local time.
const minuteOf = (date: Date) => date.getUTCHours() * 60 + date.getUTCMinutes();

const atMinute = (minute: number) => {
  const date = new Date();
  date.setUTCHours(0, minute, 0, 0);
  return date;
};

const clock = (minute: number | null) =>
  minute === null
    ? "--:--"
    : `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;

const sunHeight = (minute: number) => {
  const degrees = Math.round(sunAltitude(atMinute(minute), REYKJAVIK.lat, REYKJAVIK.lng));
  if (degrees === 0) return "sun on the horizon";
  return `sun ${Math.abs(degrees)}° ${degrees > 0 ? "up" : "down"}`;
};

// Prints the edition of a chosen minute without touching the reader's pin.
export const PrintMinute = Command.make(
  "PrintMinute",
  { args: { minute: Schema.Number } },
  ({ minute }) => Effect.sync(() => printEdition(isNight(atMinute(minute)) ? "night" : "day")),
);

export const BackToNow = Command.make("BackToNow", {}, () => Effect.sync(() => apply(readPref())));

const Minute = Schema.NullOr(Schema.Number);

export const SunTimesMessage = UiSchema.TaggedEnum({
  ComputedDay: { rise: Minute, set: Minute, name: Schema.NullOr(Schema.String) },
  ClickedTimes: { now: Schema.Number },
  MovedSun: { minute: Schema.Number },
  ClosedDay: {},
});

// "Reykjavík · sunrise 07:48 · sunset 18:45", and the day's name when the
// almanac has one. A prerendered page can't know today, so the server prints
// --:-- in a box that already holds the width and the client fills it in.
// The times open a rule of the whole day: drag the sun along it and the page
// turns over at dusk.
export const SunTimes = Html.component({
  name: "SunTimes",
  model: Schema.Struct({
    rise: Minute,
    set: Minute,
    name: Schema.NullOr(Schema.String),
    minute: Minute,
  }),
  message: SunTimesMessage,
  restore: false,
}).make({
  init: () => ({ rise: null, set: null, name: null, minute: null }),
  update: ($, message) => {
    const close = () => $.evolve({ minute: null }).run(BackToNow.make().pipe(Command.asNoop));
    return SunTimesMessage.match(message, {
      ComputedDay: ({ rise, set, name }) => $.evolve({ rise, set, name }),
      ClickedTimes: ({ now }) => ($.model.minute === null ? $.evolve({ minute: now }) : close()),
      MovedSun: ({ minute }) =>
        $.evolve({ minute }).run(PrintMinute.make({ minute }).pipe(Command.asNoop)),
      ClosedDay: close,
    });
  },
  subscriptions: ({ model }) => [
    Subscription.make(
      "today",
      Stream.fromEffect(
        Effect.sync(() => {
          const { rise, set } = sunTimes();
          return SunTimesMessage.ComputedDay({
            rise: rise ? minuteOf(rise) : null,
            set: set ? minuteOf(set) : null,
            name: almanacDay(),
          });
        }),
      ),
    ),
    model.minute !== null &&
      HtmlSubscription.onDocument("keydown", ({ key }) =>
        key === "Escape" ? SunTimesMessage.ClosedDay() : undefined,
      ),
  ],
  view: (h, { rise, set, name, minute }) =>
    h.div.class("text-sm whitespace-nowrap text-muted-foreground tabular-nums").children(
      h.a
        .attr("href", "https://www.google.com/maps/place/Reykjavík")
        .attr("target", "_blank")
        .attr("rel", "noreferrer")
        .class("hover:text-foreground transition-colors")
        .children("Reykjavík"),
      h.span.attr("aria-hidden", "true").children(" · "),
      h.button
        .attr("type", "button")
        .attr("aria-expanded", minute === null ? "false" : "true")
        .attr("title", "Move the sun")
        .class("rounded-sm transition-colors hover:text-foreground")
        .on("click", () => SunTimesMessage.ClickedTimes({ now: minuteOf(new Date()) }))
        .children(
          h.span.class("max-sm:hidden").children("sun"),
          `rise ${clock(rise)}`,
          h.span.attr("aria-hidden", "true").children(" · "),
          h.span.class("max-sm:hidden").children("sun"),
          `set ${clock(set)}`,
        ),
      name
        ? h.span
            .attr("lang", "is")
            .class("text-foreground max-sm:hidden")
            .children(
              h.span.attr("aria-hidden", "true").class("text-muted-foreground").children(" · "),
              name,
            )
        : null,
      minute === null
        ? null
        : h.div
            .class("absolute inset-x-0 top-full z-10 bg-background pt-1 animate-fade-in-up")
            .children(
              h.input
                .attr("type", "range")
                .attr("min", "0")
                .attr("max", String(MINUTES - 1))
                .attr("step", "1")
                .attr("aria-label", "Time of day in Reykjavík")
                .attr("aria-valuetext", `${clock(minute)}, ${sunHeight(minute)}`)
                .class(isNight(atMinute(minute)) ? "sun-rule sun-rule-night" : "sun-rule")
                .style({
                  "--rise": `${((rise ?? 0) / MINUTES) * 100}%`,
                  "--set": `${((set ?? MINUTES) / MINUTES) * 100}%`,
                })
                .value(String(minute))
                .on("input", ({ value }) => SunTimesMessage.MovedSun({ minute: Number(value) })),
              h.div
                .class("flex justify-between gap-4")
                .children(
                  h.span.children(
                    h.span.class("text-foreground").children(clock(minute)),
                    ` · ${sunHeight(minute)}`,
                  ),
                  h.button
                    .attr("type", "button")
                    .class("rounded-sm underline-offset-4 hover:text-foreground hover:underline")
                    .on("click", SunTimesMessage.ClosedDay())
                    .children("Back to now"),
                ),
            ),
    ),
});
