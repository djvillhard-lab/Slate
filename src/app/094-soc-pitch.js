  // ---- the lineup on a pitch (3.306.0, DJ, Dec 26, 2026: "I want to see lineups shown on a pitch with their positioning. Still
  // include ratings for each player by their headshot"). The floodlit pitch from 3.123.0 again: a night game seen from behind the
  // team's own goal, so players further up stand a little smaller. lines: socLines (090-box-data.js), keeper first, each left to right.
  // A tap on a player shows his row (full name, position, season or rating sums) under the pitch. Notes: docs/pages/soccer-lineups.md.
  var socPick = {};   // team id -> the player whose row is open
  function socPitch(g, t, lines, markOf) {
    var pitch = el("div", "soc-pitch"), col = socTeamColor(g, t), D = 130, L = 61, far = D / (D + L);  // D: how far back the camera sits, L: how much of the pitch shows (metres)
    var P = function (x, y) { var s = D / (D + y); return [50 + (x - 34) / 68 * 112 * s, 97 - 80 * (1 - s) / (1 - far), s]; };
    var pt = function (q) { var r = P(q[0], q[1]); return r[0].toFixed(1) + "," + (r[1] * 1.4).toFixed(1); };
    var line = function (pts) { return '<polyline points="' + pts.map(pt).join(" ") + '"/>'; };
    var arc = function (cy, a0, a1) { var q = []; for (var i = 0; i <= 24; i++) { var a = a0 + (a1 - a0) * i / 24; q.push([34 + 9.15 * Math.cos(a), cy + 9.15 * Math.sin(a)]); } return line(q); };
    var svg = "", box = function (x, y) { return line([[x, 0], [x, y], [68 - x, y], [68 - x, 0]]); };
    for (var k = 0; k < 8; k++) svg += '<polygon points="' + [[-4, k * L / 8], [72, k * L / 8], [72, (k + 1) * L / 8], [-4, (k + 1) * L / 8]].map(pt).join(" ") + '"/>';
    svg += line([[0, L], [0, 0], [68, 0], [68, L]]) + line([[0, 52.5], [68, 52.5]]) + box(13.84, 16.5) + box(24.84, 5.5) + arc(11, 0.645, Math.PI - 0.645) + arc(52.5, 0, Math.PI * 2);
    var art = document.createElementNS("http://www.w3.org/2000/svg", "svg"); art.setAttribute("viewBox", "0 0 100 140"); art.setAttribute("preserveAspectRatio", "none"); art.setAttribute("aria-hidden", "true");
    art.innerHTML = svg; pitch.appendChild(art);
    var n = lines.length;
    for (var i = n - 1; i >= 0; i--) lines[i].forEach(function (p, j) {  // far players first, so nearer ones draw over them
      var w = lines[i].length, gap = w < 2 ? 60 : w === 2 ? 32 : w === 3 ? 30 : 76 / (w - 1), x = 50 + gap * (j - (w - 1) / 2);
      var up = i ? 0.25 + 0.77 * Math.pow((i - 1) / Math.max(1, n - 2), 1.12) : 0.02;  // the far lines sit further apart on the grass, because the view squeezes them together
      var q = P(x * 0.68, 3 + up * 52), sc = (0.84 + 0.16 * (q[2] - far) / (1 - far)) * (n > 5 ? 0.86 : 1);
      var c = el("div", "soc-p" + (w > 4 ? " tight" : "")), dot = el("span", "soc-n" + (i ? "" : " gk")), tc = i ? col : "#e9edf2", mk = markOf(p) || {}, tags = socMarks(mk, el("span", "soc-tags"));
      c.style.left = q[0].toFixed(1) + "%"; c.style.top = q[1].toFixed(1) + "%"; c.style.transform = "translate(-50%,-100%) scale(" + sc.toFixed(2) + ")";
      c.style.setProperty("--tc", tc); c.style.setProperty("--tk", socInk(tc)); c.style.setProperty("--w", (Math.min(gap * 1.12 * q[2], 2 * Math.min(q[0], 100 - q[0])) / sc - 1).toFixed(1) + "cqw");  // his share of the row, so two names never touch
      dot.appendChild(el("b", null, p.num || "")); dot.appendChild(el("i", "soc-rt")); c.appendChild(dot);
      if (mk.note) tags.appendChild(el("i", "soc-off", mk.note.split(/:| last/)[0]));
      if (tags.childNodes.length) c.appendChild(tags);
      var nm = el("span", "soc-nm", p.n); if (String(p.n).length > 9) nm.style.fontStretch = "68%"; c.appendChild(nm);
      if (p.full) { c.setAttribute("data-full", p.full); var ph = socPhotoFor(t, p); if (ph) socPhotoPut(c, ph); }
      if (p.id) {
        c.setAttribute("data-id", p.id); c.setAttribute("role", "button"); c.setAttribute("tabindex", "0"); c.setAttribute("aria-label", p.full || p.n);
        var tap = function (e) { e.stopPropagation(); socPick[t.id] = socPick[t.id] === p.id ? "" : p.id; socRtOpen[g.id + "|" + t.id + "|" + p.id] = true; socPicked(pitch.parentNode, t.id, true); };
        c.addEventListener("click", tap); c.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(e); } });
      }
      pitch.appendChild(c);
    });
    return pitch;
  }
  // rings the picked player on the pitch and shows his row (and his sums) under it
  function socPicked(wrap, tid, show) {
    var id = socPick[tid] || ""; if (!wrap) return;
    Array.prototype.forEach.call(wrap.querySelectorAll(".soc-p, .soc-row.xi"), function (x) {
      var on = !!id && x.getAttribute("data-id") === id; x.classList.toggle("soc-on", on); if (!on) return;
      var det = x.nextElementSibling; if (det && det.classList.contains("soc-rt-det")) det.hidden = false;
      if (show && x.classList.contains("xi")) x.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }
