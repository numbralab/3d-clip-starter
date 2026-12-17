// Turns scene.html into a video, one frame at a time.
//
//   node render.js                    full clip            -> out/clip.mp4
//   node render.js stills             one still per second -> out/stills/
//   node render.js stills 1.5 4 7.2   stills at exactly these seconds
//   node render.js preview            plays the scene live in your own browser
//
// scene.html has to provide:
//   window.__duration   length of the clip in seconds
//   window.__render(t)  draws the complete picture for second t, and depends on nothing but t
//   window.__ready      true as soon as everything is loaded
//
// If audio/voice.wav, .mp3 or .m4a exists, it is added to the full clip.
"use strict";
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { spawn, spawnSync } = require("child_process");
const { once } = require("events");
const FFMPEG = require("ffmpeg-static");

const ROOT = __dirname;
const OUT = path.join(ROOT, "out");
const WIDTH = 1080, HEIGHT = 1920, FPS = 30;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg" };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "/usr/bin/google-chrome",
  ];
  const found = candidates.find((p) => p && fs.existsSync(p));
  if (!found) throw new Error("Google Chrome not found. Set CHROME_PATH to the Chrome executable.");
  return found;
}

// ES modules do not load from file://, so the folder is served on this machine only.
function serve() {
  return new Promise((done) => {
    const server = http.createServer((req, res) => {
      const file = path.normalize(path.join(ROOT, decodeURIComponent(req.url.split("?")[0])));
      if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] || "application/octet-stream" });
      fs.createReadStream(file).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => done(server));
  });
}

// Minimal Chrome DevTools Protocol client. This is why no Puppeteer is needed.
function connect(url, onEvent) {
  return new Promise((done, fail) => {
    const ws = new WebSocket(url), open = new Map();
    let id = 0;
    ws.onerror = () => fail(new Error("Could not connect to Chrome."));
    ws.onclose = () => { for (const [, reject] of open.values()) reject(new Error("Chrome closed the connection.")); open.clear(); };
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (!m.id) return onEvent(m);
      const [resolve, reject] = open.get(m.id);
      open.delete(m.id);
      if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
    };
    ws.onopen = () => done({
      send: (method, params = {}) => new Promise((resolve, reject) => { open.set(++id, [resolve, reject]); ws.send(JSON.stringify({ id, method, params })); }),
      close: () => ws.close(),
    });
  });
}

