#!/usr/bin/env bash
# Deathloom fork (30 Dec 2026, idea J1): when a data or pin job opens a new PR, older open PRs
# from the same job (same branch prefix) get the label "superseded" and a one-line comment
# naming the new PR, so the PR list shows which one to merge. Nothing is closed or deleted.
# Use: .github/scripts/label-superseded.sh <branch prefix, e.g. data-refresh/> <new branch>
set -euo pipefail
prefix="$1"; newbranch="$2"
new=$(gh pr list --head "$newbranch" --state open --json number --jq '.[0].number // empty')
[[ -n "$new" ]] || { echo "No open PR for $newbranch"; exit 0; }
gh label create superseded --color BFD4F2 --description "A newer PR from the same job replaces this one" >/dev/null 2>&1 || true
gh pr list --state open --limit 100 --json number,headRefName,labels \
  --jq ".[] | select(.headRefName | startswith(\"$prefix\")) | select(.number != $new) | select([.labels[].name] | index(\"superseded\") | not) | .number" |
while read -r old; do
  gh pr edit "$old" --add-label superseded >/dev/null
  gh pr comment "$old" --body "Replaced by #$new (newer run of the same job). Merge #$new instead; this one can be closed." >/dev/null
  echo "PR #$old marked superseded by #$new"
done
