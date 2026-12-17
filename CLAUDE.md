# 3D clip starter: rules for Claude

This folder builds vertical 3D clips (1080 x 1920, 30 fps). `scene.html` is the clip, `render.js` films it. The person you work with may not be a programmer: do the work yourself and explain results in plain words.

## Commands

- `node render.js stills`: one still per second, overview in `out/stills/overview.jpg`. Takes seconds.
- `node render.js stills 3.2 7.5`: stills at exactly these seconds.
- `node render.js`: full clip, `out/clip.mp4`.
- `node render.js preview`: plays the scene live in a normal browser.

## Rules for scene.html

1. `window.__render(t)` draws the complete picture for second `t` and depends on nothing but `t`. No `requestAnimationFrame`, no clock, no `Math.random()`, no state carried over from the previous frame. Calling it twice with the same `t` gives the same picture, in any order.
2. `window.__duration` is the length in seconds. Set `window.__ready = true` only once everything is loaded, textures and fonts included.
3. No files from the internet at render time. Three.js comes from `node_modules`.
4. Text is normal HTML on top of the 3D canvas.
5. Three.js treats `visible = undefined` as visible. Write `!!value` when a flag is optional.
6. `render.js` films only `scene.html`. Old clips live in `scenes/`; copy one back to `scene.html` to render it again.

## What goes where in the picture

| Area | Pixels from the top |
|---|---|
| Title | 120 to 300 |
| Faces and the object the story is about | 330 to 1230 |
| Captions | 1250 to 1450 |
| Nothing important here, the apps cover it with buttons and text | below 1500, and between 1000 and 1500 the strip right of x = 910 |

## Story

- 12 to 35 seconds. If a voice track comes out shorter than 12, add a line or hold the ending. The question or conflict is on screen within the first 2 seconds. No greeting.
- The picture has to show the explanation, so that it works without sound.
- Check the fact before you write the story. If a popular explanation is disputed, say so instead of building it.
- End on one short sentence people remember.

## How to work

1. Write or change the beats first and show them to the person as plain text.
2. Build the scene, then run `node render.js stills` and look at every picture yourself. Check: faces visible, nothing behind title or captions, the object readable on a phone, the picture matches the caption.
3. Fix and repeat, three rounds at most. Only then render the full clip.
4. Say honestly what still looks weak.
