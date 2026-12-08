const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const test = require('node:test');
const vm = require('node:vm');

const mediaScript = fs.readFileSync(
  path.join(__dirname, '..', 'js', 'r2-media.js'),
  'utf8'
);
const sharedLayoutScript = fs.readFileSync(path.join(__dirname, '..', 'js', 'shared-layout.js'), 'utf8');
const globalScript = fs.readFileSync(path.join(__dirname, '..', 'js', 'script.js'), 'utf8');
const quranPageScript = fs.readFileSync(path.join(__dirname, '..', 'js', 'quran-page.js'), 'utf8');
const homeHtml = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const endHtml = fs.readFileSync(path.join(__dirname, '..', 'end.html'), 'utf8');
const quranHtml = fs.readFileSync(path.join(__dirname, '..', 'quran.html'), 'utf8');
const verseHtml = fs.readFileSync(path.join(__dirname, '..', 'quran-verses.html'), 'utf8');
const remixHtml = fs.readFileSync(path.join(__dirname, '..', 'Byealtareremix.html'), 'utf8');
const tailwindCss = fs.readFileSync(path.join(__dirname, '..', 'css', 'tailwind.generated.css'), 'utf8');
const sharedLayoutCss = fs.readFileSync(path.join(__dirname, '..', 'css', 'shared-layout.css'), 'utf8');
const sharedLayoutMinCss = fs.readFileSync(path.join(__dirname, '..', 'css', 'shared-layout.min.css'), 'utf8');

test('the initial Qur’an document does not duplicate all directory cards', () => {
  const staticCardCount = (quranHtml.match(/class="surah-card(?:\s|")/g) || []).length;
  assert.equal(staticCardCount, 0);
});

test('the homepage preloads its LCP poster at high priority', () => {
  const preload = homeHtml.match(/<link\b(?=[^>]*\brel="preload")(?=[^>]*\bas="image")(?=[^>]*\bhref="assets\/posters\/featured\.jpg\.svg")[^>]*>/);
  assert.ok(preload, 'the featured video poster should be preloaded');
  assert.match(preload[0], /\bfetchpriority="high"/);
  assert.match(homeHtml, /poster="assets\/posters\/featured\.jpg\.svg"/);
});

test('desktop pages leave browser zoom under user control', () => {
  assert.doesNotMatch(sharedLayoutCss, /zoom\s*:\s*0\.75/);
  assert.doesNotMatch(sharedLayoutMinCss, /zoom:(?:0)?\.75/);
  assert.doesNotMatch(endHtml, /width:\s*133\.333333vw/);
});

test('the Quran reader slash shortcut focuses Surah search instead of opening the global palette', () => {
  assert.match(quranHtml, /<kbd[^>]*>\/<\/kbd>/);
  assert.match(quranPageScript, /e\.key === '\/'[\s\S]*?searchInput\.focus\(\)/);
  assert.match(globalScript, /isQuranReader:\s*\(\)\s*=>\s*Page\.getCurrentPage\(\)\s*===\s*'quran\.html'/);
  assert.match(globalScript, /e\.key === '\/' && !Page\.isQuranReader\(\)/);
  assert.match(
    globalScript,
    /function initGlobalSearchShortcut\(\)[\s\S]*?if \(Page\.isQuranReader\(\)\) return;/,
    'the global slash shortcut must not run on the Quran reader page'
  );
});

test('the Quran controllers are preloaded instead of waiting for the document tail', () => {
  assert.match(quranHtml, /<link rel="preload" href="js\/script\.min\.js" as="script">/);
  assert.match(quranHtml, /<link rel="preload" href="js\/quran-page\.min\.js" as="script">/);
  assert.match(verseHtml, /<link rel="preload" href="js\/data\/master-verses-data\.min\.js" as="script">/);
  assert.match(verseHtml, /<link rel="preload" href="js\/quran-verses-page\.min\.js" as="script">/);
});

