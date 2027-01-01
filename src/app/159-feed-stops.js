  // ---------- Live feed: small lines for stoppages (DJ, Jan 1, 2027: "a small line for commercials and other stoppages of play") ----------
  // One slim line between plays, not a card: TV timeouts, replay reviews, injuries, hockey whistles and soccer delays. Every line is
  // something ESPN marked. A commercial it doesn't mark (college football and the NBA mark none) gets no line: a gap between plays
  // isn't proof of one. Runs after the plays are drawn (fxDecorate, 153), from the same delayed summary, so it waits out the delay.
  function fsLine(ic, text, when, pid) {
    var p = el("p", "fs-line"); if (pid) p.setAttribute("data-id", pid);
    var i = el("span", "fs-i", ic); i.setAttribute("aria-hidden", "true"); p.appendChild(i); p.appendChild(el("b", null, text)); if (when) p.appendChild(el("span", "fs-w", when));
    return p;
  }
  // a replay review written into a football play's own text: what was looked at, and the result once ESPN has it
  function fsReview(tx) {
    var m, res = function (r) { return /overturn|revers/i.test(r || "") ? "overturned" : /upheld|confirm|stand/i.test(r || "") ? "upheld" : ""; }, say = function (who, what, r) { what = what.trim(); return who + ": " + what.charAt(0).toLowerCase() + what.slice(1) + (r ? ", " + r : ""); };
    if ((m = /under (?:automatic |further )?review\s*-\s*"([^"]+)"\.?\s*(?:CALL (UPHELD|OVERTURNED|CONFIRMED|STANDS))?/i.exec(tx))) return say("Replay review", m[1], res(m[2]));
    if ((m = /The Replay Official reviewed the (.+?) ruling, and the play was (\w+)/i.exec(tx))) return say("Replay review", m[1], res(m[2]));
    if ((m = /(?:^|[.)]\s+)([A-Z][A-Za-z0-9 ]*?) challenged the (.+?) ruling, and the play was (\w+)/.exec(tx))) return say(m[1] + " challenge", m[2], res(m[3]));
    return "";
  }
  // hockey's whistles, in plain words. rank: the higher one leads when two share a moment (an icing that becomes a TV timeout)
  function fsWhistle(tx, g) {
    var t = String(tx || "").trim(), m, tm = function (v) { return short(g, /^h/i.test(v) ? "home" : "away"); };
    if (/^tv timeout/i.test(t)) return { r: 4, i: "\ud83d\udcfa", t: "TV timeout" };
    if ((m = /^timeout\s*-\s*(home|vis)/i.exec(t))) return { r: 3, i: "\u23f8\ufe0f", t: "Timeout, " + tm(m[1]) };
    if ((m = /^challenge (hm|home|vis)\w*\s*-\s*(.+)$/i.exec(t))) return { r: 3, i: "\ud83d\udd0d", t: tm(m[1]) + " challenge: " + m[2].replace(/off-side/i, "offside").replace(/\s+-\s+/g, ", ") };
    if (/video review/i.test(t)) return { r: 2, i: "\ud83d\udd0d", t: "Video review" };
    var W = [[/^icing/i, "Icing"], [/^off-?side/i, "Offside"], [/^goalie stopped|^puck frozen - goalie|^goalie puck frozen/i, "Goalie holds the puck"], [/^puck frozen/i, "Puck frozen"], [/^puck in netting/i, "Puck in the netting"], [/^puck in (penalty )?bench/i, "Puck in the benches"], [/^puck in crowd/i, "Puck in the crowd"], [/^hand pass/i, "Hand pass"], [/^high stick/i, "Played with a high stick"], [/^net dislodged/i, "Net knocked loose"], [/^on-ice official/i, "Stopped by an official"]];
    for (var k = 0; k < W.length; k++) if (W[k][0].test(t)) return { r: 1, i: "\u23f8\ufe0f", t: W[k][1] };
    return t ? { r: 1, i: "\u23f8\ufe0f", t: t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() } : null;
  }
  function fsDraw(body, g, sum) {
    var list = body.querySelector(".fd-list"), sp = BX_SPORT[g.league]; if (!list || FD.scOnly || FX.pl) return;
    var cards = {}; Array.prototype.forEach.call(list.children, function (c) { var id = c.getAttribute("data-id"); if (id && c.classList.contains("fd-play")) cards[id] = c; });
    // a card that only says play stopped becomes the line, in the same place
    var swap = function (c, ic, text) { var w = c.querySelector(".fd-ph > span"), l = fsLine(ic, text, w ? w.textContent.trim() : "", c.getAttribute("data-id")); c.parentNode.replaceChild(l, c); };
    if (sp === "football") {
      var ds = (sum.drives || {}).previous || [], cur = (sum.drives || {}).current, ps = [], had = {}; if (cur) ds = ds.filter(function (d) { return d.id !== cur.id; }).concat([cur]);
      ds.forEach(function (d) { (d.plays || []).forEach(function (p) { var id = String(p.id || p.sequenceNumber); if (!had[id]) { had[id] = 1; ps.push(p); } }); });
      ps.forEach(function (p, k) {
        var c = cards[String(p.id || p.sequenceNumber)], ty = String((p.type || {}).text || ""), tx = String(p.text || "").replace(/\s+/g, " "); if (!c) return;
        // the NFL's "Official Timeout" is its TV break, but after an injury it can be the trainers' time
        if (/^official timeout/i.test(ty)) { var hurt = k && / was injured during the play/i.test(String(ps[k - 1].text || "")); swap(c, hurt ? "\u23f8\ufe0f" : "\ud83d\udcfa", hurt ? "Official timeout" : "TV timeout"); return; }
        // college's two-minute timeout belongs to neither team, but ESPN files it under one. On the text, so the NFL's ("at 02:00", beside its own two-minute warning) stays as it is
        if (/^timeout$/i.test(ty) && /^Timeout .+, clock 0?2:00\b/i.test(tx) && /^[24]$/.test(String((p.period || {}).number))) { swap(c, "\u23f1\ufe0f", "Two-minute timeout"); return; }
        // these sit in the play's own text, which ESPN adds to afterwards: behind a delay they wait for the next play, so a result never shows early
        if (fdDelay(g.id) > 0 && k === ps.length - 1) return;
        var rv = fsReview(tx), inj = /#\d+ ([A-Z][A-Za-z]{0,2})\.\s?([^#.(]+?) injured on the play/.exec(tx);   // the NFL's injury note is already on the play's card
        if (rv) list.insertBefore(fsLine("\ud83d\udd0d", rv), c);
        if (inj) list.insertBefore(fsLine("\ud83e\ude79", "Injury: " + inj[1] + ". " + inj[2].trim()), c);
      });
    } else if (sp === "bball") {
      (sum.plays || []).forEach(function (p) { var c = cards[hpPid(p)]; if (c && /^official ?(tv)? ?time ?out/i.test(String((p.type || {}).text || ""))) swap(c, "\ud83d\udcfa", "TV timeout"); });
    } else if (sp === "hockey") {
      var at = null, grp = null, po = Number((((sum.header || {}).season) || {}).type) === 3;
      (sum.plays || []).forEach(function (p) {
        var id = hpPid(p), ty = String((p.type || {}).text || ""); if (cards[id]) { at = cards[id]; grp = null; return; }
        if (!/^stoppage$/i.test(ty) || !at) return; var w = fsWhistle(p.text, g); if (!w) return;
        var n = Number((p.period || {}).number) || 0, when = (n ? hkPer(n) + " " : "") + hkLeft((p.clock || {}).displayValue, n, po);
        if (grp && grp.when === when) { if (grp.ws.some(function (x) { return x.t === w.t; })) return; grp.ws.push(w); }
        else grp = { when: when, ws: [w], top: grp ? grp.node : at, node: null };
        var ws = grp.ws.slice().sort(function (a, b) { return b.r - a.r; }), l = fsLine(ws[0].i, ws.map(function (x, i) { return i ? x.t.charAt(0).toLowerCase() + x.t.slice(1) : x.t; }).join(", "), when, id);
        if (grp.node) list.replaceChild(l, grp.node); else list.insertBefore(l, grp.top); grp.node = l;
      });
    } else if (sp === "soccer") {
      Object.keys(cards).forEach(function (id) {
        var c = cards[id]; if (!c.classList.contains("fd-k-note")) return; var t = (c.querySelector(".fd-pt") || {}).textContent || "", s = (c.querySelector(".fd-px") || {}).textContent || "", m;
        if (/Stopped for an injury/.test(t)) swap(c, "\ud83e\ude79", "Stopped for an injury" + ((m = /because of an injury (.+)$/i.exec(s)) ? ": " + m[1] : ""));
        else if (/Play stopped/.test(t)) swap(c, "\u23f8\ufe0f", "Play stopped" + ((m = /^Delay in match \((.+)\)$/i.exec(s)) ? " (" + m[1] + ")" : ""));
        else if (/Drinks break/.test(t)) swap(c, "\ud83d\udca7", "Drinks break");
        else if (/Back under way/.test(t)) swap(c, "\u25b6\ufe0f", "Back under way");
      });
    }
  }
