// `virtual:content` is the content collections without `body`, the raw source served
// to Accept: text/markdown. Pages read it; only the Worker needs the bodies,
// and it imports `@/src/content/data` directly.
declare module "virtual:content" {
  import type {
    DeepDive,
    Home,
    Learning,
    Link,
    Post,
    Project,
    Quote,
    Work,
  } from "@/src/content/data";
  export const posts: ReadonlyArray<Omit<Post, "body">>;
  export const deepDives: ReadonlyArray<Omit<DeepDive, "body">>;
  export const work: ReadonlyArray<Omit<Work, "body">>;
  export const learnings: ReadonlyArray<Omit<Learning, "body">>;
  export const links: ReadonlyArray<Omit<Link, "body">>;
  export const quotes: ReadonlyArray<Omit<Quote, "body">>;
  export const projects: ReadonlyArray<Project>;
  export const home: readonly [Home, ...Home[]];
}
