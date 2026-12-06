# Profile Back is a real back step (Dec 6, 2026)

Eric (Dec 6, on his phone): home, tap your name, then Back "got me stuck in like a loop, and I couldn't even get back to the main
HunChess page". The back button "should be a navigator back button that takes you back to whatever page you were just on".

Cause: your name on home opens your public page, and that page's Back was hard-coded to open your own profile (a new page). Your
profile's Back is a real back step, which landed on your public page again, and so on. Now your public page's Back is the same back
step every other page uses (`pageBack`, front-steps.ts): from "View public profile" it lands on your profile, from your name on home it
lands on home. The check: `e2e/public-profile.spec.ts`, "your own page", now walks Back twice to home and back from your name.
