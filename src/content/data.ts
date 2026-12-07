// The site's content collections, read from content/data/*.json (written by scripts/pull-content.ts
// from Efni). Server-side only: entries carry their raw `body`, which pages must not ship to the client.
// Pages read `virtual:content` instead, which is the same data without bodies.
import { Schema } from "effect";
import deepDivesJson from "../../content/data/deepDives.json";
import homeJson from "../../content/data/home.json";
import learningsJson from "../../content/data/learnings.json";
import linksJson from "../../content/data/links.json";
import postsJson from "../../content/data/posts.json";
import projectsJson from "../../content/data/projects.json";
import quotesJson from "../../content/data/quotes.json";
import workJson from "../../content/data/work.json";

const Metadata = Schema.Struct({ readingTime: Schema.Number });
const Tags = Schema.optional(Schema.Array(Schema.String));

const Post = Schema.Struct({
  title: Schema.String,
  slug: Schema.String,
  description: Schema.optional(Schema.String),
  date: Schema.String,
  draft: Schema.Boolean,
  path: Schema.String,
  body: Schema.String,
  excerpt: Schema.String,
  permalink: Schema.String,
  metadata: Metadata,
});

const DeepDive = Schema.Struct({
  title: Schema.String,
  slug: Schema.String,
  description: Schema.optional(Schema.String),
  date: Schema.String,
  topic: Schema.optional(Schema.String),
  tags: Tags,
  draft: Schema.Boolean,
  path: Schema.String,
  body: Schema.String,
  excerpt: Schema.String,
  permalink: Schema.String,
  metadata: Metadata,
});

const Work = Schema.Struct({
  title: Schema.String,
  slug: Schema.String,
  client: Schema.String,
  clientUrl: Schema.optional(Schema.String),
  engagement: Schema.Literals(["freelance", "in-house", "personal"]),
  kind: Schema.Literals(["agent", "product", "web"]),
  role: Schema.String,
  start: Schema.String,
  end: Schema.optional(Schema.String),
  stack: Schema.Array(Schema.String),
  summary: Schema.String,
  outcome: Schema.String,
  related: Schema.Array(Schema.String),
  featured: Schema.Boolean,
  draft: Schema.Boolean,
  path: Schema.String,
  body: Schema.String,
  permalink: Schema.String,
  metadata: Metadata,
});

const Learning = Schema.Struct({
  title: Schema.String,
  date: Schema.String,
  topic: Schema.String,
  link: Schema.optional(Schema.String),
  tags: Tags,
  deepDiveSlug: Schema.optional(Schema.String),
  path: Schema.String,
  metadata: Metadata,
});

const Link = Schema.Struct({
  title: Schema.String,
  url: Schema.String,
  description: Schema.String,
  date: Schema.String,
  tags: Tags,
});

const Quote = Schema.Struct({
  text: Schema.String,
  author: Schema.String,
  source: Schema.optional(Schema.String),
  date: Schema.String,
  path: Schema.String,
  metadata: Metadata,
});

/** The home page's words; the layout stays in HomePage. */
const Home = Schema.Struct({
  heading: Schema.String,
  intro: Schema.String,
  taglineLead: Schema.String,
  tagline: Schema.String,
  description: Schema.String,
});

const Project = Schema.Struct({
  title: Schema.String,
  description: Schema.String,
  /** A path on this site, or an https address that opens in a new tab. */
  url: Schema.String,
  tags: Tags,
  order: Schema.Number,
});

export type Home = typeof Home.Type;
export type Project = typeof Project.Type;
export type Post = typeof Post.Type;
export type DeepDive = typeof DeepDive.Type;
export type Work = typeof Work.Type;
export type Learning = typeof Learning.Type;
export type Link = typeof Link.Type;
export type Quote = typeof Quote.Type;

// Decoding fails the build on an entry that doesn't fit, which is what the frontmatter schemas used to do.
const decode = <S extends Schema.Decoder<unknown>>(schema: S, json: unknown): ReadonlyArray<S["Type"]> =>
  Schema.decodeUnknownSync(Schema.Array(schema))(json);

export const posts = decode(Post, postsJson);
export const deepDives = decode(DeepDive, deepDivesJson);
export const work = decode(Work, workJson);
export const learnings = decode(Learning, learningsJson);
export const links = decode(Link, linksJson);
export const quotes = decode(Quote, quotesJson);
export const projects = decode(Project, projectsJson);
// Without it there is no home page to build, so the deploy fails and the live one stays.
export const home = Schema.decodeUnknownSync(Schema.NonEmptyArray(Home))(homeJson);
