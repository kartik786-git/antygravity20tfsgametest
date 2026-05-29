/**
 * Web Audio API Procedural Synthesizer for Neo-Express
 * Generates all SFX and dynamic background tension music in real-time.
 * Requires user gesture to initialize (Start Mission button).
 */

class SoundSynthesizer {
    constructor() {
        this.ctx = null;
        this.masterVolume = null;
        this.musicInterval = null;
        this.musicTempo = 130; // BPM
        this.musicStep = 0;
        this.musicPlaying = false;
        this.bassSynth = null;
        this.melodySynth = null;
        
        // Synth scale (Minor Pentatonic for sci-fi feel)
        this.scale = [110.00, 123.47, 130.81, 146.83, 164.81, 196.00]; // A2, B2, C3, D3, E3, G3
    }

    init() {
        if (this.ctx) return;
        
        // Setup audio context
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContextClass();
        
        // Setup master gain node
        this.masterVolume = this.ctx.createGain();
        this.masterVolume.gain.setValueAtTime(0.3, this.ctx.currentTime); // Lower overall volume to not overwhelm
        this.masterVolume.connect(this.ctx.destination);
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    createNoiseBuffer() {
        if (!this.ctx) return null;
        const bufferSize = this.ctx.sampleRate * 1.5; // 1.5 seconds of noise
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }

    playRifle() {
        if (!this.ctx) return;
        this.resume();

        const time = this.ctx.currentTime;
        
        // 1. Core Laser Oscillator (Frequency Sweep)
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(800, time);
        osc.frequency.exponentialRampToValueAtTime(120, time + 0.12);
        
        oscGain.gain.setValueAtTime(0.6, time);
        oscGain.gain.linearRampToValueAtTime(0.01, time + 0.12);

        // 2. Muzzle White Noise Burst
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer();
        
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(1000, time);
        noiseFilter.frequency.exponentialRampToValueAtTime(300, time + 0.05);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.4, time);
        noiseGain.gain.linearRampToValueAtTime(0.01, time + 0.05);

        // Connections
        osc.connect(oscGain);
        oscGain.connect(this.masterVolume);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.masterVolume);

