import { Command, Mount, UiSchema } from "@effect/ui";
import { Html, HtmlSubscription } from "@effect/ui/html";
import { Effect, Schema } from "effect";

const POST = "/blog/pkill-cat";

// Long enough for `pkill -f "cat`, the command as the agent typed it.
const BUFFER = 14;
const COMMAND = /pkill (-f )?"?cat$/;

let quitting: ReadonlyArray<Animation> = [];

const QUIT_MILLIS = 900;

const hideAfter = (element: Element, delay: number) =>
  element.animate([{ visibility: "hidden" }, { visibility: "hidden" }], {
    delay,
    duration: 1,
    fill: "forwards",
  });

const inViewport = (element: Element) => {
  const { top, bottom } = element.getBoundingClientRect();
  return bottom > 0 && top < innerHeight;
};

// What the reader can see goes one piece at a time, in no order, like apps
// quitting; then the rest at once. Hidden rather than removed, so nothing
// moves and reopening is only cancelling the animations.
export const QuitEverything = Command.make("QuitEverything", {}, () =>
  Effect.sync(() => {
    const pieces = [
      ...document.querySelectorAll(
        "main > header a, main > header button, #content :is(h1, h2, h3, p, li, tr, pre, img), main > footer > *",
      ),
    ]
      .filter(inViewport)
      .map((piece) => ({ piece, order: Math.random() }))
      .sort((a, b) => a.order - b.order);
    const everything = document.querySelectorAll("main > header, #content, main > footer");
    quitting = [
      ...pieces.map(({ piece }, i) => hideAfter(piece, (i / pieces.length) * QUIT_MILLIS)),
      ...[...everything].map((block) => hideAfter(block, QUIT_MILLIS)),
    ];
  }),
);

export const Reopen = Command.make("Reopen", {}, () =>
  Effect.sync(() => {
    for (const animation of quitting) animation.cancel();
    quitting = [];
  }),
);

const FocusReopen = Mount.make("FocusReopen", {}, (node: HTMLElement) =>
  Effect.sync(() => node.focus({ preventScroll: true })),
);

export const PkillCatMessage = UiSchema.TaggedEnum({
  PressedKey: { key: Schema.String },
  ClickedReopen: {},
  FocusedReopen: {},
});

// Type `pkill cat` anywhere on the site to replay what the post is about.
export const PkillCat = Html.component({
  name: "PkillCat",
  model: Schema.Struct({ typed: Schema.String, quit: Schema.Boolean }),
  message: PkillCatMessage,
  restore: false,
}).make({
  init: () => ({ typed: "", quit: false }),
  update: ($, message) => {
    const reopen = () => $.set({ typed: "", quit: false }).run(Reopen.make().pipe(Command.asNoop));
    return PkillCatMessage.match(message, {
      ClickedReopen: reopen,
      FocusedReopen: () => $.model,
      PressedKey: ({ key }) => {
        if ($.model.quit) return key === "Escape" ? reopen() : $.model;
        if (key.length !== 1) return $.model;
        const typed = ($.model.typed + key).slice(-BUFFER);
        return COMMAND.test(typed)
          ? $.set({ typed: "", quit: true }).run(QuitEverything.make().pipe(Command.asNoop))
          : { typed, quit: false };
      },
    });
  },
  subscriptions: () => [
    HtmlSubscription.onDocument("keydown", ({ key, editable, ctrl, alt, meta }) =>
      editable || ctrl || alt || meta ? undefined : PkillCatMessage.PressedKey({ key }),
    ),
  ],
  view: (h, { quit }) =>
    !quit
      ? h.text("")
      : h.div
          .attr("role", "dialog")
          .attr("aria-modal", "true")
          .attr("aria-labelledby", "pkill-title")
          .class("pkill-cat fixed inset-0 z-50 flex items-center justify-center px-5")
          .children(
            h.div.class("w-full max-w-md border-t border-foreground pt-3").children(
              h.p.class("font-mono text-sm text-muted-foreground").children("$ pkill cat"),
              h.h2
                .attr("id", "pkill-title")
                .class("mt-4 text-2xl font-semibold tracking-tight")
                .children("Everything quit."),
              h.p
                .class("mt-2 leading-relaxed text-muted-foreground text-pretty")
                .children(
                  "Every app on a Mac lives in /Appli",
                  h.span.class("font-medium text-foreground").children("cat"),
                  "ions. An agent found that out on mine.",
                ),
              h.div.class("mt-6 flex items-center gap-5").children(
                h.button
                  .attr("type", "button")
                  .class(
                    "rounded-sm bg-brand px-4 py-2 font-medium text-brand-foreground transition-[filter,transform] duration-200 ease-[var(--ease-out)] hover:brightness-110 active:scale-[0.98]",
                  )
                  .on("click", PkillCatMessage.ClickedReopen())
                  .onMount(FocusReopen().pipe(Mount.map(() => PkillCatMessage.FocusedReopen())))
                  .children("Reopen everything"),
                h.a
                  .attr("href", POST)
                  .class("underline decoration-1 underline-offset-4")
                  .on("click", PkillCatMessage.ClickedReopen())
                  .children("What happened"),
              ),
            ),
          ),
});
