# Prompts

Open Claude Code in this folder and paste one of these. Replace the parts in `<...>`.

## 1. Set up

```
Set up this folder: run npm install and check that node_modules/ffmpeg-static/ffmpeg exists. If it is missing, run npm approve-scripts ffmpeg-static and then npm rebuild ffmpeg-static. Then run node render.js stills and show me out/stills/overview.jpg.
```

## 2. A new clip

```
Read CLAUDE.md and scene.html. I want a new clip about: <why does a pen cap have a hole?>
First check the facts and tell me the source. Then write the beats and show them to me as plain text before you build anything.
```

When you like the story:

```
Build it. Keep a copy of the old scene as scenes/manhole.html (copy it back to scene.html whenever you want to render it again). Follow CLAUDE.md, look at every still yourself, then render the full clip.
```

## 3. Change one thing

```
At second <4> <the face is hidden behind the title>. Fix only that and show me the still again.
```

## 4. Add a voice (Mac, free)

```
Make a voice track with the say command and the voice Samantha. Speak the title question first, then the caption of every beat. One file per sentence: cut the silence at both ends, then measure the length with ffmpeg from ffmpeg-static. Set "from" and "to" of every beat in scene.html so picture and voice match, with 0.25 s between sentences, and hold the ending for 1.5 s. Put the joined track at audio/voice.wav, look at the stills again, then render the full clip.
```

On Windows or Linux, record your own voice, save it as `audio/voice.wav` and ask Claude to fit the beats to it.

## 5. Look at it like a viewer

```
Watch out/clip.mp4 like someone on a phone with the sound off: pull one frame per second with ffmpeg from ffmpeg-static and look at each one. Tell me whether the story works without sound and name the three weakest moments. Fix them, then render again.
```
