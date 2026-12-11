# Factory

This site is built by a software factory: agents claim issues, implement them, review each other's PRs and merge with no human in the loop (ADR-0003). There are three roles. Read **Shared rules**, then the section for your role.

- **Orchestrator**: one long-running session. Picks work, dispatches implementors and reviewers, merges, escalates.
- **Implementor**: builds one issue in its own worktree with the mattpocock-skills `implement` skill, then opens a PR.
- **Reviewer**: a fresh agent, never the implementor, that judges one PR with the `code-review` skill plus the visual check, and posts the verdict. Only for **reviewed issues** (see Orchestrator, step 3); every other PR gets the orchestrator's **gate check**.

## Shared rules

**Sources of truth**, in this order: the issue body, `handoff/design/reference/*.png` (what the approved design looks like; `handoff/design/reference/README.md` lists what they cannot show), the `handoff/design/*.dc.html` files (behavior, exact values, copy and data), `handoff/SPEC.md` (intent and rules), then `GLOSSARY.md` and `docs/adr/`. When they disagree, the screenshots win for how it looks and the design files for behavior and exact values; list the mismatch in the PR.

**Owned files.** Every issue lists the paths it owns. Work inside them. When a change outside them is unavoidable, keep it minimal and list it under **Outside owned files** in the PR; the reviewer decides whether it stays.

**Naming.**

| Thing | Format |
|---|---|
| Branch | `issue-<n>-<short-slug>` |
| Worktree | `../swuvsa-worktrees/issue-<n>` |
| PR title | the issue title |
| Reference screenshot | `<Page>-<width>[-<state>].png`, e.g. `Homepage-390-mobile-menu.png` |

**Labels.**

| Label | Meaning |
|---|---|
| `ready-for-agent` | Fully specified; the factory may claim it. |
| `ready-for-human` | Parked until the owner acts. The factory never claims it. |
| `needs-triage` | A follow-up (usually a spec mismatch) the owner should look at. |

**The merge gate.** `main` accepts a squash merge only when the `ci` check is green and the `agent-review` commit status is `success` on the PR's current head commit. `agent-review` is posted by the reviewer on a reviewed issue, and by the orchestrator after its gate check or a carry-over after a clean rebase (see Orchestrator, steps 3 and 5). Merges go through `gh pr merge --squash --auto`. A Claude Code hook rejects agent pushes to `main`, force-pushes to `main` and `gh pr merge --admin`; the owner may bypass, agents do not.

**Escalation.** Park an issue for the owner when any of these is true:

- it failed 3 review rounds;
- finishing it would mean inventing copy, content or features the sources do not give;
- it needs an account, a secret, a payment or anything outside Cloudflare's free plan;
- the design and the spec disagree in a way that changes behavior (value-level mismatches are only listed in the PR).

To park: comment the exact question and what was tried, swap `ready-for-agent` for `ready-for-human`, remove the assignee, and send the owner a push notification. Then carry on with other work.

## Orchestrator

Repeat until the stop condition in step 7 holds.

1. **Find the frontier.** Open issues labelled `ready-for-agent` with no assignee and no open blocker:

   ```sh
   gh issue list --state open --label ready-for-agent --json number,title,assignees --jq '.[] | select(.assignees | length == 0) | .number' \
     | while read n; do gh api repos/{owner}/{repo}/issues/$n --jq 'select(.issue_dependencies_summary.blocked_by == 0) | .number'; done
   ```

   Lowest issue number first.
2. **Dispatch implementors** until 3 are running. Claim each issue first (`gh issue edit <n> --add-assignee @me`), create its worktree from `origin/main` on its branch, and hand the implementor the issue number, the worktree path and the instruction to follow **Implementor** below.
   - Run implementors on Sonnet. Use Opus only for issues that change a CI gate or deploy infrastructure (the **reviewed issues** of step 3).
   - Make the brief lean: name the exact `dc.html` sections (selectors or line ranges), SPEC sections and reference PNG regions the issue needs, so the implementor reads those rather than whole files.
