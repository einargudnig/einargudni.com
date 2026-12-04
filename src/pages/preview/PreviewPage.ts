import { Component } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Entry } from "../../components/Entry.ts";
import { GetDraft } from "../../queries/GetDraft.ts";

// Shows an Efni draft with the site's own typography and components, for the editor's preview pane. The route is a
// shell: the draft is fetched in the browser with the token in the URL. It is never prerendered with content,
// indexed, or linked.
export const PreviewPageNoDeps = Html.component({
  name: "PreviewPage",
  props: Schema.Struct({ type: Schema.String, reference: Schema.String, token: Schema.String }),
  model: Schema.Struct({}),
  message: Schema.Never,
  queries: {
    draft: {
      query: GetDraft,
      args: ({ props }) =>
        props.token === ""
          ? undefined
          : { type: props.type, ref: props.reference, token: props.token },
    },
  },
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [
    HtmlHead.meta({ name: "robots", content: "noindex, nofollow" }),
    HtmlHead.meta({ name: "referrer", content: "no-referrer" }),
  ],
  view: (h) => {
    const result = h.queries.draft;
    if (AsyncResult.isSuccess(result)) {
      const draft = result.value;
      return h.div.children(
        h.p
          .class(
            "mb-6 w-full max-w-2xl rounded border border-border px-3 py-2 text-sm text-muted-foreground",
          )
          .children(
            draft.status === "published"
              ? "Preview of the saved draft. The live page shows the last published version."
              : "Preview of an unpublished draft.",
          ),
        Entry(h, {
          title: draft.title,
          date: draft.date,
          minutes: draft.minutes,
          description: draft.description,
          draft: draft.status !== "published",
          content: AsyncResult.success(draft.content),
          older: undefined,
          newer: undefined,
          index: { title: "Back to the site", href: "/" },
        }),
      );
    }
    if (AsyncResult.isFailure(result)) {
      return h.p
        .class("text-muted-foreground")
        .children("This preview could not be shown. Reopen it from the editor.");
    }
    return h.p.class("text-muted-foreground").children("Opening preview…");
  },
});

export const PreviewPage = PreviewPageNoDeps.pipe(Component.provide(GetDraft.layer));
