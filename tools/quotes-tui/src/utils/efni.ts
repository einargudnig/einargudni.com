import * as fs from "fs";
import * as path from "path";
import slugify from "slugify";

export interface QuoteData {
  text: string;
  author: string;
  source?: string;
}

export interface Quote extends QuoteData {
  id: string;
  date: string;
}

/** EFNI_URL and EFNI_MANAGEMENT_KEY from the environment, else from the site's .env.local. */
const settings = () => {
  const file = path.resolve(process.cwd(), "../../.env.local");
  const fromFile: Record<string, string> = {};
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, "utf-8").split("\n")) {
      const match = line.match(/^\s*([A-Z_]+)\s*=\s*"?([^"#]*?)"?\s*$/);
      if (match?.[1] && match[2] !== undefined) fromFile[match[1]] = match[2];
    }
  }
  const url = (process.env["EFNI_URL"] ?? fromFile["EFNI_URL"] ?? "").replace(/\/$/, "");
  const key = process.env["EFNI_MANAGEMENT_KEY"] ?? fromFile["EFNI_MANAGEMENT_KEY"] ?? "";
  if (!url || !key)
    throw new Error("Set EFNI_URL and EFNI_MANAGEMENT_KEY (environment or .env.local)");
  return { url, key };
};

const call = async (method: string, route: string, body?: unknown): Promise<unknown> => {
  const { url, key } = settings();
  const response = await fetch(`${url}${route}`, {
    method,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok)
    throw new Error(`${method} ${route}: ${response.status} ${await response.text()}`);
  return response.json();
};

const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

/** Creates the quote in Efni and publishes it, so the next site build picks it up. Returns its slug. */
export const addQuote = async (quote: QuoteData): Promise<string> => {
  const date = new Date().toISOString().split("T")[0];
  const slug = slugify(`${date}-${quote.author}-${quote.text.slice(0, 30)}`.toLowerCase(), {
    strict: true,
  });
  const created = record(
    await call("POST", "/v1/entries", {
      type: "quote",
      slug,
      data: {
        text: quote.text,
        author: quote.author,
        date,
        ...(quote.source ? { source: quote.source } : {}),
      },
    }),
  );
  await call("POST", `/v1/entries/${String(created["id"])}/publish`, {});
  return slug;
};

export const listQuotes = async (): Promise<Quote[]> => {
  const rows = await call("GET", "/v1/entries?type=quote&limit=100&sort=updated");
  if (!Array.isArray(rows)) return [];
  return rows
    .map(record)
    .map((row) => ({ id: String(row["id"]), data: record(row["data"]) }))
    .flatMap(({ id, data }) =>
      typeof data["text"] === "string" &&
      typeof data["author"] === "string" &&
      typeof data["date"] === "string"
        ? [
            {
              id,
              text: data["text"],
              author: data["author"],
              date: data["date"],
              ...(typeof data["source"] === "string" ? { source: data["source"] } : {}),
            },
          ]
        : [],
    )
    .sort((a, b) => b.date.localeCompare(a.date));
};
