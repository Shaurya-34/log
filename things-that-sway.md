# A tree, a skyscraper and a mirror

Date: 2026-12-01
Description: A tree in the wind, a tower with a pendulum in it and LIGO's hanging mirrors run on one principle. What changes is how fast the push arrives.
Canonical: https://shauryasharma.tech/things-that-sway.html

I was looking outside my window on a sunny, windy morning and happened to notice two trees swaying, one with broad leaves and one with fine leaves like a mimosa's. It made me wonder if there was an equation that captures that motion, so I went and searched for one, and that led me to Taipei 101 and LIGO.

It turns out the equation for a swaying tree also describes a skyscraper with a giant pendulum inside it, and the mirrors LIGO hangs to listen for gravitational waves. The tree part isn't my idea, since researchers have described branches as dampers for [about twenty years](https://auf.isa-arbor.com/content/40/3/125). I wanted to see all three on one page and work out what they share.

## What LIGO is

LIGO is [two detectors 3,000 km apart](https://www.ligo.caltech.edu/page/what-is-ligo), in Hanford, Washington and Livingston, Louisiana. Each one is an L with arms 4 km long. A laser beam is split at the corner, and each half [bounces about 300 times](https://www.ligo.caltech.edu/page/ligos-ifo) between mirrors in its arm before the two meet again. They're set up to cancel when they meet, and if the arms change length by different amounts, some light leaks out.

<figure class="color">
<img src="images/things-that-sway/hanford.webp" width="1500" height="1000" loading="lazy" alt="The LIGO Hanford observatory from the air: white buildings at the corner of an L, with two straight arms running far across flat brown desert">
<figcaption>LIGO Hanford from the air, with its arms running across the desert. Credit: <a href="https://www.ligo.caltech.edu/image/ligo20150731f">Caltech/MIT/LIGO Lab</a>.</figcaption>
</figure>

A gravitational wave does exactly that. It comes from something violent far away, like two black holes merging, and it stretches one arm while it squeezes the other. LIGO first detected one in 2015. The change in length can be as small as [1/1,000th the width of a proton](https://www.ligo.caltech.edu/page/what-is-interferometer), so the mirrors have to be far stiller than the ground under them, and that's the part that behaves like a tree.

<figure class="ligo-how">
<svg viewBox="36 24 640 376" width="640" height="376" role="img" aria-label="LIGO seen from above: a laser beam is split at the corner of an L, travels down two four-kilometre arms to mirrors, and the returning beams meet at a detector" style="display:block;width:100%;height:auto;font:20px var(--mono)" fill="none">
<g style="stroke:var(--line);stroke-width:22;stroke-linecap:round"><path d="M256 300H610"/><path d="M256 300V56"/></g>
<g style="stroke:var(--red);stroke-width:2"><path d="M96 300H600"/><path d="M256 300V66"/><path d="M256 300V352"/></g>
<g style="stroke:var(--blue);stroke-width:7;stroke-linecap:round"><path d="M326 284V316"/><path d="M600 284V316"/><path d="M240 230H272"/><path d="M240 66H272"/></g>
<g style="stroke:var(--grey);stroke-width:1.5;stroke-dasharray:4 4"><path d="M626 284V316"/><path d="M240 90H272"/></g>
<path d="M238 318L274 282" style="stroke:var(--ink);stroke-width:4;stroke-linecap:round"/>
<rect x="46" y="284" width="50" height="32" style="fill:var(--ink)"/>
<path d="M240 352H272A16 16 0 0 1 240 352Z" style="fill:var(--ink)"/>
<g style="fill:var(--grey);stroke:none"><text x="46" y="344">laser</text><text x="290" y="368">detector</text><text x="134" y="268">splitter</text><text x="464" y="270" text-anchor="middle">4 km</text><text x="290" y="152">4 km</text><text x="664" y="348" text-anchor="end">hanging mirror</text><text x="290" y="72">hanging mirror</text></g>
</svg>
<figcaption>LIGO from above, not to scale. The four blue bars are the hanging mirrors. A passing gravitational wave stretches one arm while it squeezes the other (dashed, enlarged enormously), so the two beams no longer return in step.</figcaption>
</figure>

<figure class="color" style="max-width:30rem">
<img src="images/things-that-sway/suspension.webp" width="1125" height="1500" loading="lazy" alt="A tall metal frame holding weights hung one below another, with a round glass mirror at the bottom">
<figcaption>One of LIGO's mirrors, hung as the lowest of four weights. It weighs 40 kg and hangs by four silica glass fibers. Credit: <a href="https://www.ligo.caltech.edu/image/ligo20150731j">Caltech/MIT/LIGO Lab</a>.</figcaption>
</figure>

India is getting one too. [LIGO-India broke ground](https://www.ligo.caltech.edu/news/ligo20260423) on 23 April 2026 at Aundha, in the Hingoli district of Maharashtra. It will have the same design and the same 4 km arms, and it will be the fifth observatory of its kind in the world. First observations are planned for 2030.

## The principle

Put a weight on a spring and push it back and forth. What it does depends on how fast you push, compared with the speed it would swing at by itself. If you push slowly, it goes along with you. If you push at its own speed, it swings further each time, a quarter of a cycle behind you, until friction takes out as much energy as you put in. And if you push quickly it can't keep up, so it stays almost where it was.

<math display="block">
  <mi>m</mi><msup><mi>x</mi><mo>&#8243;</mo></msup><mo>+</mo><mi>c</mi><msup><mi>x</mi><mo>&#8242;</mo></msup><mo>+</mo><mi>k</mi><mi>x</mi><mo>=</mo><mi>F</mi><mo stretchy="false">(</mo><mi>t</mi><mo stretchy="false">)</mo>
</math>

<math display="block">
  <mfrac><mtext>swing</mtext><mtext>steady lean</mtext></mfrac><mo>=</mo>
  <mfrac><mn>1</mn><msqrt><mrow><msup><mrow><mo>(</mo><mn>1</mn><mo>&#8722;</mo><msup><mi>&#961;</mi><mn>2</mn></msup><mo>)</mo></mrow><mn>2</mn></msup><mo>+</mo><msup><mrow><mo>(</mo><mn>2</mn><mi>&#950;</mi><mi>&#961;</mi><mo>)</mo></mrow><mn>2</mn></msup></mrow></msqrt></mfrac>
</math>

Here &rho; is the push frequency over the weight's own frequency, and &zeta; measures the damping. With &zeta; at 10%, the swing is 1.01 times the steady lean at a tenth of its own frequency, 5 times at its own, and 0.01 times at ten times its own.

A tree, a tower and a LIGO suspension are all made of weights that answer a push this way, each passing its motion on to the next. The same hanging weight can follow you, swing wildly or barely move, depending only on how fast you push. What sets the three apart is which of those answers they rely on.

## One equation, wired three ways

With several weights the same equation holds, with a list of positions in place of one:

<math display="block">
  <mi mathvariant="bold">M</mi><msup><mi mathvariant="bold">x</mi><mo>&#8243;</mo></msup><mo>+</mo><mi mathvariant="bold">C</mi><msup><mi mathvariant="bold">x</mi><mo>&#8242;</mo></msup><mo>+</mo><mi mathvariant="bold">K</mi><mi mathvariant="bold">x</mi><mo>=</mo><mi mathvariant="bold">F</mi><mo>(</mo><mi>t</mi><mo>)</mo>
</math>

**M** holds the weights, **K** the springs and **C** the friction. Going from a tree to a tower to LIGO only changes what is joined to what, and where the push comes in:

| | How it's joined | Where the push enters | What should stay still |
|---|---|---|---|
| Tree | branches side by side on a trunk | wind, on trunk and branches | the trunk |
| Tower | one pendulum on a building | wind, on the building | the building |
| LIGO | weights hung one below another | the ground, at the top | the bottom weight |

In the tree, the trunk is weight 0 and each branch *i* hangs off it:

<math display="block">
  <mtable columnalign="left">
    <mtr><mtd><msub><mi>m</mi><mn>0</mn></msub><msubsup><mi>x</mi><mn>0</mn><mo>&#8243;</mo></msubsup><mo>+</mo><msub><mi>c</mi><mn>0</mn></msub><msubsup><mi>x</mi><mn>0</mn><mo>&#8242;</mo></msubsup><mo>+</mo><msub><mi>k</mi><mn>0</mn></msub><msub><mi>x</mi><mn>0</mn></msub></mtd></mtr>
    <mtr><mtd><mspace width="1em"/><mo>+</mo><munder><mo>&#8721;</mo><mi>i</mi></munder><mo>[</mo><msub><mi>c</mi><mi>i</mi></msub><mo>(</mo><msubsup><mi>x</mi><mn>0</mn><mo>&#8242;</mo></msubsup><mo>&#8722;</mo><msubsup><mi>x</mi><mi>i</mi><mo>&#8242;</mo></msubsup><mo>)</mo><mo>+</mo><msub><mi>k</mi><mi>i</mi></msub><mo>(</mo><msub><mi>x</mi><mn>0</mn></msub><mo>&#8722;</mo><msub><mi>x</mi><mi>i</mi></msub><mo>)</mo><mo>]</mo><mo>=</mo><msub><mi>F</mi><mn>0</mn></msub></mtd></mtr>
    <mtr><mtd><msub><mi>m</mi><mi>i</mi></msub><msubsup><mi>x</mi><mi>i</mi><mo>&#8243;</mo></msubsup><mo>+</mo><msub><mi>c</mi><mi>i</mi></msub><mo>(</mo><msubsup><mi>x</mi><mi>i</mi><mo>&#8242;</mo></msubsup><mo>&#8722;</mo><msubsup><mi>x</mi><mn>0</mn><mo>&#8242;</mo></msubsup><mo>)</mo><mo>+</mo><msub><mi>k</mi><mi>i</mi></msub><mo>(</mo><msub><mi>x</mi><mi>i</mi></msub><mo>&#8722;</mo><msub><mi>x</mi><mn>0</mn></msub><mo>)</mo><mo>=</mo><msub><mi>F</mi><mi>i</mi></msub></mtd></mtr>
  </mtable>
</math>

The tower is the same equations with one branch and no wind on it, so a tuned mass damper is a tree with a single branch.

In LIGO each weight hangs from the one above. The push is the support moving, *x*<sub>0</sub>, and the springs are gravity:

<math display="block">
  <mtable columnalign="left">
    <mtr><mtd><msub><mi>m</mi><mi>j</mi></msub><msubsup><mi>x</mi><mi>j</mi><mo>&#8243;</mo></msubsup><mo>+</mo><msub><mi>c</mi><mi>j</mi></msub><mo>(</mo><msubsup><mi>x</mi><mi>j</mi><mo>&#8242;</mo></msubsup><mo>&#8722;</mo><msubsup><mi>x</mi><mrow><mi>j</mi><mo>&#8722;</mo><mn>1</mn></mrow><mo>&#8242;</mo></msubsup><mo>)</mo><mo>+</mo><msub><mi>k</mi><mi>j</mi></msub><mo>(</mo><msub><mi>x</mi><mi>j</mi></msub><mo>&#8722;</mo><msub><mi>x</mi><mrow><mi>j</mi><mo>&#8722;</mo><mn>1</mn></mrow></msub><mo>)</mo></mtd></mtr>
    <mtr><mtd><mspace width="2em"/><mo>+</mo><msub><mi>c</mi><mrow><mi>j</mi><mo>+</mo><mn>1</mn></mrow></msub><mo>(</mo><msubsup><mi>x</mi><mi>j</mi><mo>&#8242;</mo></msubsup><mo>&#8722;</mo><msubsup><mi>x</mi><mrow><mi>j</mi><mo>+</mo><mn>1</mn></mrow><mo>&#8242;</mo></msubsup><mo>)</mo><mo>+</mo><msub><mi>k</mi><mrow><mi>j</mi><mo>+</mo><mn>1</mn></mrow></msub><mo>(</mo><msub><mi>x</mi><mi>j</mi></msub><mo>&#8722;</mo><msub><mi>x</mi><mrow><mi>j</mi><mo>+</mo><mn>1</mn></mrow></msub><mo>)</mo><mo>=</mo><mn>0</mn></mtd></mtr>
    <mtr><mtd><msub><mi>k</mi><mi>j</mi></msub><mo>=</mo><mfrac><mi>g</mi><msub><mi>&#8467;</mi><mi>j</mi></msub></mfrac><munder><mo>&#8721;</mo><mrow><mi>n</mi><mo>&#8805;</mo><mi>j</mi></mrow></munder><msub><mi>m</mi><mi>n</mi></msub></mtd></mtr>
  </mtable>
</math>

The bottom weight has nothing below it, so its *j*+1 terms are zero.

You can switch between the three in the figure. The purple dot is what should stay still. The dashed ghost is what you'd get without the trick: the same tree or tower with its branches or damper locked, or a single pendulum in place of LIGO's chain.

<figure class="sway-demo">
  <div class="sway-head">
    <div class="sway-switch" role="group" aria-label="Structure" data-modes>
      <button type="button" data-mode="tree" aria-pressed="true">tree</button>
      <button type="button" data-mode="tower" aria-pressed="false">tower</button>
      <button type="button" data-mode="ligo" aria-pressed="false">LIGO</button>
    </div>
    <div class="sway-switch" role="group" aria-label="Where the damping is" data-damp hidden>
      <button type="button" data-every="0" aria-pressed="true">damp the top link</button>
      <button type="button" data-every="1" aria-pressed="false">damp every link</button>
    </div>
  </div>
  <div class="sway-stage">
    <canvas role="img" aria-label="The structure moving at the chosen push frequency, with the baseline drawn as a dashed ghost"></canvas>
    <svg role="img" aria-label="Frequency response of the structure against its baseline; drag to choose the push frequency"></svg>
  </div>
  <p class="sway-key"><span><i style="--c:var(--red)"></i>what should stay still</span><span><i style="--c:var(--blue)"></i><span data-for="tree">branches</span><span data-for="tower" hidden>damper</span><span data-for="ligo" hidden>upper stages</span></span><span><i class="is-line"></i><span data-for="tree">same tree, branches locked</span><span data-for="tower" hidden>same building, damper locked</span><span data-for="ligo" hidden>one pendulum, same height and mass</span></span></p>
  <p class="sway-readout" aria-live="polite"></p>
  <div class="sway-params"></div>
  <figcaption>The drawing shows the steady motion at one push frequency, slowed or sped up so you can see it, with swings drawn smaller when they would leave the frame. Drag on the plot to change the push. Both axes of the plot are logarithmic. Branches weigh 20% of the trunk and the tower's damper 1% of the building; those and the damping values are my choices, not measurements.</figcaption>
  <noscript><p>This figure needs JavaScript.</p></noscript>
</figure>

## The tower: push at its own speed

The worst push a tall building can get is one that arrives at its own frequency, so engineers hang a pendulum in it that swings at nearly the same frequency. To the pendulum, the building's sway is then a push at its own speed. It swings hard, a quarter cycle behind, which means it keeps pulling back against the building's motion while its friction turns the swing into heat.

In my model, a damper with 1% of the building's mass cuts the worst sway by 77%, and at the building's own frequency 80% of the power ends up in the damper. It only works near that one speed, though. If the damper swings 30% too slowly the saving shrinks to 14%, and even with good tuning there are speeds just beside the resonance where the building moves up to 29% more than with the damper locked.

Taipei 101 hangs a [660 tonne ball](https://en.wikipedia.org/wiki/Tuned_mass_damper) for this. The [Altair article](https://blogs.sw.siemens.com/simcenter/building-for-safety-and-security-in-skyscrapers/) says it reduces sway by up to 40%. My tower isn't a model of Taipei 101, so the two numbers can't be compared. The idea of a tuned damper goes back to [Frahm in 1909, for rolling ships](https://engineering.purdue.edu/~ce573/Documents/Intro%20to%20Structural%20Motion%20Control_Chapter4.pdf), with the theory from Ormondroyd and Den Hartog in 1928.

## LIGO: push too quickly

LIGO needs its mirrors to hold still at 10 Hz and above, and the ground is always moving. Each mirror is the bottom one of [four weights of about 20, 20, 40 and 40 kg](https://dcc-llo.ligo.org/public/0091/P1200056/003/P1200056_v3_quadruple_%20suspension_design_%20paper_revised_for_resubmission.pdf). In my version the chain swings at 0.43, 1.13, 1.98 and 3.09 Hz, so at 10 Hz every stage is being pushed too quickly to keep up and passes on only a little of what reaches it.

Each stage does this to what the one above let through, so the cuts multiply. Keeping the height fixed at 1.6 m, ground motion at 10 Hz is cut by:

| Stages | Cut by |
|---|---|
| 1 | 124 |
| 2 | 13,700 |
| 3 | 301,000 |
| 4 | 3.5 million |

Without friction, each stage makes the response fall as the square of frequency, so four stages fall as the eighth power. The real detector also has an active platform above the pendulums, which I left out. [LIGO's own page](https://ligo.caltech.edu/page/vibration-isolation) says the pendulums reduce motion nearly a million times. My number is in the same rough range, but my lengths and damping are simplified, so I wouldn't read more into it than that.

Around the chain's own frequencies it's worse than a single pendulum, with a peak 45 times the ground's motion. It's good for LIGO because LIGO cares about 10 Hz and up.

## The tree: some of both

I started with wind on the trunk alone, and there the branches behave like the tower's damper. Matching the trunk's frequency cuts the worst sway by about 71%, and branches at 0.8 times it cut 80%.

But wind hits branches too. With half of it landing on them, matched branches save 47%, while branches that swing at *half* the trunk's speed save 82%. When the trunk is at its own frequency, those slow branches are being pushed too quickly, so they pass on less of the wind they catch, which is what LIGO's stages do. To see it, set "branch &divide; trunk frequency" to 0.5 in the figure.

The price is that the branches swing much further, up to 58 times the trunk's steady lean, against 25 when they're matched. They don't always help, either. With half the wind on them, branches with 1% of the trunk's mass raise the worst sway by 27%, and branches with very little friction raise it too.

All of that is my model. The measurements on real trees that I could find say less:

- In one [silver maple](https://auf.isa-arbor.com/content/40/3/125), trunk and branches both swung near 0.33 Hz. The sway changed significantly only after more than 80% of the branches were removed, and the study didn't separate the kinds of damping.
- In a [Douglas fir](https://doi.org/10.3732/ajb.94.10.1603), large branches had nearly the same frequency as the tree, which the authors read as a tree tuned to share its energy out.
- In [four trees measured with and without leaves](https://discovery.ucl.ac.uk/10078184/1/Jackson%20et%20al%20%282019%29%20An%20architectural%20understanding%20of%20natural%20sway%20frequencies%20in%20trees%20-%20accepted.pdf), damping was 8.6% in leaf and 3.9% bare, so leaves were about half of it.

In the first two, the branches sit near the trunk's frequency, where my model says softer ones would hold the trunk stiller. I don't know why. How much branches damp real trees isn't settled either.

## What friction does to each

The tower and LIGO want different things from friction:

| | A little | Some | A lot |
|---|---|---|---|
| Tower, damper friction | 0.5%: sway &minus;32% | 6%: sway &minus;77% | 30%: sway &minus;45% |
| LIGO, friction on every link | 1%: 10 Hz cut by 8.5 million, peak &times;114 | 10%: cut by 180,000, peak &times;11 | 30%: cut by 3,700, peak &times;4 |

The tower does best with a middling amount. Too little and the pendulum can't burn off the swing, too much and it stops moving against the building. For LIGO, more friction calms the chain at its resonances but lets more through at 10 Hz, because a damper is also a connection, and at high speed it carries the push past the spring.

LIGO does damp its pendulums, with [signals applied at the top weight](https://dcc-llo.ligo.org/public/0091/P1200056/003/P1200056_v3_quadruple_%20suspension_design_%20paper_revised_for_resubmission.pdf), so three stages are left below to clean up. "Damp the top link" in the figure is my stand-in for that. With 10% there, ground motion at 10 Hz is cut by 3.5 million, against 180,000 with every link damped.

## What this leaves out

- These are simplified linear models. Leaf flutter, branches hitting each other and wind drag are nonlinear, and I left them out. I also left out twisting, bending along a branch and random gusts.
- The branches are drawn at different heights, but in the model they all join the trunk at one point.
- Changing only the number of branches does nothing. Five identical branches act exactly like one with their total mass, so the number matters only when their frequencies are spread out.
- A steady wind still leans the trunk just as far.
- There is a second kind of branch damping that this can't show. [Damping by branching](https://arxiv.org/pdf/1106.1283) comes from the geometry of large swings, and it peaks when the branch mode is near *twice* the trunk's frequency. Th&eacute;ck&egrave;s and colleagues [demonstrated it with strips of PVC](https://doi.org/10.1016/j.jsv.2015.07.018). It fades for small swings, and like the tower's damper it does best with a middling amount of friction, about 20% in their model.
- The model has no leaves, so it can't tell me why the broad-leaved tree and the mimosa-like one outside my window moved differently.

## References

Branches as dampers: [James 2014](https://auf.isa-arbor.com/content/40/3/125) credits mass damping to James, Haritos and Ades (2006) and structural damping to Spatz et al. (2007).

- K. R. James, [A Study of Branch Dynamics on an Open-Grown Tree](https://auf.isa-arbor.com/content/40/3/125), Arboriculture & Urban Forestry 40(3), 2014.
- H.-C. Spatz, F. Br&uuml;chert, J. Pfisterer, [Multiple resonance damping or how do trees escape dangerously large oscillations?](https://doi.org/10.3732/ajb.94.10.1603), American Journal of Botany 94(10), 2007. *Abstract only.*
- B. Th&eacute;ck&egrave;s, E. de Langre, X. Boutillon, [Damping by branching: a bioinspiration from trees](https://arxiv.org/pdf/1106.1283), 2011.
- B. Th&eacute;ck&egrave;s, X. Boutillon, E. de Langre, [On the efficiency and robustness of damping by branching](https://doi.org/10.1016/j.jsv.2015.07.018), Journal of Sound and Vibration 357, 2015.
- T. Jackson et al., [An architectural understanding of natural sway frequencies in trees](https://discovery.ucl.ac.uk/10078184/1/Jackson%20et%20al%20%282019%29%20An%20architectural%20understanding%20of%20natural%20sway%20frequencies%20in%20trees%20-%20accepted.pdf), 2019.
- S. M. Aston et al., [Update on quadruple suspension design for Advanced LIGO](https://doi.org/10.1088/0264-9381/29/23/235004), Classical and Quantum Gravity 29, 2012. *Read as the preprint.*
- LIGO Scientific Collaboration, [Advanced LIGO](https://arxiv.org/pdf/1411.4547).
- LIGO Lab, [Seismic Isolation](https://ligo.caltech.edu/page/vibration-isolation).
- LIGO Lab, [What is LIGO?](https://www.ligo.caltech.edu/page/what-is-ligo), [LIGO's interferometer](https://www.ligo.caltech.edu/page/ligos-ifo) and [What is an interferometer?](https://www.ligo.caltech.edu/page/what-is-interferometer)
- K. Neith, [LIGO-India Breaks Ground on New Observatory](https://www.ligo.caltech.edu/news/ligo20260423), Caltech, 2026.
- J. Connor, [Introduction to Structural Motion Control, ch. 4](https://engineering.purdue.edu/~ce573/Documents/Intro%20to%20Structural%20Motion%20Control_Chapter4.pdf).
- D. Santoro, [Building for Safety and Security in Skyscrapers](https://blogs.sw.siemens.com/simcenter/building-for-safety-and-security-in-skyscrapers/), 2022.
