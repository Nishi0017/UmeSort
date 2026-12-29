// Original 12-bar piece for UmeSort. 96 BPM × 4 beats × 12 bars = 30 seconds.
// MIDI pitches, one entry per eighth note. Zero leaves room for the previous note.
const bars = [
  [50, 69, 0, 74, 76, 78, 0, 76, 0],
  [47, 74, 0, 71, 0, 66, 69, 0, 0],
  [43, 67, 0, 71, 74, 0, 71, 69, 0],
  [45, 64, 0, 69, 0, 71, 0, 0, 0],
  [50, 66, 69, 0, 74, 76, 0, 78, 0],
  [47, 81, 0, 78, 76, 74, 0, 71, 0],
  [43, 0, 71, 74, 0, 79, 0, 78, 74],
  [45, 76, 0, 0, 69, 0, 71, 0, 0],
  [47, 74, 0, 78, 0, 81, 78, 76, 0],
  [43, 71, 0, 74, 76, 0, 74, 71, 0],
  [45, 69, 0, 64, 0, 69, 71, 76, 0],
  [50, 78, 0, 76, 0, 74, 0, 0, 0],
];

type Note = [delay: number, pitch: number, duration: number, level: number, endPitch?: number];
const effects = {
  count: [[0, 69, .14, .10]],
  begin: [[0, 81, .38, .085], [0, 88, .27, .035]],
  lift: [[0, 55, .09, .08, 65]],
  ring: [[0, 86, .17, .045], [0, 100, .09, .018]],
  contact: [[0, 81, .11, .055], [0, 95, .06, .026]],
  place: [[0, 59, .09, .08, 47]],
  bruise: [[0, 54, .21, .13, 33], [.045, 47, .16, .085, 36]],
  correct: [[0, 78, .22, .10], [.09, 86, .35, .09]],
  wrong: [[0, 64, .20, .10, 61], [.13, 57, .27, .10, 54]],
  finish: [[0, 74, .28, .09], [.13, 78, .28, .09], [.26, 81, .3, .09],
    [.44, 74, .84, .08], [.44, 86, .73, .065]],
} satisfies Record<string, Note[]>;

const frequency = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);
const key = 'umesort.muted.v1';

export function createAudio(button: HTMLButtonElement, elapsedMs: () => number) {
  let context: AudioContext | undefined;
  let muted = false;
  let playing = false;
  let looping = false;
  let songStart = 0;
  let nextBar = 0;
  const voices = new Set<OscillatorNode>();
  try { muted = localStorage.getItem(key) === '1'; } catch { /* private browsing */ }

  function unlock() {
    if (muted || !window.AudioContext) return;
    try {
      context ??= new AudioContext();
      if (context.state !== 'running') void context.resume().catch(() => {});
    } catch { /* Audio is optional on restricted browsers. */ }
  }

  function note(at: number, pitch: number, duration: number, level: number,
                endPitch = pitch, wave: OscillatorType = 'sine') {
    if (!context || muted) return;
    const voice = context.createOscillator();
    const gain = context.createGain();
    voice.type = wave;
    voice.frequency.setValueAtTime(frequency(pitch), at);
    voice.frequency.exponentialRampToValueAtTime(frequency(endPitch), at + duration);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    voice.connect(gain).connect(context.destination);
    voices.add(voice);
    voice.onended = () => voices.delete(voice);
    voice.start(at);
    voice.stop(at + duration);
  }

  function effect(name: keyof typeof effects) {
    if (!context || muted) return;
    const now = context.currentTime;
    for (const [delay, pitch, length, volume, end] of effects[name]) {
      note(now + delay, pitch, length, volume, end);
    }
  }

  // Schedule a bar ahead on the audio clock so slow WebGL frames don't alter tempo.
  function update() {
    if (!context || !playing || muted) return;
    const now = context.currentTime;
    while ((looping || nextBar < bars.length) && songStart + nextBar * 2.5 < now + .5) {
      const start = songStart + nextBar * 2.5;
      const [root, ...melody] = bars[nextBar++ % bars.length];
      melody.forEach((pitch, i) => {
        const at = start + i * .3125;
        if (at < now - .02) return;
        if (i === 0 || i === 4) note(at, root + (i ? 7 : 0), .92, .055, undefined, 'triangle');
        if (i === 2 || i === 6) note(at, 68, .065, .022, 53);
        if (pitch) {
          note(at, pitch, .85, i % 2 ? .043 : .056, undefined, 'triangle');
          note(at, pitch + 12, .24, .015);
        }
      });
    }
  }

  function silence() {
    for (const voice of voices) voice.stop();
    voices.clear();
  }

  function play(elapsed: number, repeat = false) {
    looping = repeat;
    playing = true;
    songStart = (context?.currentTime ?? 0) - elapsed / 1000;
    nextBar = Math.max(0, Math.floor(elapsed / 2500));
    update();
  }

  function stop() {
    playing = false;
    silence();
  }

  function refresh() {
    button.setAttribute('aria-pressed', String(!muted));
    button.title = muted ? '音をオンにする' : '音をオフにする';
  }
  refresh();
  button.addEventListener('click', () => {
    muted = !muted;
    refresh();
    try { localStorage.setItem(key, muted ? '1' : '0'); } catch { /* session only */ }
    if (muted) silence();
    else {
      unlock();
      effect('ring');
      if (playing) play(elapsedMs(), looping);
    }
  });
  return { unlock, play, stop, effect, update };
}
