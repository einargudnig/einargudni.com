/**
 * Writes content/<collection>/*.md from Efni, the headless CMS that now owns this site's content.
 * Velite and the content plugin read those files exactly as before, so nothing downstream changes.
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
  readonly dir: string;
  /** Frontmatter keys in the order the files have always used; `body` is the markdown below. */
  readonly fields: readonly string[];
}

// `slug` is a frontmatter key only where velite's schema has one; elsewhere the file name is the slug.
const collections: readonly Collection[] = [
  { type: "post", dir: "posts", fields: ["title", "slug", "date", "description", "draft"] },
  {
    type: "learning",
    dir: "learnings",
    fields: ["title", "date", "topic", "link", "tags", "deepDiveSlug"],
  },
  {
    type: "deepDive",
    dir: "deep-dives",
    fields: ["title", "slug", "date", "description", "topic", "tags", "draft"],
  },
  {
    type: "work",
    dir: "work",
    fields: [
      "title",
      "slug",
      "client",
      "clientUrl",
      "engagement",
      "kind",
      "role",
      "start",
      "end",
      "stack",
      "summary",
      "outcome",
      "related",
      "featured",
      "draft",
    ],
  },
  { type: "link", dir: "links", fields: ["title", "url", "description", "date", "tags"] },
  { type: "quote", dir: "quotes", fields: ["text", "author", "source", "date"] },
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

/** Double-quoted JSON is valid YAML, so strings never need escaping rules of their own. */
const yaml = (value: unknown): string => {
  if (Array.isArray(value)) return `[${value.map(yaml).join(", ")}]`;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  return JSON.stringify(value);
};

const render = ({ fields }: Collection, { slug, data, draft }: Item) => {
  const values: Record<string, unknown> = { ...data, slug, ...(draft ? { draft: true } : {}) };
  const front = fields
    .filter((name) => values[name] !== undefined && values[name] !== null)
    .map((name) => `${name}: ${yaml(values[name])}`);
  const body = typeof data["body"] === "string" ? data["body"] : "";
  return `---\n${front.join("\n")}\n---\n${body ? `\n${body}\n` : ""}`;
};

const pull = async (collection: Collection) => {
  const [published, unpublished] = await Promise.all([
    live(collection.type),
    drafts(collection.type),
  ]);
  const items = [...published, ...unpublished];
  const dir = join("content", collection.dir);
  await mkdir(dir, { recursive: true });
  const names = new Set(items.map((item) => `${item.slug}.md`));
  await Promise.all(
    items.map((item) => {
      if (!item.slug) throw new Error(`${collection.type}: an entry has no slug`);
      return writeFile(join(dir, `${item.slug}.md`), render(collection, item));
    }),
  );
  // The collection is Efni's now: a file it no longer has was deleted or unpublished there.
  const stale = (await readdir(dir)).filter((file) => file.endsWith(".md") && !names.has(file));
  await Promise.all(stale.map((file) => rm(join(dir, file))));
  console.log(`pull-content: ${collection.dir} ${items.length}`);
};

await Promise.all(collections.map(pull));
