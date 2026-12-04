/**
 * Pulls the site's content from Efni, the headless CMS that owns it, and writes what the build reads:
 *
 *   content/data/<collection>.json     entries with their derived fields (excerpt, permalink, reading time)
 *   content/<dir>/<slug>.md            each entry's markdown body, compiled by the content plugin
 *
 * Both are committed, so CI and fresh clones build without Efni keys; a pull refreshes them.
 *
 *   bun scripts/pull-content.ts            skips quietly when Efni isn't configured (CI, fresh clones)
 *   bun scripts/pull-content.ts --require  fails instead of skipping
 *
 * Needs EFNI_URL, EFNI_DELIVERY_KEY (live entries) and EFNI_MANAGEMENT_KEY (drafts, which the site
 * prerenders behind a banner). Put them in .env.local, which bun loads and git ignores.
 */
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const require = process.argv.includes("--require");
const url = process.env["EFNI_URL"]?.replace(/\/$/, "");
const deliveryKey = process.env["EFNI_DELIVERY_KEY"];
const managementKey = process.env["EFNI_MANAGEMENT_KEY"];

if (!url || !deliveryKey || !managementKey) {
  if (require) throw new Error("EFNI_URL, EFNI_DELIVERY_KEY and EFNI_MANAGEMENT_KEY are required");
  console.log("pull-content: Efni not configured, using the content already on disk");
  process.exit(0);
}

interface Item {
  readonly slug: string | null;
  readonly data: Record<string, unknown>;
  readonly draft: boolean;
}

interface Collection {
  readonly type: string;
  /** The collection's name in code and in content/data. */
  readonly name: string;
  /** The folder under content/ that holds its markdown bodies. */
  readonly dir: string;
  /** Where its entries live on the site, when they have a page of their own. */
  readonly route?: string;
  /** Entries keep their body in the JSON too (the Worker serves it as markdown and builds llms.txt). */
  readonly inlineBody: boolean;
  readonly hasExcerpt: boolean;
  /** Unfinished entries are kept and flagged, not dropped. */
  readonly hasDraft: boolean;
}

const collections: readonly Collection[] = [
  {
    type: "post",
    name: "posts",
    dir: "posts",
    route: "/blog",
    inlineBody: true,
    hasExcerpt: true,
    hasDraft: true,
  },
  {
    type: "learning",
    name: "learnings",
    dir: "learnings",
    inlineBody: false,
    hasExcerpt: false,
    hasDraft: false,
  },
  {
    type: "deepDive",
    name: "deepDives",
    dir: "deep-dives",
    route: "/deep-dive",
    inlineBody: true,
    hasExcerpt: true,
    hasDraft: true,
  },
  {
    type: "work",
    name: "work",
    dir: "work",
    route: "/use-cases",
    inlineBody: true,
    hasExcerpt: false,
    hasDraft: true,
  },
  {
    type: "link",
    name: "links",
    dir: "links",
    inlineBody: false,
    hasExcerpt: false,
    hasDraft: false,
  },
  {
    type: "quote",
    name: "quotes",
    dir: "quotes",
    inlineBody: false,
    hasExcerpt: false,
    hasDraft: false,
  },
];