test('compiled Tailwind output includes the active media-preview overlay gradient utilities', () => {
  const overlayClasses = ['from-black/85', 'via-slate-950/50', 'to-black/25'];
  const mediaPages = [
    fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'),
    fs.readFileSync(path.join(__dirname, '..', 'videos.html'), 'utf8')
  ].join('\n');

  for (const className of overlayClasses) {
    const escapedClass = className.replace('/', '\\/');
    assert.ok(mediaPages.includes(className), `${className} should be used by a media preview`);
    assert.ok(tailwindCss.includes(`.${escapedClass}{`), `${className} should exist in the compiled stylesheet`);
  }
});

class FakeAnimationElement {
  constructor({ isSection = false, parent = null } = {}) {
    this.isSection = isSection;
    this.parent = parent;
    this.attributes = new Set();
  }

  matches(selector) {
    return selector === 'main > section' && this.isSection;
  }

  closest(selector) {
    if (this.matches(selector)) return this;
    return this.parent ? this.parent.closest(selector) : null;
  }

  setAttribute(name) {
    this.attributes.add(name);
  }

  toggleAttribute(name, force) {
    if (force) this.attributes.add(name);
    else this.attributes.delete(name);
  }

  hasAttribute(name) {
    return this.attributes.has(name);
  }
}

