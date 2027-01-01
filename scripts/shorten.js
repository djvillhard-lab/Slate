// The app's code on stdin, shortened on stdout (build.py). Variables inside functions get short names, unused ones go;
// function names stay, so an error still says where it came from.
const { minify } = require("./terser.min.js");
const js = require("fs").readFileSync(0, "utf8");
minify("(function () {\n" + js + "\n})();", {
  ecma: 2020, mangle: { keep_fnames: true, reserved: ["SLATE_VERSION"] },
  compress: { defaults: false, unused: true, dead_code: true, keep_fnames: true }, format: { semicolons: false },
}).then(function (r) {
  const m = /^\(function\(\)\{\n?([\s\S]*)\}\)\(\);?\n?$/.exec(r.code);
  if (!m) throw new Error("unexpected wrapper: " + r.code.slice(0, 60) + " ... " + r.code.slice(-60));
  process.stdout.write(m[1]);
}).catch(function (e) { console.error(e.message + (e.line ? " (line " + (e.line - 1) + ")" : "")); process.exit(1); });
