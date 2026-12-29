# Painting rules (25 Dec 2026, evening)

Cause of the freezing: the page waited for the graphics card. Every WebGL picture carried onto the page's canvases held the page up
for 50 to 200 ms whenever the card was busy with something else.

- The painter lives in its own thread: `src/su19/cizici.worker.ts`. The page only writes down what to paint (`isci.ts` looks like a
  WebGL context, `gorev.ts` holds the shared words). Never read from or wait for WebGL on the page (`readPixels`, `getParameter`,
  `fenceSync`, `drawImage` of a WebGL canvas, `getImageData` in a big size). What has to happen after the painting goes in line with
  `ci.sonra` / `ci.enSon`. The big headings are written and measured in the thread too (`yaziPx.ts`; it gets the Gloock file).
- Always the full sharpness of the screen, at rest and in motion (Mac 2x, phone 3x); nothing is drawn smaller while something moves.
  The liquid moves as sharp "moments", painted strip by strip on a hidden leaf and melted into each other by the compositor
  (`uclu.ts`: three canvases, `plus-lighter`; the hidden ones carry `data-yedek`).
- The liquid and the lights never stop while they can be seen (owner, 26 Dec 2026: stopped = "frozen"; the old rests after 15 / 7 / 4 s are gone). See the last section.
- Before a page turn the new page is painted under the old one (`hazirla`); the fold starts with the first picture that comes on time (`turn.ts`).
- A window opens only after its glass is painted (`acilis`, first as a lighter sketch `L.tas`; `dokun.ts`) and keeps its glass until it
  is gone. No fading of whole windows: two pages of words mixed were the "glitch" the owner saw. No lens on the buttons of the phone's bar (`.cr-dock`).
- `Item.oku` = the corner has to be read again. Never reset `r` itself, or corners are painted square.
- Phone widgets: all glass at the screen's 3x. A widget may use about 30 MB: load pictures with `tekSefer` (unpacked only while drawn),
  check `phys_footprint_peak` of the SuWidget process in the simulator (23 to 26 MB) and the timeline sizes (3 to 6 MB, limit about 8).
  Raise `Depo.cizer` when `Cam.swift` paints differently. `sivi.png` is made in dev with `await suSivi(256)`.
- Low Power Mode shows 30 pictures a second to anything drawn by script; what the compositor moves by itself is not capped.

## No specks, no cuts, sharp when drawn nearer (25 Dec 2026, evening)

- Chrome lines are 1 to 2 dots wide, but the studio they mirror has hard dark bars. One look per dot gave black "teeth". `tube(x, w, g, tint)`, `kromAlan()` and `top()` in glsl.ts therefore average over the whole dot: always pass the real width `w` (px), and set `EGR` (how far the edge turns within one dot) for round things that do not come from `rrN`. Never call `chrome()` once per dot for something thin.
- Noise on a frame goes by the place in the box, never by a product with the direction of the edge: that races through its values in the corners.
- The tools (`K.cam`) trace 9 rays per dot at the edge, the widgets (`Cam.swift`) 16 at the edge and 5 in the room. After a change in Cam.swift raise `cizer` in Canli.swift, or the phone keeps the old pictures.
- The size of the screen is `eni()` / `boyu()` (src/lib/ekran.ts), never `innerWidth` / `innerHeight`: WebKit makes those smaller while two fingers draw the page nearer, and the notebook was then painted for a smaller window (a hard cut in the liquid).
- Drawn nearer: the visible part is painted once more at the sharpness of the screen ("detay" in engine.ts) and laid into a hole in the ordinary picture; the hole is half a px smaller. The liquid rests meanwhile.
- A leaf may not come to rest with an older moment than the notebook (`geride`).
- Light, shadow and smoke that reach out of a box or a word melt before the edge of the scrolling leaf (`uEn`, and `uView` in `YAZI_FS`).
- Words that end in "…" are cut at their box: their halo has to stay within 2 px (end of su19.css, end of mac.css), or a dark rectangle shows.

## Never stops, still light (26 Dec 2026)

- `sure()` in engine.ts: with nobody near, one moment every 800 ms (phone 900, tools 1000, phone while scrolling 1100), each painted within 230 ms and melted in by the compositor. Do not spread the strips over the whole time: many tiny strips cost three times as much.
- It also flows without the window's focus. Only `document.hidden`, a covered tool (`suRest`), an open sheet on the phone, `calm()` and a turning page stop it.
- The tools take their time from the clock of the day (`aracSaat`), so all of them stay windows on one picture.
- Phone widgets: no timer as a mask any more (`Goz` is gone). Measured on the owner's iPhone through iPhone Mirroring: those lights changed in only 12 to 14 of 60 pictures a second, at uneven times = the flicker she saw. Lights now stand elsewhere in every moment (`e.yer()`) and iOS glides them there (`suzul`, 2 s, the longest it allows). New timeline after 40 minutes (36 a day). Size 1.2 MB instead of 3 to 6. The simulator plays no widget transition at all: judge motion only on the phone.
- Tasks widget on rails (28 Dec 2026): a timeline over about 8 MB is refused and the widget stays white (every layer is stored again for every moment). A tick is a Button, not a Toggle, and no second moment may come before the movement ends (2 s). Several movements on one view: only `scaleEffect` and `rotationEffect` keep their own animation; stacked `offset`s run as one, `transformEffect` jumps, `geometryGroup` stays stuck in a widget. To see movement, run the face in a small app in the simulator, then tick in the real widget and check that it settles.
- `screencapture -l` of a covered window gives an old picture: to see whether a tool moves, ask `document.getAnimations()`. `SuAraclari --yalniz-araclar` starts the tools without the journal.
