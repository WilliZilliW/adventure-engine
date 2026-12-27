import type { Settings } from '../core/settings';

export interface SoundFile {
  /** The same sound in different formats. The first one the browser can play is used. */
  urls: string[];
  bus?: 'ambience' | 'effects';
  gain?: number;
}

export interface PlayOptions {
  gain?: number;
  /** -1 is left, 1 is right. */
  pan?: number;
  rate?: number;
  /** Seconds from now. */
  delay?: number;
}

interface Loop {
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** Loads and plays sounds. The game works without any of them. */
export class SoundDesk {
  private context?: AudioContext;
  private buses?: { master: GainNode; ambience: GainNode; effects: GainNode; soften: BiquadFilterNode };
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly loops = new Map<string, Loop>();
  private wantedLoops: Record<string, number> = {};

  constructor(
    private readonly files: Record<string, SoundFile>,
    private settings: Settings,
  ) {}

  /** Browsers allow sound only after a click or a key, so call this from one. */
  async unlock(): Promise<void> {
    if (!this.context) {
      const context = new AudioContext();
      const limiter = new DynamicsCompressorNode(context, { threshold: -8, ratio: 12, attack: 0.002 });
      const soften = new BiquadFilterNode(context, { type: 'lowpass', frequency: 20_000 });
      const master = new GainNode(context);
      const ambience = new GainNode(context);
      const effects = new GainNode(context);
      ambience.connect(master);
      effects.connect(soften).connect(master);
      master.connect(limiter).connect(context.destination);
      this.context = context;
      this.buses = { master, ambience, effects, soften };
      this.apply(this.settings);
    }
    await this.context.resume();
  }

  async load(progress?: (done: number, all: number) => void): Promise<void> {
    const names = Object.keys(this.files);
    let done = 0;
    await Promise.all(
      names.map(async (name) => {
        await this.loadOne(name).catch((error) => console.warn(`Sound not loaded: ${name}`, error));
        progress?.(++done, names.length);
      }),
    );
    this.setLoops(this.wantedLoops);
  }

  apply(settings: Settings): void {
    this.settings = settings;
    if (!this.buses || !this.context) return;
    const now = this.context.currentTime;
    this.buses.master.gain.setTargetAtTime(settings.volume, now, 0.05);
    this.buses.ambience.gain.setTargetAtTime(settings.ambience, now, 0.05);
    this.buses.effects.gain.setTargetAtTime(settings.effects * (settings.soft ? 0.7 : 1), now, 0.05);
    this.buses.soften.frequency.setTargetAtTime(settings.soft ? 2600 : 20_000, now, 0.05);
  }

  /** Length in seconds, 0 if the sound is not there. */
  play(name: string, options: PlayOptions = {}): number {
    const buffer = this.buffers.get(name);
    if (!buffer || !this.context || !this.buses) return 0;
    const { gain = 1, pan = 0, rate = 1, delay = 0 } = options;
    const file = this.files[name];
    const source = new AudioBufferSourceNode(this.context, { buffer, playbackRate: rate });
    source
      .connect(new GainNode(this.context, { gain: gain * (file?.gain ?? 1) }))
      .connect(new StereoPannerNode(this.context, { pan }))
      .connect(this.buses[file?.bus ?? 'effects']);
    source.start(this.context.currentTime + delay);
    return delay + buffer.duration / rate;
  }

  /** Makes all background sounds quieter for a while. 0 is silence, 1 is normal. */
  hush(level: number, seconds: number): void {
    if (!this.context || !this.buses) return;
    const { ambience } = this.buses;
    ambience.gain.setTargetAtTime(this.settings.ambience * level, this.context.currentTime, seconds / 3);
  }

  /** Says which loops should be heard and how loud. All others fade out. */
  setLoops(wanted: Record<string, number>, seconds = 1.2): void {
    this.wantedLoops = wanted;
    if (!this.context || !this.buses) return;
    const now = this.context.currentTime;
    for (const [name, loop] of this.loops) {
      if (wanted[name]) continue;
      loop.gain.gain.cancelScheduledValues(now);
      loop.gain.gain.setTargetAtTime(0, now, seconds / 3);
      loop.source.stop(now + seconds * 2);
      this.loops.delete(name);
    }
    for (const [name, level] of Object.entries(wanted)) {
      const buffer = this.buffers.get(name);
      if (!buffer || level <= 0) continue;
      let loop = this.loops.get(name);
      if (!loop) {
        const source = new AudioBufferSourceNode(this.context, { buffer, loop: true });
        const gain = new GainNode(this.context, { gain: 0 });
        source.connect(gain).connect(this.buses[this.files[name]?.bus ?? 'ambience']);
        source.start(now, Math.random() * buffer.duration);
        loop = { source, gain };
        this.loops.set(name, loop);
      }
      loop.gain.gain.cancelScheduledValues(now);
      loop.gain.gain.setTargetAtTime(level * (this.files[name]?.gain ?? 1), now, seconds / 3);
    }
  }

  private async loadOne(name: string): Promise<void> {
    let failure: unknown;
    for (const url of this.files[name]?.urls ?? []) {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`${response.status} ${url}`);
        const context = this.context ?? new OfflineAudioContext(1, 1, 48_000);
        this.buffers.set(name, await context.decodeAudioData(await response.arrayBuffer()));
        return;
      } catch (error) {
        failure = error;
      }
    }
    throw failure ?? new Error('No files');
  }
}
