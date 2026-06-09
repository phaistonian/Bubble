class SyncManager {
    constructor() {
        this.peerConnectionManager = null;
        this.latency = 0;
        this.incomingQueue = [];
        this.lastSentTime = 0;
        this.lastProcessedTimestamp = 0;
    }

    setPeerConnectionManager(pcm) {
        this.peerConnectionManager = pcm;
        pcm.syncManager = this;
    }

    setNetworkCondition(cond) {
        if (cond && cond.latency !== undefined && this.latency !== cond.latency) {
            console.log('SyncManager.setNetworkCondition setting latency to', cond.latency);
            this.latency = cond.latency;
        }
    }
}

class Engine {
    constructor() {
        this.pcm = {};
        this.syncManager = new SyncManager();
        this.syncManager.setPeerConnectionManager(this.pcm);
    }

    setupGlobalGameState() {
        const self = this;
        const gameAPI = {
            pcm: self.pcm,
            syncManager: self.syncManager,

            multiplayer: {
                get connectionState() {
                    return self.pcm ? self.pcm.connectionState : 'disconnected';
                },
                set connectionState(val) {
                    if (self.pcm) self.pcm.connectionState = val;
                },
                get latency() {
                    return self.syncManager ? self.syncManager.latency : 0;
                },
                set latency(val) {
                    if (self.syncManager && self.syncManager.latency !== val) {
                        self.syncManager.latency = val;
                    }
                },
                setNetworkCondition: (cond) => {
                    if (self.syncManager) {
                        self.syncManager.setNetworkCondition(cond);
                    }
                },
            }
        };
        return gameAPI;
    }
}

const engine = new Engine();
const gameAPI = engine.setupGlobalGameState();
console.log('Calling multiplayer.setNetworkCondition({ latency: 400 })');
gameAPI.multiplayer.setNetworkCondition({ latency: 400 });
console.log('Calling multiplayer.latency = 500');
gameAPI.multiplayer.latency = 500;
console.log('Finished without errors!');
