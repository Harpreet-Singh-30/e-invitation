/**
 * Web Audio ambient synthesizer for templates
 * Provides tranquil acoustic or ambient accompaniment without external file dependencies
 */

export type AmbientMusicStyle = 
  | 'temple' 
  | 'festive' 
  | 'celestial' 
  | 'jazz' 
  | 'orchestral' 
  | 'lullaby' 
  | 'shehnai' 
  | 'mantra' 
  | 'lounge';

class AmbientPlayer {
  private ctx: AudioContext | null = null;
  private isPlaying: boolean = false;
  private oscillators: OscillatorNode[] = [];
  private gainNode: GainNode | null = null;
  private audioElement: HTMLAudioElement | null = null;

  public play(style: AmbientMusicStyle, customUrl?: string) {
    if (this.isPlaying) return;

    const cleanUrl = typeof customUrl === 'string' ? customUrl.trim() : '';
    const isPlayableAudioUrl =
      cleanUrl.length > 0 &&
      cleanUrl !== '#' &&
      (/^(https?:)?\/\//i.test(cleanUrl) || cleanUrl.startsWith('/') || cleanUrl.startsWith('./'));

    if (isPlayableAudioUrl) {
      try {
        if (!this.audioElement) {
          this.audioElement = new Audio(cleanUrl);
          this.audioElement.loop = true;
        } else if (this.audioElement.getAttribute('src') !== cleanUrl) {
          this.audioElement.pause();
          this.audioElement = new Audio(cleanUrl);
          this.audioElement.loop = true;
        }
        this.audioElement.play().catch(() => {});
        this.isPlaying = true;
        return;
      } catch {
        // Fall back to Web Audio
      }
    }

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      if (this.ctx.state === 'suspended') {
        this.ctx.resume();
      }

      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.setValueAtTime(0.01, this.ctx.currentTime);
      // Gentle fade in
      this.gainNode.gain.exponentialRampToValueAtTime(0.08, this.ctx.currentTime + 2);
      this.gainNode.connect(this.ctx.destination);

      const chords: Record<AmbientMusicStyle, number[]> = {
        // C# tanpura / meditative temple drone
        temple: [138.59, 207.65, 277.18, 415.3],
        // Festive D major / bright festive raga harmonics
        festive: [146.83, 220.0, 293.66, 369.99, 440.0],
        // Midnight celestial / lush starlit ambient chord (F#m9 / sus)
        celestial: [92.5, 138.59, 185.0, 220.0, 277.18, 329.63],
        // Smooth jazz major 9th (Ebmaj9: Eb, G, Bb, D, F)
        jazz: [155.56, 196.0, 233.08, 293.66, 349.23],
        // Classical orchestral royal warmth (Gmaj7 / D)
        orchestral: [146.83, 196.0, 246.94, 293.66, 369.99],
        // Delicate baby lullaby pentatonic glockenspiel hum (C, E, G, A, C)
        lullaby: [261.63, 329.63, 392.0, 440.0, 523.25],
        // Sacred shehnai / auspicious Mangalya dhwani (B, E, G#, B)
        shehnai: [123.47, 164.81, 207.65, 246.94, 329.63],
        // Deep Vedic Om resonance / primordial chanting frequencies (108Hz / 136.1Hz Om)
        mantra: [108.0, 136.1, 216.0, 272.2, 432.0],
        // Deep soulful lounge pad / velvet synth chord (Abm9)
        lounge: [103.83, 155.56, 207.65, 261.63, 311.13]
      };

      const freqs = chords[style] || chords.temple;

      this.oscillators = freqs.map((freq, i) => {
        const osc = this.ctx!.createOscillator();
        const oscGain = this.ctx!.createGain();

        // Varied wave types for rich acoustic texture
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, this.ctx!.currentTime);

        // Add gentle subtle chorusing detune
        osc.detune.setValueAtTime((i - 1) * 3, this.ctx!.currentTime);

        oscGain.gain.setValueAtTime(1 / freqs.length, this.ctx!.currentTime);
        osc.connect(oscGain);
        oscGain.connect(this.gainNode!);

        osc.start();
        return osc;
      });

      this.isPlaying = true;
    } catch (e) {
      console.warn('Audio playback not supported:', e);
    }
  }

  public stop() {
    if (this.audioElement) {
      try {
        this.audioElement.pause();
        this.audioElement.currentTime = 0;
      } catch {}
      this.audioElement = null;
    }

    if (this.gainNode && this.ctx) {
      try {
        this.gainNode.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.8);
        setTimeout(() => {
          this.oscillators.forEach(osc => {
            try {
              osc.stop();
              osc.disconnect();
            } catch {}
          });
          this.oscillators = [];
          if (this.ctx && this.ctx.state !== 'closed') {
            this.ctx.close().catch(() => {});
          }
          this.ctx = null;
          this.gainNode = null;
        }, 850);
      } catch {
        this.oscillators = [];
        this.ctx = null;
      }
    }
    this.isPlaying = false;
  }

  public toggle(style: AmbientMusicStyle, customUrl?: string): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    } else {
      this.play(style, customUrl);
      return true;
    }
  }
}

