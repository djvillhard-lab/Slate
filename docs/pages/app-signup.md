# Sign-up inside the iPhone app (3.210.0)

DJ (Dec 3, 2026): "when I manually add a tester, can they just be given TestFlight access so they can begin from the app?"
He doesn't want invite links in Settings for this, and chose "no OK needed" (testers get full access, including 10
Claude summaries a day, right away).

## How it works
- DJ adds the person as a TestFlight tester in App Store Connect. Apple emails them; they install TestFlight and Slate.
- Opening Slate with nobody logged in shows the log-in page (`src/boot/db-shim.js`, `gate("login")`). Inside the app
  (`inApp()`: `SLATE_NATIVE` or the native host) it has a **New here? Set up your Slate** button, which opens the
  same sign-up form as an invite (`gate("signup")` with no invite code).
- The form posts `/api/signup {app: true, name, pass}` with no code. `worker/signup.js` makes the account like an invite
  sign-up (`users/registry`, cap 10) with `via: "app"`, and pushes DJ's phones ("Name joined Slate", from `prefs/push`).
- The walkthrough runs after, as for any new person. Its "Get the iPhone app" step doesn't show in the app.

- 3.331.2 (DJ, Dec 29): within a couple of minutes of opening Slate, a new person's first usage count sends DJ a second push with
  their app version and whether it's the newest. Same tag as the sign-up push, so it replaces it. See docs/pages/status.md.

## Why / limits
- The "in the app" check can be faked from the public site (the repo is public), so app sign-ups are capped for
  everyone together: 10 accounts a day and 30 passcode misses a day (`users/appjoin`, APP_DAY / APP_MISS).
- Web sign-up is still invite only. The invite links in Settings are untouched.
- No iPhone build needed: the log-in page is web code.

## Open
- People (in `232-welcome.js`) labels `via: "app"` people "Added by you"; it should say "Joined in the app". That file
  was held by the app tour thread on Dec 3, so the label change waits for it.
