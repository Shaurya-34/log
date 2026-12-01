import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).parents[1]

# the sway figure's physics (site.js) against numbers from the Python model
# it was written from: gains, power shares and tallest peaks in sway.json
CHECK = """
const fs = require("fs"), [js, ref] = process.argv.slice(1).map(p => fs.readFileSync(p, "utf8"));
const src = js.slice(js.indexOf("/* sway physics: start */"), js.indexOf("/* sway physics: end */"));
const S = new Function(src + "; return swayPhysics();")();
const rel = (a, b) => Math.abs(a - b) / Math.abs(b);
let gain = 0, share = 0, peak = 0, n = 0;
for (const c of JSON.parse(ref)) {
  const s = c.kind === "chain" ? S.chain(c.p) : S.tree(c.p);
  c.f.forEach((f, i) => {
    gain = Math.max(gain, rel(S.gain(s, f), c.gain[i]));
    if (c.share) share = Math.max(share, Math.abs(S.absorbed(s, f) - c.share[i]));
  });
  peak = Math.max(peak, rel(S.peak(s, c.lo, c.hi).v, c.peak));
  n++;
}
if (!(n > 0 && gain < 1e-9 && share < 1e-9 && peak < 1e-6)) { console.error({ n, gain, share, peak }); process.exit(1); }
"""


class SwayTests(unittest.TestCase):
    @unittest.skipUnless(shutil.which("node"), "needs node")
    def test_matches_python_model(self):
        r = subprocess.run(["node", "-e", CHECK, str(ROOT / "site.js"), str(ROOT / "tests/sway.json")],
                           capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)


if __name__ == "__main__":
    unittest.main()
