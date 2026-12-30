import { Html, HtmlHead } from "@effect/ui/html";
import { Schema } from "effect";
import { ArrowRight, ArrowUpRight, ChevronDown } from "lucide";
import { deepDives, home as homeEntries, posts, projects as projectEntries } from "virtual:content";
import { formatShortDate } from "@/lib/utils";
import { whoopSnapshot } from "@/lib/whoop";
import { orderWork, publishedWork } from "@/lib/work";
import { GitHubContributions } from "../components/GitHubContributions.ts";
import { HealthTable } from "../components/HealthTable.ts";
import { HireMe } from "../components/HireMe.ts";
import { Icon } from "../components/Icon.ts";
import { Ledger, LedgerEmpty } from "../components/Ledger.ts";
import { WorkList } from "../components/WorkList.ts";
import { AppRoute } from "../routes.ts";

const CONTACT = `${AppRoute.print(AppRoute.Home())}#contact`;
const USE_CASES = AppRoute.print(AppRoute.UseCases());

const projects = [...projectEntries].sort((a, b) => a.order - b.order);
const [home] = homeEntries;

// Enough to show the range; the rest fold away so the page stays readable.
const PROJECTS_SHOWN = 6;

const work = [
  {
    company: "Maul",
    link: "https://maul.is",
    badges: [],
    title: "Software Developer",
    start: "2020",
    end: "Present",
  },
  {
    company: "Tiffin",
    link: "https://tiffin.dk",
    badges: ["Remote"],
    title: "Software Developer",
    start: "2022",
    end: "2024",
  },
  {
    company: "Freelance",
    link: USE_CASES,
    badges: ["Remote"],
    title: "Software Developer",
    start: "2022",
    end: "Present",
  },
] satisfies ReadonlyArray<{
  company: string;
  link: string;
  badges: ReadonlyArray<string>;
  title: string;
  start: string;
  end: string;
}>;

// Three is what fits a first read; /use-cases has the rest.
const selectedWork = orderWork(publishedWork.filter((entry) => entry.featured)).slice(0, 3);

const latestWriting = [
  ...posts.filter((post) => !post.draft).map((post) => ({ ...post, kind: "Post" })),
  ...deepDives.filter((dive) => !dive.draft).map((dive) => ({ ...dive, kind: "Deep dive" })),
]
  .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  .slice(0, 5);

const ELSEWHERE = [
  { href: AppRoute.print(AppRoute.About()), title: "About", blurb: "Who, what, why" },
  { href: AppRoute.print(AppRoute.Now()), title: "Now", blurb: "Short-term focus" },
  { href: AppRoute.print(AppRoute.Someday()), title: "Someday", blurb: "Long-term focus" },
];

// The hairline belongs to the row, not to the link inside it: the link is
// always its row's first child, so `first:border-t-0` there hides every rule.
const row = "border-t border-border first:border-t-0";
const rowLink = "group grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[7rem_1fr_auto]";
const rowTitle = "underline-offset-4 decoration-1 group-hover:text-brand group-hover:underline";

const Hero = <M>(h: Html.H<M>) =>
  h.section
    .class("space-y-8")
    .children(
      h.h1
        .class(
          "max-w-[18ch] text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.04em] text-balance md:text-7xl",
        )
        .children(home.heading),
      h.div
        .class("grid gap-6 md:grid-cols-[1fr_auto] md:items-end md:gap-10")
        .children(
          h.div
            .class(
              "max-w-[54ch] space-y-3 text-lg leading-relaxed text-muted-foreground text-pretty",
            )
            .children(
              h.p.children(home.intro),
              h.p
                .class("text-base")
                .children(
                  h.span.class("font-medium text-foreground").children(home.taglineLead),
                  ` ${home.tagline}`,
                ),
            ),
          h.div
            .class("flex items-center gap-5")
            .children(
              h.a
                .attr("href", CONTACT)
                .class(
                  "rounded-sm bg-brand px-4 py-2 font-medium text-brand-foreground transition-[filter,transform] duration-200 ease-[var(--ease-out)] hover:brightness-110 active:scale-[0.98]",
                )
                .children("Work with me"),
              h.a
                .attr("href", USE_CASES)
                .class(
                  "underline decoration-1 underline-offset-4 transition-colors hover:text-brand",
                )
                .children("Use cases"),
            ),
        ),
    );

const SelectedWork = <M>(h: Html.H<M>) =>
  selectedWork.length > 0
    ? WorkList(h, selectedWork)
    : LedgerEmpty(h).children(
        "The first use cases are being written up. ",
        h.a
          .attr("href", CONTACT)
          .class("text-brand underline-offset-4 hover:underline")
          .children("Ask me about them"),
        ".",
      );

const Project = <M>(h: Html.H<M>, project: (typeof projectEntries)[number]) => {
  const external = !project.url.startsWith("/");
  const link = h.a.attr("href", project.url);
  return h.li
    .key(project.title)
    .class(row)
    .children(
      (external ? link.attr("target", "_blank").attr("rel", "noopener noreferrer") : link)
        .class(rowLink)
        .children(
          h.span.class("font-medium").children(h.span.class(rowTitle).children(project.title)),
          h.span
            .class(
              "max-w-[62ch] text-sm text-muted-foreground leading-relaxed text-pretty sm:pt-0.5",
            )
            .children(project.description),
          h.span
            .class("hidden text-muted-foreground sm:block sm:pt-0.5")
            .children(
              external
                ? Icon(h, ArrowUpRight, "h-4 w-4")
                    .attr("aria-hidden", undefined)
                    .attr("aria-label", "Opens in a new tab")
                : Icon(h, ArrowRight, "h-4 w-4"),
            ),
        ),
    );
};

