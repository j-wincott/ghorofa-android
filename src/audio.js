// Sound effects and the little looping groove, generated with oscillators like
// the web game. react-native-audio-api follows the Web Audio API, so this is
// the web game's audio code with only the context creation changed.
import { AudioContext } from 'react-native-audio-api';

export function createAudio(settings, isPlaying, isEndless) {
  let ac = null, sfxGain = null, musicGain = null, nextNote = 0, mStep = 0, timer = 0;

  function note(time, freq, dur, type, vol, dest, slide) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, freq + slide), time + dur);
    g.gain.setValueAtTime(vol, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g);
    g.connect(dest);
    o.start(time);
    o.stop(time + dur + 0.02);
  }
  function beep(freq, dur, type = 'square', vol = 0.08, slide = 0, delay = 0) {
    if (!ac || settings.muted || settings.sfx <= 0) return;
    try { note(ac.currentTime + delay, freq, dur, type, vol, sfxGain, slide); } catch (e) { /* audio device busy */ }
  }
  function applyVolumes() {
    if (!ac) return;
    sfxGain.gain.value = settings.muted ? 0 : settings.sfx;
    musicGain.gain.value = settings.muted ? 0 : settings.music * 0.55;
  }
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try {
      ac = new AudioContext();
      sfxGain = ac.createGain();
      musicGain = ac.createGain();
      sfxGain.connect(ac.destination);
      musicGain.connect(ac.destination);
      applyVolumes();
      timer = setInterval(musicTick, 90);
    } catch (e) { ac = null; }
  }
  // a small looping groove: bass on the beat, a pentatonic line on top
  const MELODY = [0, null, 4, 7, null, 4, 2, null, 7, null, 9, 7, null, 4, null, 2];
  const ROOTS = [0, -3, 5, 7];
  function musicTick() {
    if (!ac || !isPlaying() || settings.muted || settings.music <= 0) { nextNote = 0; return; }
    if (nextNote < ac.currentTime) nextNote = ac.currentTime + 0.05;
    const stepDur = isEndless() ? 0.17 : 0.2;
    try {
      while (nextNote < ac.currentTime + 0.25) {
        const s = mStep % 16, bar = ((mStep / 16) | 0) % 4, root = ROOTS[bar];
        if (s % 4 === 0) note(nextNote, 110 * Math.pow(2, root / 12), 0.3, 'triangle', 0.5, musicGain);
        if (s % 8 === 6) note(nextNote, 110 * Math.pow(2, (root + 7) / 12), 0.2, 'triangle', 0.35, musicGain);
        const m = MELODY[(s + (bar === 3 ? 8 : 0)) % 16];
        if (m !== null) note(nextNote, 440 * Math.pow(2, (root + m) / 12), 0.22, 'sine', 0.22, musicGain);
        if (s % 2 === 1) note(nextNote, 6000, 0.03, 'square', 0.03, musicGain);
        mStep++;
        nextNote += stepDur;
      }
    } catch (e) { nextNote = 0; }
  }
  const sfx = {
    lock: () => beep(140, 0.07, 'triangle', 0.12),
    floor: (c) => { beep(330 + c * 110, 0.12, 'square', 0.08); beep(495 + c * 110, 0.18, 'square', 0.07, 0, 0.08); },
    rumble: () => beep(70, 0.3, 'sawtooth', 0.1, -30),
    whistle: () => { beep(1900, 0.12, 'sine', 0.1, 300); beep(1900, 0.2, 'sine', 0.1, 300, 0.16); },
    hoot: () => { beep(420, 0.16, 'sawtooth', 0.09); beep(420, 0.3, 'sawtooth', 0.09, 0, 0.2); },
    demolish: () => beep(110, 0.35, 'sawtooth', 0.12, -70),
    coin: () => { beep(880, 0.07, 'square', 0.07); beep(1320, 0.12, 'square', 0.07, 0, 0.07); },
    over: () => beep(220, 0.8, 'sawtooth', 0.1, -170),
    zap: () => { beep(90, 0.5, 'sawtooth', 0.09, -50); beep(1200, 0.05, 'square', 0.05, 0, 0.1); },
    thunder: () => { beep(60, 0.9, 'sawtooth', 0.14, -25); beep(45, 0.7, 'triangle', 0.14, 0, 0.15); },
    squawk: () => { beep(700, 0.12, 'sawtooth', 0.08, -300); beep(620, 0.16, 'sawtooth', 0.08, -280, 0.15); },
    spin: () => { beep(300, 0.3, 'sine', 0.09, 500); beep(800, 0.3, 'sine', 0.09, -500, 0.3); },
    crack: () => { beep(160, 0.08, 'square', 0.1, -80); beep(120, 0.08, 'square', 0.1, -60, 0.12); beep(80, 0.3, 'sawtooth', 0.1, -40, 0.25); },
    // several floors at once: a rising chord, one note per floor; four is a fanfare
    clear: (n) => {
      const notes = [523, 659, 784, 1047, 1319];
      for (let i = 0; i < n; i++) beep(notes[i], 0.22 + i * 0.04, 'square', 0.07, 0, i * 0.07);
      if (n >= 4) [1047, 1319, 1568, 2093].forEach((f, i) => beep(f, 0.18, 'triangle', 0.08, 0, 0.35 + i * 0.09));
    },
    win: () => { [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.16, 'square', 0.08, 0, i * 0.1)); },
  };

  return {
    init,
    applyVolumes,
    play(name, arg) { const f = sfx[name]; if (f) f(arg); },
    // when the app goes to the background, stop the speaker entirely
    suspend() { if (ac && ac.state === 'running') ac.suspend(); },
    dispose() { clearInterval(timer); if (ac) ac.close(); ac = null; },
  };
}