        // Play
        osc.start(time);
        osc.stop(time + 0.13);
        noise.start(time);
        noise.stop(time + 0.06);
    }

    playShotgun() {
        if (!this.ctx) return;
        this.resume();

        const time = this.ctx.currentTime;

        // 1. Heavy Sawtooth Punch
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(250, time);
        osc.frequency.linearRampToValueAtTime(40, time + 0.3);

        oscGain.gain.setValueAtTime(0.9, time);
        oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.3);

        // 2. Main Shrapnel Blast (White Noise)
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer();

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'lowpass';
        noiseFilter.frequency.setValueAtTime(800, time);
        noiseFilter.frequency.exponentialRampToValueAtTime(50, time + 0.25);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.8, time);
        noiseGain.gain.linearRampToValueAtTime(0.01, time + 0.25);

        // Connections
        osc.connect(oscGain);
        oscGain.connect(this.masterVolume);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.masterVolume);

        // Play
        osc.start(time);
        osc.stop(time + 0.31);
        noise.start(time);
        noise.stop(time + 0.26);
    }

    playReload() {
        if (!this.ctx) return;
        this.resume();

        const time = this.ctx.currentTime;

        // Click-Clack Mechanical effect (2 parts)
        // Click 1 (Time = 0)
        const osc1 = this.ctx.createOscillator();
        const gain1 = this.ctx.createGain();
        osc1.type = 'square';
        osc1.frequency.setValueAtTime(1200, time);
        gain1.gain.setValueAtTime(0.15, time);
        gain1.gain.linearRampToValueAtTime(0.01, time + 0.05);

        osc1.connect(gain1);
        gain1.connect(this.masterVolume);
        osc1.start(time);
        osc1.stop(time + 0.06);

        // Clack 2 (Time = 0.25)
        const osc2 = this.ctx.createOscillator();
        const gain2 = this.ctx.createGain();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(600, time + 0.22);
        gain2.gain.setValueAtTime(0.2, time + 0.22);
        gain2.gain.linearRampToValueAtTime(0.01, time + 0.32);

        osc2.connect(gain2);
        gain2.connect(this.masterVolume);
        osc2.start(time + 0.22);
        osc2.stop(time + 0.33);
    }

    playHurt() {
        if (!this.ctx) return;
        this.resume();

        const time = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, time);
        osc.frequency.linearRampToValueAtTime(70, time + 0.15);

        gain.gain.setValueAtTime(0.5, time);
        gain.gain.linearRampToValueAtTime(0.01, time + 0.15);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(250, time);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterVolume);

        osc.start(time);
        osc.stop(time + 0.16);
    }

    playExplosion() {
        if (!this.ctx) return;
        this.resume();

        const time = this.ctx.currentTime;

        // Sub bass drop
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(90, time);
        sub.frequency.exponentialRampToValueAtTime(10, time + 0.7);
        
        subGain.gain.setValueAtTime(1.0, time);
        subGain.gain.linearRampToValueAtTime(0.01, time + 0.7);

        // Huge noise explosion
        const noise = this.ctx.createBufferSource();
        noise.buffer = this.createNoiseBuffer();

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'lowpass';
        noiseFilter.frequency.setValueAtTime(400, time);
        noiseFilter.frequency.exponentialRampToValueAtTime(20, time + 0.8);

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(1.2, time);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.8);

        sub.connect(subGain);
        subGain.connect(this.masterVolume);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.masterVolume);

        sub.start(time);
        sub.stop(time + 0.72);
        noise.start(time);
        noise.stop(time + 0.81);
    }

    playVictory() {
        if (!this.ctx) return;
        this.resume();

        const time = this.ctx.currentTime;
        const notes = [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50]; // C Major upward run
        
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, time + idx * 0.12);
            
            gain.gain.setValueAtTime(0.3, time + idx * 0.12);
            gain.gain.exponentialRampToValueAtTime(0.01, time + idx * 0.12 + 0.3);

            osc.connect(gain);
            gain.connect(this.masterVolume);

            osc.start(time + idx * 0.12);
            osc.stop(time + idx * 0.12 + 0.35);
        });
    }

    playDefeat() {
        if (!this.ctx) return;
        this.resume();

        const time = this.ctx.currentTime;
        const notes = [220.00, 196.00, 174.61, 146.83, 110.00]; // Depressive minor scale downward run
        
        notes.forEach((freq, idx) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, time + idx * 0.18);
            
            gain.gain.setValueAtTime(0.35, time + idx * 0.18);
            gain.gain.linearRampToValueAtTime(0.01, time + idx * 0.18 + 0.4);

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(300, time + idx * 0.18);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.masterVolume);

            osc.start(time + idx * 0.18);
            osc.stop(time + idx * 0.18 + 0.45);
        });
    }

    playPneumaticDoor() {
        if (!this.ctx) return;
        this.resume();

        const time = this.ctx.currentTime;

        // Dynamic pneumatic sliding hiss sound
        const hiss = this.ctx.createBufferSource();
        hiss.buffer = this.createNoiseBuffer();

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(800, time);
        filter.frequency.linearRampToValueAtTime(1400, time + 0.6);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.25, time);
        gain.gain.linearRampToValueAtTime(0.01, time + 0.65);

        hiss.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterVolume);

        hiss.start(time);
        hiss.stop(time + 0.7);
    }

    startMusic() {
        if (!this.ctx || this.musicPlaying) return;
        this.musicPlaying = true;
        this.musicStep = 0;
        
        const scheduleNextNote = () => {
            if (!this.musicPlaying) return;
            
            const stepDuration = 60 / this.musicTempo / 2; // Eighth notes
            const time = this.ctx.currentTime;
            
            // Simple cyberpunk synth grid
            // Bassline (A minor / futuristic tension)
            const bassNotes = [110.00, 110.00, 130.81, 110.00, 146.83, 146.83, 164.81, 123.47]; // A2, A2, C3, A2, D3, D3, E3, B2
            const activeBass = bassNotes[this.musicStep % bassNotes.length];
            
            if (this.musicStep % 2 === 0) { // Play bass on quarter beats
                const bassOsc = this.ctx.createOscillator();
                const bassGain = this.ctx.createGain();
                const bassFilter = this.ctx.createBiquadFilter();
                
                bassOsc.type = 'sawtooth';
                bassOsc.frequency.setValueAtTime(activeBass / 2, time); // Sub octave bass
                
                bassFilter.type = 'lowpass';
                bassFilter.frequency.setValueAtTime(180, time);
                bassFilter.frequency.exponentialRampToValueAtTime(100, time + stepDuration * 1.5);
                
                bassGain.gain.setValueAtTime(0.35, time);
                bassGain.gain.exponentialRampToValueAtTime(0.001, time + stepDuration * 1.8);
                
                bassOsc.connect(bassFilter);
                bassFilter.connect(bassGain);
                bassGain.connect(this.masterVolume);
                
                bassOsc.start(time);
                bassOsc.stop(time + stepDuration * 1.9);
            }

            // Tension High-Hat / ticking clock noise
            if (this.musicStep % 2 === 1) {
                const tick = this.ctx.createBufferSource();
                tick.buffer = this.createNoiseBuffer();
                
                const tickFilter = this.ctx.createBiquadFilter();
                tickFilter.type = 'highpass';
                tickFilter.frequency.setValueAtTime(7000, time);
                
                const tickGain = this.ctx.createGain();
                tickGain.gain.setValueAtTime(0.04, time);
                tickGain.gain.linearRampToValueAtTime(0.001, time + 0.04);
                
                tick.connect(tickFilter);
                tickFilter.connect(tickGain);
                tickGain.connect(this.masterVolume);
                
                tick.start(time);
                tick.stop(time + 0.05);
            }

            // Suspense synth ticks or sirens based on train compartment levels
            if (this.musicStep % 16 === 12) {
                const melodyFreq = this.scale[Math.floor(Math.random() * this.scale.length)] * 2;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                
                osc.type = 'sine';
                osc.frequency.setValueAtTime(melodyFreq, time);
                
                gain.gain.setValueAtTime(0.06, time);
                gain.gain.exponentialRampToValueAtTime(0.001, time + stepDuration * 4);
                
                osc.connect(gain);
                gain.connect(this.masterVolume);
                
                osc.start(time);
                osc.stop(time + stepDuration * 4.2);
            }
            
            this.musicStep++;
            
            // Loop timer using Web Audio precise scheduling or standard setTimeout
            this.musicInterval = setTimeout(scheduleNextNote, stepDuration * 1000);
        };
        
        scheduleNextNote();
    }

    stopMusic() {
        this.musicPlaying = false;
        if (this.musicInterval) {
            clearTimeout(this.musicInterval);
            this.musicInterval = null;
        }
    }

    setMusicTension(level) {
        // level: 1 (basic) to 5 (boss fight)
        // Increases Tempo and volume slightly to match tension
        this.musicTempo = 130 + (level - 1) * 12;
    }
}

export const AudioFX = new SoundSynthesizer();
