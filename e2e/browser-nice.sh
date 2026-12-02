#!/bin/sh
# Chromium for the e2e run, a step below the local server (playwright.config.ts, Dec 2): its session's scheduler group (autogroup) and
# its own nice at +10, which any process may do. Two browsers drawing the town starved the server at the same priority: replies stalled
# for seconds and tests waiting on them failed. Every Chromium process and thread inherits this. The real binary comes from the config.
{ echo 10 > /proc/self/autogroup; } 2>/dev/null
exec nice -n 10 "$E2E_REAL_CHROMIUM" "$@"
