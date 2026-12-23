// Square-wave effects: [frequency, start, duration, waveform] per note, in seconds.
const EFFECTS = {
  move: [[520, 0, 0.03]],
  confirm: [[660, 0, 0.05], [880, 0.05, 0.06]],
  cancel: [[330, 0, 0.06]],
  error: [[160, 0, 0.12]],
  roll: [[300, 0, 0.03], [360, 0.09, 0.03], [280, 0.18, 0.03], [400, 0.27, 0.03], [340, 0.36, 0.03]],
  hit: [[180, 0, 0.06, 'sawtooth'], [110, 0.06, 0.1, 'sawtooth']],
  crit: [[880, 0, 0.05], [220, 0.05, 0.08, 'sawtooth'], [110, 0.13, 0.2, 'sawtooth']],
  miss: [[420, 0, 0.05], [300, 0.05, 0.08]],
  guard: [[260, 0, 0.05], [390, 0.05, 0.1]],
  heal: [[523, 0, 0.07], [659, 0.07, 0.07], [784, 0.14, 0.12]],
  tame: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1046, 0.3, 0.25]],
  victory: [[659, 0, 0.09], [659, 0.1, 0.09], [784, 0.2, 0.2]],
  level: [[523, 0, 0.08], [659, 0.08, 0.08], [784, 0.16, 0.08], [1046, 0.24, 0.08], [1318, 0.32, 0.25]],
  fall: [[330, 0, 0.15], [262, 0.15, 0.15], [196, 0.3, 0.35]],
  encounter: [[220, 0, 0.07], [440, 0.08, 0.07], [220, 0.16, 0.07], [440, 0.24, 0.07], [660, 0.32, 0.15]],
};

export class Audio {
  constructor() {
    this.enabled = true;
    this.context = null;
  }

  // Browsers only allow sound after a user gesture.
  unlock() {
    this.context ??= new AudioContext();
    if (this.context.state === 'suspended') this.context.resume();
  }

  play(name) {
    if (!this.enabled || this.context?.state !== 'running') return;
    for (const [frequency, start, duration, waveform = 'square'] of EFFECTS[name]) {
      const at = this.context.currentTime + start;
      const oscillator = this.context.createOscillator();
      const gain = this.context.createGain();
      oscillator.type = waveform;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.05, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
      oscillator.connect(gain).connect(this.context.destination);
      oscillator.start(at);
      oscillator.stop(at + duration);
    }
  }
}
