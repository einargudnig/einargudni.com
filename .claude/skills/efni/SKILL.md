---
name: efni
description: Read and write this project's CMS content (Efni): posts, pages and other entries, their schema, media, translations and publishing. Use whenever a task touches content that lives in Efni.
---

<!-- written by `efni skill install`; edits are kept unless you pass --force -->

# Efni

The CMS. Run it as `efni`. It needs `EFNI_URL` and `EFNI_KEY` in the environment; if they are missing, ask
for them and never write a key into a file. Output is JSON; errors are JSON on stderr with exit code 1.

## This site

Read "Writing content" in `CLAUDE.md` first: the site cannot build some Markdown that Efni accepts. The URL and key are in
`.env.efni`; load them in the same shell call (`set -a; . ./.env.efni; set +a`) and never print them.

## Start here

```sh
efni context
```

It returns the content types and their fields, languages, entry counts, what your key may do, and rules for this
project. Read it before writing anything. `efni --help` lists every command.

## Read

```sh
efni entries list --type post --fields title --limit 20   # --q TEXT searches
efni entries get <id>
```

## Write

Drafts are safe: nothing is visible to visitors until published.

```sh
# create or update by slug; safe to repeat
efni entries upsert --type post --slug hello --data '{"title":"Hello"}' --dry-run
efni entries upsert --type post --slug hello --data '{"title":"Hello"}'
# several operations that commit together or not at all
efni changes --file ops.json --dry-run
```

For larger edits, work on files: `efni pull` writes `content/<type>/<slug>.md`, you edit them, then
`efni diff` and `efni apply`. If apply reports a conflict, someone changed the entry on the server:
pull again rather than forcing.

An error names the field and often suggests the fix (`details[].hint`). Correct it and retry.

## Publish

Publish, unpublish and delete change what visitors see. Do them only when asked. If your key needs review they
come back as `proposed`: say so, give the slug, and leave the decision to a person.

## MCP

The same operations are available as MCP tools at `$EFNI_URL/mcp` with the header
`Authorization: Bearer $EFNI_KEY`. In Claude Code:

```sh
claude mcp add --transport http efni "$EFNI_URL/mcp" --header "Authorization: Bearer $EFNI_KEY"
```
