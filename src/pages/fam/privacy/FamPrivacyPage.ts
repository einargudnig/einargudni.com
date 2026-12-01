import { Head } from "@effect/ui";
import { Html, HtmlHead } from "@effect/ui/html";
import { Schema } from "effect";
import { ExternalLink } from "../../../components/ExternalLink.ts";
import { HomeLink } from "../../../components/HomeLink.ts";
import {
  pageTitle,
  ProseParagraph,
  ProseRule,
  ProseSection,
} from "../../../components/ProseSection.ts";

export const FamPrivacyPage = Html.component({
  name: "FamPrivacyPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [
    Head.title("fam — Privacy Policy"),
    HtmlHead.meta({
      name: "description",
      content: "How the fam Google OAuth client, a personal-use registration, handles data.",
    }),
  ],
  view: (h) =>
    h.section
      .class("w-full max-w-2xl space-y-8 print:space-y-6 mb-8")
      .children(
        h.div.children(
          h.h1.class(pageTitle).children("fam — Privacy Policy"),
          h.p
            .class("mt-1 text-sm font-mono text-muted-foreground")
            .children("Updated 1. Dec, 2026"),
        ),
        ProseSection(h, "What this is").children(
          ProseParagraph(h).children(
            "This page describes how the Google OAuth client named ",
            h.strong.children("fam"),
            " handles data. I registered and operate that client personally, to manage my own family's email and calendar. It is not operated by a company and it is not offered to the public.",
          ),
          ProseParagraph(h).children(
            "The client is used by ",
            ExternalLink(h, "https://github.com/openclaw/gogcli").children("gogcli"),
            ", third-party open-source command-line software, running on my own computers.",
          ),
        ),
        ProseRule(h),
        ProseSection(h, "What it accesses").children(
          ProseParagraph(h).children(
            h.code.children("https://www.googleapis.com/auth/gmail.readonly"),
            ": reads email messages and their metadata. It cannot send, change or delete email.",
          ),
          ProseParagraph(h).children(
            h.code.children("https://www.googleapis.com/auth/calendar"),
            ": reads calendars, and creates, updates and deletes calendar events.",
          ),
          ProseParagraph(h).children(
            "It also reads the email address of the Google Account that signs in, to identify it.",
          ),
        ),
        ProseRule(h),
        ProseSection(h, "Where the data goes").children(
          ProseParagraph(h).children(
            "The software runs on my own computers, and OAuth tokens are stored there. There is no server or hosted backend of mine, and no analytics.",
          ),
          ProseParagraph(h).children(
            "I use an AI assistant, Claude by Anthropic, to summarise this email and calendar data and to prepare calendar events. The content the assistant reads is sent to Anthropic for that purpose and handled under ",
            ExternalLink(h, "https://www.anthropic.com/legal/privacy").children(
              "Anthropic's privacy policy",
            ),
            ".",
          ),
        ),
        ProseRule(h),
        ProseSection(h, "Sharing").children(
          ProseParagraph(h).children(
            "Apart from the processing described above, data is not shared with third parties. It is never sold or used for advertising or profiling. Events I add to a shared calendar are visible to the people that calendar is shared with.",
          ),
        ),
        ProseRule(h),
        ProseSection(h, "Retention and deletion").children(
          ProseParagraph(h).children(
            "Tokens and any local copies, such as assistant session logs, stay on my computers until deleted there.",
          ),
          ProseParagraph(h).children(
            "Access can be withdrawn at any time from ",
            ExternalLink(h, "https://myaccount.google.com/permissions").children(
              "Google Account permissions",
            ),
            ".",
          ),
        ),
        ProseRule(h),
        ProseSection(h, "Limited use").children(
          ProseParagraph(h).children(
            "Use and transfer of information received from Google APIs adheres to the ",
            ExternalLink(
              h,
              "https://developers.google.com/terms/api-services-user-data-policy",
            ).children("Google API Services User Data Policy"),
            ", including its Limited Use requirements.",
          ),
        ),
        ProseRule(h),
        ProseSection(h, "Contact").children(
          ProseParagraph(h).children(
            "Questions about this policy go to ",
            ExternalLink(h, "mailto:einargudnig@gmail.com").children("einargudnig@gmail.com"),
            ".",
          ),
        ),
        HomeLink(h),
      ),
});
