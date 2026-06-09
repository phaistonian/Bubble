import assert from 'assert';
import Storage from '../src/ui/Storage.js';
import AudioManager from '../src/game/AudioManager.js';
import ParticleManager from '../src/game/ParticleManager.js';

console.log('=== Starting Challenger Unit Tests for Milestone 6 ===');

// Setup global mocks
const localStorageMock = (() => {
    let store = {};
    let shouldThrowOnSet = false;
    return {
        getItem(key) {
            return store[key] || null;
        },
        setItem(key, value) {
            if (shouldThrowOnSet) {
                throw new Error('QuotaExceededError: The quota has been exceeded.');
            }
            store[key] = value.toString();
        },
        clear() {
            store = {};
        },
        setThrowOnSet(val) {
            shouldThrowOnSet = val;
        },
        get store() {
            return store;
        }
    };
})();

global.localStorage = localStorageMock;
global.window = {
    __GAME__: {
        highScoresTempMemory: []
    }
};

// Mock AudioContext for Node environment
class MockAudioContext {
    constructor() {
        this.state = 'suspended';
        this.currentTime = 0;
    }
    createGain() {
        return {
            connect: () => {},
            gain: {
                setValueAtTime: (val, time) => {
                    this.gainValue = val;
                }
            }
        };
    }
    resume() {
        this.state = 'running';
        return Promise.resolve();
    }
    suspend() {
        this.state = 'suspended';
        return Promise.resolve();
    }
}
global.window.AudioContext = MockAudioContext;

function testNameSanitizationAndTruncation() {
    console.log('Testing: Name sanitization and truncation...');
    
    // Clear state
    localStorageMock.clear();
    global.window.__GAME__.highScoresTempMemory = [];

    // Test XSS and extreme long name
    const longXSSName = '<script>alert(1)</script>EXTREME_LONG_NAME';
    const record = Storage.saveHighScore(longXSSName, 20000);

    // Let's see what is stored in record and in localStorage
    console.log('Sanitized record name:', record.name);
    // <script> -> &lt;script&gt; -> substring(0, 3) -> &LT
    assert.strictEqual(record.name, '&LT');
    assert.strictEqual(record.score, 20000);

    // Check normal short names
    const normalRecord = Storage.saveHighScore('bob', 100);
    assert.strictEqual(normalRecord.name, 'BOB'); // uppercased

    // Check empty or null names
    const emptyRecord = Storage.saveHighScore(null, 500);
    assert.strictEqual(emptyRecord.name, 'AAA'); // defaults to AAA

    console.log('✔ Name sanitization and truncation passed.');
}

function testScoreSortingWithTieBreaker() {
    console.log('Testing: Score sorting with tie-breaker...');

    // Clear state
    localStorageMock.clear();
    global.window.__GAME__.highScoresTempMemory = [];

    // Save various scores
    Storage.saveHighScore('BBB', 10000);
    Storage.saveHighScore('AAA', 10000);
    Storage.saveHighScore('CCC', 15000);
    Storage.saveHighScore('DDD', 5000);

    const sorted = Storage.getHighScores();
    console.log('Sorted high scores:', sorted);

    // Expected order:
    // 1st: CCC (15000)
    // 2nd: AAA (10000) - tie-breaker alphabetical
    // 3rd: BBB (10000) - tie-breaker alphabetical
    // 4th: DDD (5000)
    assert.strictEqual(sorted[0].name, 'CCC');
    assert.strictEqual(sorted[1].name, 'AAA');
    assert.strictEqual(sorted[2].name, 'BBB');
    assert.strictEqual(sorted[3].name, 'DDD');

    console.log('✔ Score sorting with tie-breaker passed.');
}

function testLocalStorageQuotaExceededFallback() {
    console.log('Testing: LocalStorage quota exceeded fallback...');

    // Clear state
    localStorageMock.clear();
    global.window.__GAME__.highScoresTempMemory = [];

    // Make setItem throw QuotaExceededError
    localStorageMock.setThrowOnSet(true);

    // This should not throw an exception, but gracefully save to temp memory instead
    let threw = false;
    try {
        Storage.saveHighScore('XYZ', 9999);
    } catch (err) {
        threw = true;
        console.error('Failed: saveHighScore threw an exception under quota limit!', err);
    }

    assert.strictEqual(threw, false);
    assert.strictEqual(global.window.__GAME__.highScoresTempMemory.length, 1);
    assert.strictEqual(global.window.__GAME__.highScoresTempMemory[0].name, 'XYZ');
    assert.strictEqual(global.window.__GAME__.highScoresTempMemory[0].score, 9999);

    // Retrieve high scores: should still contain the temporary score
    const scores = Storage.getHighScores();
    assert.strictEqual(scores.length, 1);
    assert.strictEqual(scores[0].name, 'XYZ');
    assert.strictEqual(scores[0].score, 9999);

    // Reset throw flag
    localStorageMock.setThrowOnSet(false);

    console.log('✔ LocalStorage quota exceeded fallback passed.');
}

