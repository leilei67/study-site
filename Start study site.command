#!/bin/zsh -l
# Double-click to start the study site and open it. Close this window to stop it.
cd "$(dirname "$0")" || exit 1
url=http://localhost:3100
if curl -s -o /dev/null "$url"; then open "$url"; exit; fi
(until curl -s -o /dev/null "$url"; do sleep 1; done; open "$url") &
exec npm run dev
