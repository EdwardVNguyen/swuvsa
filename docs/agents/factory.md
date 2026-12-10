# Factory

This site is built by a software factory: agents claim issues, implement them, review each other's PRs and merge with no human in the loop (ADR-0003). There are three roles. Read **Shared rules**, then the section for your role.

- **Orchestrator**: one long-running session. Picks work, dispatches implementors and reviewers, merges, escalates.
- **Implementor**: builds one issue in its own worktree and opens a PR.
- **Reviewer**: a fresh agent, never the implementor, that judges one PR and posts the verdict.

## Shared rules

**Sources of truth**, in this order: the issue body, `handoff/design/reference/*.png` (what the approved design looks like), the `handoff/design/*.dc.html` files (exact values, copy and data), `handoff/SPEC.md` (intent and rules), then `GLOSSARY.md` and `docs/adr/`. If the design and the spec disagree, the design wins and the mismatch is listed in the PR.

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

**The merge gate.** `main` accepts a squash merge only when the `ci` check is green and the `agent-review` commit status is `success` on the PR's current head commit. Only a reviewer posts `agent-review`, except for the orchestrator's carry-over after a clean rebase (see Orchestrator, step 5). Merges go through `gh pr merge --squash --auto`. A Claude Code hook rejects agent pushes to `main`, force-pushes to `main` and `gh pr merge --admin`; the owner may bypass, agents do not.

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
2. **Dispatch implementors** until 3 are running. Claim each issue first (`gh issue edit <n> --add-assignee @me`), create its worktree from `origin/main` on its branch, and hand the implementor the issue number and worktree path.
3. **Dispatch a reviewer** for every PR whose `ci` check has finished and that has no verdict on its head commit. Use a fresh agent each round.
4. **Act on verdicts.** On `failure`, send the review back to the implementor for another round; after the third failed round, escalate. On `success`, queue the PR for merging.
5. **Merge one PR at a time.** If the branch is behind `main`, rebase it in its worktree and `git push --force-with-lease` to the branch.
   - If the rebase was clean, post `agent-review` = `success` on the new head with the description `carried over from <old-sha> after clean rebase`.
   - If you resolved conflicts by hand, dispatch a reviewer for the new head instead.

   Then run `gh pr merge <pr> --squash --auto`, wait for the merge, and remove the worktree.
6. **After each merge:**
   - File a `needs-triage` issue for every item the PR lists as unresolved under **Spec mismatches & TODOs**.
   - When every issue sharing a `Page:` line is closed, open a non-blocking `ready-for-human` issue `Visual QA: <page>` with the preview URL and the CI screenshots.
7. **Stop** when the frontier is empty and no implementor, reviewer or PR is in flight. Send the owner a push notification summarising what merged, what is parked and why.

## Implementor

1. Read the issue, every source it cites, `GLOSSARY.md` and the ADRs it touches. Use glossary terms in code, copy and commit messages.
2. Build the issue inside its owned files, in the worktree you were given.
3. Run every check that `.github/workflows/ci.yml` runs and get them all green locally. Compare your page with its reference screenshots at 1366 and 390 px, animations finished, until every difference is either fixed or on the issue's **Allowed differences** list.
4. Push the branch and open a PR whose body has these sections:
   - `Closes #<n>`
   - **Summary**: what was built, in a few lines.
   - **Spec mismatches & TODOs**: every disagreement between sources, every `TODO`, each marked resolved (how) or unresolved.
   - **Outside owned files**: each path and why, or "None".
5. On a failed review, address every point, push, and reply to the review with what changed. Your work is done when the PR merges or the issue is parked.

## Reviewer

You judge one PR at its current head commit. You never edit its code.

1. Read the issue, the diff, the sources the issue cites and the CI results, including the screenshots and pixel-difference heatmaps against the reference images.
2. Check each of these and note every failure with file and line or screenshot region:
   - every acceptance criterion in the issue is met;
   - the built page matches the reference screenshots at 1366 and 390 px in layout, spacing, type size and weight, color, copy and element order, except the issue's **Allowed differences**;
   - values come from the design files and the tokens in `src/styles/tokens.css`;
   - changes stay inside the owned files, or the **Outside owned files** entries are justified;
   - the code reads like the surrounding code and uses glossary terms;
   - **Spec mismatches & TODOs** is complete and honest.
3. Post the review as a PR comment (`gh pr review <pr> --comment --body ...`). GitHub does not let the shared account approve its own PR, so the verdict is the commit status:

   ```sh
   gh api repos/{owner}/{repo}/statuses/<head-sha> -f context=agent-review -f state=<success|failure> -f description="round <k>: <approved|changes requested>"
   ```

   Post `success` only when every check in step 2 passes.
