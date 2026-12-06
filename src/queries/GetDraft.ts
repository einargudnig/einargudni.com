import { Query } from "@effect/ui";
import { Markdown, MarkdownParser } from "@effect/ui/html";
import { Effect, Schema } from "effect";
import { ContentIslands } from "../content/islands.ts";
import { Content } from "./GetContent.ts";

// The draft the editor is looking at, read in the visitor's browser with a one-hour preview token that Efni's
// admin put in the URL. Everything here runs client-side: the page that shows it is a shell, and nothing about
// the draft is prerendered or cached.
const EFNI_URL = import.meta.env["VITE_EFNI_URL"] ?? "https://cms.einargudni.com";

export const Draft = Schema.Struct({
  title: Schema.String,
  date: Schema.String,
  description: Schema.NullOr(Schema.String),
  minutes: Schema.Number,
  status: Schema.String,
  content: Content,
});
export type Draft = typeof Draft.Type;

export class DraftUnavailable extends Schema.TaggedError<DraftUnavailable>()("DraftUnavailable", {
  reason: Schema.String,
}) {}

const codeBlocks = (blocks: ReadonlyArray<Markdown.Block>): ReadonlyArray<Markdown.CodeBlock> =>
  blocks.flatMap((block) => {
    switch (block._tag) {
      case "CodeBlock":
        return [block];
      case "Blockquote":
      case "Island":
        return codeBlocks(block.blocks);
      case "List":
        return block.items.flatMap((item) => codeBlocks(item.blocks));
      default:
        return [];
    }
  });

const text = (value: unknown) => (typeof value === "string" ? value : "");

// Published pages highlight code at build time; a preview shows it unhighlighted, which is enough to judge layout.
const plainTokens = (block: Markdown.CodeBlock) =>
  block.value.split("\n").map((line) => [{ text: line }]);

const compile = (data: Record<string, unknown>) =>
  Effect.try({
    try: () => {
      const body = text(data["body"]);
      const document = MarkdownParser.parseMarkdown(body, { islands: ContentIslands });
      return {
        body,
        encoded: {
          document: Markdown.encodeDocument(document),
          code: codeBlocks(document.blocks).map(plainTokens),
        },
      };
    },
    catch: (error) => new DraftUnavailable({ reason: `The body does not parse: ${String(error)}` }),
  });

export class GetDraft extends Query.Service<GetDraft>()("content/GetDraft", {
  args: { type: Schema.String, ref: Schema.String, token: Schema.String },
  success: Draft,
  error: DraftUnavailable,
  staleTime: "0 seconds",
}) {
  static readonly layer = this.toLayer(
    Effect.succeed(({ type, ref, token }) =>
      Effect.gen(function* () {
        const response = yield* Effect.tryPromise({
          try: () =>
            fetch(`${EFNI_URL}/v1/preview/${encodeURIComponent(type)}/${encodeURIComponent(ref)}`, {
              headers: { authorization: `Bearer ${token}` },
              cache: "no-store",
            }),
          catch: () => new DraftUnavailable({ reason: "Could not reach Efni." }),
        });
        if (response.status === 401) {
          return yield* new DraftUnavailable({
            reason: "This preview link has expired. Reopen it from the editor.",
          });
        }
        if (response.status === 404)
          return yield* new DraftUnavailable({ reason: "That entry does not exist." });
        if (!response.ok)
          return yield* new DraftUnavailable({ reason: `Efni answered ${response.status}.` });
        const entry = yield* Effect.tryPromise({
          try: () =>
            response.json() as Promise<{
              status: string;
              slug: string | null;
              data: Record<string, unknown>;
            }>,
          catch: () => new DraftUnavailable({ reason: "Efni sent something unreadable." }),
        });
        const { body, encoded } = yield* compile(entry.data);
        const words = body.split(/\s+/).filter((word) => word !== "").length;
        return {
          title: text(entry.data["title"]) || text(entry.data["name"]) || entry.slug || "Untitled",
          date: text(entry.data["date"]) || new Date().toISOString(),
          description: text(entry.data["description"]) || null,
          minutes: Math.max(1, Math.round(words / 200)),
          status: entry.status,
          content: yield* Schema.decodeUnknownEffect(Content)(encoded).pipe(
            Effect.mapError(() => new DraftUnavailable({ reason: "The body could not be shown." })),
          ),
        };
      }),
    ),
  );
}
