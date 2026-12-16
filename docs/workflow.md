# Workflow

How work moves from an idea to a merged PR. Specs and tickets live in GitHub Issues (`docs/agents/issue-tracker.md`).

## Skill pipeline

The official path for a feature:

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
- The CI job **`check`** (`.github/workflows/ci.yml`: oxlint, `oxfmt --check`, `check-types`) must pass.
- History stays linear. Force-pushes and deleting `main` are blocked.
- Repo admins may merge their own PR without an approval (bypass is allowed through PRs only, never by direct push). Use this for solo maintenance, not for feature work.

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
- [ ] The change was exercised in the running app (`bun run dev`).
- [ ] Schema changes ship with a generated migration (`docs/database.md`).
- [ ] Docs updated in this PR if a convention, layout, script, env variable or gotcha changed (`AGENTS.md`, `docs/*`).
- [ ] The PR body is written with the `pr` skill and links the ticket or spec it closes.
