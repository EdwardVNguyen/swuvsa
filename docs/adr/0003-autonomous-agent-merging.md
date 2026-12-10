# Agents merge their own PRs through an automated gate

The site is built by a software factory: an orchestrator agent picks unblocked `ready-for-agent` issues, an implementor agent builds each one in its own worktree and PR, a fresh reviewer agent reviews it, and the orchestrator squash-merges it with no human approval. A PR can merge only when the `ci` check passes and a reviewer agent has posted a successful `agent-review` commit status on the PR's current head commit, enforced by a ruleset on `main`. Visual review compares the built page with the exported reference screenshots in `handoff/design/reference/`; human Visual QA happens after merge and blocks nothing. The repo was made public so these rulesets are free.

## Consequences

- Every agent acts as the owner's GitHub account, so GitHub cannot tell the owner and the agents apart. The ruleset lets repo admins bypass, so the owner can still push directly; agents are held back by a Claude Code `PreToolUse` hook that blocks agent pushes to `main` and `gh pr merge --admin`, plus changes to the repo's settings and rulesets. Agents may still force-push (with lease) to their own issue branches, which the orchestrator needs after a rebase. The hook protects against agents only; if an agent ever gets past it, the fix is a separate bot account with write but not admin access.
- Nothing technical stops an agent from posting `agent-review` itself, because everyone shares one token. By the rules in `docs/agents/factory.md`, only the reviewer posts it, and the orchestrator re-posts it only after a clean rebase.
- An issue that needs a human gets `ready-for-human` and is parked; the factory keeps working on everything else and stops only when no unblocked `ready-for-agent` issue remains.
