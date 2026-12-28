---
name: efni
description: Read and write this project's CMS content (efni): posts, pages and other entries, their schema, media, translations and publishing. Use whenever a task touches content that lives in efni.
---

<!-- written by `efni skill install`; edits are kept unless you pass --force -->

# efni

The CMS. Run it as `efni`. It uses the login a person made with `efni login`, or `EFNI_URL` and `EFNI_KEY`
from the environment. If a command says there is no login or it has ended, ask the person to run `efni login` (it
opens their browser); never run it yourself, never ask for a key to paste, and never write a key into a file. Output is JSON; errors are JSON on stderr with exit code 1.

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

A person is in the loop. Before changing content that already exists, run the change with `--dry-run` and show them
each entry in `results[].changes` as `field: was X, will be Y`, then wait for their yes before running it for
real. Never loop on your own: one confirmed change, then stop and report what you did.

A key belongs to one project. If the person has several, ask which one rather than guessing, and say which you used.
A login that spans projects (an OAuth token) lists them with `efni projects list`; pass the chosen one as
`--project SLUG` (or `EFNI_PROJECT`) on every command. The MCP address below does this with a `project` argument.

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
