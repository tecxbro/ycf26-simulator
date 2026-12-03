export type GameSound = 'step' | 'action' | 'open' | 'close' | 'travel' | 'arrival';

const chords = [
  [48, 60, 64, 67, 71],
  [45, 60, 64, 67, 69],
  [41, 57, 60, 64, 65],
  [43, 59, 62, 64, 67],
];
const melody = [1, 3, 2, 4, 2, 3, 4, 2];
const eighth = 60 / 88 / 2;

export function createGameAudio(initiallyMuted: boolean) {
  let muted = initiallyMuted;
  let context: AudioContext | null = null;
  let music: GainNode;
  let effects: GainNode;
  let footstep: AudioBuffer;
  let loop: number | undefined;
  let beat = 0;
  let nextBeat = 0;
  let opening: Promise<void> | null = null;
  const lastEffect = new Map<GameSound, number>();

  function tone(bus: GainNode, note: number, time: number, duration: number, volume: number, type: OscillatorType, attack = .02) {
    const audio = bus.context as AudioContext;
    const voice = audio.createOscillator();
    const envelope = audio.createGain();
    voice.type = type;
    voice.frequency.value = 440 * 2 ** ((note - 69) / 12);
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.exponentialRampToValueAtTime(volume, time + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    voice.connect(envelope);
    envelope.connect(bus);
    voice.start(time);
    voice.stop(time + duration + .03);
  }

  function queueMusic() {
    if (!context || context.state !== 'running') return;
    const now = context.currentTime;
    nextBeat = Math.max(nextBeat, now + .02);
    while (nextBeat < now + .2) {
      const chord = chords[Math.floor(beat / 8) % chords.length];
      const phase = beat % 8;
      if (phase === 0) {
        chord.slice(1).forEach(note => tone(music, note, nextBeat, eighth * 8, .018, 'sine', .38));
      }
      if (phase % 4 === 0) tone(music, chord[0], nextBeat, eighth * 3, .075, 'triangle', .11);
      if (phase !== 3 && phase !== 7) tone(music, chord[melody[phase]] + 12, nextBeat, eighth * 1.6, .021, 'sine');
      nextBeat += eighth;
      beat++;
    }
  }

  function sleep() {
    if (loop !== undefined) window.clearInterval(loop);
    loop = undefined;
    if (context?.state === 'running') void context.suspend().catch(() => {});
  }

  function unlock() {
    if (muted || document.hidden || typeof AudioContext === 'undefined') return;
    try {
      if (!context) {
        context = new AudioContext();
        music = context.createGain();
        effects = context.createGain();
        music.gain.value = .28;
        effects.gain.value = .48;
        music.connect(context.destination);
        effects.connect(context.destination);
        footstep = context.createBuffer(1, Math.floor(context.sampleRate * .13), context.sampleRate);
        const samples = footstep.getChannelData(0);
        for (let index = 0; index < samples.length; index++) {
          samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length) ** 2;
        }
      }
      const audio = context;
      if (!opening && loop === undefined) {
        opening = audio.resume().then(() => {
          if (context !== audio || muted || document.hidden) return;
          nextBeat = audio.currentTime + .06;
          queueMusic();
          loop = window.setInterval(queueMusic, 85);
        }).catch(() => {}).finally(() => { opening = null; });
      }
    } catch {
      // Keep input available in browsers that disable audio.
    }
  }

  function play(sound: GameSound) {
    if (!context || muted || document.hidden || context.state !== 'running') return;
    const time = context.currentTime;
    if (time - (lastEffect.get(sound) ?? -Infinity) < .055) return;
    lastEffect.set(sound, time);
    switch (sound) {
      case 'step': {
        const hit = context.createBufferSource();
        const filter = context.createBiquadFilter();
        const level = context.createGain();
        hit.buffer = footstep;
        hit.playbackRate.value = .9 + Math.random() * .2;
        filter.type = 'bandpass';
        filter.frequency.value = 460;
        filter.Q.value = .65;
        level.gain.value = .19;
        hit.connect(filter);
        filter.connect(level);
        level.connect(effects);
        hit.start();
        break;
      }
      case 'action': tone(effects, 74, time, .095, .045, 'triangle', .008); break;
      case 'open':
      case 'arrival':
        tone(effects, 67, time, .22, .055, 'sine');
        tone(effects, 76, time + .055, .28, .035, 'sine');
        break;
      case 'close': tone(effects, 64, time, .14, .035, 'sine', .008); break;
      case 'travel':
        tone(effects, 53, time, .29, .075, 'triangle', .04);
        tone(effects, 69, time + .08, .32, .055, 'sine');
        break;
    }
  }

  return {
    unlock,
    play,
    setMuted(value: boolean) {
      muted = value;
      if (muted) sleep();
      else unlock();
    },
    visibilityChanged() {
      if (document.hidden) sleep();
      else if (context) unlock();
    },
    dispose() {
      sleep();
      const audio = context;
      context = null;
      if (audio) void audio.close().catch(() => {});
    },
  };
}
