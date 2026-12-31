#!/bin/bash
# Sets up MJ Dates on a Mac. Run the steps in order:
#   install.sh build                      compiles the app and makes a private key (the key is never printed)
#   install.sh run list                   lists calendars; macOS asks for calendar access the first time
#   install.sh choose "<ids>" "<ids>"     comma-separated ids: first the "unavailable" calendars, then the "request" ones
#   install.sh run check                  shows the marks without sending
#   install.sh key                        copies the key to the clipboard, to paste into Vercel as DATES_KEY
#   install.sh run send                   sends the marks once
#   install.sh schedule                   sends every six hours from now on
#   install.sh remove                     stops the schedule and deletes the app, its settings and its key
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
app="$HOME/Applications/MJ Dates.app"; data="$HOME/Library/Application Support/MJ Dates"
name=ca.eventsbymj.dates; agent="$HOME/Library/LaunchAgents/$name.plist"
address=https://www.eventsbymj.ca/api/dates

list() { local out= id; IFS=, read -ra ids <<< "$1"; for id in ${ids[@]+"${ids[@]}"}; do out+="${out:+,}\"${id// /}\""; done; echo "[$out]"; }

case "${1:-}" in
build)
  mkdir -p "$app/Contents/MacOS" "$data"; chmod 700 "$data"
  cp "$here/Info.plist" "$app/Contents/Info.plist"
  swiftc -O "$here/main.swift" -o "$app/Contents/MacOS/MJDates"
  codesign --force --sign - "$app"
  [ -s "$data/key" ] || (umask 077; openssl rand -hex 32 > "$data/key")
  echo "Built." ;;
run)
  # Opened as its own app, so macOS asks for access on behalf of MJ Dates and not the terminal
  : > "$data/out.txt"; : > "$data/err.txt"
  open -W -n --stdout "$data/out.txt" --stderr "$data/err.txt" "$app" --args "$2"
  cat "$data/out.txt" "$data/err.txt" ;;
choose)
  (umask 077; printf '{"unavailable":%s,"request":%s,"address":"%s","key":"%s"}\n' "$(list "$2")" "$(list "$3")" "$address" "$(cat "$data/key")" > "$data/settings.json")
  echo "Saved." ;;
key) tr -d '\n' < "$data/key" | pbcopy; echo "The key is on the clipboard." ;;
schedule)
  mkdir -p "$(dirname "$agent")"
  cat > "$agent" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$name</string>
<key>ProgramArguments</key><array><string>$app/Contents/MacOS/MJDates</string><string>send</string></array>
<key>RunAtLoad</key><true/>
<key>StartInterval</key><integer>21600</integer>
<key>StandardOutPath</key><string>$data/last.txt</string>
<key>StandardErrorPath</key><string>$data/errors.txt</string>
</dict></plist>
P
  launchctl bootout "gui/$(id -u)/$name" 2>/dev/null || true
  launchctl bootstrap "gui/$(id -u)" "$agent"; echo "Scheduled." ;;
remove) launchctl bootout "gui/$(id -u)/$name" 2>/dev/null || true; rm -f "$agent"; rm -rf "$app" "$data"; echo "Removed." ;;
*) sed -n '2,11p' "$0" ;;
esac
