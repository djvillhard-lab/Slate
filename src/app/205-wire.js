  // Injuries, trades and signings on News (3.114.0, DJ: "injury news, trades and signings"; DJ picked the News page).
  // Press Box: "Injuries and moves" for the person's own teams. A league tab: the newest on that league's injury
  // report, and its trades and signings. All of it is ESPN's free injury report and transaction list, trimmed by the
  // worker (/api/wire, worker/wire.js, kept 20 minutes). No Claude, nothing estimated: statuses and lines are ESPN's.
  (function () { var st = document.createElement("style"); st.id = "wire-css"; st.textContent =
    ".wr-team { display: grid; gap: 0; padding-bottom: 4px; }" +
    ".wr-row { display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 8px; align-items: start; padding: 7px 0; border-top: 1px solid var(--hair); }" +
    ".wr-row:first-of-type { border-top: 0; }" +
    ".wr-row .nx-pill { margin-top: 1px; white-space: nowrap; }" +
    ".wr-tx { display: grid; gap: 2px; min-width: 0; }" +
    ".wr-tx b { font-size: 14px; font-weight: 800; color: var(--ink); line-height: 1.25; }" +
    ".wr-tx b i { font-style: normal; font-weight: 700; color: var(--dim); }" +
    ".wr-tx span { font-size: 13.5px; line-height: 1.38; color: var(--head); }" +
    ".wr-tx small { font-size: 12px; color: var(--dim); }" +
    ".wr-sub { margin: 14px 0 6px; font-size: 13px; font-weight: 800; color: var(--dim); }" +
    ".wr-none { margin: 2px 0 10px; font-size: 13px; color: var(--dim); }" +
    ".nx .wr-more { margin-top: 2px; }";
    document.head.appendChild(st); })();
  var WIRE_LGS = ["nfl", "nba", "nhl", "mlb", "wnba"];
  var wire = { d: {}, at: {}, busy: {}, more: {} };
  var WIRE_DAY = 86400000;
  // one transaction line holds several moves ("Signed X. Waived Y."): split at each new move
  var WIRE_VERBS = "Signed|Re-signed|Placed|Released|Waived|Activated|Reinstated|Claimed|Traded|Acquired|Agreed|Designated|Recalled|Optioned|Assigned|Promoted|Elevated|Sent|Selected|Exercised|Declined|Outrighted|Removed|Transferred|Named|Hired|Fired|Fined|Suspended|Converted|Terminated|Purchased|Returned|Loaned|Granted|Announced|Extended";
  var WIRE_SPLIT = new RegExp("\\.\\s+(?=(?:" + WIRE_VERBS + ")\\b)");
  // injury order: out for the longest first
  var WIRE_ST = ["Injured Reserve", "Out", "Suspension", "Doubtful", "Questionable", "Day-To-Day"];
