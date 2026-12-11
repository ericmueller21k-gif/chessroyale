#!/bin/sh
# Waits until a helper's PR body (notes/pr-body-<job>.md) is on claude/director-notes, then says so. Usage: watch-body.sh <job>
. "$(dirname "$0")/env.sh"
until git -C "$REPO" fetch -q origin claude/director-notes 2>/dev/null && git -C "$REPO" cat-file -e "origin/claude/director-notes:notes/pr-body-$1.md" 2>/dev/null; do sleep 60; done
echo "pr-body-$1.md is in"
