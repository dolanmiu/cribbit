/** Something that's just been built or taken away, as it sounds. */
export type BuildSound =
  | { readonly kind: "land" }
  | { readonly kind: "path" }
  /** A block, whose note goes by how high up it is. */
  | { readonly kind: "block"; readonly storey: number }
  | { readonly kind: "gone" };

/** A scale with no wrong notes, so a stroke across a street is a little tune. */
const scale = [0, 2, 4, 7, 9, 12] as const;

const lowest = 330;

const noteOf = (storey: number): number => {
  return lowest * 2 ** ((scale[Math.min(storey, scale.length - 1)] + Math.random() * 0.3) / 12);
};

/** How loud everything is, next to whatever else is playing. */
const loudness = 0.16;

/** A round pop, which slides from one pitch to another as it dies away. */
const pop = (audio: AudioContext, at: number, from: number, to: number, volume: number): void => {
  const tone = audio.createOscillator();
  const level = audio.createGain();

  tone.type = "sine";
  tone.frequency.setValueAtTime(from, at);
  tone.frequency.exponentialRampToValueAtTime(to, at + 0.07);
  level.gain.setValueAtTime(0.0001, at);
  level.gain.exponentialRampToValueAtTime(volume, at + 0.008);
  level.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
  tone.connect(level).connect(audio.destination);
  tone.start(at);
  tone.stop(at + 0.22);
};

/** A splash: a puff of hiss, falling from bright to dull. */
const splash = (audio: AudioContext, at: number, volume: number): void => {
  const seconds = 0.32;
  const length = Math.floor(audio.sampleRate * seconds);
  const hiss = audio.createBuffer(1, length, audio.sampleRate);
  const samples = hiss.getChannelData(0);

  for (let sample = 0; sample < length; sample += 1) {
    samples[sample] = (Math.random() * 2 - 1) * (1 - sample / length) ** 2;
  }

  const source = audio.createBufferSource();
  const dull = audio.createBiquadFilter();
  const level = audio.createGain();

  source.buffer = hiss;
  dull.type = "lowpass";
  dull.frequency.setValueAtTime(2600, at);
  dull.frequency.exponentialRampToValueAtTime(420, at + seconds);
  level.gain.value = volume;
  source.connect(dull).connect(level).connect(audio.destination);
  source.start(at);
};

const plays: Readonly<
  Record<BuildSound["kind"], (audio: AudioContext, at: number, sound: BuildSound) => void>
> = {
  land: (audio, at) => {
    splash(audio, at, loudness * 0.9);
    pop(audio, at + 0.03, 150, 210, loudness);
  },
  path: (audio, at) => pop(audio, at, 620, 540, loudness * 0.6),
  block: (audio, at, sound) => {
    const note = noteOf(sound.kind === "block" ? sound.storey : 0);

    pop(audio, at, note * 0.7, note, loudness);
  },
  gone: (audio, at) => pop(audio, at, 300, 130, loudness * 0.9),
};

/** How far apart sounds made in one go are, in seconds. */
const apart = 0.045;

/**
 * Plays what's just been built. The browser's audio starts up with the first
 * sound, which only ever follows a click, as browsers insist; one without any
 * stays quiet.
 */
export const createBuildSounds = (): ((sounds: readonly BuildSound[]) => void) => {
  let audio: AudioContext | null = null;

  return (sounds) => {
    if (sounds.length === 0 || typeof AudioContext === "undefined") {
      return;
    }

    audio ??= new AudioContext();
    void audio.resume();

    const start = audio.currentTime;

    for (const [index, sound] of sounds.entries()) {
      plays[sound.kind](audio, start + index * apart, sound);
    }
  };
};
