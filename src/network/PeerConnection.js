export class PeerConnectionManager {
    constructor() {
        this.pc = null;
        this.dataChannel = null;
        this.role = null; // 'host' or 'client'
        this.syncManager = null;
        this.connectionState = 'disconnected';
    }

    initialize(role) {
        if (this.dataChannel) {
            try { this.dataChannel.close(); } catch (e) {}
            this.dataChannel = null;
        }
        if (this.pc) {
            try { this.pc.close(); } catch (e) {}
            this.pc = null;
        }
        this.role = role;
        this.connectionState = 'connecting';
        const config = {
            iceServers: []
        };
        this.pc = new RTCPeerConnection(config);

        if (role === 'client') {
            this.dataChannel = this.pc.createDataChannel('game-sync');
            this.bindDataChannelEvents(this.dataChannel);
        } else {
            this.pc.ondatachannel = (event) => {
                this.dataChannel = event.channel;
                this.bindDataChannelEvents(this.dataChannel);
            };
        }

        this.pc.oniceconnectionstatechange = () => {
            if (this.pc && (this.pc.iceConnectionState === 'disconnected' || 
                            this.pc.iceConnectionState === 'failed' || 
                            this.pc.iceConnectionState === 'closed')) {
                this.handleDisconnect();
            }
        };
    }

    async generateOffer() {
        this.initialize('client');
        const offer = await this.pc.createOffer();
        await this.pc.setLocalDescription(offer);

        await this.waitForIceGathering();

        const sdp = this.pc.localDescription.sdp;
        if (window.__GAME__ && window.__GAME__.multiplayer) {
            window.__GAME__.multiplayer.localOffer = sdp;
        }
        return sdp;
    }

    async acceptOffer(offerSdp) {
        if (this.pc && this.pc.signalingState === 'stable' && this.pc.localDescription) {
            return this.pc.localDescription.sdp;
        }
        if (!this.pc || this.pc.signalingState === 'closed' || this.connectionState === 'disconnected') {
            this.initialize('host');
        }
        await this.pc.setRemoteDescription({ type: 'offer', sdp: offerSdp });
        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);

        await this.waitForIceGathering();

        const sdp = this.pc.localDescription.sdp;
        if (window.__GAME__ && window.__GAME__.multiplayer) {
            window.__GAME__.multiplayer.localAnswer = sdp;
        }
        return sdp;
    }

    async completeConnection(answerSdp) {
        if (this.pc && this.pc.signalingState === 'stable') {
            return;
        }
        if (this.pc) {
            await this.pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
        }
    }

    waitForIceGathering() {
        return new Promise((resolve) => {
            if (!this.pc || this.pc.iceGatheringState === 'complete') {
                resolve();
                return;
            }

            let resolved = false;
            const done = () => {
                if (resolved) return;
                resolved = true;
                if (this.pc) {
                    this.pc.onicecandidate = null;
                    this.pc.removeEventListener('icegatheringstatechange', checkState);
                }
                resolve();
            };

            const checkState = () => {
                if (this.pc && this.pc.iceGatheringState === 'complete') {
                    done();
                }
            };

            if (this.pc) {
                this.pc.addEventListener('icegatheringstatechange', checkState);
                this.pc.onicecandidate = (event) => {
                    if (!event.candidate) {
                        done();
                    }
                };
            }

            setTimeout(done, 5000);
        });
    }

    bindDataChannelEvents(channel) {
        channel.onopen = () => {
            this.connectionState = 'connected';
            if (window.__GAME__ && window.__GAME__.multiplayer) {
                window.__GAME__.multiplayer.connectionState = 'connected';
            }

            if (window.__GAME__ && typeof window.__GAME__._setupRemotePlayer === 'function') {
                window.__GAME__._setupRemotePlayer();
            }

            if (window.__GAME__ && window.__GAME__.uiController) {
                window.__GAME__.uiController.hideAllOverlays();
            }
            const hud = document.getElementById('hud-container');
            if (hud) hud.style.display = 'flex';
            if (window.__GAME__) {
                window.__GAME__.startGame();
            }
        };

        channel.onclose = () => {
            this.handleDisconnect();
        };

        channel.onerror = () => {
            this.handleDisconnect();
        };

        channel.onmessage = (event) => {
            if (this.syncManager) {
                this.syncManager.receiveMessage(event.data);
            }
        };
    }

    send(data) {
        if (this.dataChannel && this.dataChannel.readyState === 'open') {
            this.dataChannel.send(data);
        }
    }

    handleDisconnect() {
        this.connectionState = 'disconnected';
        if (this.dataChannel) {
            try { this.dataChannel.close(); } catch(e) {}
            this.dataChannel = null;
        }
        if (this.pc) {
            try { this.pc.close(); } catch(e) {}
            this.pc = null;
        }

        if (window.__GAME__ && window.__GAME__.multiplayer) {
            window.__GAME__.multiplayer.connectionState = 'disconnected';
        }

        const connOverlay = document.getElementById('connection-lost-overlay');
        if (connOverlay) {
            connOverlay.style.display = 'flex';
        }

        const overlays = ['main-menu-overlay', 'host-game-overlay', 'join-game-overlay', 'game-completed-overlay', 'game-over-overlay'];
        overlays.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });
        const signalingContainer = document.getElementById('signaling-container');
        if (signalingContainer) signalingContainer.style.display = 'none';
    }
}

export default PeerConnectionManager;
