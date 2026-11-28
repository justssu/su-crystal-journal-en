#!/usr/bin/env bash
# Copies this project to ~/Desktop/Surreal Magical Journal1, creates a new public repo on each GitHub account,
# pushes, and enables GitHub Pages (workflow deploy.yml). Needs: git, gh (signed in to both accounts), rsync.
set -euo pipefail
NAME="${REPO_NAME:-surreal-magical-journal1}"
DEST="$HOME/Desktop/Surreal Magical Journal1"
ACCOUNTS=(busrasuhaydar justbusrasu)
SRC="$(cd "$(dirname "$0")/.." && pwd)"

mkdir -p "$DEST"
rsync -a --delete --exclude node_modules --exclude dist --exclude .git "$SRC/" "$DEST/"
cd "$DEST"
[ -d .git ] || git init -q -b main
git add -A
git -c user.name="${GIT_AUTHOR_NAME:-Su}" -c user.email="${GIT_AUTHOR_EMAIL:-noreply@users.noreply.github.com}" commit -q -m "Surreal Magical Journal 1" || true

for acct in "${ACCOUNTS[@]}"; do
  echo "== $acct =="
  gh auth switch -u "$acct"
  if ! gh repo view "$acct/$NAME" >/dev/null 2>&1; then
    gh repo create "$acct/$NAME" --public --description "Surreal Magical Journal 1"
  fi
  git remote remove "origin-$acct" 2>/dev/null || true
  git remote add "origin-$acct" "https://github.com/$acct/$NAME.git"
  git push -u "origin-$acct" main --force-with-lease || git push -u "origin-$acct" main
  # Pages from GitHub Actions
  gh api -X POST "repos/$acct/$NAME/pages" -f build_type=workflow >/dev/null 2>&1 \
    || gh api -X PUT "repos/$acct/$NAME/pages" -f build_type=workflow >/dev/null 2>&1 || true
  sleep 3
  gh run list -R "$acct/$NAME" --limit 1 | grep -q . || gh workflow run deploy.yml -R "$acct/$NAME"
  echo "Live soon: https://$acct.github.io/$NAME/"
done
echo "Folder: $DEST"
