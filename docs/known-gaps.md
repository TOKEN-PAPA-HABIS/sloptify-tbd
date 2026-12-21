# Known gaps

Things that are missing, stale or undecided. Check here before assuming something exists. When you close a gap, delete its entry in the same PR, and record an ADR if closing it involved a real decision.

| Gap                                | Detail                                                                                                                                                                | Next step                                                                       |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| No test runner set up              | `bun test` is chosen (ADR 0008), but there are no test files, no `test` task in `turbo.json` and no root script; the `tdd` and `implement` skills assume tests exist. | Add the `test` task and root script in the PR that adds the first test.         |
| Template home page                 | The home page still shows the Better-T-Stack banner, and the routes are still the template's `/login` and `/dashboard`.                                               | Replace them with the routes in `docs/product-brief.md` 6.2 as features land.   |
| No server-side oRPC client         | Server components cannot fetch router data in-process yet.                                                                                                            | Add it with the first feature that needs it (`docs/api.md` → Server-side data). |
| `README.md` describes the template | The README gives a short human overview; the competition requires nine sections (see `docs/product-brief.md` 2.2).                                                    | Expand it as features land, at the latest before submission.                    |