test('shared layout pauses offscreen sections without enumerating every document animation', () => {
  const section = new FakeAnimationElement({ isSection: true });
  const animatedChild = new FakeAnimationElement({ parent: section });
  const observed = [];
  let getAnimationsCalls = 0;
  let getAnimationsAccesses = 0;
  let observerCallback;
  const observerSource = sharedLayoutScript.match(/function pauseOffscreenAnimations\(\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(observerSource, 'shared layout should define the offscreen animation observer');

  class IntersectionObserver {
    constructor(callback) {
      observerCallback = callback;
    }

    observe(element) {
      observed.push(element);
    }
  }

  const fakeDocument = { querySelectorAll: () => [section] };
  Object.defineProperty(fakeDocument, 'getAnimations', {
    get() {
      getAnimationsAccesses += 1;
      return () => {
        getAnimationsCalls += 1;
        return [{ animationName: 'spin', effect: { target: animatedChild } }];
      };
    }
  });

  const pauseOffscreenAnimations = vm.runInNewContext(`(${observerSource})`, {
    Element: FakeAnimationElement,
    window: { IntersectionObserver },
    document: fakeDocument
  });

  pauseOffscreenAnimations();
  assert.ok(section.hasAttribute('data-animations-paused'));
  assert.equal(animatedChild.hasAttribute('data-animation-paused'), false);
  assert.deepEqual(observed, [section]);
  assert.equal(getAnimationsAccesses, 0, 'pausing should not depend on the Web Animations API');
  assert.equal(getAnimationsCalls, 0, 'section-level CSS already covers descendant animations');

  observerCallback([
    { target: section, isIntersecting: true }
  ]);
  assert.equal(section.hasAttribute('data-animations-paused'), false);

  assert.match(sharedLayoutCss, /main > section\[data-animations-paused\][\s\S]*?animation-play-state:\s*paused\s*!important/);
  assert.match(sharedLayoutCss, /\[data-animation-paused\][\s\S]*?animation-play-state:\s*paused\s*!important/);
  assert.match(sharedLayoutMinCss, /main>section\[data-animations-paused\]/);
  assert.match(sharedLayoutMinCss, /\[data-animation-paused\]/);
});

test('the remix player only loops progress rendering during playback', () => {
  const renderFrameSource = remixHtml.match(/function renderFrame\(\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(renderFrameSource, 'the remix player should define its progress renderer');

  const pendingFrames = [];
  const seek = { value: '0', style: { setProperty() {} } };
  const elements = { textContent: '' };
  const context = {
    dragging: false,
    lastSec: -1,
    renderFrameId: null,
    renderLoopActive: false,
    video: { currentTime: 0, duration: 100, paused: true, ended: false },
    seek,
    curTimeEl: elements,
    durTimeEl: elements,
    clamp: value => value,
    fmt: () => '0:00',
    getCurrentChapterIdx: () => 0,
    document: { querySelectorAll: () => [] },
    updateLyrics() {},
    requestAnimationFrame(callback) {
      pendingFrames.push(callback);
      return pendingFrames.length;
    }
  };
  const renderFrame = vm.runInNewContext(`(${renderFrameSource})`, context);

  renderFrame();
  assert.equal(pendingFrames.length, 0, 'a paused video should render once and then stay idle');

  context.renderLoopActive = true;
  context.video.paused = false;
  renderFrame();
  assert.equal(pendingFrames.length, 1, 'active playback should keep the controls in sync per frame');
  assert.match(remixHtml, /video\.addEventListener\('play', startRenderLoop\)/);
  assert.match(remixHtml, /video\.addEventListener\('pause', stopRenderLoop\)/);
});

test('ambient light drift animates transforms instead of repainting gradient positions', () => {
  const keyframes = sharedLayoutCss.match(/@keyframes rgb-ambient-shift\s*\{([\s\S]*?)\n\}/)?.[1] || '';

  assert.match(sharedLayoutCss, /\.rgb-ambient__band\s*\{[\s\S]*?will-change:\s*transform/);
  assert.match(keyframes, /transform:\s*translate3d/);
  assert.doesNotMatch(keyframes, /background-position/);
  assert.match(sharedLayoutMinCss, /@keyframes rgb-ambient-shift/);
});

test('pages load the minified global controller and the worker precaches it', () => {
  const root = path.join(__dirname, '..');
  const pages = fs.readdirSync(root)
    .filter((file) => file.endsWith('.html') && !file.startsWith('_'));
  const controllerPages = [];

  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    if (!/<script\b[^>]*\bsrc="js\/script(?:\.min)?\.js"/.test(html)) continue;

    controllerPages.push(page);
    assert.match(html, /<script\b[^>]*\bsrc="js\/script\.min\.js"/, `${page} should load the minified controller`);
    assert.doesNotMatch(html, /<script\b[^>]*\bsrc="js\/script\.js"/, `${page} should not load the source controller`);
  }

  assert.ok(controllerPages.length >= 9, `expected at least 9 controller pages, found ${controllerPages.length}`);
  assert.ok(fs.existsSync(path.join(root, 'js', 'script.min.js')), 'js/script.min.js should be checked in');

  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(serviceWorker, /'js\/script\.min\.js'/);
  assert.doesNotMatch(serviceWorker, /'js\/script\.js'/);
});

test('the verse archive loads its data and page controller without blocking HTML parsing', () => {
  const dataScript = '<script defer src="js/data/master-verses-data.min.js"></script>';
  const controllerScript = '<script defer src="js/quran-verses-page.min.js"></script>';
  const dataIndex = verseHtml.indexOf(dataScript);
  const controllerIndex = verseHtml.indexOf(controllerScript);

  assert.notEqual(dataIndex, -1);
  assert.notEqual(controllerIndex, -1);
  assert.ok(dataIndex < controllerIndex);
});

test('pages loading the media helper use an invalidated and consistent cache stamp', () => {
  const root = path.join(__dirname, '..');
  const mediaPages = fs.readdirSync(root)
    .filter((file) => file.endsWith('.html'))
    .map((file) => ({
      file,
      html: fs.readFileSync(path.join(root, file), 'utf8')
    }))
    .filter(({ html }) => html.includes('js/r2-media.js'));

  assert.ok(mediaPages.length > 0);
  for (const { file, html } of mediaPages) {
    const buildStamp = html.match(/<meta name="heynuo-build" content="([^"]+)">/);
    const mediaScript = html.match(/<script (?:defer )?src="js\/r2-media\.js\?v=([^"]+)"/);

    assert.ok(buildStamp, `${file} should declare its service worker build stamp`);
    assert.ok(mediaScript, `${file} should version its media helper`);
    assert.equal(mediaScript[1], buildStamp[1], `${file} should use the current build stamp`);
    assert.notEqual(buildStamp[1], '2026-11-30-ui-refresh-2', `${file} should invalidate the stale media helper`);
  }
});

test('the hidden PDF iframe is marked for explicit loading', () => {
  const iframe = verseHtml.match(/<iframe\b[^>]*\bid="pdfIframe"[^>]*>/);
  assert.ok(iframe);
  assert.match(iframe[0], /\bdata-media-on-demand\b/);
  assert.doesNotMatch(iframe[0], /\ssrc=/);
});

function createMediaHarness({
  onDemand = false,
  hidden = false,
  inertAncestor = false,
  bounds = { top: 0, bottom: 0, width: 0, height: 0 }
} = {}) {
  const timers = [];
  const iframe = {
    dataset: {
      mediaSrc: 'assets/pdf/archive.pdf',
      mediaOnDemand: onDemand ? '' : undefined
    },
    hidden,
    loadCount: 0,
    hasAttribute(name) {
      return name === 'data-media-src' || (onDemand && name === 'data-media-on-demand');
    },
    closest() {
      return hidden || inertAncestor ? this : null;
    },
    querySelectorAll() {
      return [];
    },
    getBoundingClientRect() {
      return bounds;
    },
    load() {
      this.loadCount += 1;
    }
  };
  const window = {
    RUQYAH_R2_PUBLIC_URL: 'https://media.example.test',
    innerHeight: 800,
    addEventListener() {},
    removeEventListener() {},
    setTimeout(callback, delay) {
      timers.push({ callback, delay });
      return timers.length;
    }
  };
  const document = {
    readyState: 'complete',
    querySelectorAll(selector) {
      if (selector === 'a[data-media-href]') return [];
      if (selector === 'video, audio, iframe') return [iframe];
      return [];
    }
  };
  let observerCallback;
  let observerInstance;
  const unobserved = [];
  class IntersectionObserver {
    constructor(callback) {
      this.callback = callback;
      observerCallback = callback;
      observerInstance = this;
    }

    observe() {}

    unobserve(media) {
      unobserved.push(media);
    }
  }
  window.IntersectionObserver = IntersectionObserver;

  vm.runInNewContext(mediaScript, { window, document, IntersectionObserver });

  return {
    timers,
    iframe,
    window,
    unobserved,
    notifyIntersection(isIntersecting = true) {
      observerCallback([{ target: iframe, isIntersecting }], observerInstance);
    }
  };
}

test('IntersectionObserver does not load hidden, inert, or zero-size media', () => {
  const hidden = createMediaHarness({
    hidden: true,
    bounds: { top: 0, bottom: 500, width: 800, height: 500 }
  });
  const inert = createMediaHarness({
    inertAncestor: true,
    bounds: { top: 0, bottom: 500, width: 800, height: 500 }
  });
  const zeroSize = createMediaHarness();

  hidden.notifyIntersection();
  inert.notifyIntersection();
  zeroSize.notifyIntersection();

  for (const { iframe } of [hidden, inert, zeroSize]) {
    assert.equal(iframe.loadCount, 0);
    assert.equal(iframe.src, undefined);
  }
});

test('IntersectionObserver loads visible media when it enters the viewport', () => {
  const harness = createMediaHarness({
    bounds: { top: 0, bottom: 500, width: 800, height: 500 }
  });

  harness.notifyIntersection();

  assert.equal(harness.iframe.src, 'https://media.example.test/assets/pdf/archive.pdf');
  assert.equal(harness.iframe.loadCount, 1);
  assert.deepEqual(harness.unobserved, [harness.iframe]);
});

test('hidden zero-size media stays unloaded when the observer fallback runs', () => {
  const { timers, iframe } = createMediaHarness();

  timers.find((timer) => timer.delay === 2500).callback();
  timers.find((timer) => timer.delay === 16).callback();

  assert.equal(iframe.loadCount, 0);
  assert.equal(iframe.src, undefined);
});

test('on-demand media waits for an explicit load request', () => {
  const { timers, iframe, window } = createMediaHarness({
    onDemand: true,
    bounds: { top: 0, bottom: 500, width: 800, height: 500 }
  });

  timers.filter((timer) => timer.delay === 2500).forEach((timer) => timer.callback());
  timers.filter((timer) => timer.delay === 16).forEach((timer) => timer.callback());
  assert.equal(iframe.loadCount, 0);

  window.loadRuqyahMedia(iframe);
  assert.equal(iframe.src, 'https://media.example.test/assets/pdf/archive.pdf');
  assert.equal(iframe.loadCount, 1);
});

test('Tawakkul exposes stable playback, replay, and audio-failure states', () => {
  const tawakkulHtml = fs.readFileSync(path.join(__dirname, '..', 'Tawakkul.html'), 'utf8');

  assert.match(tawakkulHtml, /'Ⅱ Pause'/);
  assert.match(tawakkulHtml, /'↻ Replay'/);
  assert.match(tawakkulHtml, /'▶ Play'/);
  assert.match(tawakkulHtml, /playBtn\.setAttribute\('aria-label', active \? 'Pause reflection' : 'Play reflection'\)/);
  assert.match(tawakkulHtml, /Narration unavailable\. Check your connection and reload\./);
  assert.match(tawakkulHtml, /Playing visuals without narration\. Reload to retry the audio\./);
});

test('Tawakkul keeps one fixed 16:9 stage and one permanent narration track', () => {
  const root = path.join(__dirname, '..');
  const tawakkulHtml = fs.readFileSync(path.join(root, 'Tawakkul.html'), 'utf8');
  const privacyHtml = fs.readFileSync(path.join(root, 'privacy.html'), 'utf8');

  assert.match(tawakkulHtml, /<main id="stage-wrapper" class="ratio-16-9"/);
  assert.match(tawakkulHtml, /<audio[^>]*\bdata-media-src="assets\/audio\/Tawakkul\.mp3"/);
  assert.doesNotMatch(tawakkulHtml, /id="(?:upload-label|audio-upload|drop-banner|ratio-btn)"/);
  assert.doesNotMatch(tawakkulHtml, /1:1 Square|9:16 Vertical|16:9 Wide|ratio-9-16/);
  assert.doesNotMatch(tawakkulHtml, /indexedDB|createObjectURL|dragover|dragleave/);
  assert.doesNotMatch(privacyHtml, /TawakkulVideoAudioDB/);
});

test('Tawakkul never routes cross-origin R2 narration through Web Audio', () => {
  const root = path.join(__dirname, '..');
  const tawakkulHtml = fs.readFileSync(path.join(root, 'Tawakkul.html'), 'utf8');

  // A MediaElementAudioSourceNode silences cross-origin media that lacks CORS
  // headers. The R2 bucket sends no Access-Control-Allow-Origin, so playback
  // must stay on the element itself unless the file is same-origin.
  assert.match(tawakkulHtml, /new URL\(audio\.currentSrc \|\| audio\.src, window\.location\.href\)/);
  assert.match(tawakkulHtml, /mediaUrl\.origin === window\.location\.origin/);
  assert.match(tawakkulHtml, /mediaUrl\.protocol/);
});

test('Tawakkul includes visible keyboard focus and compact mobile stage sizing', () => {
  const tawakkulHtml = fs.readFileSync(path.join(__dirname, '..', 'Tawakkul.html'), 'utf8');

  assert.match(tawakkulHtml, /:focus-visible/);
  assert.match(tawakkulHtml, /@media \(max-width: 768px\)/);
  assert.match(tawakkulHtml, /#stage-wrapper\.ratio-16-9/);
  assert.match(tawakkulHtml, /#subtitle-bar/);
  assert.match(tawakkulHtml, /captions-hidden/);
});

test('Tawakkul keeps playback motion out of layout and pauses hidden scene animation', () => {
  const root = path.join(__dirname, '..');
  const tawakkulHtml = fs.readFileSync(path.join(root, 'Tawakkul.html'), 'utf8');
  const upgradeJs = fs.readFileSync(path.join(root, 'js', 'tawakkul-upgrade.js'), 'utf8');
  const progressFill = tawakkulHtml.match(/\.scene-progress-segment::after\s*\{(?<rules>[^}]+)\}/);
  const drawDust = upgradeJs.match(/function drawDust\(e, n\)\s*\{[\s\S]*?\n  \}/)?.[0];

  assert.ok(progressFill, 'scene progress fill should have a dedicated rule');
  assert.match(progressFill.groups.rules, /transform:\s*scaleX\(/);
  assert.doesNotMatch(progressFill.groups.rules, /transition:\s*width/);
  assert.match(tawakkulHtml, /\.scene:not\(\.active\)\s*\*\s*\{\s*animation-play-state:\s*paused/);
  assert.doesNotMatch(tawakkulHtml, /\.scene\s*\{[^}]*will-change:\s*transform,\s*opacity,\s*filter/s);
  assert.match(tawakkulHtml, /\.scene\.active\s+\.camera-rig\s*\{\s*will-change:\s*transform/);
  assert.match(upgradeJs, /ResizeObserver/);
  assert.ok(drawDust, 'ambient dust drawing function should exist');
  assert.doesNotMatch(drawDust, /stage\.client(?:Width|Height)/,
    'dust drawing should not force a layout read on every frame');
});

test('Tawakkul keeps touch controls large and safe-area aware on phones', () => {
  const tawakkulHtml = fs.readFileSync(path.join(__dirname, '..', 'Tawakkul.html'), 'utf8');
  const coarsePointerRules = [...tawakkulHtml.matchAll(/@media\s*\(pointer:\s*coarse\)\s*\{([\s\S]*?)\n\s*\}/g)]
    .map((match) => match[1]);

  assert.ok(coarsePointerRules.some((rules) =>
    /#controls\s+\.btn[\s\S]*?min-height:\s*44px/.test(rules)
  ), 'touch playback buttons should retain 44px targets after responsive overrides');
  assert.match(tawakkulHtml, /#controls\s*\{\s*top:\s*auto;\s*bottom:\s*calc\(8px\s*\+\s*env\(safe-area-inset-bottom/);
  assert.match(tawakkulHtml, /@media\s*\(max-height:\s*500px\)\s*and\s*\(max-width:\s*900px\)/);
});

test('Tawakkul loads the public R2 MP3 and keeps a bundled local fallback', () => {
  const tawakkulHtml = fs.readFileSync(path.join(__dirname, '..', 'Tawakkul.html'), 'utf8');
  const tawakkulMp3 = fs.readFileSync(path.join(__dirname, '..', 'assets', 'audio', 'Tawakkul.mp3'));

  assert.match(tawakkulHtml, /<audio[^>]*\bdata-media-src="assets\/audio\/Tawakkul\.mp3"/);
  assert.match(tawakkulHtml, /<audio[^>]*\bdata-media-eager\b/);
  assert.match(tawakkulHtml, /audio\.src = 'assets\/audio\/Tawakkul\.mp3'/);
  assert.ok(tawakkulMp3.length > 100000, 'bundled MP3 should contain real audio data');
  assert.ok(tawakkulMp3.subarray(0, 3).toString('ascii').startsWith('ID3') ||
    tawakkulMp3.subarray(0, 3).equals(Buffer.from([0xff, 0xfb, 0x90])));
});

test('the second R2 account can preview local media without credentials or switching the site', () => {
  const root = path.join(__dirname, '..');
  const configBefore = fs.readFileSync(path.join(root, 'js', 'r2-config.js'), 'utf8');
  const result = spawnSync(process.execPath, [
    path.join(root, 'tools', 'r2-upload.mjs'),
    '--account=2',
    '--dry-run'
  ], { cwd: root, encoding: 'utf8' });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /R2 upload preview:/);
  assert.doesNotMatch(result.stdout, /Updated js\/r2-config\.js/);
  assert.equal(fs.readFileSync(path.join(root, 'js', 'r2-config.js'), 'utf8'), configBefore);
});

test('Tawakkul subtitle cues cover the full bundled 50-second audio timeline', () => {
  const tawakkulHtml = fs.readFileSync(path.join(__dirname, '..', 'Tawakkul.html'), 'utf8');
  const subtitleBlock = tawakkulHtml.match(/const subtitles = \[(?<body>[\s\S]*?)\];/);

  assert.ok(subtitleBlock, 'subtitle timeline should exist');
  const cueCount = [...subtitleBlock.groups.body.matchAll(/\{\s*(?:start:)/g)].length;

  assert.equal(cueCount, 15);
  assert.match(subtitleBlock.groups.body, /start:\s*0\.00/);
  assert.match(subtitleBlock.groups.body, /end:\s*BASE_DURATION/);
});

test('Tawakkul exposes Hindi, Urdu, and English spoken-caption text', () => {
  const tawakkulHtml = fs.readFileSync(path.join(__dirname, '..', 'Tawakkul.html'), 'utf8');

  assert.match(tawakkulHtml, /id="sub-hindi"/);
  assert.match(tawakkulHtml, /hindi:\s*"/);
  assert.match(tawakkulHtml, /lang="hi-Latn"/);
  const hindiCues = [...tawakkulHtml.matchAll(/hindi:\s*"([^"]+)"/g)].map((match) => match[1]);
  assert.equal(hindiCues.length, 15);
  assert.ok(hindiCues.every((cue) => !/[\u0900-\u097F]/.test(cue)),
    'Hindi captions should use Latin transliteration, not Devanagari');
  assert.match(tawakkulHtml, /hindi:\s*"Sirf Allah hi par bharosa rakhein"/);
});

test('heavy media elements do not request a missing local file before the R2 helper runs', () => {
  const root = path.join(__dirname, '..');
  const heavyMediaTags = /<(?:source|video|audio|iframe)\b[^>]*\bdata-media-src="assets\/(?:videos|allah-background-videos|audio|pdf)\/[^"]+"[^>]*>/g;

  for (const file of fs.readdirSync(root).filter((name) => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [tag] of html.matchAll(heavyMediaTags)) {
      assert.doesNotMatch(tag, /(?<![\w-])src=/, `${file} should let js/r2-media.js resolve its heavy media`);
    }
  }
});

test('the service worker precaches every production HTML page', () => {
  const root = path.join(__dirname, '..');
  const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const nonProductionPages = new Set([
    'animated-heart-emoji.html',
    'Byealtareremix.html',
    'rainbow.html',
    'rgb-strip.html',
    'disco-lights.html'
  ]);

  for (const page of fs.readdirSync(root).filter((name) =>
    name.endsWith('.html') && !name.startsWith('_') && !nonProductionPages.has(name)
  )) {
    assert.match(serviceWorker, new RegExp(`'${page.replace('.', '\\.')}'`), `${page} should be available offline`);
  }
});

test('every local video poster exists in the repository', () => {
  const root = path.join(__dirname, '..');
  const missing = [];
  let checked = 0;

  for (const file of fs.readdirSync(root).filter((name) => name.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    for (const [, poster] of html.matchAll(/<video\b[^>]*\bposter="([^"]+)"/g)) {
      if (/^(?:https?:|data:)/i.test(poster)) continue;
      checked += 1;
      if (!fs.existsSync(path.join(root, poster))) missing.push(`${file} -> ${poster}`);
    }
  }

  assert.ok(checked > 0, 'expected at least one local video poster');
  assert.deepEqual(missing, [], `video posters must be committed (assets/videos is ignored):\n${missing.join('\n')}`);
});
