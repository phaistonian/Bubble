export class SyncManager {
    constructor() {
        this.peerConnectionManager = null;
        this._latency = 0;
        this.incomingQueue = [];
        this.lastSentTime = 0;
        this.lastProcessedTimestamp = 0;
    }

    setPeerConnectionManager(pcm) {
        this.peerConnectionManager = pcm;
        pcm.syncManager = this;
    }

    setNetworkCondition(cond) {
        if (cond && cond.latency !== undefined && this._latency !== cond.latency) {
            this._latency = cond.latency;
        }
    }

    sendStateUpdate(data) {
        const now = performance.now();
        if (now - this.lastSentTime >= 50) {
            this.lastSentTime = now;
            if (this.peerConnectionManager) {
                const payload = {
                    type: 'state_update',
                    timestamp: now,
                    data
                };
                this.peerConnectionManager.send(JSON.stringify(payload));
            }
        }
    }

    sendSpawnBubble(x, y) {
        if (this.peerConnectionManager) {
            this.peerConnectionManager.send(JSON.stringify({
                type: 'spawn_bubble',
                x,
                y
            }));
        }
    }

    receiveMessage(rawData) {
        let message;
        try {
            message = JSON.parse(rawData);
        } catch (e) {
            return;
        }

        if (this._latency > 0) {
            const deliveryTime = performance.now() + this._latency;
            this.incomingQueue.push({ deliveryTime, message });
            this.incomingQueue.sort((a, b) => a.deliveryTime - b.deliveryTime);
        } else {
            this.processMessage(message);
        }
    }

    update() {
        const now = performance.now();
        while (this.incomingQueue.length > 0 && this.incomingQueue[0].deliveryTime <= now) {
            const item = this.incomingQueue.shift();
            this.processMessage(item.message);
        }
    }

    processMessage(message) {
        if (!message || !window.__GAME__) return;

        if (message.type === 'state_update') {
            if (message.timestamp !== undefined) {
                if (message.timestamp < this.lastProcessedTimestamp) {
                    return;
                }
                this.lastProcessedTimestamp = message.timestamp;
            }
            if (window.__GAME__.multiplayer) {
                window.__GAME__.multiplayer.receivedUpdatesCount++;
            }
            if (typeof window.__GAME__.applyReceivedState === 'function') {
                window.__GAME__.applyReceivedState(message.data);
            }
        } else if (message.type === 'pop_bubble') {
            if (typeof window.__GAME__.handleRemotePopBubble === 'function') {
                window.__GAME__.handleRemotePopBubble(message.x, message.y);
            }
        } else if (message.type === 'spawn_bubble') {
            if (typeof window.__GAME__.clientShootBubble === 'function') {
                window.__GAME__.clientShootBubble(message.x);
            } else {
                window.__GAME__.spawnBubbleAt(message.x, window.__GAME__.player.y + window.__GAME__.player.height / 2, 'left');
            }
        } else if (message.type === 'shoot_bubble') {
            if (typeof window.__GAME__.clientShootBubble === 'function') {
                window.__GAME__.clientShootBubble(message.x);
            } else {
                window.__GAME__.spawnBubbleAt(message.x, window.__GAME__.player.y + window.__GAME__.player.height / 2, 'left');
            }
        } else if (message.type === 'stage_clear') {
            if (typeof window.__GAME__.handleStageClear === 'function') {
                window.__GAME__.handleStageClear(message.stage);
            }
        } else if (message.type === 'client_ready') {
            if (typeof window.__GAME__.handleClientReady === 'function') {
                window.__GAME__.handleClientReady();
            }
        } else if (message.type === 'disconnect') {
            if (window.__GAME__.multiplayer) {
                window.__GAME__.multiplayer.connectionState = 'disconnected';
            }
            const connOverlay = document.getElementById('connection-lost-overlay');
            if (connOverlay) {
                connOverlay.style.display = 'flex';
            }
        }
    }

    interpolateWrap(current, target, limit, factor) {
        current = ((current % limit) + limit) % limit;
        target = ((target % limit) + limit) % limit;
        let diff = target - current;
        const halfLimit = limit / 2;
        if (diff > halfLimit) {
            diff -= limit;
        } else if (diff < -halfLimit) {
            diff += limit;
        }
        let next = current + diff * factor;
        if (next < 0) next += limit;
        if (next >= limit) next -= limit;
        return next;
    }
}

export default SyncManager;