const projectList = <M>(h: Html.H<M>, entries: typeof projects) =>
  h.ol.children(entries.map((project) => Project(h, project)));

// A native <details>, so the rest opens without a message and stays in the
// prerendered page for search and for readers without scripts.
const Projects = <M>(h: Html.H<M>) => {
  const rest = projects.slice(PROJECTS_SHOWN);
  return h.div.children(
    projectList(h, projects.slice(0, PROJECTS_SHOWN)),
    rest.length > 0
      ? h.details
          .class("group/more border-t border-border")
          .children(
            h.summary
              .class(
                "flex cursor-pointer list-none items-center justify-between rounded-sm py-3 text-sm text-muted-foreground transition-colors hover:text-foreground [&::-webkit-details-marker]:hidden",
              )
              .children(
                h.span.class("tabular-nums").children(`${rest.length} more`),
                Icon(
                  h,
                  ChevronDown,
                  "h-4 w-4 transition-transform duration-200 ease-[var(--ease-out)] group-open/more:rotate-180 motion-reduce:transition-none",
                ),
              ),
            h.div.class("border-t border-border").children(projectList(h, rest)),
          )
      : null,
  );
};

const Writing = <M>(h: Html.H<M>) =>
  h.ol.children(
    latestWriting.map((entry) =>
      h.li
        .key(entry.permalink)
        .class(row)
        .children(
          h.a
            .attr("href", entry.permalink)
            .class(rowLink)
            .children(
              h.time
                .attr("datetime", entry.date)
                .class("text-sm text-muted-foreground tabular-nums sm:pt-0.5")
                .children(formatShortDate(entry.date)),
              h.span.class(`font-medium ${rowTitle}`).children(entry.title),
              h.span.class("text-sm text-muted-foreground sm:pt-0.5").children(entry.kind),
            ),
        ),
    ),
  );

const Experience = <M>(h: Html.H<M>) =>
  h.ol.children(
    work.map((job) =>
      h.li
        .key(job.company)
        .class(`grid grid-cols-[7rem_1fr] gap-x-6 py-3 ${row}`)
        .children(
          h.span
            .class("text-sm text-muted-foreground tabular-nums")
            .children(`${job.start}–${job.end === "Present" ? "" : job.end}`),
          h.span.children(
            h.a
              .attr("href", job.link)
              .class("font-medium underline-offset-4 hover:text-brand hover:underline")
              .children(job.company),
            h.span
              .class("block text-sm text-muted-foreground")
              .children(
                job.title,
                job.badges.length > 0 ? `, ${job.badges.join(", ").toLowerCase()}` : "",
              ),
          ),
        ),
    ),
  );

const Elsewhere = <M>(h: Html.H<M>) =>
  h.ol.children(
    ELSEWHERE.map(({ href, title, blurb }) =>
      h.li
        .key(href)
        .class(row)
        .children(
          h.a
            .attr("href", href)
            .class("group grid grid-cols-[7rem_1fr] gap-x-6 py-3")
            .children(
              h.span.class(`font-medium ${rowTitle}`).children(title),
              h.span.class("pt-0.5 text-sm text-muted-foreground").children(blurb),
            ),
        ),
    ),
  );

export const HomePage = Html.component({
  name: "HomePage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  // No page title: the root's own "Einar Gudni" is the home page's, and a
  // title set here would go through the root's " — Einar Gudni" template.
  head: () => [
    HtmlHead.meta({ name: "description", content: home.description }),
    HtmlHead.meta({ property: "og:title", content: "Einar Gudni" }),
    HtmlHead.meta({ property: "og:description", content: home.description }),
    HtmlHead.meta({ property: "og:image", content: "/og/home.png" }),
    HtmlHead.meta({ name: "twitter:card", content: "summary_large_image" }),
    HtmlHead.meta({ name: "twitter:image", content: "/og/home.png" }),
    // The snapshot's own date, in the markup. The daily workflow greps the live page for
    // this after deploying: it is the difference between "the repo and the deploy both
    // succeeded" and "a visitor is actually seeing today's numbers".
    HtmlHead.meta({ name: "whoop-snapshot", content: whoopSnapshot.date }),
  ],
  view: (h) =>
    h.div.class("space-y-20 md:space-y-24").children(
      Hero(h),
      Ledger(h, {
        title: "Use cases",
        href: USE_CASES,
        aside: "All use cases",
        children: [SelectedWork(h)],
      }),
      Ledger(h, {
        title: "Writing",
        href: AppRoute.print(AppRoute.Blog()),
        aside: "All writing",
        children: [Writing(h)],
      }),
      Ledger(h, {
        title: "Things I've built",
        aside: String(projects.length),
        children: [Projects(h)],
      }),
      h.div
        .class("grid gap-20 md:grid-cols-2 md:gap-10")
        .children(
          Ledger(h, { title: "Experience", id: "work", children: [Experience(h)] }),
          Ledger(h, { title: "Elsewhere", children: [Elsewhere(h)] }),
        ),
      Ledger(h, {
        title: "Health",
        aside: "Whoop",
        children: [HealthTable(h, whoopSnapshot)],
      }),
      Ledger(h, {
        title: "Activity",
        aside: "GitHub",
        children: [
          h.div.class("pt-4").children(
            GitHubContributions(h, {
              props: { username: "einargudnig" },
              fallback: () =>
                h.p
                  .class("border-t border-border py-3 text-sm text-muted-foreground")
                  .children("The contribution graph couldn't load right now."),
            }),
          ),
        ],
      }),
      Ledger(h, {
        title: "Work with me",
        id: "contact",
        children: [h.div.class("pt-4").children(HireMe(h))],
      }),
    ),
});
