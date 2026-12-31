# Friends (see a friend's slate)
Last updated: Dec 30, 2026, 4.10.3

DJ (Dec 16): "If you're friends with someone, you can view their slate for the day." He picked "Username, and they say yes"
(both people say yes before either sees the other's slate), and asked for a list of people while typing, an in-app notice
for a new request that's easy to accept, and showing them how to see a friend's slate afterwards.

## Done (3.257.0)
- Server: `worker/friends.js`, POST /api/friends {pass, action}: list, search {q} (2+ letters, up to 8, username / first
  name / id starts with it), ask {user | id}, accept, no, cancel, remove {id}, slate {id, date}. Stored in `users/friends`
  {pairs: {"a|b" sorted: time}, asks: {"from>to": time}} with patchDoc. Asking someone who already asked you = friends.
  Caps: 20 open asks, 50 friends. The test account can list but can't ask, and nobody can find it.
- A friend's slate = their game ids from `alertsets/<day>.people` (tick.py, every 10 minutes; /api/follow right away), one
  small field. Only for a friend; no alertset (a future day) = "isn't ready yet".
- Pushes (their own `<prefix>prefs/push`, like alerts): "X wants to be your friend" on a new ask, "X said yes" on accept.
- 3.257.1 (DJ: "I don't see Drew and Doug listed"): nothing typed = search {q: ""} lists the family under "People you know" (registry entries not via app, plus DJ); part of a name matches; results cached per open.
- App: `src/app/174-friends.js`, styles `src/styles/128-friends.css`. Round two-people button left of Suggestions (carries
  `.ssg-btn`, so all four designs draw it like Suggestions; a dot while someone is asking). Sheet: asks (Accept / No thanks),
  friend chips, the picked friend's slate for the day the slate shows (gameRow "games" cards, + adds to yours, "On yours
  too" tag, Remove with a second tap), Add a friend (type, matches appear, Ask), your username, Waiting for a yes (Cancel).
- Card on top of today's slate: an ask with Accept / No thanks; after a yes (either side), "You and X are friends" with
  "See X's slate" and "Got it" (seen friends in localStorage `slate-frd-seen`; first run on a phone marks all seen).
- The list is asked once when the slate draws, at most every 10 minutes, no timer; the sheet asks again when opened.
- Tour stop "Friends" after Suggestions (234-tour.js). Check with `scripts/shots.py lineup --readonly --frd-demo`.
- 3.330.1: Watching too shows friends (`friendsOf(registry, owner, friendsDoc, meId)` → id: first name, last initial when two share one).
- 4.0.10: Live feed reactions too. Nothing uses a family list now ("People you know" went in 4.25.1).
- 4.0.12 (DJ, Dec 29: "Move add a friend to be a button at top of friends menu"): Add a friend is a full-width button on top
  of the sheet; it opens the name box and your username right under it, and shuts when the sheet closes.
  `frdAddBox` builds it once and `frdFill` redraws only what's below, so typing keeps its focus. People are looked up only
  once it's open.
- 4.10.3 (DJ, Dec 30: picking a friend "shows nothing then loads their slate moving around the buttons and menu"): the sheet
  hangs from the bottom and its height followed what was in it. With friends it now keeps one height (`.frd-tall`); empty cards
  hold the spot (`.frd-sk`), and Remove and "Waiting for a yes" come in with the games. `FRD.slates` is kept while the app is
  open: a slate seen before is drawn at once and asked again once per opening (`FRD.no`), redrawn only if it changed.

- 4.25.1 (DJ, Dec 30: "Friends is listing Drew and Doug for some reason. Beneath where I search"): the "People you know" list from
  3.257.1 is gone. Nobody shows until you type, and the server answers an empty search with no one. Friendships weren't touched.

## Open
- Marquee, light look: quiet buttons in the sheet (Close, No thanks, friend chips) have no outline, so the picked friend doesn't show.
- Tapping the push opens the app, not the Friends sheet.