const get = async (path: string, key: string): Promise<unknown> => {
  const response = await fetch(`${url}${path}`, { headers: { authorization: `Bearer ${key}` } });
  if (!response.ok) throw new Error(`${path}: ${response.status} ${await response.text()}`);
  return response.json();
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const toItem = (entry: unknown, draft: boolean): Item[] =>
  isRecord(entry) && isRecord(entry["data"])
    ? [
        {
          slug: typeof entry["slug"] === "string" ? entry["slug"] : null,
          data: entry["data"],
          draft,
        },
      ]
    : [];

/** Pages are chained, since each one's cursor comes from the last. */
const live = async (type: string, after?: string): Promise<Item[]> => {
  const page = await get(
    `/v1/content/${type}?limit=100${after ? `&after=${after}` : ""}`,
    deliveryKey,
  );
  if (!isRecord(page) || !Array.isArray(page["items"])) throw new Error(`${type}: unexpected page`);
  const items = page["items"].flatMap((entry) => toItem(entry, false));
  return typeof page["next"] === "string" ? [...items, ...(await live(type, page["next"]))] : items;
};

const drafts = async (type: string): Promise<Item[]> => {
  const entries = await get(`/v1/entries?type=${type}&status=draft`, managementKey);
  if (!Array.isArray(entries)) throw new Error(`${type}: unexpected entries`);
  return entries.flatMap((entry) => toItem(entry, true));
};

// About the first 260 characters of an entry's prose, cut at a word, for its meta description and its
// line on /blog. Directives are markup, not prose, and headings are left out.
const EXCERPT_LENGTH = 260;
const clip = (text: string) =>
  text.length <= EXCERPT_LENGTH
    ? text
    : `${text.slice(0, text.lastIndexOf(" ", EXCERPT_LENGTH)).replace(/[\s,;:.]+$/, "")}…`;
const excerptOf = (body: string) =>
  clip(
    body
      .replace(/^```[\s\S]*?^```[^\n]*$/gm, "")
      .replace(/^(:{3,})[^\n]*\n[\s\S]*?^\1\s*$/gm, "")
      .split(/\n{2,}/)
      .filter((block) => !/^\s*(:{2,}|```|<|#{1,6}\s)/.test(block))
      .map((block) => block.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`~]/g, ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
  );

const WORDS_PER_MINUTE = 265;
const readingTime = (body: string) => {
  // Link targets are URLs, not prose.
  const words =
    body.replace(/\]\([^)]*\)/g, "]").match(/['\u2019]?[a-zA-Z]+(?:['\u2019]?[a-zA-Z]+)*/g)
      ?.length ?? 0;
  return body.length === 0 ? 0 : Math.max(1, Math.round(words / WORDS_PER_MINUTE));
};

/** Dates are calendar days in Efni; the site has always handled them as UTC midnight timestamps. */
const iso = (value: unknown) => (typeof value === "string" ? new Date(value).toISOString() : value);

const entryJson = (collection: Collection, { slug, data, draft }: Item) => {
  if (!slug) throw new Error(`${collection.type}: an entry has no slug`);
  const body = typeof data["body"] === "string" ? data["body"] : "";
  const { body: _body, ...fields } = data;
  return {
    ...fields,
    ...(fields["date"] === undefined ? {} : { date: iso(fields["date"]) }),
    ...(fields["start"] === undefined ? {} : { start: iso(fields["start"]) }),
    ...(fields["end"] === undefined ? {} : { end: iso(fields["end"]) }),
    ...(collection.route || collection.name === "work" ? { slug } : {}),
    ...(collection.name === "work"
      ? { related: fields["related"] ?? [], featured: fields["featured"] ?? false }
      : {}),
    ...(collection.hasDraft ? { draft } : {}),
    ...(collection.type === "link" ? {} : { path: `${collection.dir}/${slug}` }),
    ...(collection.inlineBody ? { body } : {}),
    ...(collection.hasExcerpt ? { excerpt: excerptOf(body) } : {}),
    ...(collection.route ? { permalink: `${collection.route}/${slug}` } : {}),
    ...(collection.type === "link" ? {} : { metadata: { readingTime: readingTime(body) } }),
  };
};

const pull = async (collection: Collection) => {
  const [published, unpublished] = await Promise.all([
    live(collection.type),
    drafts(collection.type),
  ]);
  // A draft nobody has named yet (the editor's "New" button makes one) has no page to build: leave it out.
  const unnamed = unpublished.filter((item) => !item.slug);
  if (unnamed.length > 0)
    console.log(`pull-content: ${collection.type} skipped ${unnamed.length} draft without a slug`);
  const items = [...published, ...unpublished.filter((item) => item.slug)].toSorted((a, b) =>
    (a.slug ?? "").localeCompare(b.slug ?? ""),
  );
  const dir = join("content", collection.dir);
  await mkdir(dir, { recursive: true });
  await mkdir(join("content", "data"), { recursive: true });
  const names = new Set(collection.type === "link" ? [] : items.map((item) => `${item.slug}.md`));
  const json = items.map((item) => entryJson(collection, item));
  await Promise.all([
    writeFile(
      join("content", "data", `${collection.name}.json`),
      `${JSON.stringify(json, null, 2)}\n`,
    ),
    ...items.flatMap((item) => {
      if (collection.type === "link") return [];
      const body = typeof item.data["body"] === "string" ? item.data["body"] : "";
      return [writeFile(join(dir, `${item.slug}.md`), body ? `${body}\n` : "")];
    }),
  ]);
  // The collection is Efni's now: a file it no longer has was deleted or unpublished there.
  const stale = (await readdir(dir)).filter((file) => file.endsWith(".md") && !names.has(file));
  await Promise.all(stale.map((file) => rm(join(dir, file))));
  console.log(`pull-content: ${collection.dir} ${items.length}`);
};

await Promise.all(collections.map(pull));
