# Sourced by the director's tools: one place for the paths and the session that change with each new director.
# A new director edits DIRECTOR_SESSION here (HANDOFF.md section 2, step 6); the rest works in any container.
REPO=${REPO:-/home/user/chessroyale}
S=${S:-/tmp/claude-0/director}; mkdir -p "$S"
DIRECTOR_SESSION=${DIRECTOR_SESSION:-session_01JuCWRsjucXVmvWfxQAC7Dn}
TOOLS=$(cd "$(dirname "$0")" 2>/dev/null && pwd)