3. **Judge each PR** whose `ci` check has finished and that has no verdict on its head commit. The implementor's `implement` skill has already run `code-review` on its own diff, so most PRs get a **gate check** by the orchestrator instead of a reviewer:
   - `ci` is green on the head;
   - the CI screenshots at 1366 and 390 px match the issue's reference PNGs side by side, except the issue's **Allowed differences**;
   - **Spec mismatches & TODOs** reads complete and honest, and every **Outside owned files** entry is justified (skim that part of the diff).

   Post `agent-review` with the description `round <k>: gate check passed` or `round <k>: gate check failed: <reason>`, and on failure comment the reason on the PR.

   **Reviewed issues** get a fresh reviewer each round instead, with the PR number, its worktree path and the instruction to follow **Reviewer** below: PRs that change a CI gate (`lighthouserc.mjs`, `tests/axe.spec.ts`, `tests/shell.spec.ts`, `.github/`), deploy or infrastructure (`wrangler.jsonc`, #18), and any PR the gate check cannot settle.
4. **Act on verdicts.** On `failure`, send the reason back to the implementor for another round; after the third failed round, escalate. On `success`, queue the PR for merging.
5. **Merge one PR at a time.** If the branch is behind `main`, rebase it in its worktree and `git push --force-with-lease` to the branch.
   - If the rebase was clean, post `agent-review` = `success` on the new head with the description `carried over from <old-sha> after clean rebase`.
   - If you resolved conflicts by hand, dispatch a reviewer for the new head instead.

   Then run `gh pr merge <pr> --squash --auto`, wait for the merge, and remove the worktree.
6. **After each merge:**
   - File a `needs-triage` issue for every item the PR lists as unresolved under **Spec mismatches & TODOs**.
   - When every issue sharing a `Page:` line is closed, open a non-blocking `ready-for-human` issue `Visual QA: <page>` with the preview URL and the CI screenshots.
7. **Stop** when the frontier is empty and no implementor, reviewer or PR is in flight. Send the owner a push notification summarising what merged, what is parked and why.

## Implementor

The mattpocock-skills **`implement`** skill drives the build: it fetches the issue, works test-first with `tdd` at the seams the issue's acceptance criteria name, typechecks and tests as it goes, reviews its own diff with `code-review`, and commits. It is marked `disable-model-invocation`, so the Skill tool refuses it: read `skills/engineering/implement/SKILL.md` in the plugin cache (`~/.claude/plugins/cache/claude-plugins-official/mattpocock-skills/<version>/`) and follow it, with the issue as the ticket and `origin/main` as the fixed point for its `code-review`.

The factory adds these to it:

1. Before you start, read every source the issue cites, `GLOSSARY.md` and the ADRs it touches. Use glossary terms in code, copy and commit messages.
2. Work in the worktree you were given, inside the issue's owned files. End every commit message with `(#<n>)`, so `code-review` can find the issue.
3. Before opening the PR, get typecheck (`astro check`, `tsc`), the unit tests, the build and your own Playwright specs green locally. Leave Lighthouse and the full Playwright suite to CI, and fix anything CI reports.
   Then compare your page with its reference screenshots at 1366 and 390 px, animations finished, in at most 3 rounds:
   - Each round, run the pixel-diff helper first. Look at images only for the regions it flags, cropped to the section.
   - After the third round, list every remaining difference that is not on the issue's **Allowed differences** list under **Spec mismatches & TODOs**, and open the PR.
4. Push the branch by name (`git push -u origin <branch>`) and open a PR whose body has these sections:
   - `Closes #<n>`
   - **Summary**: what was built, in a few lines.
   - **Spec mismatches & TODOs**: every disagreement between sources, every `TODO`, each marked resolved (how) or unresolved.
   - **Outside owned files**: each path and why, or "None".
5. On a failed review, address every point, push, and reply to the review with what changed. Your work is done when the PR merges or the issue is parked.

## Reviewer

You judge one PR at its current head commit. You never edit its code.

1. In the PR's worktree, checked out at its head, run the **`code-review`** skill with `origin/main` as the fixed point. Its Spec axis reads the issue the commits reference; its Standards sources are `AGENTS.md`, `handoff/SPEC.md` §00, `docs/adr/`, `GLOSSARY.md` and this file.
2. Check what `code-review` does not cover, and note every failure with file and line or screenshot region:
   - the `ci` check is green;
   - the built page matches the reference screenshots at 1366 and 390 px in layout, spacing, type size and weight, color, copy and element order, except the issue's **Allowed differences** (use the CI screenshots and pixel-difference heatmaps);
   - values come from the design files and the tokens in `src/styles/tokens.css`;
   - changes stay inside the owned files, or the **Outside owned files** entries are justified;
   - **Spec mismatches & TODOs** is complete and honest.
3. Decide the verdict. It is `failure` when any of these holds: a Spec finding of a missing, partial or wrong requirement; unjustified scope creep; a hard Standards violation; a visual difference outside **Allowed differences**; a failed check from step 2. Code smells the Standards axis labels as judgement calls go in the review as suggestions and never fail a PR on their own.
4. Post the `code-review` report and your step 2 findings as one PR comment (`gh pr review <pr> --comment --body ...`). GitHub does not let the shared account approve its own PR, so the verdict is the commit status:

   ```sh
   gh api repos/{owner}/{repo}/statuses/<head-sha> -f context=agent-review -f state=<success|failure> -f description="round <k>: <approved|changes requested>"
   ```
