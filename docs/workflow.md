# Workflow

How work moves from an idea to a merged PR. Specs and tickets live in GitHub Issues (`docs/agents/issue-tracker.md`).

## Who does what

| Role                                 | Responsible for                                                                                                                                          |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Product owner and designer (Bima)    | The backlog's content and priorities, Figma, accepting finished features                                                                                 |
| Lead developer and architect (Zacky) | Specs, issues, data contracts, the agent and worker, storage and imaging, backgrounds, the design format, PNG rendering, deployment, ADRs, reviewing PRs |
| Full-stack developer (Nawaf)         | The interview summary and the sample brands for the demo; further work as the backlog assigns it                                                         |
| Full-stack developer (Anggara)       | App shell, onboarding, products and Media, Layouts, approval cards, agent panel, review, export, calendar                                                |

## From backlog to PR

The team backlog (a team-internal Google Sheet) says **what, who and when**. GitHub Issues say **how**.

1. The lead takes the next backlog rows, writes a short spec and splits it into issues (`to-spec`, `to-tickets`). Each issue names its backlog row ("Backlog row 12"; a bare `#12` would link to a GitHub issue), the Figma screen, the acceptance criteria and what is out of scope. Work with no backlog row, such as the worker, is tracked only as issues.
2. **Contracts merge first.** The lead merges the Zod schemas and the oRPC procedures with placeholder data, so UI and logic can be built in parallel against the same types.
3. A developer assigns themselves an issue labelled `ready-for-human` or `ready-for-agent` with no open blockers, builds it with their agent, runs `code-review`, and opens a PR that closes it.
4. The PR is reviewed as described in "Who reviews a PR" below.
5. After the merge, the product owner tries the feature and updates the row's status in the backlog.

Authors must be able to explain every line they merge, whoever or whatever wrote it: the final includes a code-ownership Q&A.

**When the backlog changes:** a row without an issue is just edited in the sheet. If it already has an issue, update the issue too and tell its assignee. Decisions about architecture, libraries or the data model go through the lead and an ADR, not the sheet.

### Who reviews a PR

These rules hold until the submission on 6 January 2027. After that the team decides again.

| PR by                                                                 | Before the merge                                                                                        |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Anggara or Nawaf                                                      | The lead approves it                                                                                    |
| The lead                                                              | The lead runs `code-review` and writes its result in the PR body, under Evidence. No approval is needed |
| The lead, changing an API contract that Anggara's screens already use | The same, and Anggara approves it                                                                       |

## Skill pipeline

The official path for a feature. The lead runs steps 1 to 3, and whoever builds the change runs steps 4 to 6:

1. **`grilling`** or **`grill-with-docs`**: stress-test the idea until the decisions are settled. Use `grill-with-docs` when the work touches domain language, because it also updates `GLOSSARY.md` and ADRs.
2. **`to-spec`**: turn the settled conversation into a spec issue.
3. **`to-tickets`**: split the spec into tracer-bullet ticket issues with blocking edges.
4. **`implement`** for a single ticket, or **`implement-spec`** to run a whole spec on an integration branch.
5. **`code-review`**: review the branch against `AGENTS.md`, `docs/` and the originating spec.
6. **`pr`**: write the PR body.

Supporting skills, used when the situation fits:

| Situation                                          | Skill             |
| -------------------------------------------------- | ----------------- |
| Something is broken, throwing or slow              | `diagnosing-bugs` |
| Naming a domain concept or recording a decision    | `domain-modeling` |
| A design question code can answer faster than talk | `prototype`       |
| Library or API facts needed from primary sources   | `research`        |
| Incoming issues need sorting                       | `triage`          |

Stack skills cover their areas: `better-auth-*`, `shadcn`, `turborepo`, `next-*` and `vercel-*`. The other installed skills are available but not part of the standard path. `skills-lock.json` pins every skill's source and hash.

## Branches

- Branch from an up-to-date `main` and name it `<type>/<ticket-id>-<slug>`, e.g. `feat/42-playlist-crud`. Use `<type>/<slug>` when there is no ticket.
- Keep branches short-lived. Every change reaches `main` through a PR, never a direct push.
- PRs merge with **squash** only. The squash commit takes the **PR title** as its subject, so the PR title follows the commit convention below. Merged branches are deleted automatically.
- Because of squash merges, git still sees your local branch as "not fully merged" afterwards, so `git branch -d` refuses to delete it. Once its PR is merged, clean up with:

  ```sh
  git switch main && git pull --prune
  git branch -vv | awk '/: gone]/{print $1}' | xargs -r git branch -D   # local branches whose remote was deleted
  ```

  Run this yourself: the agent guardrail blocks force-deleting branches.

## Protection on `main`

GitHub enforces these through the `protect-main` ruleset (Settings → Rules):

- Changes land only through a PR, with **1 approving review** from someone other than the author. A new push dismisses earlier approvals, and every review thread must be resolved before merging.
- The CI job **`check`** (`.github/workflows/ci.yml`: oxlint, `oxfmt --check`, `check:gallery`, `check-types`, `bun run test`) must pass.
- History stays linear. Force-pushes and deleting `main` are blocked.
- Repo admins may merge their own PR without an approval (bypass is allowed through PRs only, never by direct push). The bypass also skips the CI check, so wait for `check` to pass. "Who reviews a PR" above says when the lead may use it.

Local guards back this up:

- The husky `pre-push` hook rejects any push to `main`.
- Claude Code loads `.claude/settings.json`, whose `PreToolUse` hook (`.claude/hooks/block-dangerous-git.sh`) blocks agents from pushing to `main`, force-pushing, `reset --hard`, `clean -f`, `branch -D` and discarding the whole working tree. Pushing a feature branch stays allowed so agents can open PRs.

## Commits

[Conventional Commits](https://www.conventionalcommits.org), in English. The scope is the workspace or area touched:

```
<type>(<scope>): <imperative summary>

feat(api): add playlist procedures
fix(web): redirect to login when session expires
chore(repo): bump turbo
docs(docs): document migration policy
```

- Types: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `chore`, `build`, `ci`.
- Scopes: `web`, `api`, `db`, `auth`, `ui`, `config`, `docs`, `repo`. Leave out the scope when a commit spans many workspaces.

The pre-commit hook runs `lint-staged` (`oxlint`, then `oxfmt --write`) on staged files. If it rewrites files, re-stage them and commit again.

## Before opening a PR

- [ ] `bun run check` passes.
- [ ] `bun run check-types` passes.
- [ ] `bun run test` passes, and new procedures have tests (`docs/api.md`).
- [ ] The change was exercised in the running app (`bun run dev`).
- [ ] Schema changes ship with a generated migration (`docs/database.md`).
- [ ] Docs updated in this PR if a convention, layout, script, env variable or gotcha changed (`AGENTS.md`, `docs/*`).
- [ ] The PR body is written with the `pr` skill and links the ticket or spec it closes.