export function createAmbientPlayer() {
  return new AmbientPlayer();
}

export type CelebrationSfxKind =
  | 'candle_blow'
  | 'balloon_pop'
  | 'magic_sparkle'
  | 'arcade_blip'
  | 'comic_pow'
  | 'champagne_pop'
  | 'confetti'
  | 'chime'
  | 'vinyl_drop';

let sharedSfxCtx: AudioContext | null = null;

function getSfxContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedSfxCtx || sharedSfxCtx.state === 'closed') {
    sharedSfxCtx = new AudioCtx();
  }
  if (sharedSfxCtx.state === 'suspended') {
    sharedSfxCtx.resume().catch(() => {});
  }
  return sharedSfxCtx;
}

/**
 * Lightweight zero-asset Web Audio celebration sound effects.
 * Respects muted preference and fails gracefully without throwing in headless browsers.
 */
export function playCelebrationSfx(kind: CelebrationSfxKind, enabled = true): void {
  if (!enabled) return;
  try {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches &&
      kind === 'comic_pow'
    ) {
      // Gentle tone even if reduced motion
      kind = 'chime';
    }
    const ctx = getSfxContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const tone = (freq: number, endFreq: number, dur: number, type: OscillatorType = 'sine', vol = 0.08, delay = 0) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + delay + dur);
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(vol, now + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.03);
    };

    const noiseBurst = (dur: number, vol = 0.06, delay = 0, bandFreq = 1200) => {
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(bandFreq, now + delay);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start(now + delay);
    };

    switch (kind) {
      case 'candle_blow':
        noiseBurst(0.32, 0.075, 0, 750);
        tone(587.33, 880, 0.28, 'sine', 0.06, 0.14);
        tone(880, 1174.66, 0.36, 'triangle', 0.05, 0.24);
        break;
      case 'balloon_pop':
        tone(420, 90, 0.11, 'triangle', 0.12, 0);
        noiseBurst(0.09, 0.08, 0.01, 1800);
        break;
      case 'magic_sparkle':
        [659.25, 783.99, 987.77, 1318.51, 1567.98].forEach((f, idx) =>
          tone(f, f * 1.04, 0.24, 'sine', 0.045, idx * 0.055)
        );
        break;
      case 'arcade_blip':
        tone(440, 880, 0.08, 'square', 0.045, 0);
        tone(880, 1320, 0.1, 'square', 0.045, 0.07);
        break;
      case 'comic_pow':
        tone(220, 65, 0.18, 'sawtooth', 0.07, 0);
        tone(523.25, 1046.5, 0.14, 'triangle', 0.06, 0.05);
        noiseBurst(0.12, 0.06, 0, 1400);
        break;
      case 'champagne_pop':
        tone(190, 620, 0.1, 'sine', 0.09, 0);
        noiseBurst(0.22, 0.065, 0.07, 2600);
        tone(783.99, 1046.5, 0.32, 'sine', 0.04, 0.16);
        break;
      case 'confetti':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) =>
          tone(f, f * 1.02, 0.2, 'triangle', 0.055, idx * 0.04)
        );
        noiseBurst(0.18, 0.045, 0.06, 3200);
        break;
      case 'vinyl_drop':
        tone(110, 55, 0.16, 'sine', 0.1, 0);
        tone(329.63, 440, 0.22, 'triangle', 0.05, 0.08);
        break;
      case 'chime':
      default:
        tone(659.25, 987.77, 0.25, 'sine', 0.05, 0);
        tone(987.77, 1318.51, 0.3, 'sine', 0.04, 0.08);
        break;
    }
  } catch {
    // Web Audio unavailable in sandboxed environment
  }
}


