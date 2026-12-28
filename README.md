# Nightglass

A VR experience for Quest headsets, played in the browser (WebXR). It is night in a glassblower's tower. Every globe on the bench holds a world: pick one up, look inside, and pull it down over your head.

**Play:** https://strechysnake.github.io/nightglass/ in the Quest browser, then *Enter VR*. Controllers and bare hands both work, sitting or standing. On a computer, *Look around on this screen* gives a mouse version.

| Globe | What you do there |
| --- | --- |
| The Deep | A drowned cathedral. Stir the glowing water, ring the bell three times, look up. |
| The Storm | Raise a hand to catch lightning. Throw it at the thunderheads. |
| The Drift | Hold your arms out and fly between islands at sunrise. Light five lanterns. |
| The Dark | Gather dust into a sun. Then squeeze. |
| The Last Globe | Appears once four lights are home. |

## Controls

- **Grab:** grip or trigger, or close your bare hand.
- **Move:** left stick walks, right stick turns.
- **Bare hands:** either hand does everything on its own. Pinch the air and push: forward and back walks, sideways turns. Hold a thumbs down to go home, or touch the amber bead on your left wrist.
- **Leave a world:** touch and hold the amber bead on your left wrist, or hold B or Y.
- **Comfort:** tick *Keep me still* under Settings on the start page to be carried between lanterns instead of flying.

Progress is kept in the browser. *Unlock the last globe now* and *Start over* are under Settings.

## Building

`docs/` is the finished site; GitHub Pages serves it from `main`, folder `/docs`.

```bash
npm install
```

```bash
npm run build
```

`npm test` plays all five worlds from start to finish in an emulated Quest 3 (needs Playwright with Chromium). Models and lightmaps are made by the Blender scripts in `tools/`; sound is synthesised in the browser.
