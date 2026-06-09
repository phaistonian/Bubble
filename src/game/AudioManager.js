export class AudioManager {
    constructor() {
        let savedMuted = false;
        try { savedMuted = localStorage.getItem('audio_muted') === 'true'; } catch (e) {}
        this.isMuted = savedMuted;
        this.mockBlocked = false;
        this.bgMusicPlaying = false;
        this.fanfarePlaying = false;
        this.introMusicPlaying = false;
        this.bgMusic = { playing: () => this.bgMusicPlaying };
        this.fanfare = { playing: () => this.fanfarePlaying };
        this.bgmInterval = null;
        this.bgmSequence = [];
        this.currentTrack = null;
        
        this.lastSoundTime = {};
        this.soundThrottleMs = {
            shoot: 150,
            pop: 100,
            jump: 100,
            collect: 200,
            default: 50
        };

        if (typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
            try {
                this.ctx = new (window.AudioContext || window.webkitAudioContext)();
                this.masterGain = this.ctx.createGain();
                this.masterGain.connect(this.ctx.destination);
                this.masterGain.gain.setValueAtTime(this.getVolume(), this.ctx.currentTime);
                this._warmupAudio();
            } catch (e) {
                console.error("AudioContext initialization failed", e);
            }
        }
    }

    _warmupAudio() {
        if (!this.ctx) return;
        const silentOsc = this.ctx.createOscillator();
        const silentGain = this.ctx.createGain();
        silentGain.gain.setValueAtTime(0, this.ctx.currentTime);
        silentOsc.connect(silentGain);
        silentGain.connect(this.masterGain);
        silentOsc.start();
        silentOsc.stop(this.ctx.currentTime + 0.001);
    }

    get context() { return this.ctx || { state: 'suspended' }; }
    getVolume() { return this.isMuted ? 0.0 : 1.0; }

    _ensureAudioReady() {
        if (!this.ctx) return false;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
            return false;
        }
        return true;
    }

    playMusic() {
        if (this.mockBlocked) return;
        this.bgMusicPlaying = true;
        if (this._ensureAudioReady()) {
            this.startBGM();
        }
    }

    startAudio() {
        if (!this.mockBlocked) {
            if (this._ensureAudioReady()) {
                this.playMusic();
            }
        }
    }

    playIntroMusic() {
        if (this.isMuted || this.mockBlocked) return;
        this.stopAllMusic();
        this.introMusicPlaying = true;
        if (this._ensureAudioReady()) {
            this._startIntroBGM();
        }
    }

    stopIntroMusic() {
        this.introMusicPlaying = false;
        if (this.currentTrack === 'intro') this.stopBGM();
    }

    _startIntroBGM() {
        if (!this.ctx || this.ctx.state === 'suspended') return;
        this.stopBGM();
        this.currentTrack = 'intro';
        this.introMusicPlaying = true;

        const melody = [
            [523.25,0.15],[587.33,0.15],[659.25,0.15],[698.46,0.3],
            [659.25,0.15],[587.33,0.15],[523.25,0.3],[0,0.15],
            [523.25,0.15],[659.25,0.15],[783.99,0.15],[880.00,0.3],
            [783.99,0.15],[659.25,0.15],[523.25,0.3],[0,0.15],
            [587.33,0.15],[698.46,0.15],[783.99,0.15],[880.00,0.3],
            [783.99,0.15],[698.46,0.15],[587.33,0.3],[0,0.15],
            [523.25,0.15],[587.33,0.15],[659.25,0.15],[698.46,0.15],
            [783.99,0.15],[880.00,0.15],[1046.50,0.45],[0,0.15],
            [880.00,0.15],[783.99,0.15],[698.46,0.15],[659.25,0.3],
            [587.33,0.15],[523.25,0.15],[587.33,0.3],[0,0.3],
        ];
        const bass = [
            [130.81,0.3],[130.81,0.3],[174.61,0.3],[174.61,0.3],
            [146.83,0.3],[146.83,0.3],[196.00,0.3],[196.00,0.3],
            [130.81,0.3],[130.81,0.3],[174.61,0.3],[174.61,0.3],
            [146.83,0.3],[146.83,0.3],[130.81,0.3],[130.81,0.3],
        ];

        let step = 0;
        const playNote = () => {
            if (!this.introMusicPlaying || this.isMuted || !this.ctx || this.ctx.state === 'suspended') return;
            try {
                const now = this.ctx.currentTime;
                const note = melody[step % melody.length];
                if (note[0] > 0) {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'square';
                    osc.connect(gain);
                    gain.connect(this.masterGain);
                    osc.frequency.setValueAtTime(note[0], now);
                    gain.gain.setValueAtTime(0.03, now);
                    gain.gain.setValueAtTime(0.03, now + note[1] * 0.7);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + note[1]);
                    osc.start(now);
                    osc.stop(now + note[1]);
                    this.bgmSequence.push({ osc, gain, stopTime: now + note[1] });
                }
                if (step % 2 === 0) {
                    const bNote = bass[Math.floor(step / 2) % bass.length];
                    if (bNote[0] > 0) {
                        const bOsc = this.ctx.createOscillator();
                        const bGain = this.ctx.createGain();
                        bOsc.type = 'triangle';
                        bOsc.connect(bGain);
                        bGain.connect(this.masterGain);
                        bOsc.frequency.setValueAtTime(bNote[0], now);
                        bGain.gain.setValueAtTime(0.025, now);
                        bGain.gain.exponentialRampToValueAtTime(0.0001, now + bNote[1]);
                        bOsc.start(now);
                        bOsc.stop(now + bNote[1]);
                        this.bgmSequence.push({ osc: bOsc, gain: bGain, stopTime: now + bNote[1] });
                    }
                }
                if (step % 4 === 0) {
                    const nOsc = this.ctx.createOscillator();
                    const nGain = this.ctx.createGain();
                    nOsc.type = 'square';
                    nOsc.connect(nGain);
                    nGain.connect(this.masterGain);
                    nOsc.frequency.setValueAtTime(8000, now);
                    nGain.gain.setValueAtTime(0.008, now);
                    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
                    nOsc.start(now);
                    nOsc.stop(now + 0.03);
                    this.bgmSequence.push({ osc: nOsc, gain: nGain, stopTime: now + 0.03 });
                }
                this.bgmSequence = this.bgmSequence.filter(item => item.stopTime > now);
                step++;
            } catch (e) {}
        };
        const tempo = melody.reduce((sum, n) => sum + n[1], 0) / melody.length * 1000;
        this.bgmInterval = setInterval(playNote, tempo);
    }

    playSound(effectName) {
        if (this.onPlaySound) this.onPlaySound(effectName);
        if (this.isMuted || this.mockBlocked) return;
        if (!this._ensureAudioReady()) return;
        
        const now = performance.now();
        const throttleTime = this.soundThrottleMs[effectName] || this.soundThrottleMs.default;
        const lastTime = this.lastSoundTime[effectName] || 0;
        
        if (now - lastTime < throttleTime) return;
        this.lastSoundTime[effectName] = now;
        
        try {
            const audioNow = this.ctx.currentTime;
            if (effectName === 'shoot' || effectName === 'bubble') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(262, audioNow);
                osc.frequency.exponentialRampToValueAtTime(1047, audioNow + 0.04);
                osc.frequency.exponentialRampToValueAtTime(784, audioNow + 0.08);
                osc.frequency.exponentialRampToValueAtTime(523, audioNow + 0.12);
                gain.gain.setValueAtTime(0.09, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.14);
                osc.start(audioNow);
                osc.stop(audioNow + 0.14);
            } else if (effectName === 'pop') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(1400, audioNow);
                osc.frequency.exponentialRampToValueAtTime(150, audioNow + 0.06);
                gain.gain.setValueAtTime(0.14, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.1);
                osc.start(audioNow);
                osc.stop(audioNow + 0.1);
            } else if (effectName === 'jump') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(196, audioNow);
                osc.frequency.exponentialRampToValueAtTime(523, audioNow + 0.06);
                osc.frequency.exponentialRampToValueAtTime(392, audioNow + 0.12);
                gain.gain.setValueAtTime(0.07, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.15);
                osc.start(audioNow);
                osc.stop(audioNow + 0.15);
            } else if (effectName === 'death') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(523, audioNow);
                osc.frequency.linearRampToValueAtTime(65, audioNow + 0.5);
                gain.gain.setValueAtTime(0.15, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.55);
                osc.start(audioNow);
                osc.stop(audioNow + 0.55);
            } else if (effectName === 'collect') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(784, audioNow);
                osc.frequency.exponentialRampToValueAtTime(1319, audioNow + 0.12);
                gain.gain.setValueAtTime(0.06, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.15);
                osc.start(audioNow);
                osc.stop(audioNow + 0.15);
            } else if (effectName === 'powerup') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(523, audioNow);
                osc.frequency.exponentialRampToValueAtTime(1568, audioNow + 0.3);
                gain.gain.setValueAtTime(0.07, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.35);
                osc.start(audioNow);
                osc.stop(audioNow + 0.35);
            } else if (effectName === 'stageclear') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(523, audioNow);
                osc.frequency.setValueAtTime(659, audioNow + 0.1);
                osc.frequency.setValueAtTime(784, audioNow + 0.2);
                gain.gain.setValueAtTime(0.08, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.4);
                osc.start(audioNow);
                osc.stop(audioNow + 0.4);
            } else if (effectName === 'angry') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(200, audioNow);
                osc.frequency.linearRampToValueAtTime(400, audioNow + 0.15);
                osc.frequency.linearRampToValueAtTime(200, audioNow + 0.3);
                gain.gain.setValueAtTime(0.06, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.35);
                osc.start(audioNow);
                osc.stop(audioNow + 0.35);
            } else if (effectName === 'hurry') {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(880, audioNow);
                osc.frequency.setValueAtTime(660, audioNow + 0.1);
                osc.frequency.setValueAtTime(880, audioNow + 0.2);
                osc.frequency.setValueAtTime(660, audioNow + 0.3);
                gain.gain.setValueAtTime(0.08, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.4);
                osc.start(audioNow);
                osc.stop(audioNow + 0.4);
            } else {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.connect(gain);
                gain.connect(this.masterGain);
                osc.frequency.setValueAtTime(440, audioNow);
                gain.gain.setValueAtTime(0.08, audioNow);
                gain.gain.exponentialRampToValueAtTime(0.001, audioNow + 0.15);
                osc.start(audioNow);
                osc.stop(audioNow + 0.15);
            }
        } catch (e) {
            console.error("PlaySound failed", e);
        }
    }

    mockBlockedAutoplay() {
        this.mockBlocked = true;
        this.bgMusicPlaying = false;
        if (this.ctx) { try { this.ctx.suspend(); } catch (e) {} }
        Object.defineProperty(this, 'context', {
            get: function() { return { state: 'suspended' }; },
            configurable: true
        });
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        try { localStorage.setItem('audio_muted', this.isMuted ? 'true' : 'false'); } catch (e) {}
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setValueAtTime(this.getVolume(), this.ctx.currentTime);
        }
        if (this.isMuted) {
            this.stopBGM();
        } else {
            if (this.introMusicPlaying) this.playIntroMusic();
            else this.playMusic();
        }
    }

    stopAllMusic() {
        this.stopBGM();
        this.introMusicPlaying = false;
        this.bgMusicPlaying = false;
        this.currentTrack = null;
    }

    startBGM() {
        if (!this.ctx || this.ctx.state === 'suspended') return;
        this.stopBGM();
        this.bgMusicPlaying = true;
        this.currentTrack = 'game';

        const melody = [
            [659.25,0.12],[783.99,0.12],[880.00,0.12],[783.99,0.12],
            [659.25,0.12],[587.33,0.12],[523.25,0.24],[0,0.12],
            [587.33,0.12],[698.46,0.12],[783.99,0.12],[698.46,0.12],
            [587.33,0.12],[523.25,0.12],[493.88,0.24],[0,0.12],
            [523.25,0.12],[659.25,0.12],[783.99,0.12],[880.00,0.12],
            [1046.50,0.24],[880.00,0.12],[783.99,0.12],[659.25,0.24],
            [0,0.12],[783.99,0.12],[880.00,0.12],[1046.50,0.12],
            [880.00,0.12],[783.99,0.12],[659.25,0.24],[0,0.12],
            [523.25,0.12],[587.33,0.12],[659.25,0.12],[698.46,0.12],
            [783.99,0.24],[659.25,0.12],[587.33,0.12],[523.25,0.24],
            [0,0.12],[587.33,0.12],[523.25,0.12],[493.88,0.12],
            [440.00,0.12],[493.88,0.12],[523.25,0.36],[0,0.12],
        ];
        const bass = [
            [130.81,0.24],[164.81,0.24],[146.83,0.24],[196.00,0.24],
            [130.81,0.24],[174.61,0.24],[146.83,0.24],[130.81,0.24],
            [130.81,0.24],[164.81,0.24],[146.83,0.24],[196.00,0.24],
            [174.61,0.24],[146.83,0.24],[130.81,0.24],[130.81,0.24],
        ];

        let step = 0;
        const playNote = () => {
            if (!this.bgMusicPlaying || this.isMuted || !this.ctx || this.ctx.state === 'suspended') return;
            try {
                const now = this.ctx.currentTime;
                const note = melody[step % melody.length];
                if (note[0] > 0) {
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'square';
                    osc.connect(gain);
                    gain.connect(this.masterGain);
                    osc.frequency.setValueAtTime(note[0], now);
                    gain.gain.setValueAtTime(0.028, now);
                    gain.gain.setValueAtTime(0.028, now + note[1] * 0.6);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + note[1]);
                    osc.start(now);
                    osc.stop(now + note[1]);
                    this.bgmSequence.push({ osc, gain, stopTime: now + note[1] });
                }
                if (step % 2 === 0) {
                    const bNote = bass[Math.floor(step / 2) % bass.length];
                    if (bNote[0] > 0) {
                        const bOsc = this.ctx.createOscillator();
                        const bGain = this.ctx.createGain();
                        bOsc.type = 'triangle';
                        bOsc.connect(bGain);
                        bGain.connect(this.masterGain);
                        bOsc.frequency.setValueAtTime(bNote[0], now);
                        bGain.gain.setValueAtTime(0.022, now);
                        bGain.gain.exponentialRampToValueAtTime(0.0001, now + bNote[1]);
                        bOsc.start(now);
                        bOsc.stop(now + bNote[1]);
                        this.bgmSequence.push({ osc: bOsc, gain: bGain, stopTime: now + bNote[1] });
                    }
                }
                if (step % 8 === 0) {
                    const nOsc = this.ctx.createOscillator();
                    const nGain = this.ctx.createGain();
                    nOsc.type = 'square';
                    nOsc.connect(nGain);
                    nGain.connect(this.masterGain);
                    nOsc.frequency.setValueAtTime(8000, now);
                    nGain.gain.setValueAtTime(0.006, now);
                    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.025);
                    nOsc.start(now);
                    nOsc.stop(now + 0.025);
                    this.bgmSequence.push({ osc: nOsc, gain: nGain, stopTime: now + 0.025 });
                }
                this.bgmSequence = this.bgmSequence.filter(item => item.stopTime > now);
                step++;
            } catch (e) {}
        };
        const totalDur = melody.reduce((s, n) => s + n[1], 0);
        const tempo = (totalDur / melody.length) * 1000;
        this.bgmInterval = setInterval(playNote, tempo);
    }

    stopBGM() {
        if (this.bgmInterval) { clearInterval(this.bgmInterval); this.bgmInterval = null; }
        if (this.bgmSequence) {
            this.bgmSequence.forEach(item => { try { item.osc.stop(); } catch (e) {} });
            this.bgmSequence = [];
        }
        this.bgMusicPlaying = false;
    }
}

export default AudioManager;