// Opens scene.html in an invisible Chrome and hands a shoot(t) function to the callback.
async function withScene(work) {
  const server = await serve();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "clip-chrome-"));
  const chrome = spawn(findChrome(), [
    "--headless=new", `--user-data-dir=${profile}`, "--remote-debugging-port=0",
    "--enable-unsafe-swiftshader", "--force-color-profile=srgb", "--force-device-scale-factor=1",
    `--window-size=${WIDTH},${HEIGHT}`, "--hide-scrollbars", "--mute-audio", "--no-first-run", "--no-default-browser-check",
    "about:blank",
  ], { stdio: "ignore" });
  const problems = [];
  let page = null;
  try {
    const portFile = path.join(profile, "DevToolsActivePort");
    let port = null;
    for (let i = 0; i < 200 && !port; i++) { await sleep(100); if (fs.existsSync(portFile)) port = fs.readFileSync(portFile, "utf8").split("\n")[0].trim(); }
    if (!port) throw new Error("Chrome did not start.");
    let target = null;
    for (let i = 0; i < 100 && !target; i++) {
      try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === "page"); } catch { /* not up yet */ }
      if (!target) await sleep(100);
    }
    if (!target) throw new Error("Chrome opened no page.");
    page = await connect(target.webSocketDebuggerUrl, (m) => {
      if (m.method === "Runtime.exceptionThrown") problems.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
      if (m.method === "Log.entryAdded" && m.params.entry.level === "error") problems.push(`${m.params.entry.text} ${m.params.entry.url || ""}`.trim());
    });
    const run = async (expression) => {
      const r = await page.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error("Error in scene.html: " + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    };
    await page.send("Runtime.enable");
    await page.send("Log.enable");
    await page.send("Page.enable");
    await page.send("Emulation.setDeviceMetricsOverride", { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
    await page.send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/scene.html` });
    for (let i = 0; !(await run("window.__ready === true && typeof window.__render === 'function'")); i++) {
      if (i === 200) throw new Error("scene.html never became ready.\n" + (problems.join("\n") || "Did you run npm install, and does the scene set window.__ready = true?"));
      await sleep(100);
    }
    const duration = Number(await run("window.__duration"));
    if (!(duration > 0)) throw new Error("window.__duration is missing in scene.html.");
    const shoot = async (t) => {
      await run(`window.__render(${t.toFixed(5)}), true`);
      const shot = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 94, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 } });
      return Buffer.from(shot.data, "base64");
    };
    return await work({ duration, shoot });
  } finally {
    if (page) page.close();
    if (chrome.exitCode === null) { chrome.kill("SIGKILL"); await Promise.race([once(chrome, "exit"), sleep(3000)]); }
    server.close();
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

async function stills(times) {
  const dir = path.join(OUT, "stills");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const files = await withScene(async ({ duration, shoot }) => {
    const list = times.length ? times : Array.from({ length: Math.floor(duration) }, (_, i) => i + 0.5);
    const made = [];
    for (const t of list) {
      const file = path.join(dir, `${t.toFixed(2).padStart(6, "0")}s.jpg`);
      fs.writeFileSync(file, await shoot(t));
      made.push(file);
    }
    return made;
  });
  // All stills side by side, so one look is enough.
  const cols = Math.min(6, files.length), rows = Math.ceil(files.length / cols);
  const r = spawnSync(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-i", "-", "-vf", `scale=270:480,tile=${cols}x${rows}`, "-frames:v", "1", path.join(dir, "overview.jpg")], { input: Buffer.concat(files.map((f) => fs.readFileSync(f))), encoding: "utf8" });
  if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr);
  console.log(`${files.length} stills, all together in out/stills/overview.jpg`);
}

async function clip() {
  fs.mkdirSync(OUT, { recursive: true });
  const voice = ["wav", "mp3", "m4a"].map((x) => path.join(ROOT, "audio", "voice." + x)).find((f) => fs.existsSync(f));
  const target = path.join(OUT, "clip.mp4"), started = Date.now();
  await withScene(async ({ duration, shoot }) => {
    const frames = Math.round(duration * FPS);
    // apad fills the rest with silence, so the video never gets cut to the length of the voice.
    const sound = voice ? ["-i", voice, "-af", "apad", "-c:a", "aac", "-b:a", "160k"] : [];
    const ffmpeg = spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "-", ...sound,
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-movflags", "+faststart", "-t", String(frames / FPS), target], { stdio: ["pipe", "ignore", "pipe"] });
    let errors = "";
    ffmpeg.stderr.on("data", (d) => { errors += d; });
    ffmpeg.stdin.on("error", () => { /* reported through the exit code */ });
    const closed = once(ffmpeg, "close");
    for (let i = 0; i < frames; i++) {
      if (ffmpeg.exitCode !== null) break;
      if (!ffmpeg.stdin.write(await shoot(i / FPS))) await Promise.race([once(ffmpeg.stdin, "drain"), closed]);
      if ((i + 1) % 60 === 0 || i + 1 === frames) console.log(`frame ${i + 1}/${frames}`);
    }
    ffmpeg.stdin.end();
    const [code] = await closed;
    if (code !== 0) throw new Error("ffmpeg: " + errors);
  });
  console.log(`out/clip.mp4 done in ${Math.round((Date.now() - started) / 1000)} s (${voice ? "with " + path.relative(ROOT, voice) : "silent, no file in audio/"})`);
}

async function preview() {
  const server = await serve();
  console.log(`Open http://127.0.0.1:${server.address().port}/scene.html?play in your browser. Stop with Ctrl+C.`);
}

const [mode, ...rest] = process.argv.slice(2);
const times = rest.map(Number);
if ((mode && mode !== "stills" && mode !== "preview") || times.some((t) => !(t >= 0))) { console.error("Usage: node render.js [stills [seconds ...] | preview]"); process.exit(2); }
(mode === "stills" ? stills(times) : mode === "preview" ? preview() : clip()).catch((e) => { console.error(e.message); process.exit(1); });
