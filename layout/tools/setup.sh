#!/bin/sh
# Puts the watch's tools into a checkout of main (never committed there): sh layout/tools/setup.sh <checkout>
# Then, in the checkout, after TOWN_DOUBLED=1 npm run build:
#   E2E_PREBUILT=1 STILLS_OUT=<out> npx playwright test -c scripts/screen-stills/playwright.config.ts watch-layout --workers 3 --retries 1
#   node scripts/screen-stills/watch-sheet.mjs <out>          STILLS_THEME=dark for dark, STILLS_SIZES=<id,id> for some sizes
set -e
H=$(cd "$(dirname "$0")" && pwd); D="$1/scripts/screen-stills"
cp "$H"/shots.ts "$H"/nine.ts "$H"/probe.ts "$D"/; for f in "$H"/watch-*.ts; do case "$f" in *.spec.ts) ;; *) cp "$f" "$D"/;; esac; done
cp "$H"/watch-scenes.mjs "$H"/look.mjs "$H"/watch-*.spec.ts "$D"/
sed -e 's#"../../e2e/viewports.ts"#"./nine.ts"#' \
    -e 's#^import { SIX#import { watchMeasure } from "./watch-measure.ts";\nimport { SIX#' \
    -e 's#size: v.id, url: page.url(), ...m, ...extra#size: v.id, url: page.url(), ...m, watch: await watchMeasure(page), ...extra#' \
    -e 's#await expect(page.locator(".tw-strip").first()).toContainText("Floor 1".*#await expect(page.getByText("Floor 1").first()).toBeVisible({ timeout: 30_000 });#' \
    -e 's#name: "Sign in to play online" }#name: "Sign in or sign up" }#' \
    "$D/layout.spec.ts" > "$D/watch-layout.spec.ts"
sed -e 's#^const SIZES = .*#const SIZES = ["small-phone-360x640","phone-390x844","big-phone-430x932","tablet-768x1024","tablet-across-1024x768","small-window-900x700","laptop-1366x768","eric-laptop-1536x730","desktop-1920x1080"];#' \
    "$D/layout-sheet.mjs" > "$D/watch-sheet.mjs"
