# 3D clip starter

Build vertical 3D clips (1080 x 1920) by talking to Claude Code. One HTML file in, one MP4 out. No camera, no editing software, no Puppeteer.

![A block figure watches a square manhole cover fall into its hole while the round one gets stuck](media/preview.gif)

This clip is the example in the repo: 13 seconds, 390 frames, rendered in 21 seconds on my Mac. [Full quality MP4](media/clip.mp4)

## Start

You need [Node.js](https://nodejs.org) 22 or newer, Google Chrome, and [Claude Code](https://claude.com/claude-code) if you want Claude to do the building. Tested on macOS only. Windows and Linux paths for Chrome are in there, but nobody has tried them yet.

```bash
npm install
node render.js stills
node render.js
```

The first command after the install gives you one still per second in `out/stills/overview.jpg`. The second one films the whole clip to `out/clip.mp4`.

To make your own clip, open Claude Code in this folder and paste from [PROMPTS.md](PROMPTS.md):

```
Read CLAUDE.md and scene.html. I want a new clip about: why does a pen cap have a hole?
First check the facts and tell me the source. Then write the beats and show them to me as plain text before you build anything.
```

## How it works

The scene is a normal web page with one function, `window.__render(t)`. It draws the complete picture for second `t` and looks at nothing else: no clock, no animation loop, no randomness.

`render.js` opens that page in an invisible Chrome, calls `__render(0)`, `__render(0.033)` and so on, takes a picture after each call and pipes the pictures into ffmpeg. A slow computer makes the render take longer, but the video never stutters.

It also means Claude can check its own work. `node render.js stills 4.7` shows exactly what is on screen at second 4.7, so Claude can look at it, fix it and look again.

## What is in here

| File | What it does |
|---|---|
| `scene.html` | the clip: story, street, figure, camera, text |
| `render.js` | films `scene.html`, about 200 lines, no framework |
| `CLAUDE.md` | the rules Claude follows: where things go in the picture, how to check stills |
| `PROMPTS.md` | prompts to copy for a new clip, a voice, and a final check |

Put a file at `audio/voice.wav` (or `.mp3`, `.m4a`) and it ends up in the clip.

## If something breaks

| You see | Do this |
|---|---|
| `Google Chrome not found` | set `CHROME_PATH` to your Chrome executable |
| `spawn ... ffmpeg ENOENT` | `npm approve-scripts ffmpeg-static`, then `npm rebuild ffmpeg-static` |
| `WebSocket is not defined` | your Node.js is older than 22 |
| `scene.html never became ready` | the lines below it show the error from the page |

## License and the rest

MIT, use it for whatever you like, including clips that earn money. Three.js is MIT, ffmpeg-static is GPL; npm downloads both, they are not part of this repo. Many platforms want AI-made clips to be labelled.

I use a bigger version of this for my channel [numbra](https://www.youtube.com/@numbralab): rounder figures that lip-sync, AI voices, word-by-word captions, music. That version and a book about it are [for sale](https://numbra76.gumroad.com), in German only. You do not need either of them for anything in this repo.

Not affiliated with Anthropic.
