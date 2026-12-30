import { Subscription, UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Effect, Schema, Stream } from "effect";
import { snapshotAgeDays, type WhoopSnapshot } from "@/lib/whoop";
import { AppRoute } from "../routes.ts";

// Parsed as UTC so the label cannot drift by a day depending on where the HTML was
// prerendered — the publisher writes UTC dates.
const dateLabel = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const SnapshotDateMessage = UiSchema.TaggedEnum({
  MeasuredAge: { ageDays: Schema.Number },
});

// The page is prerendered once a day, so how old the reading is depends on
// the visit: the server prints only the date and the client adds the age.
const SnapshotDate = Html.component({
  name: "SnapshotDate",
  props: Schema.Struct({ date: Schema.String }),
  model: Schema.Struct({ ageDays: Schema.Number }),
  message: SnapshotDateMessage,
  restore: false,
}).make({
  init: () => ({ ageDays: 0 }),
  update: (_, { ageDays }) => ({ ageDays }),
  subscriptions: ({ props }) => [
    Subscription.make(
      "age",
      Stream.fromEffect(
        Effect.sync(() =>
          SnapshotDateMessage.MeasuredAge({ ageDays: snapshotAgeDays(props.date) }),
        ),
      ),
    ),
  ],
  // Only mentioned when it is true: a score that is a day old is the normal state of a
  // once-a-day snapshot, and saying so every day would be noise.
  view: (h, { ageDays }) =>
    h.span.children(
      dateLabel(h.props.date),
      ageDays > 1 ? ` · ${ageDays} days old, sync is behind` : "",
    ),
});

interface HealthRow {
  readonly label: string;
  readonly value: string;
  readonly note?: string;
  readonly average?: string;
}

// A metric the snapshot lacks is dropped rather than printed as a gap.
const healthRows = ({ sleep, recovery, strain, trends }: WhoopSnapshot): HealthRow[] => {
  const rows: HealthRow[] = [];
  if (sleep) {
    rows.push({
      label: "Sleep",
      value: `${Math.round(sleep.performance)}%`,
      ...(sleep.hours ? { note: `${sleep.hours.toFixed(1)} hrs` } : {}),
      ...(trends.avgSleep != null ? { average: `${trends.avgSleep} hrs` } : {}),
    });
  }
  if (recovery) {
    const note = [
      recovery.hrv != null && `HRV ${recovery.hrv}ms`,
      recovery.rhr != null && `RHR ${recovery.rhr}`,
    ].filter(Boolean);
    rows.push({
      label: "Recovery",
      value: `${recovery.score}%`,
      ...(note.length > 0 ? { note: note.join(" · ") } : {}),
      ...(trends.avgRecovery != null ? { average: `${trends.avgRecovery}%` } : {}),
    });
  }
  if (strain != null) rows.push({ label: "Strain", value: strain.toFixed(1), note: "of 21" });
  return rows;
};

const figure = <M>(h: Html.H<M>, value: number | null) =>
  h.span.class("font-medium text-foreground tabular-nums").children(String(value));

const columnHead = "pb-2 text-left text-sm font-normal text-muted-foreground tabular-nums";

// Last night's Whoop numbers against the month, and what my life-os makes of
// them. Committed data, so it renders into the prerendered HTML.
export const HealthTable = <M>(h: Html.H<M>, snapshot: WhoopSnapshot) => {
  const { trends, insight } = snapshot;
  return h.div.children(
    h.table.class("w-full border-collapse").children(
      h.thead.children(
        h.tr.children(
          h.th
            .attr("scope", "col")
            .class(`w-[5.5rem] pr-6 sm:w-[8.5rem] ${columnHead}`)
            .children(h.span.class("sr-only").children("Metric")),
          h.th
            .attr("scope", "col")
            .class(columnHead)
            .children(SnapshotDate(h, { props: { date: snapshot.date } })),
          h.th
            .attr("scope", "col")
            .class(`${columnHead} text-right`)
            .children(`${trends.days}-day avg`),
        ),
      ),
      h.tbody.children(
        healthRows(snapshot).map((entry) =>
          h.tr
            .key(entry.label)
            .class("border-t border-border")
            .children(
              h.th
                .attr("scope", "row")
                .class("py-3 text-left align-baseline font-medium")
                .children(entry.label),
              h.td
                .class("py-3 align-baseline tabular-nums")
                .children(
                  h.span.class("text-2xl font-semibold tracking-tight").children(entry.value),
                  entry.note
                    ? h.span
                        .class("ml-3 whitespace-nowrap text-sm text-muted-foreground")
                        .children(entry.note)
                    : null,
                ),
              h.td
                .class("py-3 text-right align-baseline text-sm text-muted-foreground tabular-nums")
                .children(entry.average ?? ""),
            ),
        ),
      ),
    ),
    h.p
      .class(
        "border-t border-border pt-3 text-sm leading-relaxed text-muted-foreground text-pretty",
      )
      .children(
        h.span
          .class("tabular-nums")
          .children(`${trends.workouts} workouts in ${trends.days} days. `),
        ...(insight.enough && insight.sleepDelta != null
          ? [
              "Sleep is my recovery lever: nights of 7h+ average ",
              figure(h, insight.afterGood),
              " recovery vs ",
              figure(h, insight.afterShort),
              " after short ones — a ",
              h.span
                .class("tabular-nums")
                .children(`${insight.sleepDelta > 0 ? "+" : ""}${insight.sleepDelta}`),
              " swing, surfaced by my ",
              h.a
                .attr("href", AppRoute.print(AppRoute.Now()))
                .class("underline underline-offset-2 hover:text-brand transition-colors")
                .children("life-os"),
              ".",
            ]
          : []),
      ),
  );
};
