const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const readPage = (name) => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

test('Home and the Qur’an reader each keep their own docked player', () => {
  const home = readPage('index.html');
  const reader = readPage('quran.html');

  assert.match(home, /id="audio-player-bar"/, 'Home should keep its featured-ayah dock');
  assert.match(reader, /id="dockedQuranPlayer"/, 'the reader should keep its native player dock');
  assert.doesNotMatch(reader, /id="audio-player-bar"/, 'the reader must not mount a second player');
});

test('About does not load the docked player or its dedicated audio data', () => {
  const about = readPage('about.html');

  assert.equal(about.includes('id="audio-player-bar"'), false, 'About should not show the Home player dock');
  assert.equal(about.includes('id="restore-audio-player-btn"'), false, 'About should not expose a dock restore control');
  assert.equal(about.includes('js/about-audio-player.js'), false, 'About should not load its standalone player engine');
  assert.equal(about.includes('js/audio-reciter-data.js'), false, 'About should not load reciter data for the removed dock');
  assert.equal(about.includes('window.AboutAudioPlayer'), false, 'About should not retain player keyboard wiring');
  assert.equal(about.includes('Audio &amp; Quran Player'), false, 'About should not advertise player-only keyboard shortcuts');
});
