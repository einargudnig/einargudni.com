import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Schema } from "effect";

const MottoMessage = UiSchema.TaggedEnum({ ClickedMotto: {} });

// Click it and it does exactly what it tells you not to, then thinks better
// of it. The key remounts the text, which restarts the animation (styles.css).
export const Motto = Html.component({
  name: "Motto",
  model: Schema.Struct({ clicks: Schema.Number }),
  message: MottoMessage,
  restore: false,
}).make({
  init: () => ({ clicks: 0 }),
  update: ($) => $.evolve({ clicks: (clicks) => clicks + 1 }),
  view: (h, { clicks }) =>
    h.button
      .attr("type", "button")
      .class("justify-self-start rounded-sm text-left transition-colors hover:text-foreground")
      .on("click", MottoMessage.ClickedMotto())
      .children(
        h.span
          .key(String(clicks))
          .class(clicks > 0 ? "half-assed inline-block" : "inline-block")
          .children("Don't half ass it."),
      ),
});
