#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Publish this portfolio as its own GitHub repository and enable GitHub Pages.
#
#   bash scripts/publish.sh <repo-name> --public|--private
#
# Examples
#   bash scripts/publish.sh portfolio --public     → github.com/<you>/portfolio, live at
#                                                    https://<you>.github.io/portfolio/
#
# What it does
#   1. Splits the portfolio/ directory into its own commit history (git subtree).
#   2. Creates <owner>/<repo-name> (never changes an existing repository's visibility).
#   3. Pushes the split history to that repository's `main`.
#   4. Enables GitHub Pages from the `main` branch using the bundled workflow.
#
# Notes
#   - Nothing is pushed or made public without the explicit --public / --private flag.
#   - GitHub Pages on a personal account requires a public repository (or a paid plan).
#   - If the repository name is not `portfolio`, update the canonical/og:image URLs in
#     index.html (the script prints the exact sed command for that).
# ---------------------------------------------------------------------------
set -euo pipefail

PORTFOLIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_NAME="${1:-}"
VISIBILITY="${2:-}"

if [[ -z "$REPO_NAME" || ( "$VISIBILITY" != "--public" && "$VISIBILITY" != "--private" ) ]]; then
  echo "usage: bash scripts/publish.sh <repo-name> --public|--private" >&2
  exit 2
fi
VIS="${VISIBILITY#--}"

ROOT="$(git -C "$PORTFOLIO_DIR" rev-parse --show-toplevel)"
PREFIX="${PORTFOLIO_DIR#"$ROOT"/}"

if [[ -z "$PREFIX" || "$PREFIX" == "$PORTFOLIO_DIR" ]]; then
  echo "publish.sh expects the portfolio to live in a subdirectory of a git repository." >&2
  exit 1
fi

OWNER="$(gh api user --jq .login)"
REMOTE="https://github.com/$OWNER/$REPO_NAME.git"

echo "→ Splitting $PREFIX/ into a standalone history…"
SPLIT="$(git -C "$ROOT" subtree split --prefix="$PREFIX" HEAD)"
echo "  head commit: $SPLIT"

echo "→ Creating $OWNER/$REPO_NAME ($VIS)…"
if gh repo view "$OWNER/$REPO_NAME" >/dev/null 2>&1; then
  echo "  repository already exists — leaving its visibility untouched."
else
  gh repo create "$OWNER/$REPO_NAME" --"$VIS" \
    --description "Portfolio of Kush — game systems & web developer" \
    --source=/dev/null >/dev/null 2>&1 || gh repo create "$OWNER/$REPO_NAME" --"$VIS" --description "Portfolio of Kush — game systems & web developer"
fi

echo "→ Pushing to $REMOTE (main)…"
git -C "$ROOT" push "$REMOTE" "$SPLIT:refs/heads/main" --force

echo "→ Enabling GitHub Pages via the bundled workflow…"
gh api --method POST "repos/$OWNER/$REPO_NAME/pages" -f build_type=workflow >/dev/null 2>&1 \
  || gh api --method PUT "repos/$OWNER/$REPO_NAME/pages" -f build_type=workflow >/dev/null 2>&1 \
  || echo "  (Pages may already be configured — check the repository's Settings → Pages.)"
gh workflow run deploy.yml -R "$OWNER/$REPO_NAME" >/dev/null 2>&1 || true

echo
echo "Done. First deployment takes a minute or two."
echo "  Site:      https://$OWNER.github.io/$REPO_NAME/"
echo "  Repository: https://github.com/$OWNER/$REPO_NAME"
if [[ "$REPO_NAME" != "portfolio" ]]; then
  echo
  echo "The canonical and og:image URLs in index.html assume the repository is named 'portfolio'. To update them:"
  echo "  sed -i 's#github.io/portfolio/#github.io/$REPO_NAME/#g' $PORTFOLIO_DIR/index.html"
fi
