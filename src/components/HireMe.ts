import type { Html } from "@effect/ui/html";

const EMAIL = "einargudnig@gmail.com";

export const HireMe = <M>(h: Html.H<M>) =>
  h.div
    .class("grid gap-8 md:grid-cols-[1fr_1.4fr] md:gap-10")
    .children(
      h.div
        .class("space-y-3")
        .children(
          h.p
            .class("inline-flex items-center gap-x-2 text-sm")
            .children(
              h.span.attr("aria-hidden", "true").class("h-2 w-2 rounded-full bg-foreground"),
              "Open for opportunities",
            ),
          h.p
            .class("max-w-[44ch] text-muted-foreground leading-relaxed text-pretty")
            .children(
              "Tell me about the problem and the system it lives in. Sometimes the answer is an agent; often it is plain, careful engineering.",
            ),
        ),
      h.div
        .class("space-y-4 self-start")
        .children(
          h.p
            .class("max-w-[52ch] leading-relaxed text-pretty")
            .children(
              "I take on contract and consulting work. We start with a chat about the problem, and I tell you honestly whether I can help. Then we agree on the scope and price in writing, you get something new to try every week, and the code is yours.",
            ),
          h.a
            .attr("href", `mailto:${EMAIL}`)
            .class(
              "inline-block rounded-sm bg-brand px-4 py-2 font-medium text-brand-foreground transition-[filter,transform] duration-200 ease-[var(--ease-out)] hover:brightness-110 active:scale-[0.98]",
            )
            .children("Email me"),
          h.p.class("text-sm text-muted-foreground").children(EMAIL),
        ),
    );
