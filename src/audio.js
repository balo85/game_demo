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

const SEMITONES = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
// Drum hits: noise length in seconds, filter type and frequency, loudness.
const DRUMS = { k: [0.09, 'lowpass', 180, 4], s: [0.1, 'highpass', 1200, 1], h: [0.03, 'highpass', 6000, 0.7] };
const LOOKAHEAD = 0.3;
const TICK_MS = 80;

// "A4:2" is an A lasting two steps, "-:1" a rest, "k", "s" and "h" are drums.
export function parseNotes(text) {
  return text.split(' ').map((token) => {
    const [name, length] = token.split(':');
    const steps = Number(length);
    if (!(steps > 0)) throw new Error(`Invalid note: ${token}`);
    if (name === '-') return { steps };
    if (name in DRUMS) return { steps, drum: name };
    const pitch = SEMITONES[name.slice(0, -1)];
    if (pitch === undefined) throw new Error(`Invalid note: ${token}`);
    return { steps, frequency: 440 * 2 ** ((pitch - 9) / 12 + Number(name.at(-1)) - 4) };
  });
}

export class Audio {
  constructor(tracks) {
    this.tracks = tracks;
    this.enabled = true;
    this.musicEnabled = true;
    this.context = null;
    this.trackId = null;
    this.music = null;
  }

  // Browsers only allow sound after a user gesture.
  unlock() {
    if (!this.context) {
      this.context = new AudioContext();
      setInterval(() => this.schedule(), TICK_MS);
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  setHidden(hidden) {
    if (hidden) this.context?.suspend();
    else this.context?.resume();
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = enabled;
    if (!enabled) this.stopMusic();
  }

  playMusic(id) {
    if (id === this.trackId) return;
    this.trackId = id;
    this.stopMusic();
  }

  stopMusic() {
    if (!this.music) return;
    const { output } = this.music;
    const now = this.context.currentTime;
    output.gain.setValueAtTime(1, now);
    output.gain.linearRampToValueAtTime(0, now + 0.15);
    setTimeout(() => output.disconnect(), 400);
    this.music = null;
  }

  // Queues the notes of the next moments on the audio clock, looping each channel.
  schedule() {
    if (!this.musicEnabled || !this.trackId || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    if (!this.music) {
      const { stepsPerMinute, channels } = this.tracks[this.trackId];
      const output = this.context.createGain();
      output.connect(this.context.destination);
      this.music = {
        output,
        step: 60 / stepsPerMinute,
        channels: channels.map((c) => ({ ...c, notes: parseNotes(c.notes), index: 0, time: now + 0.1 })),
      };
    }
    for (const channel of this.music.channels) {
      while (channel.time < now + LOOKAHEAD) {
        const note = channel.notes[channel.index];
        const length = note.steps * this.music.step;
        if (note.drum) this.drum(note.drum, channel.time, channel.volume, this.music.output);
        else if (note.frequency) this.tone(note.frequency, channel.time, length * 0.92, channel.wave, channel.volume, this.music.output);
        channel.time += length;
        channel.index = (channel.index + 1) % channel.notes.length;
      }
    }
  }

  tone(frequency, at, duration, waveform, volume, output) {
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = waveform;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.01);
    gain.gain.linearRampToValueAtTime(volume * 0.6, at + duration * 0.6);
    gain.gain.linearRampToValueAtTime(0, at + duration);
    oscillator.connect(gain).connect(output);
    oscillator.start(at);
    oscillator.stop(at + duration);
  }

  drum(name, at, volume, output) {
    const [duration, type, cutoff, loudness] = DRUMS[name];
    if (!this.noise) {
      this.noise = this.context.createBuffer(1, this.context.sampleRate / 4, this.context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noise;
    filter.type = type;
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(volume * loudness, at);
    gain.gain.exponentialRampToValueAtTime(0.0005, at + duration);
    source.connect(filter).connect(gain).connect(output);
    source.start(at);
    source.stop(at + duration);
  }

  play(name) {
    if (!this.enabled || this.context?.state !== 'running') return;
    for (const [frequency, start, duration, waveform = 'square'] of EFFECTS[name]) {
      this.tone(frequency, this.context.currentTime + start, duration, waveform, 0.06, this.context.destination);
    }
  }
}
