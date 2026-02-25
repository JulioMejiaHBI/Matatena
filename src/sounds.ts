// Robotic sound synthesizer using Web Audio API
class RoboSoundManager {
  private ctx: AudioContext | null = null;

  private init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  private playTone(freq: number, type: OscillatorType, duration: number, volume: number = 0.1) {
    this.init();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  playRoll() {
    this.playTone(150, 'square', 0.1, 0.05);
  }

  playDiceLand() {
    this.playTone(440, 'sine', 0.2, 0.1);
    setTimeout(() => this.playTone(880, 'sine', 0.1, 0.05), 50);
  }

  playPlace() {
    this.playTone(200, 'triangle', 0.1, 0.1);
  }

  playEliminate() {
    // Glitchy explosion sound
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        this.playTone(100 + Math.random() * 200, 'sawtooth', 0.1, 0.05);
      }, i * 30);
    }
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((note, i) => {
      setTimeout(() => this.playTone(note, 'sine', 0.4, 0.1), i * 150);
    });
  }

  playDefeat() {
    const notes = [392.00, 349.23, 329.63, 261.63];
    notes.forEach((note, i) => {
      setTimeout(() => this.playTone(note, 'sawtooth', 0.5, 0.1), i * 200);
    });
  }
}

export const soundManager = new RoboSoundManager();
