#!/usr/bin/env bash
# PreToolUse guard for Bash: keeps agents behind the factory merge gate (docs/adr/0003).
# Blocks pushes to main, admin merges, and changes to repo settings, rulesets or branch protection.
# Pushes to issue branches, including --force-with-lease after a rebase, stay allowed.
# Only Claude Code sessions run this hook; the owner's own terminal is unaffected.

input=$(cat)
cmd=$(jq -r '.tool_input.command // ""' <<<"$input")
cwd=$(jq -r '.cwd // ""' <<<"$input")

deny() {
  echo "Blocked by .claude/hooks/guard-main.sh: $1. Changes reach main only through a PR and the merge gate; see docs/agents/factory.md." >&2
  exit 2
}

# Resolve a path the way the shell would from directory $2.
resolve_dir() {
  local target=${1//[\"\']/}
  target=${target/#\~/$HOME}
  [[ $target == /* ]] && echo "$target" || echo "$2/$target"
}

# The directory each command runs in: the session's cwd, moved by any `cd <dir>` earlier in the chain.
dir=${cwd:-.}

# Check each command of a chain (&&, ||, ;, |, newlines) on its own.
while IFS= read -r seg; do
  if [[ $seg =~ ^[[:space:]]*cd[[:space:]]+([^[:space:]]+)[[:space:]]*$ ]]; then
    dir=$(resolve_dir "${BASH_REMATCH[1]}" "$dir")
    continue
  fi
  seg=" $seg "

  if [[ $seg =~ [[:space:]]git([[:space:]]+-C[[:space:]]+[^[:space:]]+)*[[:space:]]+push[[:space:]] ]]; then
    # An explicit main ref anywhere: "main", "HEAD:main", "+main", ":main", "refs/heads/main".
    if [[ $seg =~ [[:space:]:+/]main[[:space:]] ]]; then
      deny "push to main"
    fi
    if [[ $seg =~ [[:space:]]--(all|mirror)[[:space:]] ]]; then
      deny "push of all branches, which includes main"
    fi
    # No refspec given: git pushes the current branch of the directory it runs in, so check whether that is main.
    pushdir=$dir
    if [[ $seg =~ [[:space:]]git[[:space:]]+-C[[:space:]]+([^[:space:]]+) ]]; then
      pushdir=$(resolve_dir "${BASH_REMATCH[1]}" "$dir")
    fi
    args=$(sed -E 's/.*[[:space:]]push[[:space:]]//' <<<"$seg")
    positional=0
    for word in $args; do
      [[ $word == -* ]] || positional=$((positional + 1))
    done
    if (( positional <= 1 )); then
      branch=$(git -C "$pushdir" branch --show-current 2>/dev/null)
      [[ $branch == main ]] && deny "push while on main"
    fi
  fi

  if [[ $seg =~ [[:space:]]gh[[:space:]]+pr[[:space:]]+merge[[:space:]] && $seg =~ [[:space:]]--admin[[:space:]] ]]; then
    deny "admin merge, which skips the merge gate"
  fi

  if [[ $seg =~ [[:space:]]gh[[:space:]]+repo[[:space:]]+(edit|delete|rename|archive)[[:space:]] ]]; then
    deny "change to repo settings"
  fi

  if [[ $seg =~ [[:space:]]gh[[:space:]]+api[[:space:]] ]]; then
    mutating=0
    [[ $seg =~ [[:space:]](-X|--method)[[:space:]]*(POST|PUT|PATCH|DELETE|post|put|patch|delete)[[:space:]] ]] && mutating=1
    [[ $seg =~ [[:space:]](-f|-F|--field|--raw-field|--input)[[:space:]] ]] && mutating=1
    if (( mutating )); then
      if [[ $seg =~ /rulesets || $seg =~ /branches/[^[:space:]]*/protection ]]; then
        deny "change to rulesets or branch protection"
      fi
      # The repo resource itself (repos/OWNER/REPO with nothing after it) holds the repo settings.
      if [[ $seg =~ repos/[^/[:space:]]+/[^/[:space:]?]+[[:space:]?] ]]; then
        deny "change to repo settings"
      fi
    fi
  fi
done < <(perl -pe 's/(&&|\|\||;|\|)/\n/g' <<<"$cmd")

exit 0