function testAudioManagerMuteToggle() {
    console.log('Testing: AudioManager mute toggling...');

    // Clear state
    localStorageMock.clear();
    
    const audio = new AudioManager();
    assert.strictEqual(audio.isMuted, false);
    assert.strictEqual(audio.getVolume(), 1.0);

    // Toggle mute
    audio.toggleMute();
    assert.strictEqual(audio.isMuted, true);
    assert.strictEqual(audio.getVolume(), 0.0);
    assert.strictEqual(localStorageMock.getItem('audio_muted'), 'true');

    // Toggle back
    audio.toggleMute();
    assert.strictEqual(audio.isMuted, false);
    assert.strictEqual(audio.getVolume(), 1.0);
    assert.strictEqual(localStorageMock.getItem('audio_muted'), 'false');

    console.log('✔ AudioManager mute toggling passed.');
}

function testAudioManagerAutoplayRestrictions() {
    console.log('Testing: AudioManager autoplay restrictions handling...');

    const audio = new AudioManager();
    
    // Simulate blocked autoplay
    audio.mockBlockedAutoplay();
    assert.strictEqual(audio.context.state, 'suspended');

    // Trying to start audio under blocked state
    audio.startAudio();
    assert.strictEqual(audio.context.state, 'suspended');

    // Trying to play music under blocked state
    audio.playMusic();
    assert.strictEqual(audio.context.state, 'suspended');

    // Reset blocked state and test standard transition
    audio.mockBlocked = false;
    // Redefine context getter to mimic unblocked state
    Object.defineProperty(audio, 'context', {
        get: function() { return this.ctx; },
        configurable: true
    });
    
    audio.startAudio();
    // In Node mock, resume resolves and changes state to running
    assert.strictEqual(audio.context.state, 'running');

    console.log('✔ AudioManager autoplay restrictions handling passed.');
}

function testParticleManagerUniqueGeometry() {
    console.log('Testing: ParticleManager unique geometry instantiation...');
    const mockScene = {
        add: () => {},
        remove: () => {}
    };
    const pm = new ParticleManager(mockScene);
    
    // Spawn bubble pop particles
    pm.spawnBubblePop(0, 0);
    assert.ok(pm.particles.length > 0, "Should spawn bubble pop particles");
    
    // Check that all geometries are unique
    const geometries = new Set();
    pm.particles.forEach(p => {
        assert.ok(p.mesh.geometry, "Particle mesh must have geometry");
        geometries.add(p.mesh.geometry);
    });
    assert.strictEqual(geometries.size, pm.particles.length, "Each particle must have a unique geometry instance");

    // Clear particles
    pm.clear();

    // Spawn enemy defeat particles
    pm.spawnEnemyDefeat(0, 0);
    assert.ok(pm.particles.length > 0, "Should spawn enemy defeat particles");
    const enemyGeometries = new Set();
    pm.particles.forEach(p => {
        assert.ok(p.mesh.geometry, "Particle mesh must have geometry");
        enemyGeometries.add(p.mesh.geometry);
    });
    assert.strictEqual(enemyGeometries.size, pm.particles.length, "Each enemy defeat particle must have a unique geometry instance");

    console.log('✔ ParticleManager unique geometry instantiation passed.');
}

function testAudioManagerBgmSequenceLeak() {
    console.log('Testing: AudioManager BGM sequence memory leak fix...');
    
    const audio = new AudioManager();
    audio.ctx = new MockAudioContext();
    audio.ctx.state = 'running';
    audio.ctx.createOscillator = () => {
        return {
            frequency: { setValueAtTime: () => {} },
            connect: () => {},
            start: () => {},
            stop: () => {}
        };
    };
    audio.ctx.createGain = () => {
        return {
            connect: () => {},
            gain: {
                setValueAtTime: () => {},
                exponentialRampToValueAtTime: () => {}
            }
        };
    };
    audio.masterGain = audio.ctx.createGain();
    
    const originalSetInterval = global.setInterval;
    let intervalCallback = null;
    global.setInterval = (cb, delay) => {
        intervalCallback = cb;
        return 12345;
    };
    
    try {
        audio.startBGM();
        assert.ok(intervalCallback, "startBGM should register an interval callback");
        
        audio.ctx.currentTime = 0.0;
        intervalCallback();
        assert.strictEqual(audio.bgmSequence.length, 1);
        assert.strictEqual(audio.bgmSequence[0].stopTime.toFixed(1), '0.4');
        
        audio.ctx.currentTime = 0.2;
        intervalCallback();
        assert.strictEqual(audio.bgmSequence.length, 2);
        
        audio.ctx.currentTime = 0.5;
        intervalCallback();
        assert.strictEqual(audio.bgmSequence.length, 2);
        assert.strictEqual(audio.bgmSequence[0].stopTime.toFixed(1), '0.6');
        assert.strictEqual(audio.bgmSequence[1].stopTime.toFixed(1), '0.9');
        
        audio.stopBGM();
        assert.strictEqual(audio.bgmSequence.length, 0);
    } finally {
        global.setInterval = originalSetInterval;
    }
    
    console.log('✔ AudioManager BGM sequence memory leak fix passed.');
}

// Run all test functions
try {
    testNameSanitizationAndTruncation();
    testScoreSortingWithTieBreaker();
    testLocalStorageQuotaExceededFallback();
    testAudioManagerMuteToggle();
    testAudioManagerAutoplayRestrictions();
    testParticleManagerUniqueGeometry();
    testAudioManagerBgmSequenceLeak();
    console.log('\n🎉 ALL CHALLENGER UNIT TESTS PASSED SUCCESSFULLY!');
} catch (err) {
    console.error('\n❌ SOME CHALLENGER UNIT TESTS FAILED:', err);
    process.exit(1);
}
