/* The post widgets. Page chrome (theme, share, mute, and the sound engine the widgets tick through) lives in chrome.js. */
(function () {
  var doc = document.documentElement;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function run(fn) {
    try { fn(); } catch (e) {}
  }

  /* ------------------------------------------------------------
     Segmented switch indicator

     One sliding block behind whichever button in a real single-select
     group (weight decay, ray mode, hash-digest length) is currently
     pressed, instead of each button flipping its own background on its
     own - shared across every widget that mounts one instead of
     reimplemented per widget. Deliberately never mounted on the
     birthday-demo run controls (step / auto-run / reset): those three
     are independent actions, not alternatives in a choice, so a
     "currently selected" indicator would misrepresent them.
     ------------------------------------------------------------ */

  function mountSwitchIndicator(container) {
    if (!container) {
      return function () {};
    }

    var indicator = document.createElement("span");
    indicator.className = "switch-indicator";
    indicator.setAttribute("aria-hidden", "true");
    container.insertBefore(indicator, container.firstChild);

    function place() {
      var pressed = container.querySelector('button[aria-pressed="true"]');

      if (!pressed) {
        indicator.style.opacity = "0";
        return;
      }

      indicator.style.opacity = "1";
      indicator.style.width = pressed.offsetWidth + "px";
      indicator.style.height = pressed.offsetHeight + "px";
      indicator.style.transform =
        "translate(" + pressed.offsetLeft + "px, " + pressed.offsetTop + "px)";
    }

    addEventListener("resize", place);

    /* The mono faces load over the network, so the first place() (run
       right at is-ready, before a webfont necessarily arrived) can
       measure fallback-font widths a couple of pixels off the real
       ones. Re-measuring once the real faces are in fixes that without
       guessing at a timeout. */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(place, function () {});
    }

    return place;
  }

  /* ------------------------------------------------------------
     Lorenz divergence figure

     Two copies of the same deterministic system, integrated live,
     starting a millionth apart in x. Demonstrates the article's own
     claim rather than illustrating it: nothing here is pre-rendered.
     ------------------------------------------------------------ */
  run(function () {
    var fig = document.getElementById("chaos-demo");

    if (!fig) {
      return;
    }

    var canvas = fig.querySelector(".chaos-canvas");
    var ctx = canvas.getContext("2d");
    var restartBtn = fig.querySelector(".chaos-restart");
    var defaultsBtn = fig.querySelector(".chaos-defaults");
    var sepOut = fig.querySelector('[data-out="sep"]');
    var paramInputs = Array.prototype.slice.call(
      fig.querySelectorAll(".chaos-params input[data-param]")
    );

    var DEFAULTS = { sigma: 10, rho: 28, beta: 8 / 3 };

    /* sigma/rho/beta are mutable and read from the sliders on every
       reset, rather than fixed constants, so the reader can explore the
       shape's dependence on the equation's own constants and not just
       on where the two trajectories start. */
    var SIGMA = DEFAULTS.sigma, RHO = DEFAULTS.rho, BETA = DEFAULTS.beta;
    var DT = 0.006;
    var EPSILON = 0.000001;
    var SUBSTEPS_PER_FRAME = 6;
    var MAX_STEPS = 9000;

    /* Phase space to canvas: Lorenz wanders roughly x,y in [-25,25],
       z in [0,50]. Project onto x-z, the classic two-lobe silhouette. */
    var W = canvas.width, H = canvas.height;
    var PAD = 24;

    function px(x) {
      return PAD + ((x + 26) / 52) * (W - PAD * 2);
    }

    function py(z) {
      return H - PAD - (z / 50) * (H - PAD * 2);
    }

    function deriv(s) {
      return [
        SIGMA * (s[1] - s[0]),
        s[0] * (RHO - s[2]) - s[1],
        s[0] * s[1] - BETA * s[2]
      ];
    }

    function rk4Step(s, dt) {
      var k1 = deriv(s);
      var s2 = [s[0] + k1[0] * dt / 2, s[1] + k1[1] * dt / 2, s[2] + k1[2] * dt / 2];
      var k2 = deriv(s2);
      var s3 = [s[0] + k2[0] * dt / 2, s[1] + k2[1] * dt / 2, s[2] + k2[2] * dt / 2];
      var k3 = deriv(s3);
      var s4 = [s[0] + k3[0] * dt, s[1] + k3[1] * dt, s[2] + k3[2] * dt];
      var k4 = deriv(s4);

      return [
        s[0] + (dt / 6) * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]),
        s[1] + (dt / 6) * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]),
        s[2] + (dt / 6) * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2])
      ];
    }

    function separation(a, b) {
      var dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    function formatSep(v) {
      if (v < 0.001) {
        return v.toExponential(1);
      }

      return v.toFixed(v < 10 ? 3 : 1);
    }

    var colorInk, colorGrey;
    var a, b, step, raf, prevA, prevB;

    /* The starting point itself, jittered a little on each explicit
       restart so repeat runs actually look different (see below) - held
       fixed across slider drags so comparing sigma/rho/beta at a fixed
       starting point is apples to apples. */
    var base = [0.1, 0, 0];

    function readColors() {
      var cs = getComputedStyle(fig);
      colorInk = cs.getPropertyValue("--ink").trim() || "#161513";
      colorGrey = cs.getPropertyValue("--grey").trim() || "#6f6a62";
    }

    function rerollBase() {
      /* Small jitter around the usual [0.1, 0, 0] start: big enough that
         two restarts trace visibly different paths before settling onto
         the attractor, small enough to still land in its basin for any
         of the slider's parameter combinations. */
      base = [
        0.1 + (Math.random() * 4 - 2),
        Math.random() * 4 - 2,
        Math.random() * 4 - 2
      ];
    }

    function reset() {
      if (raf) {
        cancelAnimationFrame(raf);
      }

      readColors();
      ctx.clearRect(0, 0, W, H);

      a = base.slice();
      b = [base[0] + EPSILON, base[1], base[2]];
      prevA = a.slice();
      prevB = b.slice();
      step = 0;

      sepOut.textContent = formatSep(EPSILON);
    }

    function drawSegment(from, to, color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px(from[0]), py(from[2]));
      ctx.lineTo(px(to[0]), py(to[2]));
      ctx.stroke();
    }

    function tick() {
      for (var i = 0; i < SUBSTEPS_PER_FRAME && step < MAX_STEPS; i++) {
        prevA = a;
        prevB = b;
        a = rk4Step(a, DT);
        b = rk4Step(b, DT);
        drawSegment(prevA, a, colorGrey);
        drawSegment(prevB, b, colorInk);
        step++;
      }

      sepOut.textContent = formatSep(separation(a, b));

      if (step < MAX_STEPS) {
        raf = requestAnimationFrame(tick);
      }
    }

    function drawStatic() {
      /* Reduced motion: compute the full run synchronously and draw
         both complete paths at once instead of animating them in. */
      readColors();
      ctx.clearRect(0, 0, W, H);

      var s1 = base.slice();
      var s2 = [base[0] + EPSILON, base[1], base[2]];
      var p1 = s1.slice();
      var p2 = s2.slice();

      for (var i = 0; i < MAX_STEPS; i++) {
        s1 = rk4Step(s1, DT);
        s2 = rk4Step(s2, DT);
        drawSegment(p1, s1, colorGrey);
        drawSegment(p2, s2, colorInk);
        p1 = s1;
        p2 = s2;
      }

      sepOut.textContent = formatSep(separation(s1, s2));
    }

    function run_() {
      if (reduced) {
        drawStatic();
      } else {
        reset();
        raf = requestAnimationFrame(tick);
      }
    }

    function formatParam(v) {
      return v.toFixed(v < 10 ? 2 : 1);
    }

    /* Sets the actual simulation value and its label from an exact
       number - NOT from reading the slider back. A range input's value
       setter silently snaps to the nearest step even when set from JS
       (e.g. beta's true default 8/3 = 2.667 lands on 2.7, one whole step
       off), so "reset to default" must carry the exact constant through
       rather than round-trip it through the slider's own value. */
    function setParam(name, v) {
      if (name === "sigma") { SIGMA = v; }
      if (name === "rho") { RHO = v; }
      if (name === "beta") { BETA = v; }

      var out = fig.querySelector('[data-val="' + name + '"]');

      if (out) {
        out.textContent = formatParam(v);
      }
    }

    paramInputs.forEach(function (input) {
      input.addEventListener("input", function () {
        /* User-dragged values are already step-quantized by the browser,
           so reading .value back here is exact - no snapping loss. */
        setParam(input.getAttribute("data-param"), parseFloat(input.value));
        /* Deliberately does not reroll the starting point: changing one
           slider while the run stays comparable to the last one is the
           point, versus restart, which is about the nudge instead. */
        run_();
      });
    });

    restartBtn.addEventListener("click", function () {
      rerollBase();
      run_();
    });

    if (defaultsBtn) {
      defaultsBtn.addEventListener("click", function () {
        paramInputs.forEach(function (input) {
          var name = input.getAttribute("data-param");

          input.value = DEFAULTS[name];
          setParam(name, DEFAULTS[name]);
        });

        rerollBase();
        run_();
      });
    }

    fig.classList.add("is-ready");
    rerollBase();
    run_();
  });

  /* ------------------------------------------------------------
     Grokking figure

     Interactive version of the phase1 accuracy plot. Two real runs
     (weight decay 1.0 and 0.0, identical otherwise) exported from
     catapult; the toggle lets the reader check the article's claim
     that removing weight decay removes the jump entirely, and the
     slider reveals training one logged epoch at a time.
     ------------------------------------------------------------ */
  run(function () {
    var fig = document.getElementById("grok-demo");

    if (!fig) {
      return;
    }

    var NS = "http://www.w3.org/2000/svg";
    /* Y1 leaves headroom above the 1.0 gridline so the legend sits in the
       top margin instead of colliding with a curve that reaches 100%. */
    var NS_LEGEND_Y = 18;
    var X0 = 64, X1 = 644, Y0 = 248, Y1 = 44;

    var svg = fig.querySelector(".grok-plot");
    var range = fig.querySelector(".grok-scrub input");
    var buttons = Array.prototype.slice.call(
      fig.querySelectorAll(".grok-switch button")
    );
    var placeSwitch = mountSwitchIndicator(fig.querySelector(".grok-switch"));

    var out = {
      epoch: fig.querySelector('[data-out="epoch"]'),
      train: fig.querySelector('[data-out="train"]'),
      val: fig.querySelector('[data-out="val"]')
    };

    var data = null;
    var mode = "on";
    var layer = null;

    function el(name, attrs) {
      var node = document.createElementNS(NS, name);

      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) {
          node.setAttribute(k, attrs[k]);
        }
      }

      return node;
    }

    function sx(epoch) {
      var last = data.epochs[data.epochs.length - 1];
      return X0 + (epoch / last) * (X1 - X0);
    }

    function sy(acc) {
      return Y0 + acc * (Y1 - Y0);
    }

    /* Axes, grid and legend: drawn once, never change. */
    function drawFrame() {
      var g = el("g", { class: "grok-frame" });
      var i;

      for (i = 0; i <= 4; i++) {
        var acc = i / 4;
        var y = sy(acc);

        g.appendChild(el("line", {
          class: "grok-grid", x1: X0, y1: y, x2: X1, y2: y
        }));

        var yl = el("text", {
          class: "grok-label grok-label-y", x: X0 - 10, y: y + 4
        });
        yl.textContent = acc.toFixed(2);
        g.appendChild(yl);
      }

      var last = data.epochs[data.epochs.length - 1];

      for (i = 0; i <= 4; i++) {
        var ep = (last / 4) * i;
        var x = sx(ep);

        g.appendChild(el("line", {
          class: "grok-tick", x1: x, y1: Y0, x2: x, y2: Y0 + 6
        }));

        var xl = el("text", {
          class: "grok-label grok-label-x", x: x, y: Y0 + 22
        });
        /* The final logged epoch is 39,999 rather than a round 40,000,
           so label the ticks at the nearest thousand instead of printing
           values like "9.99975k". */
        xl.textContent = ep === 0 ? "0" : Math.round(ep / 1000) + "k";
        g.appendChild(xl);
      }

      g.appendChild(el("line", {
        class: "grok-axis", x1: X0, y1: Y0, x2: X1, y2: Y0
      }));

      /* Distinct classes from the data polylines: sharing them makes
         '.grok-line-train' ambiguous in the DOM and matches the legend
         swatch first. */
      var legend = [
        { label: "train", cls: "grok-swatch grok-swatch-train", x: X0 + 8 },
        { label: "val", cls: "grok-swatch grok-swatch-val", x: X0 + 96 }
      ];

      legend.forEach(function (item) {
        g.appendChild(el("line", {
          class: item.cls,
          x1: item.x, y1: NS_LEGEND_Y, x2: item.x + 24, y2: NS_LEGEND_Y
        }));

        var t = el("text", {
          class: "grok-label", x: item.x + 30, y: NS_LEGEND_Y + 4
        });
        t.textContent = item.label;
        g.appendChild(t);
      });

      svg.appendChild(g);
    }

    function points(series, upto) {
      var pts = [];

      for (var i = 0; i <= upto; i++) {
        pts.push(sx(data.epochs[i]).toFixed(1) + "," + sy(series[i]).toFixed(1));
      }

      return pts.join(" ");
    }

    function render() {
      var run_ = data.runs[mode];
      var i = parseInt(range.value, 10);

      layer.train.setAttribute("points", points(run_.train, i));
      layer.val.setAttribute("points", points(run_.val, i));

      var x = sx(data.epochs[i]);
      layer.head.setAttribute("x1", x);
      layer.head.setAttribute("x2", x);
      layer.dotTrain.setAttribute("cx", x);
      layer.dotTrain.setAttribute("cy", sy(run_.train[i]));
      layer.dotVal.setAttribute("cx", x);
      layer.dotVal.setAttribute("cy", sy(run_.val[i]));

      /* The grok epoch marker only means anything for the run that
         actually groks, so hide it entirely for weight decay off. */
      if (run_.grokEpoch) {
        var gx = sx(run_.grokEpoch);
        layer.grok.setAttribute("x1", gx);
        layer.grok.setAttribute("x2", gx);
        layer.grok.removeAttribute("hidden");
      } else {
        layer.grok.setAttribute("hidden", "hidden");
      }

      out.epoch.textContent = data.epochs[i].toLocaleString();
      out.train.textContent = Math.round(run_.train[i] * 100) + "%";
      out.val.textContent = Math.round(run_.val[i] * 100) + "%";
    }

    function build() {
      drawFrame();

      var g = el("g", { class: "grok-series" });

      layer = {
        grok: el("line", { class: "grok-grokline", y1: Y1, y2: Y0 }),
        train: el("polyline", { class: "grok-line-train", points: "" }),
        val: el("polyline", { class: "grok-line-val", points: "" }),
        head: el("line", { class: "grok-head-line", y1: Y1, y2: Y0 }),
        dotTrain: el("circle", { class: "grok-dot grok-dot-train", r: 3 }),
        dotVal: el("circle", { class: "grok-dot grok-dot-val", r: 3.5 })
      };

      g.appendChild(layer.grok);
      g.appendChild(layer.train);
      g.appendChild(layer.val);
      g.appendChild(layer.head);
      g.appendChild(layer.dotTrain);
      g.appendChild(layer.dotVal);
      svg.appendChild(g);

      /* Start at epoch 0 so the reader drags forward through training
         and watches the jump arrive, rather than starting on the
         finished curve and scrubbing backwards. */
      range.max = String(data.epochs.length - 1);
      range.value = "0";

      range.addEventListener("input", render);

      buttons.forEach(function (btn) {
        btn.addEventListener("click", function () {
          mode = btn.getAttribute("data-wd");

          buttons.forEach(function (b) {
            b.setAttribute(
              "aria-pressed",
              b === btn ? "true" : "false"
            );
          });

          placeSwitch();
          render();
        });
      });

      fig.classList.add("is-ready");
      placeSwitch();
      render();
    }

    fetch(fig.getAttribute("data-src"))
      .then(function (r) { return r.json(); })
      .then(function (json) {
        data = json;
        build();
      })
      .catch(function () {
        /* Leave the figure in its un-ready state; CSS keeps it
           collapsed so a failed fetch shows nothing rather than an
           empty set of axes. */
      });
  });

  /* ------------------------------------------------------------
     Sphere-tracing figure

     The article's own scene() - a sphere and a box, combined with min()
     or smin() - rendered live as a 2D cross-section, plus a ray the
     reader casts by clicking: sphere tracing, one safe-radius circle per
     step, exactly the pseudocode a few paragraphs up.
     ------------------------------------------------------------ */
  run(function () {
    var fig = document.getElementById("ray-demo");

    if (!fig) {
      return;
    }

    var canvas = fig.querySelector(".ray-canvas");
    var ctx = canvas.getContext("2d");
    var modeButtons = Array.prototype.slice.call(
      fig.querySelectorAll(".ray-switch button")
    );
    var placeSwitch = mountSwitchIndicator(fig.querySelector(".ray-switch"));
    var stepsOut = fig.querySelector('[data-out="steps"]');
    var statusOut = fig.querySelector('[data-out="status"]');

    var W = canvas.width, H = canvas.height;

    var SPHERE = { x: 560, y: 190, r: 95 };
    var BOX = { x: 430, y: 250, hx: 90, hy: 70 };
    var K = 70;
    var ORIGIN = { x: 70, y: 380 };
    var HIT_EPS = 1;
    var MAX_DIST = 1000;
    var MAX_STEPS = 80;
    var STEPS_PER_TICK = 1;
    var FRAME_SKIP = 3;

    var mode = "smin";
    var colorInk, colorGrey;
    var bg = null;
    var raf = null;

    function sdCircle(px, py, c) {
      var dx = px - c.x, dy = py - c.y;
      return Math.sqrt(dx * dx + dy * dy) - c.r;
    }

    function sdBox(px, py, b) {
      var dx = Math.abs(px - b.x) - b.hx;
      var dy = Math.abs(py - b.y) - b.hy;
      var ax = Math.max(dx, 0), ay = Math.max(dy, 0);

      return Math.sqrt(ax * ax + ay * ay) + Math.min(Math.max(dx, dy), 0);
    }

    function smin(a, b, k) {
      var h = Math.max(k - Math.abs(a - b), 0) / k;
      return Math.min(a, b) - (h * h * k) / 4;
    }

    function scene(px, py) {
      var ds = sdCircle(px, py, SPHERE);
      var db = sdBox(px, py, BOX);

      return mode === "smin" ? smin(ds, db, K) : Math.min(ds, db);
    }

    function readColors() {
      var cs = getComputedStyle(fig);
      colorInk = cs.getPropertyValue("--ink").trim() || "#161513";
      colorGrey = cs.getPropertyValue("--grey").trim() || "#6f6a62";
    }

    function hexToRgb(hex) {
      hex = hex.replace("#", "");

      if (hex.length === 3) {
        hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
      }

      var n = parseInt(hex, 16);

      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    /* Silhouette of the current scene(), filled pixel by pixel from the
       exact same distance function the ray uses - not an approximation
       of it. A soft alpha falloff near the zero level set gives the
       outline a slight anti-alias, which felt right for an article whose
       last section is exactly that. Costs ~350,000 scene() evaluations
       (~80-90ms on desktop, likely several times that on a phone), so the
       caller only invokes this when the pixels it would produce have
       actually changed - see resetCanvas(). */
    function renderBackground() {
      var rgb = hexToRgb(colorInk);
      var img = ctx.createImageData(W, H);
      var data = img.data;
      var band = 1.4;

      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          var d = Math.abs(scene(x, y));
          var i = (y * W + x) * 4;

          if (d < band) {
            var a = 1 - d / band;
            data[i] = rgb[0];
            data[i + 1] = rgb[1];
            data[i + 2] = rgb[2];
            data[i + 3] = Math.round(a * 255);
          }
        }
      }

      bg = img;
    }

    function drawOrigin() {
      ctx.fillStyle = colorGrey;
      ctx.beginPath();
      ctx.arc(ORIGIN.x, ORIGIN.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    /* Cache key for the last background render: mode changes the shape
       (min vs smin), colorInk changes the theme. resetCanvas() runs on
       every click including every ray cast, so only actually re-running
       the ~350,000-pixel fill when one of these has changed matters on a
       phone - reusing the same bitmap the rest of the time keeps a click
       to sub-millisecond instead of ~90ms+. */
    var bgKey = null;

    function resetCanvas() {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = null;
      }

      readColors();

      var key = mode + colorInk;

      if (!bg || bgKey !== key) {
        renderBackground();
        bgKey = key;
      }

      ctx.clearRect(0, 0, W, H);
      ctx.putImageData(bg, 0, 0);
      drawOrigin();
    }

    function setMode(next) {
      mode = next;

      modeButtons.forEach(function (btn) {
        btn.setAttribute(
          "aria-pressed",
          btn.getAttribute("data-mode") === mode ? "true" : "false"
        );
      });

      placeSwitch();
      resetCanvas();
      stepsOut.textContent = "-";
      statusOut.textContent = "";
    }

    function castRay(targetX, targetY) {
      var dx = targetX - ORIGIN.x, dy = targetY - ORIGIN.y;
      var len = Math.sqrt(dx * dx + dy * dy);

      if (len < 1) {
        return;
      }

      dx /= len;
      dy /= len;

      resetCanvas();

      var travelled = 0;
      var step = 0;
      var px = ORIGIN.x, py = ORIGIN.y;
      var skip = 0;

      ctx.strokeStyle = colorInk;
      ctx.lineWidth = 1.2;

      function drawStepMarker(x, y, d) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.strokeStyle = colorGrey;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(d, 0), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = colorInk;
      }

      function finish(label) {
        stepsOut.textContent = String(step);
        statusOut.textContent = label;
      }

      function tick() {
        skip++;

        if (skip < FRAME_SKIP) {
          raf = requestAnimationFrame(tick);
          return;
        }

        skip = 0;

        for (var i = 0; i < STEPS_PER_TICK; i++) {
          var d = scene(px, py);
          var nx = px + dx * d, ny = py + dy * d;

          drawStepMarker(nx, ny, d);

          px = nx;
          py = ny;
          travelled += d;
          step++;

          stepsOut.textContent = String(step);
          statusOut.textContent = "marching…";

          if (d < HIT_EPS) {
            ctx.fillStyle = colorInk;
            ctx.beginPath();
            ctx.arc(px, py, 3, 0, Math.PI * 2);
            ctx.fill();
            finish("hit");
            return;
          }

          if (travelled > MAX_DIST || step >= MAX_STEPS) {
            finish("missed");
            return;
          }
        }

        raf = requestAnimationFrame(tick);
      }

      tick();
    }

    function castRayStatic(targetX, targetY) {
      /* Reduced motion: no per-step animation, just the final ray and
         where it landed. */
      var dx = targetX - ORIGIN.x, dy = targetY - ORIGIN.y;
      var len = Math.sqrt(dx * dx + dy * dy);

      if (len < 1) {
        return;
      }

      dx /= len;
      dy /= len;

      resetCanvas();

      var travelled = 0, step = 0, px = ORIGIN.x, py = ORIGIN.y;
      var hit = false;

      for (; step < MAX_STEPS; step++) {
        var d = scene(px, py);

        px += dx * d;
        py += dy * d;
        travelled += d;

        if (d < HIT_EPS) {
          hit = true;
          step++;
          break;
        }

        if (travelled > MAX_DIST) {
          break;
        }
      }

      ctx.strokeStyle = colorInk;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ORIGIN.x, ORIGIN.y);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = colorInk;
      ctx.beginPath();
      ctx.arc(px, py, 3, 0, Math.PI * 2);
      ctx.fill();

      stepsOut.textContent = String(step);
      statusOut.textContent = hit ? "hit" : "missed";
    }

    canvas.addEventListener("click", function (e) {
      var r = canvas.getBoundingClientRect();
      var x = ((e.clientX - r.left) / r.width) * W;
      var y = ((e.clientY - r.top) / r.height) * H;

      if (reduced) {
        castRayStatic(x, y);
      } else {
        castRay(x, y);
      }
    });

    modeButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setMode(btn.getAttribute("data-mode"));
      });
    });

    resetCanvas();
    fig.classList.add("is-ready");
    placeSwitch();
  });

  /* ------------------------------------------------------------
     Birthday-collision demo (toy scale)

     Draws random integers into N buckets, one at a time, until two
     land in the same bucket. The article's own two constants -
     1.177*sqrt(N) (the point collision becomes more likely than not)
     and 1.2533*sqrt(N) (the actual expected number of draws) - are
     shown live against the same run the reader is watching, rather
     than asserted in prose. Auto-run keeps going after each collision,
     building a histogram across repeated runs so the skewed shape of
     the distribution - the reason the two constants differ at all -
     is something the reader watches accumulate, not a claim to take on
     faith.

     Seeded with a batch of instant runs the moment it's ready, rather
     than opening on an empty grid and an empty histogram - a figure
     that shows nothing until someone finds the right button is not
     demonstrating anything yet. The seeding itself is silent even with
     sound on: thirty ticks fired at once on page load is a burst of
     noise, not the small satisfying click a single draw earns.
     ------------------------------------------------------------ */
  run(function () {
    var fig = document.getElementById("birthday-demo");

    if (!fig) {
      return;
    }

    var MEDIAN_CONST = Math.sqrt(2 * Math.log(2)); // ≈ 1.1774
    var MEAN_CONST = Math.sqrt(Math.PI / 2);       // ≈ 1.2533
    var N_MIN = 50, N_MAX = 10000;
    var HIST_MAX_RUNS = 300;
    var HIST_BINS = 30;
    var SEED_RUNS = 30;

    var nRange = fig.querySelector('[data-param="n"]');
    var nOut = fig.querySelector('.birthday-n output');
    var buttons = {
      step: fig.querySelector('[data-action="step"]'),
      auto: fig.querySelector('[data-action="auto"]'),
      reset: fig.querySelector('[data-action="reset"]')
    };
    var out = {
      draws: fig.querySelector('[data-out="draws"]'),
      median: fig.querySelector('[data-out="median"]'),
      mean: fig.querySelector('[data-out="mean"]'),
      status: fig.querySelector('[data-out="status"]'),
      runs: fig.querySelector('[data-out="runs"]')
    };
    var gridCanvas = fig.querySelector(".birthday-grid");
    var gridCtx = gridCanvas.getContext("2d");
    var histCanvas = fig.querySelector(".birthday-hist");
    var histCtx = histCanvas.getContext("2d");

    var GW = gridCanvas.width, GH = gridCanvas.height;
    var HW = histCanvas.width, HH = histCanvas.height;

    var colorInk, colorGrey, colorHairline, colorPaper, colorFaint;

    function readColors() {
      var cs = getComputedStyle(fig);
      colorInk = cs.getPropertyValue("--ink").trim() || "#161513";
      colorGrey = cs.getPropertyValue("--grey").trim() || "#6f6a62";
      colorHairline = cs.getPropertyValue("--hairline").trim() || "#e7e3dc";
      colorPaper = cs.getPropertyValue("--paper").trim() || "#faf9f7";
      colorFaint = cs.getPropertyValue("--faint").trim() || "#77726b";
    }

    var N = 1000;
    var cols, rows, cellW, cellH;
    var filled;        // Uint8Array, one flag per bucket
    var order;          // buckets in draw order, for redraw after resize
    var draws = 0;
    var collisionAt = -1;
    var running = false;
    var raf = null;
    var histogram = []; // completed run lengths, oldest first

    /* N moves on a log scale - the difference between 50 and 500 buckets
       matters a lot more to how the grid looks than 9500 vs 10000 does,
       so a linear slider would waste most of its travel at the crowded
       end. */
    function posToN(pos) {
      var t = pos / 100;
      return Math.round(N_MIN * Math.pow(N_MAX / N_MIN, t));
    }

    function layoutGrid() {
      cols = Math.max(1, Math.round(Math.sqrt((N * GW) / GH)));
      rows = Math.ceil(N / cols);
      cellW = GW / cols;
      cellH = GH / rows;
    }

    function newRun() {
      layoutGrid();
      filled = new Uint8Array(N);
      order = [];
      draws = 0;
      collisionAt = -1;
      paintGrid();
      paintReadout();
    }

    function paintGrid() {
      gridCtx.fillStyle = colorPaper;
      gridCtx.fillRect(0, 0, GW, GH);

      gridCtx.fillStyle = colorGrey;
      for (var i = 0; i < order.length; i++) {
        var b = order[i];
        var cx = b % cols, cy = Math.floor(b / cols);
        gridCtx.fillRect(cx * cellW + 0.5, cy * cellH + 0.5,
          Math.max(1, cellW - 1), Math.max(1, cellH - 1));
      }

      if (collisionAt >= 0) {
        /* Both draws that collided are this same bucket - there is only
           one cell to point at, so a plain fill would look identical to
           any other filled cell. A ring around it, wider than the cell
           itself, is what actually says "look here, twice" rather than
           just "this one's a slightly different grey." */
        var b2 = order[order.length - 1];
        var cx2 = b2 % cols, cy2 = Math.floor(b2 / cols);
        var rx = cx2 * cellW + cellW / 2, ry = cy2 * cellH + cellH / 2;
        var ring = Math.max(cellW, cellH) * 1.6 + 4;

        gridCtx.fillStyle = colorInk;
        gridCtx.fillRect(cx2 * cellW + 0.5, cy2 * cellH + 0.5,
          Math.max(1, cellW - 1), Math.max(1, cellH - 1));

        gridCtx.strokeStyle = colorInk;
        gridCtx.lineWidth = 1.5;
        gridCtx.beginPath();
        gridCtx.arc(rx, ry, ring / 2, 0, Math.PI * 2);
        gridCtx.stroke();
      }
    }

    function paintReadout() {
      nOut.textContent = String(N);
      out.draws.textContent = String(draws);
      out.median.textContent = (MEDIAN_CONST * Math.sqrt(N)).toFixed(1);
      out.mean.textContent = (MEAN_CONST * Math.sqrt(N)).toFixed(1);

      if (collisionAt >= 0) {
        out.status.textContent = "collision at draw " + collisionAt;
        out.status.className = "is-hit";
      } else {
        out.status.textContent = "";
        out.status.className = "";
      }

      out.runs.textContent = String(histogram.length);
    }

    function paintHist() {
      histCtx.fillStyle = colorPaper;
      histCtx.fillRect(0, 0, HW, HH);

      if (!histogram.length) {
        return;
      }

      var max = 0;
      for (var i = 0; i < histogram.length; i++) {
        if (histogram[i] > max) max = histogram[i];
      }

      var binW = Math.max(1, Math.ceil((max + 1) / HIST_BINS));
      var bins = new Array(Math.ceil((max + 1) / binW)).fill(0);

      for (i = 0; i < histogram.length; i++) {
        bins[Math.floor(histogram[i] / binW)]++;
      }

      var bestBin = 0;
      for (i = 0; i < bins.length; i++) {
        if (bins[i] > bestBin) bestBin = bins[i];
      }

      var pad = 4;
      var barW = (HW - pad * 2) / bins.length;
      var baseline = HH - 18;

      histCtx.fillStyle = colorGrey;
      for (i = 0; i < bins.length; i++) {
        var h = bestBin ? (bins[i] / bestBin) * (baseline - 6) : 0;
        histCtx.fillRect(pad + i * barW + 0.5, baseline - h,
          Math.max(1, barW - 1), h);
      }

      histCtx.strokeStyle = colorHairline;
      histCtx.beginPath();
      histCtx.moveTo(0, baseline + 0.5);
      histCtx.lineTo(HW, baseline + 0.5);
      histCtx.stroke();

      /* Draw-count labels along the bottom, at five evenly spaced points
         across whatever range is currently on screen - the range itself
         moves every time N changes or the tail stretches out, so a fixed
         set of labels baked into the markup could never be right. Five,
         to match the tick count everywhere else on the site that draws
         its own axis (see grok-demo's drawFrame). */
      histCtx.fillStyle = colorFaint;
      histCtx.font = "11px " + getComputedStyle(fig).getPropertyValue("--mono");
      histCtx.textBaseline = "top";

      for (i = 0; i <= 4; i++) {
        var tickX = (bins.length * barW) * (i / 4);
        var tickValue = Math.round(bins.length * binW * (i / 4));

        histCtx.textAlign = i === 0 ? "left" : i === 4 ? "right" : "center";
        histCtx.fillText(String(tickValue), pad + tickX, baseline + 4);
      }

      /* The mean, marked against the same axis the bars are drawn on -
         it should sit noticeably right of the tallest bar once enough
         runs have accumulated, which is the whole point being shown:
         the typical (modal) run is shorter than the average one. */
      var meanX = pad + ((MEAN_CONST * Math.sqrt(N)) / binW) * barW;
      if (meanX > 0 && meanX < HW) {
        histCtx.strokeStyle = colorInk;
        histCtx.beginPath();
        histCtx.moveTo(meanX, 4);
        histCtx.lineTo(meanX, baseline);
        histCtx.stroke();

        /* Named rather than numbered - the exact figure is already in
           the readout above the grid, so repeating it here would just
           be the same number twice. What this label needs to say is
           which line it is. */
        histCtx.fillStyle = colorInk;
        histCtx.textAlign = meanX > HW - 40 ? "right" : "left";
        histCtx.fillText("avg", meanX + (meanX > HW - 40 ? -4 : 4), 4);
      }
    }

    function draw(silent) {
      var value = Math.floor(Math.random() * N);
      draws++;

      if (filled[value]) {
        collisionAt = draws;
        if (!silent) {
          window.tapeSound(650, 2.2, 0.17, 0.16, 0);  /* the collision: lower, longer */
        }
      } else {
        filled[value] = 1;
        if (!silent) {
          window.tapeSound(1860, 1.4, 0.086, 0.05, 30);  /* a draw landing */
        }
      }

      order.push(value);
      paintGrid();
      paintReadout();

      return collisionAt >= 0;
    }

    function finishRun() {
      histogram.push(draws);
      if (histogram.length > HIST_MAX_RUNS) {
        histogram.shift();
      }
      paintHist();
      /* The readout's "completed runs" count is only correct once this
         run has actually been added to the histogram - painting it
         inside draw() alone left it one run behind every time. */
      paintReadout();
    }

    /* A batch of complete runs, computed instantly with no animation and
       no sound - this is what the widget opens with, and what re-fills
       the histogram after N changes or a reset, so none of those ever
       leave the figure blank. The very last run is left on the grid
       rather than cleared, so there's something to look at as well as
       something to read. */
    function seed(count) {
      for (var i = 0; i < count; i++) {
        while (!draw(true)) {
          /* keep drawing silently until this run collides */
        }

        finishRun();

        if (i < count - 1) {
          newRun();
        }
      }
    }

    function stopAuto() {
      running = false;
      buttons.auto.setAttribute("aria-pressed", "false");
      buttons.auto.textContent = "auto-run";
      if (raf) {
        cancelAnimationFrame(raf);
        raf = null;
      }
    }

    function autoTick() {
      /* However big N is, an auto-run takes roughly the same time to
         watch: more draws per frame for a bigger, more crowded grid,
         one draw per frame for a small one that would otherwise blink
         past in an instant. */
      var expected = MEAN_CONST * Math.sqrt(N);
      var perFrame = reduced ? Infinity : Math.max(1, Math.round(expected / 90));
      var i = 0;
      var hit = false;

      while (i < perFrame && !hit) {
        hit = draw();
        i++;
      }

      if (hit) {
        finishRun();

        /* HIST_MAX_RUNS was only ever a cap on the histogram array - once
           reached, finishRun() keeps trimming the oldest run as it adds
           the newest, so the count in the readout sits frozen at 300
           forever while auto-run just kept churning underneath it,
           silently. To a reader that reads as stuck, not capped - the
           number says "done," the grid keeps moving. Auto-run stopping
           here is what actually makes the cap a cap. */
        if (running && histogram.length >= HIST_MAX_RUNS) {
          stopAuto();
          return;
        }

        if (running) {
          newRun();
          raf = requestAnimationFrame(autoTick);
        }

        return;
      }

      if (running) {
        raf = requestAnimationFrame(autoTick);
      }
    }

    buttons.step.addEventListener("click", function () {
      stopAuto();

      if (collisionAt >= 0) {
        newRun();
        return;
      }

      if (draw()) {
        finishRun();
      }
    });

    buttons.auto.addEventListener("click", function () {
      if (running) {
        stopAuto();
        return;
      }

      running = true;
      buttons.auto.setAttribute("aria-pressed", "true");
      buttons.auto.textContent = "pause";

      if (collisionAt >= 0) {
        newRun();
      }

      autoTick();
    });

    buttons.reset.addEventListener("click", function () {
      stopAuto();
      histogram = [];
      newRun();
      seed(SEED_RUNS);
    });

    nRange.addEventListener("input", function () {
      stopAuto();
      N = posToN(Number(nRange.value));
      histogram = [];
      newRun();
      seed(SEED_RUNS);
    });

    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        readColors();
        paintGrid();
        paintHist();
      }).observe(fig);
    }

    readColors();
    N = posToN(Number(nRange.value));
    newRun();
    seed(SEED_RUNS);
    fig.classList.add("is-ready");
  });

  /* ------------------------------------------------------------
     Birthday-collision demo (realistic scale)

     Same 1.2533*sqrt(N) figure as the toy demo above, just applied to
     an actual digest length instead of a bucket grid a reader can
     watch fill up - the panel that connects "here's a bucket grid you
     just watched collide" to "here's why a hash needs to be 256 bits."
     No brute-force draws at this scale; N itself is already too large
     to represent exactly as a JS number, so everything is computed in
     log space and only converted to a plain number for display.
     ------------------------------------------------------------ */
  run(function () {
    var fig = document.getElementById("birthday-scale-demo");

    if (!fig) {
      return;
    }

    var MEAN_CONST_LOG10 = Math.log10(Math.sqrt(Math.PI / 2)); // log10(1.2533)
    var SECONDS_PER_YEAR = 365.25 * 24 * 3600;
    var AGE_OF_UNIVERSE_YEARS = 1.38e10;

    /* Illustrative order-of-magnitude throughput figures, not
       measurements of any specific device - the point is the relative
       scale between them and against the draw counts, not the third
       significant digit. */
    var ATTACKERS = [
      { name: "Laptop GPU, raw hashing", rateLog10: 9 },
      { name: "High-end GPU rig (8 cards)", rateLog10: 11 },
      { name: "Bitcoin network, all ASICs combined", rateLog10: 21 }
    ];

    var buttons = Array.prototype.slice.call(
      fig.querySelectorAll(".birthday-switch button")
    );
    var placeSwitch = mountSwitchIndicator(fig.querySelector(".birthday-switch"));
    var spaceOut = fig.querySelector('[data-out="space"]');
    var drawsOut = fig.querySelector('[data-out="draws"]');
    var rows = fig.querySelector('[data-out="rows"]');

    /* log10(x) for x given as its own log10 already - keeps every
       number in this panel in log space until the moment it's
       formatted, so a 2^256 space never has to exist as a float. */
    function fmtPow(log10Value, base) {
      base = base || 10;
      var exp = log10Value / Math.log10(base);
      return "≈" + (base === 2 ? "2^" : "10^") + exp.toFixed(1);
    }

    function fmtSci(log10Value) {
      var exp = Math.floor(log10Value);
      var mantissa = Math.pow(10, log10Value - exp);
      return mantissa.toFixed(2) + "×10^" + exp;
    }

    function fmtDuration(log10Seconds) {
      var years = log10Seconds - Math.log10(SECONDS_PER_YEAR);

      if (log10Seconds < 0) {
        return "< 1 second";
      }
      if (log10Seconds < Math.log10(60)) {
        return fmtSci(log10Seconds) + " s";
      }
      if (log10Seconds < Math.log10(3600)) {
        return fmtSci(log10Seconds - Math.log10(60)) + " min";
      }
      if (log10Seconds < Math.log10(SECONDS_PER_YEAR)) {
        return fmtSci(log10Seconds - Math.log10(3600)) + " hr";
      }
      if (years < Math.log10(AGE_OF_UNIVERSE_YEARS)) {
        return fmtSci(years) + " years";
      }

      var universes = years - Math.log10(AGE_OF_UNIVERSE_YEARS);
      return fmtSci(universes) + "× the age of the universe";
    }

    function render(bits) {
      var spaceLog10 = bits * Math.log10(2);
      var drawsLog10 = MEAN_CONST_LOG10 + spaceLog10 / 2;

      spaceOut.textContent = "2^" + bits;
      drawsOut.textContent = fmtPow(drawsLog10, 2) +
        " (" + fmtSci(drawsLog10) + " draws)";

      rows.innerHTML = "";

      ATTACKERS.forEach(function (a) {
        var tr = document.createElement("tr");

        var name = document.createElement("td");
        name.textContent = a.name;

        var rate = document.createElement("td");
        rate.textContent = "~10^" + a.rateLog10 + " H/s";

        var time = document.createElement("td");
        time.textContent = fmtDuration(drawsLog10 - a.rateLog10);

        tr.appendChild(name);
        tr.appendChild(rate);
        tr.appendChild(time);
        rows.appendChild(tr);
      });
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        placeSwitch();
        render(Number(btn.getAttribute("data-bits")));
      });
    });

    var initial = fig.querySelector('[aria-pressed="true"]') || buttons[0];
    render(Number(initial.getAttribute("data-bits")));
    fig.classList.add("is-ready");
    placeSwitch();
  });

  /* ------------------------------------------------------------
     BLOCK_SIZE boundary demo

     The softmax bug from the post, made draggable: the bar represents
     one row, scaled to n_cols, and shows exactly how much of it the
     kernel actually touches. In "hardcoded" mode BLOCK_SIZE is pinned
     at 1024, so dragging n_cols past that reproduces the bug live; in
     "dynamic" mode BLOCK_SIZE tracks n_cols and the bar always fills.
     ------------------------------------------------------------ */
  run(function () {
    var fig = document.getElementById("blocksize-demo");

    if (!fig) {
      return;
    }

    var range = fig.querySelector(".blocksize-n input[type=\"range\"]");
    var ncolsOut = fig.querySelector(".blocksize-n output");
    var buttons = Array.prototype.slice.call(
      fig.querySelectorAll(".blocksize-switch button")
    );
    var placeSwitch = mountSwitchIndicator(fig.querySelector(".blocksize-switch"));
    var blockOut = fig.querySelector('[data-out="block"]');
    var droppedOut = fig.querySelector('[data-out="dropped"]');
    var matchOut = fig.querySelector('[data-out="match"]');
    var canvas = fig.querySelector(".blocksize-grid");
    var ctx = canvas.getContext("2d");

    var W = canvas.width, H = canvas.height;
    var mode = "fixed";

    var colorInk, colorFaint, colorHairline;

    function readColors() {
      var cs = getComputedStyle(fig);
      colorInk = cs.getPropertyValue("--ink").trim() || "#161513";
      colorFaint = cs.getPropertyValue("--faint").trim() || "#77726b";
      colorHairline = cs.getPropertyValue("--hairline").trim() || "#e7e3dc";
    }

    /* Mirrors triton.next_power_of_2: the smallest power of two that is
       >= n, so a row that already is one stays put. */
    function nextPow2(n) {
      var p = 1;
      while (p < n) {
        p *= 2;
      }
      return p;
    }

    function computeBlock(ncols) {
      return mode === "dynamic" ? nextPow2(ncols) : 1024;
    }

    function draw(ncols, block, dropped) {
      ctx.clearRect(0, 0, W, H);

      var marginX = 40, barY = 55, barH = 40;
      var x0 = marginX, usableW = W - marginX * 2;
      var filledW = (Math.min(block, ncols) / ncols) * usableW;

      ctx.strokeStyle = colorHairline;
      ctx.lineWidth = 1;
      ctx.strokeRect(x0 + 0.5, barY + 0.5, usableW - 1, barH - 1);

      ctx.fillStyle = colorInk;
      ctx.fillRect(x0, barY, filledW, barH);

      if (dropped > 0) {
        var dropX = x0 + filledW, dropW = usableW - filledW;

        ctx.save();
        ctx.beginPath();
        ctx.rect(dropX, barY, dropW, barH);
        ctx.clip();
        ctx.strokeStyle = colorFaint;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (var hx = dropX - barH; hx < dropX + dropW; hx += 10) {
          ctx.moveTo(hx, barY + barH);
          ctx.lineTo(hx + barH, barY);
        }
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = colorInk;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(dropX, barY - 14);
        ctx.lineTo(dropX, barY + barH + 14);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = colorInk;
        ctx.font = "11px " + getComputedStyle(fig).getPropertyValue("--mono");
        ctx.textAlign = "center";
        ctx.fillText("BLOCK_SIZE", dropX, barY - 20);
      }

      ctx.fillStyle = colorFaint;
      ctx.font = "11px " + getComputedStyle(fig).getPropertyValue("--mono");
      ctx.textAlign = "left";
      ctx.fillText("0", x0, barY + barH + 24);
      ctx.textAlign = "right";
      ctx.fillText(String(ncols), x0 + usableW, barY + barH + 24);
    }

    function render() {
      var ncols = Number(range.value);
      var block = computeBlock(ncols);
      var dropped = Math.max(0, ncols - block);
      var matches = dropped === 0;

      ncolsOut.textContent = ncols;
      blockOut.textContent = block;
      droppedOut.textContent = dropped;
      matchOut.textContent = matches ? "True" : "False";
      matchOut.classList.toggle("is-broken", !matches);

      draw(ncols, block, dropped);
    }

    range.addEventListener("input", render);

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        mode = btn.getAttribute("data-mode");

        buttons.forEach(function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });

        placeSwitch();
        render();
      });
    });

    if (window.ResizeObserver) {
      new ResizeObserver(function () {
        readColors();
        render();
      }).observe(fig);
    }

    readColors();
    fig.classList.add("is-ready");
    placeSwitch();
    render();
  });

  /* ------------------------------------------------------------
     Colormap carousel dots

     Plain anchor navigation loses to the track's mandatory scroll
     snapping: the browser scrolls the *page* down to the slide
     instead of scrolling the track sideways to it. Drive the
     horizontal scroll directly instead, and keep the page still.
     ------------------------------------------------------------ */
  run(function () {
    var dots = Array.prototype.slice.call(
      document.querySelectorAll(".colormap-dots a")
    );

    if (!dots.length) {
      return;
    }

    dots.forEach(function (dot) {
      dot.addEventListener(
        "click",
        function (e) {
          var id = dot.getAttribute("href");

          var slide =
            id && id.charAt(0) === "#"
              ? document.getElementById(id.slice(1))
              : null;

          if (!slide) {
            return;
          }

          e.preventDefault();

          slide.scrollIntoView({
            behavior: reduced ? "auto" : "smooth",
            block: "nearest",
            inline: "center"
          });
        }
      );
    });
  });

  /* ------------------------------------------------------------
     In-app browser escape hatch

     Instagram (and Facebook, same WebView family) open bio/profile
     links in their own embedded browser rather than the visitor's real
     one - noticeably slower, since it re-fetches everything with no
     shared cache and Instagram injects its own scripts into the page.
     There's no header or meta tag that opts out of this; the only lever
     available from the page itself is offering a way out once the
     visitor is already there.
     ------------------------------------------------------------ */
  run(function () {
    var ua = navigator.userAgent || "";

    if (!/Instagram|FBAN|FBAV/i.test(ua)) {
      return;
    }

    try {
      if (sessionStorage.getItem("dismissedIabBanner") === "1") {
        return;
      }
    } catch (e) {}

    var isAndroid = /Android/i.test(ua);
    var isIOS = /iPhone|iPad|iPod/i.test(ua);

    var banner = document.createElement("div");
    banner.className = "iab-banner";

    var msg = document.createElement("span");

    if (isAndroid) {
      msg.appendChild(
        document.createTextNode("This browser can run slower than your own. ")
      );

      var link = document.createElement("a");

      /* A generic VIEW intent with no package attached hands the URL to
         whatever the visitor already has set as their default browser -
         Chrome, Brave, Firefox, Opera, whichever - or a chooser if they
         have none set. Works from inside Instagram's WebView because
         Android resolves the intent at the OS level, not inside the app
         that's currently displaying the page. */
      link.href =
        "intent://" +
        location.host +
        location.pathname +
        location.search +
        "#Intent;scheme=https;action=android.intent.action.VIEW;end";
      link.textContent = "Open in your browser";
      msg.appendChild(link);
    } else if (isIOS) {
      /* iOS gives a page no way to hand itself to Safari or any other
         browser from script - the only route out is Instagram's own
         menu, which already has this built in. */
      msg.appendChild(
        document.createTextNode(
          'This browser can run slower than your own. Tap the ⋯ menu above and choose "Open in Safari" (or your browser) for the full experience.'
        )
      );
    } else {
      msg.appendChild(
        document.createTextNode(
          "You're viewing this inside Instagram's built-in browser, which can run slower than your own."
        )
      );
    }

    banner.appendChild(msg);

    var close = document.createElement("button");
    close.type = "button";
    close.className = "iab-close";
    close.setAttribute("aria-label", "Dismiss");
    close.textContent = "×";

    close.addEventListener("click", function () {
      banner.remove();

      try {
        sessionStorage.setItem("dismissedIabBanner", "1");
      } catch (e) {}
    });

    banner.appendChild(close);
    document.body.insertBefore(banner, document.body.firstChild);
  });

  /* ------------------------------------------------------------
     3D structure viewer (3Dmol.js)

     Two AlphaFold predictions, side by side, colored by pLDDT using
     AlphaFold Server's own four-band scheme - read straight out of
     the PDB's B-factor column, where AlphaFold/ColabFold write
     per-residue confidence. 3Dmol is self-hosted (vendor/3Dmol-min.js)
     rather than pulled from a CDN, so it sits inside the site's
     existing script-src 'self' CSP with no exception needed, and it's
     injected here rather than added as a permanent <script> tag,
     because at ~525KB it's the one page-weight-heavy dependency on
     the whole site - no reason to pay for it on pages that don't use
     it. */
  run(function () {
    var fig = document.getElementById("structure-demo");

    if (!fig) {
      return;
    }

    var panels = Array.prototype.slice.call(
      fig.querySelectorAll(".structure-viewer")
    );

    if (!panels.length) {
      return;
    }

    /* AlphaFold's own thresholds, applied to the B-factor 3Dmol
       exposes as atom.b - not a gradient, four fixed bands. */
    function plddtColor(atom) {
      var b = atom.b;
      if (b > 90) return "#0053D6";
      if (b > 70) return "#65CBF3";
      if (b > 50) return "#FFDB13";
      return "#FF7D45";
    }

    function paperColor() {
      return getComputedStyle(fig).getPropertyValue("--paper").trim() ||
        "#faf9f7";
    }

    var viewers = [];

    function repaintBackground() {
      var bg = paperColor();
      viewers.forEach(function (v) {
        v.setBackgroundColor(bg);
        v.render();
      });
    }

    function resizeAll() {
      viewers.forEach(function (v) { v.resize(); });
    }

    /* PAE (predicted aligned error): AlphaFold Server's own green
       scale, 0 Angstrom at white up to the fixed 31 Angstrom cutoff at
       its darkest - not a gradient chosen for looks, the actual
       documented range. */
    function paeColor(v) {
      /* Low error (0) is the confident case and reads as dark green;
         high error (31, the documented cutoff) fades toward white. */
      var t = Math.min(Math.max(v, 0), 31) / 31;
      return [
        Math.round(0 + t * (255 - 0)),
        Math.round(68 + t * (255 - 68)),
        Math.round(27 + t * (255 - 27))
      ];
    }

    function drawPae(canvas, matrix) {
      var n = matrix.length;
      canvas.width = n;
      canvas.height = n;

      var ctx = canvas.getContext("2d");
      var img = ctx.createImageData(n, n);

      for (var y = 0; y < n; y++) {
        var row = matrix[y];

        for (var x = 0; x < n; x++) {
          var rgb = paeColor(row[x]);
          var idx = (y * n + x) * 4;

          img.data[idx] = rgb[0];
          img.data[idx + 1] = rgb[1];
          img.data[idx + 2] = rgb[2];
          img.data[idx + 3] = 255;
        }
      }

      ctx.putImageData(img, 0, 0);
    }

    function fmtScore(v) {
      return typeof v === "number" ? v.toFixed(2) : null;
    }

    /* ipTM only exists for the interface between chains, so it's null
       for every single-chain job - said outright rather than just
       hidden, so it reads as "doesn't apply here" and not "missing". */
    function setScores(el, ptm, iptm) {
      var ptmText = fmtScore(ptm);
      var iptmText = fmtScore(iptm);

      el.innerHTML = "pTM <b>" + (ptmText || "n/a") + "</b> &middot; ipTM <b>" +
        (iptmText || "n/a") + "</b>" + (iptmText ? "" : " (single chain)");
    }

    function boot() {
      var loads = panels.map(function (el) {
        var panel = el.closest(".structure-panel");
        var paeCanvas = panel && panel.querySelector(".structure-pae");
        var scoresEl = panel && panel.querySelector(".structure-scores");
        var pdbSrc = el.getAttribute("data-src");

        var pdbLoad = fetch(pdbSrc).then(function (r) {
          if (!r.ok) {
            throw new Error("fetch failed: " + pdbSrc);
          }
          return r.text();
        });

        var paeLoad = paeCanvas
          ? fetch(paeCanvas.getAttribute("data-pae-src")).then(function (r) {
              if (!r.ok) {
                throw new Error("fetch failed: " + paeCanvas.getAttribute("data-pae-src"));
              }
              return r.json();
            })
          : Promise.resolve(null);

        return Promise.all([pdbLoad, paeLoad]).then(function (loaded) {
          return {
            el: el,
            paeCanvas: paeCanvas,
            scoresEl: scoresEl,
            pdbText: loaded[0],
            paeData: loaded[1]
          };
        });
      });

      Promise.all(loads).then(function (results) {
        /* The panels are display:none until is-ready, so they have no
           real size to measure before this point - create the 3Dmol
           viewers only once the layout is real, matching the same
           reasoning as every other canvas widget on this site. */
        fig.classList.add("is-ready");

        results.forEach(function (r) {
          var viewer = window.$3Dmol.createViewer(r.el, {
            backgroundColor: paperColor()
          });

          viewer.addModel(r.pdbText, "pdb");
          viewer.setStyle({}, { cartoon: { colorfunc: plddtColor } });
          viewer.zoomTo();
          viewer.render();
          viewers.push(viewer);

          if (r.paeData) {
            if (r.scoresEl) {
              setScores(r.scoresEl, r.paeData.ptm, r.paeData.iptm);
            }

            if (r.paeCanvas) {
              drawPae(r.paeCanvas, r.paeData.pae);
            }
          }
        });

        addEventListener("resize", resizeAll);

        var mo = new MutationObserver(repaintBackground);
        mo.observe(doc, { attributes: true, attributeFilter: ["data-theme"] });
      }).catch(function () {
        /* Matches the rest of the site: a failed fetch leaves the
           widget exactly as authored - nothing rendered - rather than
           showing a broken viewer. */
      });
    }

    var script = document.createElement("script");
    script.src = "vendor/3Dmol-min.js";
    script.onload = boot;
    document.head.appendChild(script);
  });

  /* ------------------------------------------------------------
     Gaia post: the star patch (sky vs motion, with the shuffle
     null), the injection-trial explorer and the CST threshold.
     One data file, fetched once the first figure comes near the
     screen.
     ------------------------------------------------------------ */

  run(function () {
    var SVGNS = "http://www.w3.org/2000/svg";
    var dataPromise = null;

    function loadData(src) {
      if (!dataPromise) {
        dataPromise = fetch(src).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        });
      }
      return dataPromise;
    }

    function whenNear(el, fn) {
      if (!("IntersectionObserver" in window)) return fn();
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); fn(); }
      }, { rootMargin: "600px 0px" });
      io.observe(el);
    }

    function css(el, name) {
      return getComputedStyle(el).getPropertyValue(name).trim();
    }

    function onTheme(fn) {
      new MutationObserver(fn).observe(doc, { attributes: true, attributeFilter: ["data-theme"] });
      matchMedia("(prefers-color-scheme: dark)").addEventListener("change", fn);
    }

    function pressOne(group, btn) {
      group.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      if (group.place) group.place();
    }

    // the sliding block behind each switch's pressed button, once it has a size
    function ready(fig) {
      fig.classList.add("is-ready");
      fig.querySelectorAll(".gaia-switch").forEach(function (g) {
        g.place = mountSwitchIndicator(g);
        g.place();
      });
    }

    function el(tag, attrs, parent) {
      var e = document.createElementNS(SVGNS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    }

    function fmt(n) { return n.toLocaleString("en-US"); }

    function median(a) {
      var s = Array.prototype.slice.call(a).sort(function (x, y) { return x - y; });
      return s.length ? s[s.length >> 1] : 0;
    }

    function rng(seed) {  // mulberry32
      return function () {
        seed |= 0; seed = seed + 0x6D2B79F5 | 0;
        var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }

    /* ---- star patch: sky vs motion, and the shuffle ----------------------- */

    var CELL = 1.83;      // degrees, about a level-5 HEALPix pixel
    var PLX_BINS = 8;     // parallax quantile slices per cell, as in config.yaml
    var KNOT = 2;         // mas/yr: "inside the knot" for the readout
    var PM_HALF = 12;     // mas/yr either side of the cluster's motion, as fig 2

    function cluster(meta, buf) {
      var n = meta.n, o = meta.offset;
      var col = function (i) { return new Int16Array(buf, o + i * n * 2, n); };
      var c = {
        name: meta.name, n: n, l: new Float32Array(n), b: new Float32Array(n), plx: col(2),
        pml: new Float32Array(n), pmb: new Float32Array(n), flags: new Uint8Array(buf, o + 5 * n * 2, n)
      };
      var dl = col(0), db = col(1), ql = col(3), qb = col(4);
      for (var i = 0; i < n; i++) {
        c.l[i] = meta.l0 + dl[i] / 1000; c.b[i] = meta.b0 + db[i] / 1000;
        c.pml[i] = ql[i] / 100; c.pmb[i] = qb[i] / 100;
      }
      var gl = [], gb = [], gpl = [], gpb = [];
      for (i = 0; i < n; i++) if (c.flags[i] & 1) { gl.push(c.l[i]); gb.push(c.b[i]); gpl.push(c.pml[i]); gpb.push(c.pmb[i]); }
      c.group = gl.length;
      c.missed = 0;
      for (i = 0; i < n; i++) if ((c.flags[i] & 3) === 2) c.missed++;
      c.lc = median(gl); c.bc = median(gb); c.pmlc = median(gpl); c.pmbc = median(gpb);
      var r = 0, cosb = Math.cos(c.bc * Math.PI / 180);
      for (i = 0; i < n; i++) r = Math.max(r, Math.abs((c.l[i] - c.lc) * cosb), Math.abs(c.b[i] - c.bc));
      c.half = r * 1.02;
      c.cosb = cosb;
      return c;
    }

    // trade proper motions within each sky cell x parallax-quantile slice
    function shuffle(c, seed) {
      var rand = rng(seed), cells = {}, i;
      var sl = new Float32Array(c.n), sb = new Float32Array(c.n);
      for (i = 0; i < c.n; i++) {
        var key = Math.floor(c.l[i] / CELL) + "," + Math.floor(c.b[i] / CELL);
        (cells[key] || (cells[key] = [])).push(i);
      }
      Object.keys(cells).forEach(function (k) {
        var idx = cells[k].sort(function (a, b) { return c.plx[a] - c.plx[b]; });
        var m = idx.length, base = Math.floor(m / PLX_BINS), extra = m % PLX_BINS, s = 0;
        for (var q = 0; q < PLX_BINS; q++) {  // np.array_split sizes
          var e = s + base + (q < extra ? 1 : 0), chunk = idx.slice(s, e), perm = chunk.slice();
          for (var j = perm.length - 1; j > 0; j--) {
            var r = Math.floor(rand() * (j + 1)), t = perm[j]; perm[j] = perm[r]; perm[r] = t;
          }
          for (j = 0; j < chunk.length; j++) { sl[chunk[j]] = c.pml[perm[j]]; sb[chunk[j]] = c.pmb[perm[j]]; }
          s = e;
        }
      });
      return { pml: sl, pmb: sb };
    }

    function inKnot(c, pml, pmb) {
      var k = 0;
      for (var i = 0; i < c.n; i++) {
        if ((c.flags[i] & 1) && Math.hypot(pml[i] - c.pmlc, pmb[i] - c.pmbc) < KNOT) k++;
      }
      return k;
    }

    function mountSky(fig, data, buf) {
      var canvas = fig.querySelector("canvas"), ctx = canvas.getContext("2d");
      var readout = fig.querySelector(".gaia-readout");
      var shuffleBtn = fig.querySelector("[data-shuffle]");
      var clusters = {};
      data.stars.forEach(function (m) { clusters[m.name] = cluster(m, buf); });
      var state = { name: "Pleiades", view: "sky", shuffled: false, seed: 1, seen: false };
      var c, sh, knot0, cur = null, from = null, to = null, t0 = 0, raf = 0, colors = {};
      // the group stays uncoloured until the motion view has shown it, so
      // the sky view first looks the way the raw data does
      var tint = 0, tintFrom = 0, tintTo = 0;

      function readColors() {
        colors.field = css(fig, "--ink"); colors.blue = css(fig, "--blue");
        colors.violet = css(fig, "--red"); colors.faint = css(fig, "--faint");
        colors.line = css(fig, "--hairline");
      }

      function size() {
        var dpr = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth || 600;
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(w * dpr);
      }

      // positions in 0..1 for the current view
      function target() {
        var n = c.n, xy = new Float32Array(n * 2), pml = state.shuffled ? sh.pml : c.pml,
          pmb = state.shuffled ? sh.pmb : c.pmb;
        for (var i = 0; i < n; i++) {
          if (state.view === "sky") {
            xy[2 * i] = 0.5 - (c.l[i] - c.lc) * c.cosb / (2 * c.half);  // l grows to the left
            xy[2 * i + 1] = 0.5 - (c.b[i] - c.bc) / (2 * c.half);
          } else {
            xy[2 * i] = 0.5 + (pml[i] - c.pmlc) / (2 * PM_HALF);
            xy[2 * i + 1] = 0.5 - (pmb[i] - c.pmbc) / (2 * PM_HALF);
          }
        }
        return xy;
      }

      function draw(xy) {
        var W = canvas.width, d = W / 600, i, x, y;
        ctx.clearRect(0, 0, W, W);
        ctx.fillStyle = colors.field; ctx.globalAlpha = 0.28;
        var s = 1.6 * d;
        for (i = 0; i < c.n; i++) {
          if (c.flags[i] && tint === 1) continue;
          ctx.fillRect(xy[2 * i] * W - s / 2, xy[2 * i + 1] * W - s / 2, s, s);
        }
        ctx.globalAlpha = tint;
        ctx.strokeStyle = colors.violet; ctx.lineWidth = 1 * d;
        ctx.beginPath();
        for (i = 0; i < c.n; i++) {
          if ((c.flags[i] & 3) !== 2) continue;
          x = xy[2 * i] * W; y = xy[2 * i + 1] * W;
          ctx.moveTo(x + 3.2 * d, y); ctx.arc(x, y, 3.2 * d, 0, 2 * Math.PI);
        }
        ctx.stroke();
        ctx.fillStyle = colors.blue; s = 2.6 * d;
        for (i = 0; i < c.n; i++) {
          if (!(c.flags[i] & 1)) continue;
          ctx.fillRect(xy[2 * i] * W - s / 2, xy[2 * i + 1] * W - s / 2, s, s);
        }
        ctx.globalAlpha = 1;
        // scale bar and axis note, bottom left
        var unit = state.view === "sky" ? 1 / (2 * c.half) : 5 / (2 * PM_HALF);
        ctx.strokeStyle = colors.faint; ctx.fillStyle = colors.faint; ctx.lineWidth = 1 * d;
        ctx.beginPath(); ctx.moveTo(14 * d, W - 14 * d); ctx.lineTo(14 * d + unit * W, W - 14 * d); ctx.stroke();
        ctx.font = 11 * d + "px " + css(fig, "--mono");
        ctx.fillText(state.view === "sky" ? "1 deg   l, b" : "5 mas/yr   pm_l, pm_b", 14 * d, W - 22 * d);
        if (state.view === "motion") {
          ctx.setLineDash([3 * d, 4 * d]); ctx.strokeStyle = colors.faint;
          ctx.beginPath(); ctx.arc(W / 2, W / 2, KNOT / (2 * PM_HALF) * W, 0, 2 * Math.PI); ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      function frame(now) {
        var k = Math.min(1, (now - t0) / 750), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        for (var i = 0; i < cur.length; i++) cur[i] = from[i] + (to[i] - from[i]) * e;
        tint = tintFrom + (tintTo - tintFrom) * e;
        draw(cur);
        raf = k < 1 ? requestAnimationFrame(frame) : 0;
      }

      function go(jump) {
        to = target();
        if (state.view === "motion") state.seen = true;
        tintFrom = tint; tintTo = state.seen ? 1 : 0;
        if (jump || reduced || !cur || cur.length !== to.length) {
          cur = to.slice(); tint = tintTo; cancelAnimationFrame(raf); raf = 0; draw(cur);
        } else {
          from = cur.slice(); t0 = performance.now();
          if (!raf) raf = requestAnimationFrame(frame);
        }
        if (!state.seen) {
          readout.innerHTML = fmt(c.n) + " stars around the " + c.name + ". Which ones are the cluster?";
        } else {
          var k = state.shuffled ? inKnot(c, sh.pml, sh.pmb) : knot0;
          readout.innerHTML = "group <b>" + fmt(c.group) + "</b> · missed <b>" + fmt(c.missed) + "</b> · inside the knot <b>" +
            fmt(k) + "</b>" + (state.shuffled ? " (was " + fmt(knot0) + ")" : "") + " · " + fmt(c.n) + " stars";
        }
        shuffleBtn.setAttribute("aria-pressed", state.shuffled ? "true" : "false");
        shuffleBtn.textContent = state.shuffled ? "unshuffle" : "shuffle motions";
      }

      function pick(name) {
        state.name = name; c = clusters[name];
        sh = shuffle(c, state.seed); knot0 = inKnot(c, c.pml, c.pmb);
        state.seen = state.view === "motion";
        go(true);
      }

      function setView(v) {
        state.view = v;
        pressOne(fig.querySelector("[data-view]").parentNode, fig.querySelector('[data-view="' + v + '"]'));
      }

      fig.querySelectorAll("[data-cluster]").forEach(function (b) {
        b.addEventListener("click", function () { pressOne(b.parentNode, b); state.shuffled = false; pick(b.dataset.cluster); });
      });
      fig.querySelectorAll("[data-view]").forEach(function (b) {
        b.addEventListener("click", function () { setView(b.dataset.view); go(); });
      });
      // the shuffle only shows in motion, so it takes you there
      shuffleBtn.addEventListener("click", function () {
        state.shuffled = !state.shuffled;
        if (state.shuffled) { state.seed++; sh = shuffle(c, state.seed); }
        setView("motion");
        go();
      });
      addEventListener("resize", function () { size(); draw(cur); });
      onTheme(function () { readColors(); draw(cur); });
      readColors(); size();
      ready(fig);
      size();
      pick(state.name);
    }

    /* ---- trial explorer ---------------------------------------------------- */

    function mountTrials(fig, data) {
      var svg = fig.querySelector("svg"), readout = fig.querySelector(".gaia-readout");
      var W, H, L = 48, R = 14, T = 26, B = 40;
      var NMIN = 2, NMAX = 2500, DMIN = 50, DMAX = 500;
      var P = data.fit.params, ref = data.fit.ref;
      var X = function (d) { return L + (d - DMIN) / (DMAX - DMIN) * (W - L - R); };
      var Y = function (n) { return T + (1 - (Math.log10(n) - Math.log10(NMIN)) / (Math.log10(NMAX) - Math.log10(NMIN))) * (H - T - B); };
      var invX = function (x) { return DMIN + (x - L) / (W - L - R) * (DMAX - DMIN); };
      var invY = function (y) { return Math.pow(10, Math.log10(NMIN) + (1 - (y - T) / (H - T - B)) * (Math.log10(NMAX) - Math.log10(NMIN))); };
      var a = function (d) { return P.a0 + P.a1 * d / 100 + P.a2 * Math.log10(ref.median_parallax_error) + P.a3 * Math.log10(ref.rho_data); };
      var prob = function (n, d) { return 1 / (1 + Math.exp(-(Math.log10(n) - a(d)) / P.sigma)); };
      var tau = 3, dots, model, hover, hx, hy, ring;

      function build() {
        svg.textContent = "";
        W = Math.round(svg.getBoundingClientRect().width) || 660;
        H = W < 520 ? Math.round(W * 0.95) : 380;
        svg.setAttribute("viewBox", "0 0 " + W + " " + H);
        dots = [];
        var grid = el("g", {}, svg);
        [5, 10, 25, 60, 150, 500, 2000].forEach(function (n) {
          el("line", { x1: L, x2: W - R, y1: Y(n), y2: Y(n), "class": "gaia-grid" }, grid);
          el("text", { x: L - 8, y: Y(n) + 4, "class": "gaia-label gaia-label-y" }, grid).textContent = n;
        });
        [50, 140, 230, 320, 410, 500].forEach(function (d) {
          el("line", { x1: X(d), x2: X(d), y1: T, y2: H - B, "class": "gaia-grid" }, grid);
          el("text", { x: X(d), y: H - B + 18, "class": "gaia-label gaia-label-x" }, grid).textContent = d;
        });
        el("text", { x: (L + W - R) / 2, y: H - 4, "class": "gaia-label gaia-label-x" }, grid).textContent = "distance (pc)";
        el("text", { x: L - 8, y: 8, "class": "gaia-label gaia-label-y" }, grid).textContent = "members";

        // the model's 10-90% band and 50% line, and the measured 50% steps
        var band = [], mid = [], k90 = P.sigma * Math.log(9);
        model = el("g", {}, svg);
        for (var d = DMIN; d <= DMAX; d += 5) {
          band.push(X(d) + "," + Y(Math.pow(10, a(d) + k90)));
          mid.push(X(d) + "," + Y(Math.pow(10, a(d))));
        }
        for (d = DMAX; d >= DMIN; d -= 5) band.push(X(d) + "," + Y(Math.pow(10, a(d) - k90)));
        el("polygon", { points: band.join(" "), "class": "gaia-band" }, model);
        el("polyline", { points: mid.join(" "), "class": "gaia-model" }, model);
        data.fit.n50.forEach(function (b) {
          if (!b.empirical_n50) return;
          el("line", { x1: X(b.bin_pc[0]), x2: X(b.bin_pc[1]), y1: Y(b.empirical_n50), y2: Y(b.empirical_n50), "class": "gaia-step" }, model);
        });

        var dotG = el("g", {}, svg);
        data.trials.forEach(function (t) {
          var n = Math.max(NMIN, t[1]);
          dots.push({ t: t, x: X(t[0]), y: Y(n), c: el("circle", { cx: X(t[0]), cy: Y(n), r: 3.6 }, dotG) });
        });

        hover = el("g", { "class": "gaia-hover", visibility: "hidden" }, svg);
        hx = el("line", { y1: T, y2: H - B }, hover); hy = el("line", { x1: L, x2: W - R }, hover);
        ring = el("circle", { r: 7 }, hover);
      }

      function paint() {
        var found = 0, col = { 3: 2, 5: 3, 7: 4 }[tau];
        dots.forEach(function (o) {
          var hit = o.t[col] === 1; found += hit;
          o.c.setAttribute("class", hit ? "gaia-hit" : "gaia-miss");
        });
        model.style.display = tau === 3 ? "" : "none";
        readout.innerHTML = "found <b>" + found + "</b> of " + dots.length +
          (tau === 3 ? "" : " · lines are fitted at CST &gt; 3 only");
      }

      function point(ev) {
        var r = svg.getBoundingClientRect(), s = W / r.width;
        return [(ev.clientX - r.left) * s, (ev.clientY - r.top) * s];
      }

      function show(ev) {
        var p = point(ev);
        if (p[0] < L || p[0] > W - R || p[1] < T || p[1] > H - B) return hide();
        var best = null, bd = 9;
        dots.forEach(function (o) { var dd = Math.hypot(o.x - p[0], o.y - p[1]); if (dd < bd) { bd = dd; best = o; } });
        hover.setAttribute("visibility", "visible");
        if (best) {
          var t = best.t, col = { 3: 2, 5: 3, 7: 4 }[tau];
          hx.setAttribute("visibility", "hidden"); hy.setAttribute("visibility", "hidden");
          ring.setAttribute("visibility", "visible"); ring.setAttribute("cx", best.x); ring.setAttribute("cy", best.y);
          readout.innerHTML = "<b>" + Math.round(t[0]) + " pc</b> · <b>" + t[1] + "</b> members · CST <b>" + t[6] +
            "</b> · Jaccard <b>" + t[5] + "</b> · " + (t[col] ? "found" : "missed") +
            (t[7] === "held" ? " · held out" : t[7] === "low" ? " · under 5, not fitted" : "");
        } else {
          var dd2 = invX(p[0]), n = invY(p[1]);
          ring.setAttribute("visibility", "hidden");
          hx.setAttribute("visibility", "visible"); hy.setAttribute("visibility", "visible");
          hx.setAttribute("x1", p[0]); hx.setAttribute("x2", p[0]); hy.setAttribute("y1", p[1]); hy.setAttribute("y2", p[1]);
          readout.innerHTML = "model: <b>" + Math.round(100 * prob(n, dd2)) + "%</b> for <b>" + Math.round(n) +
            "</b> members at <b>" + Math.round(dd2) + " pc</b>";
        }
      }

      function hide() { hover.setAttribute("visibility", "hidden"); paint(); }

      svg.addEventListener("pointermove", show);
      svg.addEventListener("pointerdown", show);
      svg.addEventListener("pointerleave", hide);
      fig.querySelectorAll("[data-tau]").forEach(function (b) {
        b.addEventListener("click", function () { pressOne(b.parentNode, b); tau = +b.dataset.tau; paint(); });
      });
      ready(fig);
      redrawOnResize(svg, function () { build(); paint(); });
    }

    // the plots are drawn at their real width, so text stays 11px on a phone
    function redrawOnResize(svg, draw) {
      var w = 0;
      function check() {
        var now = Math.round(svg.getBoundingClientRect().width);
        if (now && now !== w) { w = now; draw(); }
      }
      check();
      if (!w) draw();
      addEventListener("resize", check);
    }

    /* ---- CST threshold ----------------------------------------------------- */

    function mountCst(fig, data) {
      var svg = fig.querySelector("svg"), readout = fig.querySelector(".gaia-readout");
      var input = fig.querySelector("input"), out = fig.querySelector("output");
      var rowsDef = [["shuffle", "shuffled (null)"], ["injected", "injected clusters"], ["real_known", "known clusters"]];
      var all = [].concat(data.cst.shuffle, data.cst.injected, data.cst.real_known);
      var XMAX = Math.ceil(Math.max.apply(null, all) / 5) * 5;
      var budgetAt = Math.max.apply(null, data.cst.shuffle);  // past this, no shuffled group is left
      input.max = XMAX;
      var W, H, L = 14, R = 14, T = 10, B = 34, rowH, BIN = 0.5, rows, line;
      var X = function (v) { return L + v / XMAX * (W - L - R); };

      function build() {
        svg.textContent = "";
        W = Math.round(svg.getBoundingClientRect().width) || 660;
        H = W < 520 ? 330 : 300;
        rowH = (H - T - B) / 3;
        svg.setAttribute("viewBox", "0 0 " + W + " " + H);
        rows = rowsDef.map(function (rd, ri) {
          var vals = data.cst[rd[0]], nb = Math.ceil(XMAX / BIN), h = new Array(nb).fill(0);
          vals.forEach(function (v) { h[Math.min(nb - 1, Math.floor(v / BIN))]++; });
          var top = Math.max.apply(null, h), y0 = T + (ri + 1) * rowH - 6, g = el("g", {}, svg), bars = [];
          h.forEach(function (c, i) {
            if (!c) return;
            // square-root heights, so the lone groups in a tail stay visible
            var hh = Math.max(1.5, Math.sqrt(c / top) * (rowH - 22));
            bars.push({ v: i * BIN, r: el("rect", { x: X(i * BIN) + 0.5, y: y0 - hh, width: Math.max(1, X(BIN) - X(0) - 1), height: hh }, g) });
          });
          el("line", { x1: L, x2: W - R, y1: y0, y2: y0, "class": "gaia-grid" }, g);
          el("text", { x: L, y: y0 - rowH + 20, "class": "gaia-label" }, g).textContent = rd[1] + " · " + vals.length;
          return { key: rd[0], vals: vals, bars: bars };
        });
        for (var v = 0; v <= XMAX; v += 5) {
          el("text", { x: X(v), y: H - B + 18, "class": "gaia-label gaia-label-x" }, svg).textContent = v;
        }
        el("text", { x: (L + W - R) / 2, y: H - 2, "class": "gaia-label gaia-label-x" }, svg).textContent = "CST";
        [3, 5, 7].forEach(function (p) {
          el("line", { x1: X(p), x2: X(p), y1: H - B, y2: H - B + 5, "class": "gaia-tick" }, svg);
        });
        el("line", { x1: X(budgetAt), x2: X(budgetAt), y1: T, y2: H - B, "class": "gaia-budget" }, svg);
        el("text", { x: X(budgetAt) + 6, y: T + 10, "class": "gaia-label" }, svg).textContent = "budget";
        line = el("line", { y1: T, y2: H - B, "class": "gaia-thresh" }, svg);
      }

      function above(vals, t) { var k = 0; vals.forEach(function (x) { if (x > t) k++; }); return k; }

      function update() {
        var t = +input.value;
        out.textContent = t.toFixed(1);
        line.setAttribute("x1", X(t)); line.setAttribute("x2", X(t));
        rows.forEach(function (r) {
          r.bars.forEach(function (b) { b.r.setAttribute("class", b.v + BIN > t ? "gaia-on gaia-" + r.key : "gaia-off"); });
        });
        var fp = above(data.cst.shuffle, t), perM = fp / data.searches * 1e6;
        readout.innerHTML = "false positives <b>" + (fp === 0 ? 0 : perM < 10 ? perM.toFixed(1) : Math.round(perM)) + "</b> per million" +
          (fp === 0 ? " (within budget)" : " (budget 1)") +
          " · injected kept <b>" + above(data.cst.injected, t) + "</b> of " + data.cst.injected.length +
          " · known kept <b>" + above(data.cst.real_known, t) + "</b> of " + data.cst.real_known.length;
      }

      // drag on the plot as well as the slider
      var dragging = false;
      function fromPointer(ev) {
        var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width;
        input.value = Math.max(0, Math.min(XMAX, (x - L) / (W - L - R) * XMAX)).toFixed(1);
        update();
      }
      svg.addEventListener("pointerdown", function (ev) { dragging = true; svg.setPointerCapture(ev.pointerId); fromPointer(ev); });
      svg.addEventListener("pointermove", function (ev) { if (dragging) fromPointer(ev); });
      svg.addEventListener("pointerup", function () { dragging = false; });
      input.addEventListener("input", update);
      ready(fig);
      redrawOnResize(svg, function () { build(); update(); });
    }

    /* ---- mount ------------------------------------------------------------- */

    function mountAll(sel, fn) {
      document.querySelectorAll(sel).forEach(function (fig) {
        whenNear(fig, function () {
          var stars = fig.dataset.stars ? fetch(fig.dataset.stars).then(function (r) {
            if (!r.ok) throw new Error(r.status);
            return r.arrayBuffer();
          }) : Promise.resolve(null);
          Promise.all([loadData(fig.dataset.src), stars]).then(function (res) {
            fn(fig, res[0], res[1]);
          }).catch(function () {});  // a failed fetch leaves the figure hidden
        });
      });
    }

    mountAll(".gaia-sky", mountSky);
    mountAll(".gaia-trials", mountTrials);
    mountAll(".gaia-cst", mountCst);
  });

  /* ------------------------------------------------------------
     GPT vs dLLM post: the replay, fluency vs repetition, steps vs
     GPT loss, reveal order and the training curves. One data file
     (data/gpt-vs-dllm.json, cut from llm_vs_dllm.py's results.json
     by dev/dllm/prep.py), fetched once the first figure comes near
     the screen.
     ------------------------------------------------------------ */

  run(function () {
    var SVGNS = "http://www.w3.org/2000/svg";
    var STEPS = [256, 128, 64, 32, 16, 8, 4, 2, 1];
    var TYPES = [["space", "space"], ["vowel", "vowel"], ["consonant", "consonant"],
                 ["punctuation", "punctuation"], ["line_break", "line break"]];
    var dataPromise = null;

    function load(src) {
      if (!dataPromise) {
        dataPromise = fetch(src).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        });
      }
      return dataPromise;
    }

    function whenNear(fig, fn) {
      if (!("IntersectionObserver" in window)) return fn();
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); fn(); }
      }, { rootMargin: "600px 0px" });
      io.observe(fig);
    }

    function el(tag, attrs, parent, text) {
      var e = document.createElementNS(SVGNS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      if (text !== undefined) e.textContent = text;
      if (parent) parent.appendChild(e);
      return e;
    }

    function pressOne(group, btn) {
      group.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      if (group.place) group.place();
    }

    function ready(fig) {
      fig.classList.add("is-ready");
      fig.querySelectorAll(".dllm-switch").forEach(function (g) {
        g.place = mountSwitchIndicator(g);
        g.place();
      });
    }

    // plots are drawn at their real width, so 11px labels stay 11px on a phone
    function sized(svg, height, draw) {
      var w = 0;
      function check() {
        var now = Math.round(svg.getBoundingClientRect().width);
        if (!now || now === w) return;
        w = now;
        var h = height(w);
        svg.setAttribute("viewBox", "0 0 " + w + " " + h);
        svg.textContent = "";
        draw(w, h);
      }
      check();
      addEventListener("resize", check);
    }

    function fmt(v) { return v.toFixed(2); }
    function pct(v) { return (100 * v).toFixed(1) + "%"; }

    function charType(c) {
      if (c === " ") return "space";
      if (c === "\n") return "line_break";
      if (/[aeiouAEIOU]/.test(c)) return "vowel";
      if (/[a-zA-Z]/.test(c)) return "consonant";
      if (/[!-\/:-@\[-`{-~]/.test(c)) return "punctuation";
      return "other";
    }

    function esc(c) {
      return c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : c;
    }

    // a sample as HTML. state(i): 0 hidden (drawn as a dot), 1 shown,
    // 2 revealed on this pass (CSS flashes it)
    function textHTML(text, state) {
      var out = "", cls = "", buf = "";
      function flush() { out += cls ? '<span class="' + cls + '">' + buf + "</span>" : buf; }
      for (var i = 0; i < text.length; i++) {
        var s = state(i);
        var k = s === 0 ? "dllm-hid" : s === 2 ? "dllm-new" : "";
        if (k !== cls) { flush(); cls = k; buf = ""; }
        buf += s === 0 ? "·" : esc(text[i]);
      }
      flush();
      return out;
    }

    // play / pause / scrub over passes 0..max; render(t) draws pass t
    function player(root, max, render) {
      var btn = root.querySelector("[data-play]");
      var input = root.querySelector('input[type="range"]');
      var t = 0, raf = 0, last = 0, RATE = 40;  // passes per second
      input.max = max;
      function set(v) {
        t = Math.max(0, Math.min(max, v));
        input.value = Math.floor(t);
        render(Math.floor(t));
        btn.textContent = raf ? "pause" : t >= max ? "replay" : "play";
      }
      function frame(now) {
        // capped, so a tab returning from the background resumes, not skips
        t += Math.min(now - last, 50) / 1000 * RATE;
        last = now;
        if (t >= max) { raf = 0; set(max); return; }
        raf = requestAnimationFrame(frame);
        set(t);
      }
      function play() {
        if (t >= max) t = 0;
        last = performance.now();
        raf = requestAnimationFrame(frame);
        set(t);
      }
      function pause() { cancelAnimationFrame(raf); raf = 0; set(t); }
      btn.addEventListener("click", function () { if (raf) pause(); else play(); });
      input.addEventListener("input", function () {
        var v = +input.value;  // read first: pause() redraws the slider at the old t
        pause();
        set(v);
      });
      return { set: set, play: play, now: function () { return Math.floor(t); } };
    }

    function autoplay(fig, p) {
      if (reduced || !("IntersectionObserver" in window)) return;
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); p.play(); }
      }, { threshold: 0.35 });
      io.observe(fig);
    }

    /* ---- replay: the GPT writing left to right beside the dLLM filling in */

    function mountReplay(fig, d) {
      var panels = {};
      ["gpt", "dllm"].forEach(function (m) {
        var p = fig.querySelector('[data-model="' + m + '"]');
        panels[m] = { live: p.querySelector(".dllm-live"), ghost: p.querySelector(".dllm-ghost"),
                      count: p.querySelector(".dllm-count") };
      });
      var select = fig.querySelector("select");
      // the select may arrive with a value the browser restored on reload
      var st = { order: "confidence", steps: select.value, sample: 0 };
      var trace, gpt;

      function pick() {
        trace = d.traces[st.order][st.steps][st.sample];
        gpt = d.gpt_samples[st.sample];
        // the finished text, invisible, holds each panel at its final height
        panels.gpt.ghost.textContent = gpt;
        panels.dllm.ghost.textContent = trace.text;
      }

      function render(t) {
        var steps = +st.steps, last = gpt.length - 1;
        // the GPT is given its first character and writes one more per pass
        panels.gpt.live.innerHTML = textHTML(gpt, function (i) { return i > t ? 0 : i === t && t > 0 ? 2 : 1; });
        panels.dllm.live.innerHTML = textHTML(trace.text, function (i) {
          var r = trace.reveal_step[i];
          return r > t ? 0 : r === t && t < 256 ? 2 : 1;
        });
        panels.gpt.count.innerHTML = "<b>" + Math.min(t, last) + "</b> forward passes" + (t >= last ? " · done" : "");
        panels.dllm.count.innerHTML = "<b>" + Math.min(t, steps) + "</b> forward passes" + (t >= steps ? " · done" : "");
      }

      var p = player(fig, 256, render);
      function redo() { pick(); p.set(p.now()); }
      fig.querySelectorAll("[data-order]").forEach(function (b) {
        b.addEventListener("click", function () { pressOne(b.parentNode, b); st.order = b.dataset.order; redo(); });
      });
      fig.querySelectorAll("[data-sample]").forEach(function (b) {
        b.addEventListener("click", function () { pressOne(b.parentNode, b); st.sample = +b.dataset.sample; redo(); });
      });
      select.addEventListener("change", function () { st.steps = select.value; redo(); });
      pick();
      p.set(0);
      autoplay(fig, p);
    }

    /* ---- fluency vs repetition --------------------------------------- */

    function mountScatter(fig, d) {
      var svg = fig.querySelector("svg"), readout = fig.querySelector(".dllm-readout");
      var sq = d.steps_vs_quality, refs = d.references;
      // label every confidence point; random's crowd together, so only a few
      var LABELS = { confidence: STEPS, random: [256, 16, 4, 1] };
      var hint = "Hover or tab to a point for its numbers.";
      function reset() { readout.textContent = hint; }

      function focusable(node, label, html) {
        node.setAttribute("tabindex", "0");
        node.setAttribute("role", "img");
        node.setAttribute("aria-label", label);
        function show() { readout.innerHTML = html; }
        node.addEventListener("pointerenter", show);
        node.addEventListener("focus", show);
        node.addEventListener("pointerleave", reset);
        node.addEventListener("blur", reset);
      }

      sized(svg, function (w) { return w < 520 ? Math.round(w * 1.15) : 420; }, function (W, H) {
        var L = 40, R = 14, T = 26, B = 40;
        var XMIN = 0.45, XMAX = 1, YMIN = 1, YMAX = 8;
        var X = function (v) { return L + (v - XMIN) / (XMAX - XMIN) * (W - L - R); };
        var Y = function (v) { return T + Math.log(v / YMIN) / Math.log(YMAX / YMIN) * (H - T - B); };

        el("rect", { x: X(XMIN), y: Y(1), width: X(0.8) - X(XMIN), height: Y(2) - Y(1), "class": "dllm-zone" }, svg);
        [1, 1.5, 2, 3, 4, 6, 8].forEach(function (v) {
          el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), "class": "dllm-grid" }, svg);
          el("text", { x: L - 8, y: Y(v) + 4, "class": "dllm-label dllm-label-y" }, svg, v);
        });
        [0.5, 0.6, 0.7, 0.8, 0.9, 1].forEach(function (v) {
          el("line", { x1: X(v), x2: X(v), y1: T, y2: H - B, "class": "dllm-grid" }, svg);
          el("text", { x: X(v), y: H - B + 18, "class": "dllm-label dllm-label-x" }, svg, v.toFixed(1));
        });
        el("text", { x: (L + W - R) / 2, y: H - 4, "class": "dllm-label dllm-label-x" }, svg, "distinct words (less repetitive →)");
        el("text", { x: 0, y: 12, "class": "dllm-label" }, svg, "GPT loss (↑ more predictable)");

        ["confidence", "random"].forEach(function (o) {
          var pts = sq[o].map(function (e) { return [X(e.distinct_words.mean), Y(e.mean)]; });
          el("polyline", { points: pts.join(" "), "class": "dllm-line dllm-" + o }, svg);
          sq[o].forEach(function (e, i) {
            if (LABELS[o].indexOf(e.steps) >= 0) {
              el("text", { x: pts[i][0] + (o === "confidence" ? -8 : 9), y: pts[i][1] + (o === "confidence" ? -7 : 4),
                           "class": "dllm-label" + (o === "confidence" ? " dllm-label-y" : "") }, svg, e.steps);
            }
            var c = el("circle", { cx: pts[i][0], cy: pts[i][1], r: 5, "class": "dllm-pt dllm-" + o }, svg);
            focusable(c, o + " order, " + e.steps + " steps",
              "<b>" + o + " order, " + e.steps + " steps</b> · GPT loss <b>" + fmt(e.mean) +
              "</b> · distinct words <b>" + fmt(e.distinct_words.mean) + "</b> · doubled words <b>" +
              pct(e.doubled_words.mean) + "</b>");
          });
        });

        [["real_val_text", "real text"], ["gpt_own_samples", "GPT's samples"]].forEach(function (r, i) {
          var e = refs[r[0]], x = X(e.distinct_words.mean), y = Y(e.mean);
          var m = i === 0 ? el("circle", { cx: x, cy: y, r: 6, "class": "dllm-ref dllm-ref-ring" }, svg)
                          : el("rect", { x: x - 5, y: y - 5, width: 10, height: 10, "class": "dllm-ref" }, svg);
          el("text", { x: x, y: y + 20, "class": "dllm-label dllm-label-x dllm-ref-label" }, svg, r[1]);
          focusable(m, r[1], "<b>" + r[1] + "</b> · GPT loss <b>" + fmt(e.mean) + "</b> · distinct words <b>" +
            fmt(e.distinct_words.mean) + "</b> · doubled words <b>" + pct(e.doubled_words.mean) + "</b>");
        });
      });
      reset();
    }

    /* ---- steps vs GPT loss ------------------------------------------- */

    function mountSteps(fig, d) {
      var svg = fig.querySelector("svg"), readout = fig.querySelector(".dllm-readout");
      var sq = d.steps_vs_quality, refs = d.references;
      var sel = 3, X, guide, L = 40, R = 14, W = 0;

      function say() {
        var c = sq.confidence[sel], r = sq.random[sel];
        readout.innerHTML = "<b>" + STEPS[sel] + " steps</b> · confidence <b>" + fmt(c.mean) + "</b> ± " +
          fmt(c.std) + " · random <b>" + fmt(r.mean) + "</b> ± " + fmt(r.std);
        if (guide) { guide.setAttribute("x1", X(sel)); guide.setAttribute("x2", X(sel)); }
      }

      sized(svg, function (w) { return w < 520 ? Math.round(w * 1.0) : 360; }, function (w, H) {
        W = w;
        var T = 24, B = 40;
        X = function (i) { return L + (i + 0.5) / STEPS.length * (W - L - R); };
        var Y = function (v) { return T + (1 - v / 8) * (H - T - B); };
        [0, 2, 4, 6, 8].forEach(function (v) {
          el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), "class": "dllm-grid" }, svg);
          el("text", { x: L - 8, y: Y(v) + 4, "class": "dllm-label dllm-label-y" }, svg, v);
        });
        STEPS.forEach(function (s, i) {
          el("text", { x: X(i), y: H - B + 18, "class": "dllm-label dllm-label-x" }, svg, s);
        });
        el("text", { x: (L + W - R) / 2, y: H - 4, "class": "dllm-label dllm-label-x" }, svg, "sampling steps (fewer →)");
        el("text", { x: 0, y: 12, "class": "dllm-label" }, svg, "GPT loss");
        guide = el("line", { x1: X(sel), x2: X(sel), y1: T, y2: H - B, "class": "dllm-guide" }, svg);

        ["confidence", "random"].forEach(function (o, oi) {
          var off = oi ? 7 : -7, top = [], bot = [], mid = [];
          sq[o].forEach(function (e, i) {
            var x = X(i) + off;
            top.push([x, Y(e.mean + e.std)]);
            bot.unshift([x, Y(Math.max(0, e.mean - e.std))]);
            mid.push([x, Y(e.mean)]);
          });
          el("polygon", { points: top.concat(bot).join(" "), "class": "dllm-band dllm-" + o }, svg);
          var g = el("g", { "class": "dllm-dots dllm-" + o }, svg);
          sq[o].forEach(function (e, i) {
            e.scores.forEach(function (s, k) {
              el("circle", { cx: X(i) + off + ((k * 37) % 11 - 5) * 0.7, cy: Y(Math.min(8, s)), r: 1.5 }, g);
            });
          });
          el("polyline", { points: mid.join(" "), "class": "dllm-line dllm-" + o }, svg);
        });

        [[refs.real_val_text.mean, "real text", -5], [refs.gpt_own_samples.mean, "GPT's samples", 13],
         [Math.log(65), "uniform guess (ln 65)", -5]].forEach(function (r, i) {
          el("line", { x1: L, x2: W - R, y1: Y(r[0]), y2: Y(r[0]), "class": i === 2 ? "dllm-ref-line dllm-ref-dot" : "dllm-ref-line" }, svg);
          el("text", { x: W - R, y: Y(r[0]) + r[2], "class": "dllm-label dllm-label-y" }, svg, r[1]);
        });
        say();
      });

      function pickAt(ev) {
        var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width;
        var i = Math.round((x - L) / (W - L - R) * STEPS.length - 0.5);
        sel = Math.max(0, Math.min(STEPS.length - 1, i));
        say();
      }
      svg.addEventListener("pointermove", pickAt);
      svg.addEventListener("pointerdown", pickAt);
      svg.addEventListener("keydown", function (ev) {
        var k = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
        if (!k) return;
        ev.preventDefault();
        sel = Math.max(0, Math.min(STEPS.length - 1, sel + k));
        say();
      });
    }

    /* ---- reveal order -------------------------------------------------- */

    function mountReveal(fig, d) {
      var ro = d.reveal_order, svg = fig.querySelector("svg");
      var types = TYPES.slice().sort(function (a, b) { return ro.by_type[a[0]].mean - ro.by_type[b[0]].mean; });
      var pos = ro.mean_by_position;
      var lo = Math.min.apply(null, pos), hi = Math.max.apply(null, pos);

      sized(svg, function () { return 262; }, function (W, H) {
        var L = 112, R = 14, T = 6, ROW = 28;
        var X = function (v) { return L + v * (W - L - R); };
        var axisY = T + types.length * ROW + 4;
        [0, 0.25, 0.5, 0.75, 1].forEach(function (v) {
          el("line", { x1: X(v), x2: X(v), y1: T, y2: axisY, "class": "dllm-grid" }, svg);
          el("text", { x: X(v), y: axisY + 16, "class": "dllm-label dllm-label-x" }, svg, v);
        });
        el("text", { x: X(0.5), y: axisY + 32, "class": "dllm-label dllm-label-x" }, svg, "share of the run when revealed");
        types.forEach(function (t, i) {
          var s = ro.by_type[t[0]], y = T + i * ROW + ROW / 2;
          var a = X(Math.max(0, s.mean - s.std)), b = X(Math.min(1, s.mean + s.std));
          el("line", { x1: a, x2: b, y1: y, y2: y, "class": "dllm-whisker" }, svg);
          el("line", { x1: a, x2: a, y1: y - 5, y2: y + 5, "class": "dllm-whisker" }, svg);
          el("line", { x1: b, x2: b, y1: y - 5, y2: y + 5, "class": "dllm-whisker" }, svg);
          el("circle", { cx: X(s.mean), cy: y, r: 5, "class": "dllm-pt dllm-confidence" }, svg);
          el("text", { x: L - 10, y: y + 4, "class": "dllm-label dllm-label-y" }, svg, t[1] + " " + s.mean.toFixed(2));
        });

        var sy = axisY + 48, cw = (W - L - R) / pos.length;
        el("text", { x: L - 10, y: sy + 15, "class": "dllm-label dllm-label-y" }, svg, "by position");
        pos.forEach(function (v, i) {
          // earlier on average = darker
          el("rect", { x: L + i * cw, y: sy, width: cw + 0.3, height: 22, "class": "dllm-cell",
                       "fill-opacity": (0.1 + 0.9 * (hi - v) / (hi - lo)).toFixed(3) }, svg);
        });
        el("text", { x: L, y: sy + 38, "class": "dllm-label" }, svg, "1");
        el("text", { x: W - R, y: sy + 38, "class": "dllm-label dllm-label-y" }, svg, "256");
        el("text", { x: X(0.5), y: sy + 38, "class": "dllm-label dllm-label-x" }, svg, "darker = revealed earlier");
      });

      // one real 256-step run filling in, with a running tally per type
      var watch = fig.querySelector(".dllm-watch"), trace = d.traces.confidence["256"][0];
      var live = watch.querySelector(".dllm-live"), tally = watch.querySelector(".dllm-tally");
      watch.querySelector(".dllm-ghost").textContent = trace.text;
      var kinds = trace.text.split("").map(charType), total = {};
      kinds.forEach(function (k) { total[k] = (total[k] || 0) + 1; });
      tally.innerHTML = types.map(function (t) {
        return '<p data-type="' + t[0] + '"><span>' + t[1] + '</span><span class="dllm-meter"><i></i></span><b></b></p>';
      }).join("");

      function render(t) {
        live.innerHTML = textHTML(trace.text, function (i) {
          var r = trace.reveal_step[i];
          return r > t ? 0 : r === t && t < 256 ? 2 : 1;
        });
        var done = {};
        kinds.forEach(function (k, i) { if (trace.reveal_step[i] <= t) done[k] = (done[k] || 0) + 1; });
        types.forEach(function (ty) {
          var row = tally.querySelector('[data-type="' + ty[0] + '"]'), n = done[ty[0]] || 0, of = total[ty[0]] || 0;
          row.querySelector("i").style.width = (of ? 100 * n / of : 0) + "%";
          row.querySelector("b").textContent = n + " / " + of;
        });
      }
      var p = player(watch, 256, render);
      p.set(0);
    }

    /* ---- training curves ------------------------------------------------ */

    function mountCurves(fig, d) {
      var svg = fig.querySelector("svg");
      sized(svg, function (w) { return w < 520 ? 210 : 240; }, function (W, H) {
        var gap = 18, pw = (W - gap) / 2, T = 22, B = 30, L = 30;
        var Y = function (v) { return T + (4.5 - v) / 3.5 * (H - T - B); };
        [["GPT", d.gpt_curve, 5000, "5k", 0], ["dLLM", d.dllm_curve, 50001, "50k", pw + gap]].forEach(function (m) {
          var curve = m[1], x0 = m[4] + L, x1 = m[4] + pw - 6;
          var X = function (s) { return x0 + s / m[2] * (x1 - x0); };
          [1, 2, 3, 4].forEach(function (v) {
            el("line", { x1: x0, x2: x1, y1: Y(v), y2: Y(v), "class": "dllm-grid" }, svg);
            el("text", { x: x0 - 6, y: Y(v) + 4, "class": "dllm-label dllm-label-y" }, svg, v);
          });
          el("text", { x: x0, y: 12, "class": "dllm-label dllm-name-label" }, svg, m[0]);
          el("text", { x: x0, y: H - B + 16, "class": "dllm-label" }, svg, "0");
          el("text", { x: x1, y: H - B + 16, "class": "dllm-label dllm-label-y" }, svg, m[3] + " steps");
          ["train", "val"].forEach(function (k) {
            el("polyline", { points: curve.map(function (e) { return [X(e.step), Y(e[k])]; }).join(" "),
                             "class": "dllm-curve dllm-curve-" + k }, svg);
          });
          var best = curve.reduce(function (a, e) { return e.val < a.val ? e : a; });
          el("circle", { cx: X(best.step), cy: Y(best.val), r: 3.5, "class": "dllm-ref" }, svg);
          el("text", { x: X(best.step) - 6, y: Y(best.val) - 9, "class": "dllm-label dllm-label-y" }, svg, "best " + best.val.toFixed(2));
          if (m[0] === "dLLM") {
            // resumed from the best checkpoint: labels past here run ~1,000 high
            var rs = 47002;
            el("line", { x1: X(rs), x2: X(rs), y1: T, y2: Y(2.3), "class": "dllm-guide" }, svg);
            el("text", { x: X(rs), y: T - 4, "class": "dllm-label dllm-label-x" }, svg, "*");
          }
        });
      });
    }

    [[".dllm-replay", mountReplay], [".dllm-scatter", mountScatter], [".dllm-steps", mountSteps],
     [".dllm-reveal", mountReveal], [".dllm-curves", mountCurves]].forEach(function (m) {
      document.querySelectorAll(m[0]).forEach(function (fig) {
        whenNear(fig, function () {
          load(fig.dataset.src).then(function (d) { ready(fig); m[1](fig, d); }).catch(function () {});  // a failed fetch leaves the figure hidden
        });
      });
    });
  });

  /* ------------------------------------------------------------
     PBT grokking post: the population swarm over (lr, wd), the
     selection signal, steps to 95% per seed and the schedule
     replays. One data file (data/grok-pbt.json) and the swarm's
     byte array (assets/grok-pbt-swarm.bin), both cut from
     D:/grok-pbt by dev/grokpbt/prep.py, fetched once a figure
     comes near the screen.
     ------------------------------------------------------------ */

  run(function () {
    var SVGNS = "http://www.w3.org/2000/svg";
    var COND_NAMES = { A: "PBT", C: "random donor", E: "no selection", D: "fixed", B: "slow PBT",
                       AW: "PBT, wide start", W: "random search, wide" };
    var dataPromise = null;

    function load(src) {
      if (!dataPromise) {
        dataPromise = fetch(src).then(function (r) {
          if (!r.ok) throw new Error(r.status);
          return r.json();
        });
      }
      return dataPromise;
    }

    function whenNear(fig, fn) {
      if (!("IntersectionObserver" in window)) return fn();
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); fn(); }
      }, { rootMargin: "600px 0px" });
      io.observe(fig);
    }

    function el(tag, attrs, parent, text) {
      var e = document.createElementNS(SVGNS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      if (text !== undefined) e.textContent = text;
      if (parent) parent.appendChild(e);
      return e;
    }

    function pressOne(group, btn) {
      group.querySelectorAll("button").forEach(function (b) {
        b.setAttribute("aria-pressed", b === btn ? "true" : "false");
      });
      if (group.place) group.place();
    }

    function ready(fig) {
      fig.classList.add("is-ready");
      fig.querySelectorAll(".gpb-switch").forEach(function (g) {
        g.place = mountSwitchIndicator(g);
        g.place();
      });
    }

    // plots are drawn at their real width, so 11px labels stay 11px on a phone
    function sized(svg, height, draw) {
      var w = 0;
      function check() {
        var now = Math.round(svg.getBoundingClientRect().width);
        if (!now || now === w) return;
        w = now;
        var h = height(w);
        svg.setAttribute("viewBox", "0 0 " + w + " " + h);
        svg.textContent = "";
        draw(w, h);
      }
      check();
      addEventListener("resize", check);
    }

    function fmtStep(n) { return n.toLocaleString("en-US"); }
    function pow10(e) { return e >= 0 ? String(Math.pow(10, e)) : "1e" + e; }

    /* ---- the swarm: 20 members over (lr, wd), with the winning lineage ---- */

    function mountSwarm(fig, d, buf) {
      var bytes = new Uint8Array(buf);
      var canvas = fig.querySelector("canvas"), ctx = canvas.getContext("2d");
      var readout = fig.querySelector(".gpb-readout");
      var btn = fig.querySelector("[data-play]"), input = fig.querySelector('input[type="range"]');
      var st = { cond: "A", seed: 0 }, t = 0, raf = 0, last = 0, RATE = 20, colors = {};
      var N = 20, T = 200;

      function base() { return ((d.conds.indexOf(st.cond) * 3) + st.seed) * T * N * 3; }
      function at(i, m, k) { return bytes[base() + (i * N + m) * 3 + k]; }

      function readColors() {
        var cs = getComputedStyle(fig);
        ["--ink", "--blue", "--red", "--faint", "--hairline", "--paper"].forEach(function (k) {
          colors[k] = cs.getPropertyValue(k).trim();
        });
        colors.mono = cs.getPropertyValue("--mono");
      }

      function size() {
        var dpr = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth || 560;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(w * dpr);
      }

      function draw(i) {
        // k = device pixels per CSS pixel, so labels stay 11px at any width
        var W = canvas.width, H = canvas.height, k = W / (canvas.clientWidth || 560);
        var L = 46 * k, R = 22 * k, Tp = 10 * k, B = 40 * k;
        var X = function (b) { return L + b / 255 * (W - L - R); };
        var Y = function (b) { return H - B - b / 255 * (H - Tp - B); };
        var Xl = function (e) { return X((e + 5) / 4 * 255); };    // log10 lr
        var Yw = function (e) { return Y((e + 3) / 4 * 255); };    // log10 wd
        ctx.clearRect(0, 0, W, H);
        ctx.font = 11 * k + "px " + colors.mono;
        ctx.lineWidth = 1 * k;

        // the first experiment's fixed grid: darker where a fixed setting grokked sooner
        d.grid.forEach(function (g) {
          var lx = Math.log10(g.lr), wy = Math.log10(g.wd);
          // kept inside the plot: the top row of cells reaches past wd 10
          var x0 = Xl(lx - 0.25), x1 = Xl(lx + 0.25), y0 = Yw(Math.min(1, wy + 0.45)), y1 = Yw(wy - 0.45);
          if (g.reached) {
            ctx.globalAlpha = 0.07 + 0.3 * (1 - Math.log(g.steps / 300) / Math.log(20000 / 300));
            ctx.fillStyle = colors["--blue"];
            ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
          }
          ctx.globalAlpha = 0.6;
          ctx.strokeStyle = colors["--hairline"];
          ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
        });
        ctx.globalAlpha = 1;

        // axes: the plot's edges are the clip limits
        ctx.strokeStyle = colors["--hairline"];
        ctx.strokeRect(L, Tp, W - L - R, H - Tp - B);
        ctx.fillStyle = colors["--faint"];
        ctx.textAlign = "center";
        for (var e = -5; e <= -1; e++) ctx.fillText(pow10(e), Xl(e), H - B + 16 * k);
        ctx.fillText("learning rate \u2192", (L + W - R) / 2, H - 6 * k);
        ctx.textAlign = "right";
        for (e = -3; e <= 1; e++) ctx.fillText(pow10(e), L - 6 * k, Yw(e) + 4 * k);
        ctx.save();
        ctx.translate(12 * k, (Tp + H - B) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = "center";
        ctx.fillText("weight decay \u2192", 0, 0);
        ctx.restore();

        // the winning lineage's path so far
        var lin = d.lineages[st.cond + st.seed];
        ctx.strokeStyle = colors["--red"];
        ctx.globalAlpha = 0.7;
        ctx.lineWidth = 1.5 * k;
        ctx.beginPath();
        for (var j = 0; j <= i; j++) {
          var lx2 = X(at(j, lin[j], 0)), ly2 = Y(at(j, lin[j], 1));
          if (j) ctx.lineTo(lx2, ly2); else ctx.moveTo(lx2, ly2);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;

        // the members now: a hollow ring, filled blue once it reaches 95% val accuracy
        var best = 0, good = 0;
        for (var m = 0; m < N; m++) {
          var acc = at(i, m, 2) / 255, x = X(at(i, m, 0)), y = Y(at(i, m, 1));
          best = Math.max(best, acc);
          ctx.beginPath();
          ctx.arc(x, y, 4.5 * k, 0, 2 * Math.PI);
          if (acc >= 0.95) {
            good++;
            ctx.fillStyle = colors["--blue"];
            ctx.fill();
          } else {
            ctx.globalAlpha = 0.6;
            ctx.strokeStyle = colors["--ink"];
            ctx.lineWidth = 1.2 * k;
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = colors["--red"];
        ctx.lineWidth = 2 * k;
        ctx.beginPath();
        ctx.arc(X(at(i, lin[i], 0)), Y(at(i, lin[i], 1)), 8 * k, 0, 2 * Math.PI);
        ctx.stroke();

        readout.innerHTML = COND_NAMES[st.cond] + " · step <b>" + fmtStep((i + 1) * 100) +
          "</b> · best val accuracy <b>" + (100 * best).toFixed(0) + "%</b> · <b>" + good +
          "</b> of 20 members at 95% or more";
      }

      function set(v) {
        t = Math.max(0, Math.min(T - 1, v));
        input.value = Math.floor(t);
        draw(Math.floor(t));
        btn.textContent = raf ? "pause" : t >= T - 1 ? "replay" : "play";
      }
      function frame(now) {
        // capped, so a tab returning from the background resumes, not skips
        t += Math.min(now - last, 50) / 1000 * RATE;
        last = now;
        if (t >= T - 1) { raf = 0; set(T - 1); return; }
        raf = requestAnimationFrame(frame);
        set(t);
      }
      function play() {
        if (t >= T - 1) t = 0;
        last = performance.now();
        raf = requestAnimationFrame(frame);
        set(t);
      }
      function pause() { cancelAnimationFrame(raf); raf = 0; set(t); }
      btn.addEventListener("click", function () { if (raf) pause(); else play(); });
      input.addEventListener("input", function () {
        var v = +input.value;  // read first: pause() redraws the slider at the old t
        pause();
        set(v);
      });
      fig.querySelectorAll("[data-cond]").forEach(function (b) {
        b.addEventListener("click", function () { pressOne(b.parentNode, b); st.cond = b.dataset.cond; set(t); });
      });
      fig.querySelectorAll("[data-seed]").forEach(function (b) {
        b.addEventListener("click", function () { pressOne(b.parentNode, b); st.seed = +b.dataset.seed; set(t); });
      });
      addEventListener("resize", function () { size(); set(t); });
      new MutationObserver(function () { readColors(); set(t); })
        .observe(doc, { attributes: true, attributeFilter: ["data-theme"] });
      readColors();
      size();
      set(0);
      if (!reduced && "IntersectionObserver" in window) {
        var io = new IntersectionObserver(function (es) {
          if (es[0].isIntersecting) { io.disconnect(); play(); }
        }, { threshold: 0.35 });
        io.observe(fig);
      }
    }

    /* ---- the selection signal over training --------------------------- */

    function mountSignal(fig, d) {
      var svg = fig.querySelector("svg"), readout = fig.querySelector(".gpb-readout");
      // A and D were logged every 100 steps, slow PBT (B) every 500, so
      // everything is placed by step, not by index
      var series = ["A", "B", "D"], steps = d.rho_steps, sel = 5000, W = 0, L = 40, R = 14, X, guide;
      var mean = {};
      series.forEach(function (c) {
        mean[c] = d.rho[c][0].map(function (_, i) {
          return d.rho[c].reduce(function (a, s) { return a + s[i]; }, 0) / d.rho[c].length;
        });
      });
      // the series' mean at the logged step nearest to `step`
      function valueAt(c, step) {
        var st2 = steps[c], best = 0;
        for (var i = 1; i < st2.length; i++) if (Math.abs(st2[i] - step) < Math.abs(st2[best] - step)) best = i;
        return mean[c][best];
      }

      function say() {
        readout.innerHTML = "step <b>" + fmtStep(sel) + "</b> · " + series.map(function (c) {
          var v = valueAt(c, sel);
          return COND_NAMES[c] + " <b>" + (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(2) + "</b>";
        }).join(" · ");
        if (guide) { guide.setAttribute("x1", X(sel)); guide.setAttribute("x2", X(sel)); }
      }

      sized(svg, function (w) { return w < 520 ? Math.round(w * 0.8) : 300; }, function (w, H) {
        W = w;
        var T = 18, B = 34;
        X = function (step) { return L + step / 20000 * (W - L - R); };
        var Y = function (v) { return T + (1 - v) / 2 * (H - T - B); };
        [-1, -0.5, 0, 0.5, 1].forEach(function (v) {
          el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), "class": v === 0 ? "gpb-zero" : "gpb-grid" }, svg);
          el("text", { x: L - 8, y: Y(v) + 4, "class": "gpb-label gpb-label-y" }, svg, v > 0 ? "+" + v : v < 0 ? "−" + -v : "0");
        });
        [0, 5000, 10000, 15000, 20000].forEach(function (s) {
          el("text", { x: X(s), y: H - B + 18, "class": "gpb-label gpb-label-x" }, svg, s ? fmtStep(s) : "0");
        });
        el("text", { x: (L + W - R) / 2, y: H - 2, "class": "gpb-label gpb-label-x" }, svg, "step");
        el("text", { x: L, y: 11, "class": "gpb-label" }, svg, "\u2191 less regularization looks better");
        guide = el("line", { x1: X(sel), x2: X(sel), y1: T, y2: H - B, "class": "gpb-guide" }, svg);
        series.forEach(function (c) {
          d.rho[c].forEach(function (s) {
            el("polyline", { points: s.map(function (v, i) { return X(steps[c][i]) + "," + Y(v); }).join(" "),
                             "class": "gpb-line gpb-thin gpb-" + c }, svg);
          });
          el("polyline", { points: mean[c].map(function (v, i) { return X(steps[c][i]) + "," + Y(v); }).join(" "),
                           "class": "gpb-line gpb-" + c }, svg);
        });
        say();
      });

      function pickAt(ev) {
        var r = svg.getBoundingClientRect(), x = (ev.clientX - r.left) * W / r.width;
        sel = Math.max(100, Math.min(20000, Math.round((x - L) / (W - L - R) * 200) * 100));
        say();
      }
      svg.addEventListener("pointermove", pickAt);
      svg.addEventListener("pointerdown", pickAt);
      svg.addEventListener("keydown", function (ev) {
        var k = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
        if (!k) return;
        ev.preventDefault();
        sel = Math.max(100, Math.min(20000, sel + k * 500));
        say();
      });
    }

    /* ---- steps to 95% for every seed ------------------------------------ */

    function mountSteps(fig, d) {
      var svg = fig.querySelector("svg"), readout = fig.querySelector(".gpb-readout");
      // [condition, first line, second line, second line when the columns are narrow]
      var cols = [["A", "PBT", "dead start", "dead"], ["C", "random", "donor", "donor"],
                  ["E", "no", "selection", "select"], ["AW", "PBT", "wide start", "wide"],
                  ["W", "random", "search, wide", "search"]];
      var hint = "Hover or tab to a dot for its seed.";
      function reset() { readout.textContent = hint; }

      sized(svg, function (w) { return w < 520 ? 320 : 340; }, function (W, H) {
        var L = 46, R = 10, T = 20, B = 52, MIN = 100, MAX = 20000;
        var colW = (W - L - R) / cols.length;
        var Y = function (v) { return T + (1 - Math.log(v / MIN) / Math.log(MAX / MIN)) * (H - T - B); };
        [100, 300, 1000, 3000, 10000].forEach(function (v) {
          el("line", { x1: L, x2: W - R, y1: Y(v), y2: Y(v), "class": "gpb-grid" }, svg);
          el("text", { x: L - 8, y: Y(v) + 4, "class": "gpb-label gpb-label-y" }, svg, fmtStep(v));
        });
        el("line", { x1: L, x2: W - R, y1: Y(MAX), y2: Y(MAX), "class": "gpb-guide" }, svg);
        el("text", { x: L - 8, y: Y(MAX) + 4, "class": "gpb-label gpb-label-y" }, svg, "never");
        el("text", { x: 0, y: 11, "class": "gpb-label" }, svg, "steps to 95% (log scale)");
        cols.forEach(function (c, ci) {
          var cx = L + (ci + 0.5) * colW, vals = d.steps95[c[0]];
          var full = vals.map(function (v) { return v === null ? MAX : v; }).sort(function (a, b) { return a - b; });
          var med = (full[4] + full[5]) / 2;
          el("text", { x: cx, y: H - B + 18, "class": "gpb-label gpb-label-x gpb-name" }, svg, c[1]);
          el("text", { x: cx, y: H - B + 32, "class": "gpb-label gpb-label-x gpb-name" }, svg, colW < 90 ? c[3] : c[2]);
          el("line", { x1: cx - colW * 0.32, x2: cx + colW * 0.32, y1: Y(med), y2: Y(med), "class": "gpb-median" }, svg);
          vals.forEach(function (v, s) {
            var x = cx + (s - 4.5) * Math.min(5, colW / 14), y = Y(v === null ? MAX : v);
            var dot = el("circle", { cx: x, cy: y, r: 4.5, tabindex: 0, role: "img",
                                     "class": "gpb-dot gpb-" + c[0] + (v === null ? " gpb-nr" : ""),
                                     "aria-label": COND_NAMES[c[0]] + ", seed " + (s + 1) + ": " + (v === null ? "never reached 95%" : v + " steps") }, svg);
            function show() {
              readout.innerHTML = "<b>" + COND_NAMES[c[0]] + "</b>, seed " + (s + 1) + ": " +
                (v === null ? "<b>never</b> reached 95% in 20,000 steps" : "95% at step <b>" + fmtStep(v) + "</b>") +
                " · median of the 10 seeds <b>" + fmtStep(med) + "</b>";
            }
            dot.addEventListener("pointerenter", show);
            dot.addEventListener("focus", show);
            dot.addEventListener("pointerleave", reset);
            dot.addEventListener("blur", reset);
          });
        });
      });
      reset();
    }

    /* ---- the schedule replays -------------------------------------------- */

    function mountReplay(fig, d) {
      var svg = fig.querySelector("svg"), readout = fig.querySelector(".gpb-readout");
      var st = { kind: "lineage", seed: 0 }, redraw = function () {};
      var KIND = { lineage: "PBT's schedule", const: "constant knobs", phased: "my 3 phases" };

      function say() {
        var r = d.replay[st.kind + st.seed];
        readout.innerHTML = KIND[st.kind] + ", seed " + (st.seed + 1) + ": <b>" + r.reached + "</b> of 20 fresh models reached 95%";
      }

      sized(svg, function (w) { return w < 520 ? 460 : 420; }, function (W, H) {
        var L = 46, R = 10, T = 24, B = 34, gap = 30;
        var hs = [0.28, 0.28, 0.44].map(function (f) { return (H - T - B - 2 * gap) * f; });
        var tops = [T, T + hs[0] + gap, T + hs[0] + hs[1] + 2 * gap];
        var X = function (s) { return L + s / 20000 * (W - L - R); };
        var layer = el("g", {}, svg);
        // frames, ticks and labels for the three panels
        var panels = [
          { lo: -5, hi: -1, ticks: [-5, -3, -1], name: "learning rate", log: true },
          { lo: -3, hi: 1, ticks: [-3, -1, 1], name: "weight decay", log: true },
          { lo: 0, hi: 1, ticks: [0, 0.5, 1], name: "val accuracy", log: false }];
        panels.forEach(function (p, pi) {
          p.Y = function (v) {
            var u = p.log ? Math.log10(v) : v;
            return tops[pi] + (1 - (u - p.lo) / (p.hi - p.lo)) * hs[pi];
          };
          p.ticks.forEach(function (tv) {
            var y = tops[pi] + (1 - (tv - p.lo) / (p.hi - p.lo)) * hs[pi];
            el("line", { x1: L, x2: W - R, y1: y, y2: y, "class": "gpb-grid" }, svg);
            el("text", { x: L - 6, y: y + 4, "class": "gpb-label gpb-label-y" }, svg, p.log ? pow10(tv) : String(tv));
          });
          // above its panel, clear of the curves and the 95% line
          el("text", { x: L, y: tops[pi] - 10, "class": "gpb-label gpb-panel-name" }, svg, p.name);
        });
        el("line", { x1: L, x2: W - R, y1: panels[2].Y(0.95), y2: panels[2].Y(0.95), "class": "gpb-guide" }, svg);
        [0, 5000, 10000, 15000, 20000].forEach(function (s) {
          el("text", { x: X(s), y: H - B + 18, "class": "gpb-label gpb-label-x" }, svg, s ? fmtStep(s) : "0");
        });
        el("text", { x: (L + W - R) / 2, y: H - 2, "class": "gpb-label gpb-label-x" }, svg, "step");

        redraw = function () {
          layer.parentNode.appendChild(layer);  // keep the curves above the grid
          layer.textContent = "";
          var r = d.replay[st.kind + st.seed], prev = 0, lr = [], wd = [];
          r.sched.forEach(function (row) {
            lr.push([X(prev), panels[0].Y(row[1])], [X(row[0]), panels[0].Y(row[1])]);
            wd.push([X(prev), panels[1].Y(row[2])], [X(row[0]), panels[1].Y(row[2])]);
            prev = row[0];
          });
          el("polyline", { points: lr.join(" "), "class": "gpb-line gpb-A" }, layer);
          el("polyline", { points: wd.join(" "), "class": "gpb-line gpb-A" }, layer);
          ["best", "median"].forEach(function (k) {
            el("polyline", { points: r[k].map(function (v, i) { return X((i + 1) * 50) + "," + panels[2].Y(v); }).join(" "),
                             "class": "gpb-line gpb-W" + (k === "median" ? " gpb-dashed" : "") }, layer);
          });
          say();
        };
        redraw();
      });

      fig.querySelectorAll("[data-kind]").forEach(function (b) {
        b.addEventListener("click", function () { pressOne(b.parentNode, b); st.kind = b.dataset.kind; redraw(); });
      });
      fig.querySelectorAll("[data-seed]").forEach(function (b) {
        b.addEventListener("click", function () { pressOne(b.parentNode, b); st.seed = +b.dataset.seed; redraw(); });
      });
    }

    [[".gpb-swarm", mountSwarm], [".gpb-signal", mountSignal], [".gpb-steps", mountSteps],
     [".gpb-replay", mountReplay]].forEach(function (m) {
      document.querySelectorAll(m[0]).forEach(function (fig) {
        whenNear(fig, function () {
          var extra = fig.dataset.swarm ? fetch(fig.dataset.swarm).then(function (r) {
            if (!r.ok) throw new Error(r.status);
            return r.arrayBuffer();
          }) : Promise.resolve(null);
          Promise.all([load(fig.dataset.src), extra]).then(function (res) {
            ready(fig);
            m[1](fig, res[0], res[1]);
          }).catch(function () {});  // a failed fetch leaves the figure hidden
        });
      });
    });
  });

  /* ------------------------------------------------------------
     Sway figure: a tree, a tower and a LIGO suspension as the same
     coupled damped oscillators, M x'' + C x' + K x = F(t). The plot
     is the frequency response; the drawing is that response at one
     push frequency. tests/sway holds this to the Python check.
     ------------------------------------------------------------ */

  /* sway physics: start */
  function swayPhysics() {
    var TAU = 2 * Math.PI, G = 9.81;

    function zeros(n) {
      return Array.from({ length: n }, function () { return new Float64Array(n); });
    }
    function link(A, i, j, v) { A[i][i] += v; A[j][j] += v; A[i][j] -= v; A[j][i] -= v; }

    // trunk of mass 1 with N branches in parallel; alpha of the wind lands on the branches
    function tree(p) {
      var w0 = TAU * p.f0, k0 = w0 * w0, c0 = 2 * p.z0 * w0, n = p.locked ? 0 : p.N;
      var s = { m: [p.locked ? 1 + p.mu : 1], K: zeros(n + 1), C: zeros(n + 1), f: [p.locked ? 1 : 1 - p.alpha], out: 0, unit: k0, c0: c0 };
      s.K[0][0] = k0; s.C[0][0] = c0;
      for (var i = 0; i < n; i++) {
        var w = w0 * p.r * (n > 1 ? 1 + p.spread * (2 * i / (n - 1) - 1) : 1), m = p.mu / n;
        s.m.push(m); s.f.push(p.alpha / n);
        link(s.K, 0, i + 1, m * w * w);
        link(s.C, 0, i + 1, 2 * p.zb * m * w);
      }
      return s;
    }

    // masses hung one below another in equal links; the push is the support moving
    function chain(p) {
      var all = [20, 20, 40, 40].slice(4 - p.N), sum = all.reduce(function (a, b) { return a + b; });
      var m = all.map(function (v) { return v * 120 / sum; }), l = p.H / p.N, below = 120;
      var s = { m: m, K: zeros(p.N), C: zeros(p.N), f: [], out: p.N - 1, unit: 1 };
      for (var i = 0; i < p.N; i++) {
        var k = G * below / l, c = p.every || i === 0 ? 2 * p.z * Math.sqrt(k * below) : 0;
        if (i === 0) { s.K[0][0] = s.k1 = k; s.C[0][0] = s.c1 = c; }
        else { link(s.K, i - 1, i, k); link(s.C, i - 1, i, c); }
        s.f.push(0);
        below -= m[i];
      }
      return s;
    }

    // solve (K - w2 M + iwC) x = F; returns [re0, im0, re1, im1, ...] in units of s.unit
    function respond(s, f) {
      var w = TAU * f, n = s.m.length, i, j, c, A = [];
      for (i = 0; i < n; i++) {
        var row = new Float64Array(2 * n + 2);
        for (j = 0; j < n; j++) { row[2 * j] = s.K[i][j]; row[2 * j + 1] = w * s.C[i][j]; }
        row[2 * i] -= w * w * s.m[i];
        row[2 * n] = s.k1 ? (i ? 0 : s.k1) : s.f[i];
        row[2 * n + 1] = s.k1 && !i ? w * s.c1 : 0;
        A.push(row);
      }
      // last column first, and the diagonal as pivot unless it nearly vanishes:
      // branches touch only the trunk and stages only their neighbours, so little fills in
      for (c = n - 1; c >= 0; c--) {
        var best = c, size = Math.hypot(A[c][2 * c], A[c][2 * c + 1]) * 100;
        for (i = 0; i < c; i++) {
          var h = Math.hypot(A[i][2 * c], A[i][2 * c + 1]);
          if (h > size) { best = i; size = h; }
        }
        var t = A[c]; A[c] = A[best]; A[best] = t;
        var P = A[c], pr = P[2 * c], pi = P[2 * c + 1], d = pr * pr + pi * pi;
        for (i = 0; i < n; i++) {
          if (i === c) continue;
          var R = A[i], a = R[2 * c], b = R[2 * c + 1];
          if (!a && !b) continue;
          var qr = (a * pr + b * pi) / d, qi = (b * pr - a * pi) / d;
          for (j = 0; j <= n; j++) {
            if (j > c && j < n) continue;
            var x = P[2 * j], y = P[2 * j + 1];
            if (!x && !y) continue;
            R[2 * j] -= qr * x - qi * y;
            R[2 * j + 1] -= qr * y + qi * x;
          }
        }
      }      var o = new Float64Array(2 * n);
      for (i = 0; i < n; i++) {
        var e = A[i][2 * i], g = A[i][2 * i + 1], q = e * e + g * g, u = A[i][2 * n], v = A[i][2 * n + 1];
        o[2 * i] = (u * e + v * g) / q * s.unit;
        o[2 * i + 1] = (v * e - u * g) / q * s.unit;
      }
      return o;
    }

    function gain(s, f) {
      var x = respond(s, f);
      return Math.hypot(x[2 * s.out], x[2 * s.out + 1]);
    }

    // the tallest peak: a log grid, then a golden-section search around each local maximum
    function peak(s, lo, hi) {
      var n = 400, v = [], fs = [], i, best = { f: lo, v: 0 };
      for (i = 0; i <= n; i++) { fs.push(lo * Math.pow(hi / lo, i / n)); v.push(gain(s, fs[i])); }
      for (i = 0; i <= n; i++) {
        if (v[i] > best.v) best = { f: fs[i], v: v[i] };
        if (!i || i === n || v[i] < v[i - 1] || v[i] < v[i + 1]) continue;
        var a = fs[i - 1], b = fs[i + 1], g = (Math.sqrt(5) - 1) / 2;
        for (var k = 0; k < 26; k++) {
          var x = b - g * (b - a), y = a + g * (b - a);
          if (gain(s, x) > gain(s, y)) b = y; else a = x;
        }
        var top = gain(s, (a + b) / 2);
        if (top > best.v) best = { f: (a + b) / 2, v: top };
      }
      best.fs = fs; best.vs = v;
      return best;
    }

    // share of the dissipated power that goes anywhere but the trunk's own damping
    function absorbed(s, f) {
      var x = respond(s, f), n = s.m.length, all = 0, i, j;
      for (i = 0; i < n; i++) for (j = 0; j < n; j++) all += s.C[i][j] * (x[2 * i] * x[2 * j] + x[2 * i + 1] * x[2 * j + 1]);
      return 1 - s.c0 * (x[0] * x[0] + x[1] * x[1]) / all;
    }

    return { tree: tree, chain: chain, respond: respond, gain: gain, peak: peak, absorbed: absorbed, TAU: TAU, G: G };
  }
  /* sway physics: end */

  run(function () {
    var fig = document.querySelector(".sway-demo");
    if (!fig) return;
    var SVGNS = "http://www.w3.org/2000/svg", S = swayPhysics();
    var canvas = fig.querySelector("canvas"), ctx = canvas.getContext("2d");
    var svg = fig.querySelector("svg"), readout = fig.querySelector(".sway-readout");
    var tabs = fig.querySelector("[data-modes]"), damp = fig.querySelector("[data-damp]");
    var placeTabs, placeDamp;

    function tick(f) { if (window.tapeSound) window.tapeSound(f, 1.4, 0.03, 0.03, 60); }
    function el(tag, attrs, parent) {
      var e = document.createElementNS(SVGNS, tag);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(e);
      return e;
    }
    function num(v) {
      return v >= 1e6 ? (v / 1e6).toFixed(1) + " million" : v >= 1000 ? Math.round(v / 1000) * 1000 < 1e6 ? (Math.round(v / 1000) + ",000") : "1 million" : v >= 10 ? Math.round(v) + "" : v.toFixed(v < 1 ? 2 : 1);
    }
    var pct = function (v) { return Math.round(v * 100) + "%"; };
    var hz = function (v) { return v < 1 ? v.toFixed(2) : v < 10 ? v.toFixed(1) : Math.round(v) + ""; };

    /* every slider, by mode: [label, min, max, step, default, text, log] */
    var MODES = {
      tree: {
        lo: 0.05, hi: 2, floor: 0.01, ceil: 100, push: 0.3, yname: "trunk sway ÷ steady lean", base: "branches locked",
        ctl: {
          N: ["branches", 1, 8, 1, 5, String],
          r: ["branch ÷ trunk frequency", 0.3, 3, 0, 1, function (v) { return v.toFixed(2); }, 1],
          zb: ["branch damping", 0.01, 0.5, 0, 0.1, pct, 1],
          spread: ["frequency spread", 0, 0.5, 0.01, 0, function (v) { return "±" + pct(v); }],
          alpha: ["wind on branches", 0, 1, 0.05, 0.5, pct]
        },
        make: function (p, locked) { return S.tree({ N: p.N, mu: 0.2, r: p.r, zb: p.zb, spread: p.spread, alpha: p.alpha, f0: 0.33, z0: 0.02, locked: locked }); }
      },
      tower: {
        lo: 0.05, hi: 0.5, floor: 0.05, ceil: 100, push: 0.15, yname: "building sway ÷ steady lean", base: "damper locked",
        ctl: {
          r: ["damper ÷ building frequency", 0.5, 1.5, 0, 0.99, function (v) { return v.toFixed(2); }, 1],
          zb: ["damper damping", 0.005, 0.3, 0, 0.06, function (v) { return (v * 100).toFixed(1) + "%"; }, 1]
        },
        make: function (p, locked) { return S.tree({ N: 1, mu: 0.01, r: p.r, zb: p.zb, spread: 0, alpha: 0, f0: 0.15, z0: 0.01, locked: locked }); }
      },
      ligo: {
        lo: 0.05, hi: 30, floor: 1e-9, ceil: 1000, push: 3, yname: "mirror motion ÷ ground motion", base: "one pendulum, same height",
        ctl: {
          N: ["stages", 1, 4, 1, 4, String],
          H: ["total height", 0.4, 4, 0, 1.6, function (v) { return v.toFixed(1) + " m · link " + hz(Math.sqrt(S.G / (v / val.ligo.N)) / S.TAU) + " Hz"; }, 1],
          z: ["damping", 0.01, 0.3, 0, 0.1, pct, 1]
        },
        make: function (p, locked) { return S.chain({ N: locked ? 1 : p.N, H: p.H, z: p.z, every: p.every }); }
      }
    };
    var val = {}, mode = "tree", live, base, range = {}, X;
    Object.keys(MODES).forEach(function (m) {
      val[m] = { every: false, push: MODES[m].push };
      for (var k in MODES[m].ctl) val[m][k] = MODES[m].ctl[k][4];
    });

    /* ---- sliders ---------------------------------------------------------- */

    var box = fig.querySelector(".sway-params");
    // a log slider runs 0 to 1000 and its value is spread evenly by ratio
    function toPos(c, v) { return c[6] ? 1000 * Math.log(v / c[1]) / Math.log(c[2] / c[1]) : v; }
    function fromPos(c, x) { return c[6] ? c[1] * Math.pow(c[2] / c[1], x / 1000) : +x; }
    function sliders() {
      box.textContent = "";
      var M = MODES[mode], defs = Object.assign({}, M.ctl, { push: ["push frequency", M.lo, M.hi, 0, 0, function (v) { return (v < 1 ? v.toFixed(3) : hz(v)) + " Hz"; }, 1] });
      range = {};
      Object.keys(defs).forEach(function (k) {
        var c = defs[k], lab = document.createElement("label"), name = document.createElement("span"), out = document.createElement("output"), r = document.createElement("input");
        name.textContent = c[0];
        r.type = "range";
        r.min = c[6] ? 0 : c[1]; r.max = c[6] ? 1000 : c[2]; r.step = c[6] ? 4 : c[3];
        r.value = toPos(c, val[mode][k]);
        r.addEventListener("input", function () {
          val[mode][k] = fromPos(c, r.value);
          tick(k === "push" ? 900 : 1200);
          if (k === "push") drive(); else later();
        });
        range[k] = { c: c, r: r, out: out };
        lab.appendChild(name); lab.appendChild(out); lab.appendChild(r);
        box.appendChild(lab);
      });
      damp.hidden = mode !== "ligo";
    }
    function labels() {
      for (var k in range) {
        var t = range[k].c[5](val[mode][k]);
        range[k].out.textContent = t;
        range[k].r.setAttribute("aria-valuetext", t);
        if (k === "push") range[k].r.value = toPos(range[k].c, val[mode].push);
      }
    }

    /* ---- the plot ---------------------------------------------------------- */

    var W, H, L = 46, R = 10, T = 14, B = 40, cursor;
    function px(f) { var M = MODES[mode]; return L + Math.log(f / M.lo) / Math.log(M.hi / M.lo) * (W - L - R); }
    function py(v) { var M = MODES[mode]; return T + Math.log(M.ceil / v) / Math.log(M.ceil / M.floor) * (H - T - B); }
    function curve(top) {                   // the samples the peak search already took, plus the peak itself
      var p = top.fs.map(function (f, i) { return [f, top.vs[i]]; });
      p.push([top.f, top.v]);
      p.sort(function (a, b) { return a[0] - b[0]; });
      return "M" + p.map(function (q) { return px(q[0]).toFixed(1) + " " + py(q[1]).toFixed(1); }).join("L");
    }    function plot() {
      var M = MODES[mode];
      W = Math.round(svg.getBoundingClientRect().width) || 420;
      H = Math.round(svg.getBoundingClientRect().height) || 320;
      svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      svg.textContent = "";
      var step = M.ceil / M.floor > 1e6 ? 3 : 1;
      for (var e = Math.ceil(Math.log10(M.floor)); e <= Math.log10(M.ceil) + 1e-9; e += step) {
        var y = py(Math.pow(10, e));
        el("line", { x1: L, x2: W - R, y1: y, y2: y, "class": "sway-grid" + (e === 0 ? " is-one" : "") }, svg);
        var t = el("text", { x: L - 6, y: y + 3, "class": "sway-label sway-y" }, svg);
        if (e >= -2 && e <= 3) t.textContent = e < 0 ? Math.pow(10, e).toFixed(-e) : Math.pow(10, e);
        else { t.textContent = "10"; el("tspan", { dy: -4, "font-size": 8 }, t).textContent = "−" + -e; }
      }
      [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20].forEach(function (f) {
        if (f < M.lo || f > M.hi || (mode === "ligo" && (f === 0.05 || f === 0.2 || f === 2 || f === 20))) return;
        el("line", { x1: px(f), x2: px(f), y1: H - B, y2: H - B + 4, "class": "sway-tick" }, svg);
        el("text", { x: px(f), y: H - B + 16, "class": "sway-label sway-x" }, svg).textContent = f;
      });
      el("text", { x: (L + W - R) / 2, y: H - 8, "class": "sway-label sway-x" }, svg).textContent = "push frequency, Hz";
      el("text", { x: L, y: 9, "class": "sway-label" }, svg).textContent = M.yname;
      live.top = S.peak(live, M.lo, M.hi); base.top = S.peak(base, M.lo, M.hi);
      el("rect", { x: L, y: T, width: W - L - R, height: H - T - B }, el("clipPath", { id: "sway-clip" }, el("defs", {}, svg)));
      el("path", { d: curve(base.top), "class": "sway-base", "clip-path": "url(#sway-clip)" }, svg);
      el("path", { d: curve(live.top), "class": "sway-live", "clip-path": "url(#sway-clip)" }, svg);
      cursor = el("g", { "class": "sway-cursor" }, svg);
      cursor.v = el("line", { y1: T, y2: H - B }, cursor);
      cursor.b = el("circle", { r: 4, "class": "is-base" }, cursor);
      cursor.l = el("circle", { r: 4.5, "class": "is-live" }, cursor);
    }

    var queued = false;
    function later() {                      // at most one rebuild a frame
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; rebuild(); });
    }
    function rebuild() {
      var M = MODES[mode];
      live = M.make(val[mode], false); base = M.make(val[mode], true);
      plot();
      drive();
    }
    function change(a, b) {
      var d = Math.round((a / b - 1) * 100);
      return d > 0 ? "+" + d + "%" : d < 0 ? "−" + -d + "%" : "no change";
    }
    function drive() {
      var f = val[mode].push, a = S.gain(live, f), b = S.gain(base, f);
      X = { live: S.respond(live, f), base: S.respond(base, f) };
      cursor.v.setAttribute("x1", px(f)); cursor.v.setAttribute("x2", px(f));
      [["l", a], ["b", b]].forEach(function (q) { cursor[q[0]].setAttribute("cx", px(f)); var y = py(q[1]); cursor[q[0]].setAttribute("cy", y); cursor[q[0]].style.display = y < T - 1 || y > H - B + 1 ? "none" : ""; });
      labels();
      if (mode === "ligo") {
        readout.innerHTML = "<span>ground motion at 10 Hz cut by <b>" + num(1 / S.gain(live, 10)) + "</b> (one pendulum " + num(1 / S.gain(base, 10)) + ")</span>" +
          "<span>worst resonance <b>×" + num(live.top.v) + "</b> (one pendulum ×" + num(base.top.v) + ")</span>";
      } else {
        var t = mode === "tree", share = S.absorbed(live, f);
        readout.innerHTML = "<span>worst sway <b>" + change(live.top.v, base.top.v) + "</b> against " + MODES[mode].base + "</span>" +
          "<span>at " + hz(f) + " Hz, <b>" + change(a, b) + "</b>, with <b>" + pct(share) + "</b> of the power lost in the " + (t ? "branches" : "damper") + "</span>";
      }
      if (reduced) draw(0);
    }

    function pick(ev) {
      var b = svg.getBoundingClientRect(), M = MODES[mode], k = (ev.clientX - b.left - L) / (W - L - R);
      val[mode].push = M.lo * Math.pow(M.hi / M.lo, Math.max(0, Math.min(1, k)));
      tick(900);
      drive();
    }
    var dragging = false;
    svg.addEventListener("pointerdown", function (ev) { dragging = true; svg.setPointerCapture(ev.pointerId); pick(ev); });
    svg.addEventListener("pointermove", function (ev) { if (dragging) pick(ev); });
    ["pointerup", "pointercancel"].forEach(function (t) { svg.addEventListener(t, function () { dragging = false; }); });

    /* ---- the drawing -------------------------------------------------------- */

    var cw, ch, ink = {}, phase = 0, cur = null;
    function inks() {
      var c = getComputedStyle(fig);
      ["--ink", "--grey", "--line", "--ink-30", "--blue", "--red", "--paper", "--saffron"].forEach(function (k) { ink[k.slice(2)] = c.getPropertyValue(k).trim(); });
    }
    function size() {
      var r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      cw = r.width; ch = r.height;
      canvas.width = Math.round(cw * d); canvas.height = Math.round(ch * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      inks();
    }
    function line(pts, w, col, dash) {
      ctx.beginPath(); ctx.setLineDash(dash || []);
      pts.forEach(function (p, i) { ctx[i ? "lineTo" : "moveTo"](p[0], p[1]); });
      ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.stroke(); ctx.setLineDash([]);
    }
    function dot(x, y, r, col) { ctx.beginPath(); ctx.arc(x, y, r, 0, S.TAU); ctx.fillStyle = col; ctx.fill(); }
    function arrow(x, y, v, col) {           // a push, its length and side following the cycle
      if (Math.abs(v) < 1) return;
      var s = v < 0 ? -1 : 1;
      line([[x, y], [x + v, y]], 1.5, col);
      line([[x + v - 4 * s, y - 3.5], [x + v, y], [x + v - 4 * s, y + 3.5]], 1.5, col);
    }
    // one scale for both: the usual one, or smaller when the widest swing would leave the frame
    function scaleFor(usual, room) {
      var m = 0;
      [X.live, X.base].forEach(function (x) { for (var i = 0; i < x.length; i += 2) m = Math.max(m, Math.hypot(x[i], x[i + 1])); });
      return Math.min(usual, room / m);
    }
    function at(x, i, ph) { return x[2 * i] * Math.cos(ph) - x[2 * i + 1] * Math.sin(ph); }

    function drawTree(ph, k) {
      var cx = cw / 2, y0 = ch - 26, h = ch * 0.7, p = val.tree, n = live.m.length - 1;
      function bend(d) { var o = []; for (var i = 0; i <= 24; i++) { var t = i / 24; o.push([cx + d * t * t, y0 - h * t]); } return o; }
      function boughs(dTop, disp, col, w) {
        for (var i = 0; i < n; i++) {
          var t = 0.5 + 0.5 * (n > 1 ? i / (n - 1) : 0.6), side = i % 2 ? -1 : 1, bx = cx + dTop * t * t, by = y0 - h * t;
          var len = h * (0.36 - 0.12 * t), dx = disp(i), ex = bx + side * len * 0.8 + (dx - dTop * t * t), ey = by - len * 0.6;
          ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx + side * len * 0.5, by - len * 0.1, ex, ey);
          ctx.lineWidth = w; ctx.strokeStyle = col; ctx.setLineDash([]); ctx.stroke();
          if (w > 1) dot(ex, ey, 5.5, ink.blue);
        }
      }
      var bd = at(X.base, 0, ph) * k, d = at(X.live, 0, ph) * k;
      line(bend(bd), 1.5, ink["ink-30"], [4, 4]);
      boughs(bd, function () { return bd; }, ink["ink-30"], 1);
      line([[14, y0], [cw - 14, y0]], 1, ink.line);
      line(bend(d), 4, ink.ink);
      boughs(d, function (i) { return at(X.live, i + 1, ph) * k; }, ink.blue, 2);
      dot(cx + d, y0 - h, 5, ink.red);
      var w = Math.cos(ph) * 34;
      arrow(48, y0 - h * 0.55, w * (1 - p.alpha), ink.ink);
      arrow(48, y0 - h * 0.95, w * p.alpha, ink.blue);
    }
    function drawTower(ph, k) {
      var cx = cw / 2, y0 = ch - 26, h = ch * 0.78, hw = Math.min(34, cw * 0.1);
      function shell(d) {
        var a = [], b = [];
        for (var i = 0; i <= 20; i++) { var t = i / 20, x = cx + d * Math.pow(t, 1.4), w = hw * (1 - 0.35 * t); a.push([x - w, y0 - h * t]); b.unshift([x + w, y0 - h * t]); }
        return a.concat(b);
      }
      var bd = at(X.base, 0, ph) * k, d = at(X.live, 0, ph) * k, m = at(X.live, 1, ph) * k;
      line(shell(bd), 1.5, ink["ink-30"], [4, 4]);
      line([[14, y0], [cw - 14, y0]], 1, ink.line);
      for (var i = 1; i < 12; i++) { var t = i / 12, x = cx + d * Math.pow(t, 1.4), w = hw * (1 - 0.35 * t); line([[x - w, y0 - h * t], [x + w, y0 - h * t]], 1, ink.line); }
      line(shell(d), 2.5, ink.ink);
      var top = y0 - h, len = h * 0.26;
      line([[cx + d, top], [cx + m, top + len]], 1.5, ink.blue);
      dot(cx + m, top + len, 10, ink.blue);
      dot(cx + d, top, 5, ink.red);
      arrow(48, y0 - h * 0.7, Math.cos(ph) * 34, ink.ink);
    }
    function drawChain(ph, k) {
      var cx = cw * 0.56, bx = cw * 0.2, y0 = 34, h = ch - 92, n = live.m.length, g = Math.cos(ph) * k;
      line([[14, y0], [cw - 14, y0]], 1, ink.line);
      var b = at(X.base, 0, ph) * k;
      line([[bx + g, y0], [bx + b, y0 + h]], 1.2, ink["ink-30"], [4, 4]);
      dot(bx + b, y0 + h, 11, ink["ink-30"]);
      [bx, cx].forEach(function (x) { line([[x + g - 16, y0], [x + g + 16, y0]], 4, ink.ink); });
      var pts = [[cx + g, y0]];
      for (var i = 0; i < n; i++) pts.push([cx + at(X.live, i, ph) * k, y0 + h * (i + 1) / n]);
      line(pts, 1.5, ink.blue);
      pts.slice(1).forEach(function (p, i) { dot(p[0], p[1], 5 + live.m[i] / 11, i === n - 1 ? ink.red : ink.blue); });
      ctx.font = "10px " + getComputedStyle(fig).getPropertyValue("--mono"); ctx.fillStyle = ink.grey; ctx.textAlign = "center";
      ctx.fillText("ground", cw - 40, y0 - 9);
      ctx.fillText("one", bx, ch - 12); ctx.fillText(n === 1 ? "one stage" : n + " stages", cx, ch - 12);
    }
    function draw(ph) {
      if (!X || !cw) return;
      ctx.clearRect(0, 0, cw, ch);
      if (mode === "tree") drawTree(ph, scaleFor(2.6, cw * 0.34));
      else if (mode === "tower") drawTower(ph, scaleFor(1.5, cw * 0.36));
      else drawChain(ph, scaleFor(16, cw * 0.2));
    }

    var raf = 0, last = 0, seen = false;
    function frame(now) {
      raf = 0;
      if (!seen || document.hidden) return;
      // faster pushes play faster, but only as fast as the eye can follow
      var f0 = mode === "tree" ? 0.33 : mode === "tower" ? 0.15 : 0.5;
      var rate = 0.4 * Math.max(0.35, Math.min(2.6, Math.pow(val[mode].push / f0, 0.5)));
      phase = (phase + Math.min(60, now - (last || now)) / 1000 * rate * S.TAU) % S.TAU;
      last = now;
      draw(phase);
      raf = requestAnimationFrame(frame);
    }
    function wake() { if (!raf && !reduced && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }

    function use(m) {
      mode = m;
      tabs.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.mode === m)); });
      placeTabs();
      fig.querySelectorAll("[data-for]").forEach(function (e) { e.hidden = e.dataset.for !== m; });
      sliders();
      rebuild();
      placeDamp();
    }
    tabs.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (b && b.dataset.mode !== mode) { tick(700); use(b.dataset.mode); }
    });
    damp.addEventListener("click", function (ev) {
      var b = ev.target.closest("button");
      if (!b) return;
      val.ligo.every = b.dataset.every === "1";
      damp.querySelectorAll("button").forEach(function (q) { q.setAttribute("aria-pressed", String(q === b)); });
      placeDamp();
      tick(700);
      rebuild();
    });

    fig.classList.add("is-ready");
    placeTabs = mountSwitchIndicator(tabs);
    placeDamp = mountSwitchIndicator(damp);
    size();
    use("tree");
    new ResizeObserver(function () { size(); plot(); drive(); draw(phase); }).observe(canvas.parentNode);
    new MutationObserver(function () { inks(); draw(phase); }).observe(doc, { attributes: true, attributeFilter: ["data-theme"] });
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { inks(); draw(phase); });
    document.addEventListener("visibilitychange", wake);
    new IntersectionObserver(function (es) { seen = es[0].isIntersecting; wake(); }).observe(fig);
  });
})();

(function () {
  "use strict";
  var doc = document.documentElement;
  var reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---- 3D attractors ----------------------------------------------------
     Sixteen hundred particles under one of four systems, integrated live
     (RK4) and drawn with short tails in 3D. Each system is just a step
     function and a time step: the figure's own version of the post's
     integrate(step_fn, ...). The dots start spread along one long run, so
     the shape is there at once; "release" drops them all into a ball a
     hundredth of the shape wide instead, and the readout is their spread.
     Drag to orbit (it keeps turning with the flick and slows); it drifts
     round on its own until touched. */
  var fig = document.getElementById("attractor-demo");
  if (!fig) return;
  var canvas = fig.querySelector(".att-canvas"), ctx = canvas.getContext("2d");
  var out = fig.querySelector('[data-out="spread"]');
  var N = 1600, TAIL = 7;

  var SYSTEMS = {
    lorenz: { dt: 0.004, sub: 3, start: [1, 1, 1],
      f: function (x, y, z, o) { o[0] = 10 * (y - x); o[1] = x * (28 - z) - y; o[2] = x * y - 8 / 3 * z; } },
    rossler: { dt: 0.03, sub: 5, start: [1, 1, 0],
      f: function (x, y, z, o) { o[0] = -y - z; o[1] = x + 0.2 * y; o[2] = 0.2 + z * (x - 5.7); } },
    aizawa: { dt: 0.015, sub: 6, start: [0.1, 0, 0],
      f: function (x, y, z, o) {
        o[0] = (z - 0.7) * x - 3.5 * y; o[1] = 3.5 * x + (z - 0.7) * y;
        o[2] = 0.6 + 0.95 * z - z * z * z / 3 - (x * x + y * y) * (1 + 0.25 * z) + 0.1 * z * x * x * x;
      } },
    thomas: { dt: 0.1, sub: 3, start: [0.1, 0, 0],
      f: function (x, y, z, o) { var b = 0.208186; o[0] = Math.sin(y) - b * x; o[1] = Math.sin(z) - b * y; o[2] = Math.sin(x) - b * z; } }
  };

  var sys, C = [0, 0, 0], S = 1, P = new Float64Array(N * 3), H = new Float32Array(N * TAIL * 3), head = 0, filled = 0;
  var k1 = [0, 0, 0], k2 = [0, 0, 0], k3 = [0, 0, 0], k4 = [0, 0, 0];

  function rk4(i, dt) {
    var x = P[i], y = P[i + 1], z = P[i + 2], h = dt / 2;
    sys.f(x, y, z, k1);
    sys.f(x + k1[0] * h, y + k1[1] * h, z + k1[2] * h, k2);
    sys.f(x + k2[0] * h, y + k2[1] * h, z + k2[2] * h, k3);
    sys.f(x + k3[0] * dt, y + k3[1] * dt, z + k3[2] * dt, k4);
    P[i] = x + dt / 6 * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]);
    P[i + 1] = y + dt / 6 * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]);
    P[i + 2] = z + dt / 6 * (k1[2] + 2 * k2[2] + 2 * k3[2] + k4[2]);
  }

  /* one long run, sampled every few steps: the shape, and its frame */
  function seed() {
    P[0] = sys.start[0]; P[1] = sys.start[1]; P[2] = sys.start[2];
    for (var s = 0; s < 3000; s++) rk4(0, sys.dt);
    var lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (var i = 1; i < N; i++) {
      P[i * 3] = P[i * 3 - 3]; P[i * 3 + 1] = P[i * 3 - 2]; P[i * 3 + 2] = P[i * 3 - 1];
      for (var k = 0; k < 12; k++) rk4(i * 3, sys.dt);
    }
    for (var j = 0; j < N * 3; j++) { lo[j % 3] = Math.min(lo[j % 3], P[j]); hi[j % 3] = Math.max(hi[j % 3], P[j]); }
    C = [0, 1, 2].map(function (a) { return (lo[a] + hi[a]) / 2; });
    S = 1 / Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 2;
    head = 0; filled = 0;
    record();
  }
  function release() {
    /* every dot into a ball a hundredth of the shape wide, around one of them */
    var r = 0.01 / S;
    for (var i = 1; i < N; i++) {
      P[i * 3] = P[0] + (Math.random() - 0.5) * r;
      P[i * 3 + 1] = P[1] + (Math.random() - 0.5) * r;
      P[i * 3 + 2] = P[2] + (Math.random() - 0.5) * r;
    }
    head = 0; filled = 0;
    record();
  }
  function advance() {
    for (var s = 0; s < sys.sub; s++) for (var i = 0; i < N * 3; i += 3) rk4(i, sys.dt);
    record();
  }
  function record() {
    head = (head + 1) % TAIL; filled = Math.min(filled + 1, TAIL);
    var c = C, k = S;
    for (var i = 0; i < N; i++) {
      var o = (i * TAIL + head) * 3;
      H[o] = (P[i * 3] - c[0]) * k; H[o + 1] = (P[i * 3 + 1] - c[1]) * k; H[o + 2] = (P[i * 3 + 2] - c[2]) * k;
    }
  }
  function spread() {
    var mx = 0, my = 0, mz = 0, i, d = 0;
    for (i = 0; i < N; i++) { var o = (i * TAIL + head) * 3; mx += H[o]; my += H[o + 1]; mz += H[o + 2]; }
    mx /= N; my /= N; mz /= N;
    for (i = 0; i < N; i++) { var q = (i * TAIL + head) * 3; d += Math.hypot(H[q] - mx, H[q + 1] - my, H[q + 2] - mz); }
    return d / N;
  }

  /* view */
  var W = 0, Hh = 0, yaw = 0.6, pitch = -0.35, vyaw = 0, vpitch = 0, dragging = false, touchedView = false;
  var inks = [];
  function readInks() {
    var cs = getComputedStyle(doc);
    inks = ["--blue", "--red", "--saffron"].map(function (k) { return cs.getPropertyValue(k).trim(); });
  }
  function size() {
    var dpr = Math.min(devicePixelRatio || 1, 2), b = canvas.getBoundingClientRect();
    W = b.width; Hh = b.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(Hh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function draw() {
    ctx.clearRect(0, 0, W, Hh);
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var scale = Math.min(W, Hh) * 0.4, ox = W / 2, oy = Hh / 2, F = 3.2;
    ctx.lineWidth = 1; ctx.lineCap = "round"; ctx.globalAlpha = 0.6;
    for (var g = 0; g < 3; g++) {
      ctx.strokeStyle = inks[g];
      ctx.beginPath();
      for (var i = g; i < N; i += 3) {
        for (var t = 0; t < filled; t++) {
          var o = (i * TAIL + ((head - t + TAIL) % TAIL)) * 3;
          /* z is up: turn about it (yaw), then tilt toward the viewer (pitch) */
          var x = H[o] * cy - H[o + 1] * sy, y = H[o] * sy + H[o + 1] * cy, z = H[o + 2];
          var y2 = y * cp - z * sp, z2 = y * sp + z * cp;
          var p = F / (F + y2), X = ox + x * scale * p, Y = oy - z2 * scale * p;
          if (t) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
        }
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    var s = spread();
    out.textContent = s < 0.01 ? s.toFixed(4) : s.toFixed(2);
  }

  function use(name) {
    sys = SYSTEMS[name];
    fig.querySelectorAll("[data-sys]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.sys === name)); });
    seed();
    draw();
  }

  var visible = false, running = false, last = 0;
  function frame(t) {
    if (!running) return;
    var dt = last ? Math.min((t - last) / 1000, 0.05) : 0.016;
    last = t;
    if (!dragging) {
      if (Math.abs(vyaw) > 0.0005 || Math.abs(vpitch) > 0.0005) {
        yaw += vyaw; pitch = Math.max(-1.3, Math.min(1.3, pitch + vpitch));
        var damp = Math.pow(0.9, dt * 60); vyaw *= damp; vpitch *= damp;
      } else if (!touchedView) yaw += 0.12 * dt;
    }
    advance(); draw();
    requestAnimationFrame(frame);
  }
  function update() {
    var go = visible && !document.hidden && !reduced;
    if (go && !running) { running = true; last = 0; requestAnimationFrame(frame); }
    else if (!go) running = false;
  }

  /* orbit: pointer capture so a drag keeps going off the canvas; the last
     movement becomes the flick velocity */
  var px = 0, py = 0;
  canvas.addEventListener("pointerdown", function (e) {
    if (dragging) return;
    dragging = true; touchedView = true; px = e.clientX; py = e.clientY; vyaw = vpitch = 0;
    canvas.setPointerCapture(e.pointerId); canvas.classList.add("is-dragging");
  });
  canvas.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    var dx = (e.clientX - px) * 0.008, dy = (e.clientY - py) * 0.008;
    px = e.clientX; py = e.clientY;
    yaw += dx; pitch = Math.max(-1.3, Math.min(1.3, pitch + dy));
    vyaw = dx; vpitch = dy;
    if (reduced) draw();
  });
  var end = function () { dragging = false; canvas.classList.remove("is-dragging"); };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);

  fig.querySelectorAll("[data-sys]").forEach(function (b) {
    b.addEventListener("click", function () { use(b.dataset.sys); });
  });
  fig.querySelector(".att-release").addEventListener("click", function () {
    release();
    if (reduced) { for (var i = 0; i < 400; i++) advance(); }
    draw();
  });

  readInks();
  fig.classList.add("is-ready");
  size();
  use("lorenz");
  new IntersectionObserver(function (es) { visible = es[0].isIntersecting; update(); }).observe(canvas);
  document.addEventListener("visibilitychange", update);
  addEventListener("resize", function () { size(); draw(); });
  var repaint = function () { readInks(); draw(); };
  document.addEventListener("themechange", repaint);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", repaint);
})();
