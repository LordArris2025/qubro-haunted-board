#!/usr/bin/env bash
# Qubro Haunted Board: one-command runner.
# It FIRST stops anything left over from this project (and whatever holds the preview port),
# THEN starts what you asked for. It never touches unrelated processes it cannot tie to
# this folder or to the port.
#
#   ./run.sh            stop old services, build, start local preview (default)
#   ./run.sh stop       only stop old services
#   ./run.sh check      stop, then type check + lint + tests + build + placeholder scan
#   ./run.sh dev        stop, then devvit playtest (live on your test subreddit)
#   ./run.sh deploy     stop, then checks + devvit upload
#   PORT=5000 ./run.sh  use another preview port (default 4173)
#   NO_OPEN=1 ./run.sh  do not open the browser automatically
set -u
cd "$(dirname "$0")"
ROOT="$(pwd)"
PORT="${PORT:-4173}"
MODE="${1:-preview}"

say() { printf '\033[1;36m[qubro]\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m[qubro] %s\033[0m\n' "$*" >&2; exit 1; }

stop_services() {
  say "Stopping old services (this project + port $PORT)..."
  local pids=() p
  # 1) node processes (command line STARTS with node) running this project's tools; a shell that merely mentions them is not matched
  while read -r p; do [ -n "$p" ] && [ "$p" != "$$" ] && pids+=("$p"); done < <(
    pgrep -f "^(node|[^ ]*/node) .*(tools/preview-server\.mjs|devvit playtest|vite(\.js)? build --watch)|^(node|[^ ]*/node) $ROOT/node_modules/" 2>/dev/null | sort -u)
  # 2) whatever is listening on the preview port
  if command -v lsof >/dev/null 2>&1; then
    while read -r p; do [ -n "$p" ] && pids+=("$p"); done < <(lsof -t -iTCP:"$PORT" -sTCP:LISTEN 2>/dev/null)
  elif command -v fuser >/dev/null 2>&1; then
    for p in $(fuser "$PORT"/tcp 2>/dev/null); do pids+=("$p"); done
  fi
  # never kill ourselves or anything that started us
  # (including every ancestor shell, so a wrapper that merely mentions these names is safe)
  local keep=" $$ " found=0 a="$PPID"
  while [ -n "$a" ] && [ "$a" -gt 1 ] 2>/dev/null; do
    keep="$keep$a "
    a="$(ps -o ppid= -p "$a" 2>/dev/null | tr -d ' ')"
  done
  for p in $(printf '%s\n' "${pids[@]:-}" | sort -u); do
    case "$keep" in *" $p "*) continue ;; esac
    kill -0 "$p" 2>/dev/null || continue
    say "  stopping PID $p: $(ps -o args= -p "$p" 2>/dev/null | cut -c1-90)"
    kill "$p" 2>/dev/null; found=1
  done
  [ "$found" = 1 ] && sleep 1
  for p in $(printf '%s\n' "${pids[@]:-}" | sort -u); do
    case "$keep" in *" $p "*) continue ;; esac
    kill -0 "$p" 2>/dev/null && { say "  force stopping PID $p"; kill -9 "$p" 2>/dev/null; }
  done
  [ "$found" = 0 ] && say "  nothing to stop."
  return 0
}

open_browser() {
  # wait until the preview answers, then open the default browser (Linux, Mac, WSL, Git Bash)
  local url="$1" i
  for i in $(seq 1 60); do
    curl -s -o /dev/null "$url" 2>/dev/null && break
    sleep 0.5
  done
  if   command -v xdg-open  >/dev/null 2>&1; then xdg-open "$url" >/dev/null 2>&1 &
  elif command -v open      >/dev/null 2>&1; then open "$url" >/dev/null 2>&1 &
  elif command -v wslview   >/dev/null 2>&1; then wslview "$url" >/dev/null 2>&1 &
  elif command -v cmd.exe   >/dev/null 2>&1; then cmd.exe /c start "" "$url" >/dev/null 2>&1 &
  elif command -v start     >/dev/null 2>&1; then start "$url" >/dev/null 2>&1 &
  else say "Could not auto-open a browser. Open this yourself: $url"; fi
}

need_node() {
  command -v node >/dev/null 2>&1 || die "Node.js is not installed. Install Node 22 or newer."
  local major; major="$(node -p 'process.versions.node.split(".")[0]')"
  [ "$major" -ge 22 ] || die "Node $major found; Node 22 or newer is required (see .nvmrc)."
}

ensure_deps() {
  if [ ! -d node_modules ]; then
    say "Installing dependencies (first time only; can take 3-10 minutes, the spinner is normal)..."
    npm install --no-audit --no-fund --loglevel=http || die "npm install failed"
  fi
}

checks() {
  say "Type check...";  npm run -s test:types || die "type check failed"
  say "Lint...";        npm run -s lint       || die "lint failed"
  say "Tests...";       npm run -s test:unit  || die "tests failed"
  say "Build...";       npm run -s build      || die "build failed"
}

stop_services
[ "$MODE" = "stop" ] && { say "Done."; exit 0; }

need_node
ensure_deps

case "$MODE" in
  preview)
    say "Building..."; npm run -s build || die "build failed"
    say "Preview: http://localhost:$PORT/splash.html  (opens your browser; Ctrl+C to stop; local only, not Reddit)"
    if [ "${NO_OPEN:-0}" != "1" ]; then open_browser "http://localhost:$PORT/splash.html" & fi
    PORT="$PORT" exec node tools/preview-server.mjs ;;
  check)
    checks
    say "Documents vs code consistency:"
    npm run -s check:docs || die "document check failed"
    say "(Before you submit also run: npm run fill, then npm run check:final)"
    say "All checks passed." ;;
  dev)
    say "Starting devvit playtest (needs: npx devvit login)..."
    exec npm run dev ;;
  deploy)
    checks
    say "Uploading to Reddit (needs: npx devvit login)..."
    exec npx devvit upload ;;
  *) die "Unknown mode '$MODE'. Use: preview | stop | check | dev | deploy" ;;
esac
