# iPhone app update notice

The "New app version … is ready" bar at the top of My lineup, iPhone app only (`src/app/280-ios-bridge.js`, markup `#app-upd` in `src/body.html`).

**Done (3.66.2):** it shows only when a newer build than the one running is *really* in TestFlight. Proof = some person's phone is already running it: every usage count the app sends (`/api/usage`, with its build) raises `stats/app-build` in the worker (`worker/usage.js`), and the bar reads it from `POST /api/usage/app-build`. Before, it trusted the newest "TestFlight: x (N)" line in the changelog plus 35 minutes, so a build stuck in Apple's processing or review was announced (DJ, Nov 16, 2026).

**Trade-off:** the first person to install a build never sees the bar for it (TestFlight tells them itself). If DJ is an internal tester and Drew/Doug external, Drew/Doug can see it while their copy still waits for Apple's beta review.

**Open:** the exact answer is App Store Connect's API (build processing state and beta review per tester group). Needs an App Store Connect API key (issuer id, key id, .p8) saved as worker secrets, which only DJ can make.

## 3.268.2 (Dec 17, 2026)

The "New app version … is ready" banner at the top of the slate (`#app-upd` in `src/body.html`, logic at the end of
`src/app/280-ios-bridge.js`, styles in `styles/050-ux-review.css`). Tap opens TestFlight; ✕ hides it until the next version.

### How it knows (Web 3.268.2, Dec 17, 2026)
`POST /api/usage/app-build` (worker/usage.js) returns two things from `stats/app-build`:
- `build`: the newest build some phone is running (raised by the usage counts). Shown to everyone: proof the build is out,
  external testers (Drew, Doug) included.
- `ver`: the newest app version Xcode Cloud finished for TestFlight. `scripts/appbuild.py` (run by tick.py every 10 min) looks at
  the "Slate | TestFlight | Archive - iOS" check on the newest `ios/` commits on main, waits 15 minutes after it passes for
  Apple's processing, and reads SLATE_VERSION at that commit (the app's version, `ios/ci_scripts/ci_pre_xcodebuild.sh`).
  Only the admin (DJ, an internal tester with no beta review) gets this one, compared with the app's own version.

### Decisions
- DJ (Dec 17): "make sure slate is giving me a banner notice when there is a new testflight version". Before 3.268.2 DJ never
  saw it: he installs first, and the old signal needed someone already running the build.
- Unfolded Duo panes get the running build from the page around them (they didn't before, so no banner there).

### Open
- Not exact: the 15-minute wait is a guess at Apple's processing time. The real answer needs an App Store Connect API key
  in Cloudflare (none yet). The build number isn't known until a phone runs it, so the early banner shows the version only.
