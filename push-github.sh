#!/bin/bash
# Push this project to GitHub. Put this file inside the qubro-haunted-board folder, then run:
#   bash push-github.sh "short message about what changed"
set -e
cd "$(dirname "$0")"

NAME="LordArris2025"
EMAIL="193379690+LordArris2025@users.noreply.github.com"
REMOTE="https://github.com/LordArris2025/qubro-haunted-board.git"
MSG="${1:-Update Qubro Haunted Board}"

if [ ! -f devvit.json ]; then
  echo "This is not the Qubro folder (devvit.json not found). Stopped."; exit 1
fi

[ -d .git ] || git init -q
git config user.name "$NAME"
git config user.email "$EMAIL"
git branch -M main
git remote remove origin 2>/dev/null || true
git remote add origin "$REMOTE"

# files that must never be tracked (they may have been added before .gitignore listed them)
git rm -r -q --cached --ignore-unmatch .vscode .env .DS_Store node_modules dist >/dev/null 2>&1 || true
git add -A
if git diff --cached --quiet; then
  echo "Nothing new to commit."
else
  git commit -q -m "$MSG"
  echo "Committed: $MSG"
fi

git push -u origin main
echo "Done: https://github.com/LordArris2025/qubro-haunted-board"
