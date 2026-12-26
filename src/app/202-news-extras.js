  // News extras (3.104.0): free headlines before a page is generated, earlier days, and a link from a top story to its article.
  // Nothing here asks Claude for anything: headlines are ESPN's and The Athletic's own feeds, earlier days are pages already saved.
  (function () { var st = document.createElement("style"); st.id = "nwx-css"; st.textContent =
    ".nwx-note { margin: 4px 0 16px; font-size: 13px; color: var(--dim); }" +
    ".nwx-days { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 24px; }" +
    ".nwx-day { position: relative; display: inline-flex; flex-direction: column; justify-content: center; min-height: 44px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); color: var(--ink); font: inherit; font-size: 15px; font-weight: 700; overflow: hidden; }" +
    ".nwx-day > span { font-size: 12px; font-weight: 600; color: var(--dim); }" +
    ".nwx-day.none { color: var(--dim); }" +
    ".nwx-back { display: block; width: 100%; min-height: 44px; margin: 0 0 12px; text-align: left; }" +
    ".nwx-link { display: inline-block; margin-top: 6px; font-size: 13px; font-weight: 700; color: var(--accent); text-decoration: none; min-height: 28px; }";
    document.head.appendChild(st); })();
  var nwx = { past: null, days: null, daysFor: "" };
