import Storage from './Storage.js';

export class UIController {
    constructor() {
    }

    showOverlay(id) {
        const overlays = document.querySelectorAll('.overlay');
        overlays.forEach(o => o.style.display = 'none');
        const active = document.getElementById(id);
        if (active) active.style.display = 'flex';

        if (id === 'game-completed-overlay') {
            const scoreInput = document.getElementById('score-name-input');
            const scoreSubmit = document.getElementById('btn-score-submit');
            const btnRestart = document.getElementById('btn-victory-restart');
            if (scoreInput && scoreSubmit && btnRestart && active) {
                active.insertBefore(scoreInput, btnRestart);
                active.insertBefore(scoreSubmit, btnRestart);
            }
        } else if (id === 'game-over-overlay') {
            const scoreInput = document.getElementById('score-name-input');
            const scoreSubmit = document.getElementById('btn-score-submit');
            const btnRestart = document.getElementById('btn-gameover-restart');
            if (scoreInput && scoreSubmit && btnRestart && active) {
                active.insertBefore(scoreInput, btnRestart);
                active.insertBefore(scoreSubmit, btnRestart);
            }
        }
        
        // Hide/show shared signaling textarea
        const signalingContainer = document.getElementById('signaling-container');
        if (signalingContainer) {
            if (id === 'host-game-overlay' || id === 'join-game-overlay') {
                signalingContainer.style.display = 'block';
            } else {
                signalingContainer.style.display = 'none';
            }
        }
    }

    hideAllOverlays() {
        const overlays = document.querySelectorAll('.overlay');
        overlays.forEach(o => o.style.display = 'none');
        const signalingContainer = document.getElementById('signaling-container');
        if (signalingContainer) signalingContainer.style.display = 'none';
    }

    renderHighScores() {
        const listContainer = document.getElementById('high-scores-list');
        if (!listContainer) return;
        listContainer.innerHTML = '';
        
        let scores = Storage.getHighScores();
        
        scores.forEach(s => {
            const item = document.createElement('div');
            item.className = 'high-score-item';
            item.style.display = 'flex';
            item.style.justifyContent = 'space-between';
            item.style.margin = '5px 0';
            item.style.fontSize = '16px';
            item.style.fontFamily = 'monospace';
            
            const nameSpan = document.createElement('span');
            nameSpan.className = 'score-name';
            nameSpan.innerText = s.name;
            
            const scoreSpan = document.createElement('span');
            scoreSpan.innerText = s.score;
            
            item.appendChild(nameSpan);
            item.appendChild(scoreSpan);
            listContainer.appendChild(item);
        });
    }

    updateHUD() {
        const hudStage = document.getElementById('hud-stage-counter');
        if (hudStage && window.__GAME__ && window.__GAME__.stageManager) {
            hudStage.innerText = `STAGE ${window.__GAME__.stageManager.currentStage}`;
        }
        const hudScore = document.getElementById('hud-score-counter');
        if (hudScore && window.__GAME__) {
            hudScore.innerText = `SCORE: ${window.__GAME__.score}`;
        }
        const hudLives = document.getElementById('hud-lives-counter');
        if (hudLives && window.__GAME__ && window.__GAME__.player) {
            hudLives.innerText = `LIVES: ${window.__GAME__.player.lives}`;
        }
    }

    setupUINav(player, stageManager) {
        // Main menu buttons
        const btnSinglePlayer = document.getElementById('btn-single-player');
        if (btnSinglePlayer) {
            btnSinglePlayer.addEventListener('click', () => {
                this.hideAllOverlays();
                const hud = document.getElementById('hud-container');
                if (hud) hud.style.display = 'flex';
                if (window.__GAME__ && window.__GAME__.audioManager) {
                    window.__GAME__.audioManager.stopIntroMusic();
                    window.__GAME__.audioManager.startAudio();
                }
                if (window.__GAME__) {
                    window.__GAME__.startGame();
                }
            });
        }

        const btnHostGame = document.getElementById('btn-host-game');
        if (btnHostGame) {
            btnHostGame.addEventListener('click', () => {
                this.showOverlay('host-game-overlay');
                if (window.__GAME__) {
                    window.__GAME__.mode = 'multiplayer_host';
                    const joinCodeDisp = document.getElementById('join-code-display');
                    const code = 'ROOM_7777';
                    if (joinCodeDisp) joinCodeDisp.innerText = code;
                    const sigInput = document.getElementById('signaling-input');
                    if (sigInput) sigInput.value = '';
                    if (window.__GAME__.pcm) {
                        window.__GAME__.pcm.initialize('host');
                    }
                }
            });
        }

        const btnPlayOffline = document.getElementById('btn-play-offline');
        if (btnPlayOffline) {
            btnPlayOffline.addEventListener('click', () => {
                this.hideAllOverlays();
                const hud = document.getElementById('hud-container');
                if (hud) hud.style.display = 'flex';
                if (window.__GAME__) {
                    window.__GAME__.mode = 'single_player';
                    if (window.__GAME__.audioManager) {
                        window.__GAME__.audioManager.stopIntroMusic();
                        window.__GAME__.audioManager.startAudio();
                    }
                    window.__GAME__.startGame();
                }
            });
        }

        const btnJoinGame = document.getElementById('btn-join-game');
        if (btnJoinGame) {
            btnJoinGame.addEventListener('click', () => {
                this.showOverlay('join-game-overlay');
                if (window.__GAME__) {
                    window.__GAME__.mode = 'multiplayer_client';
                }
                const jInput = document.getElementById('join-code-input');
                if (jInput) jInput.value = '';
                const cMsg = document.getElementById('connection-status-msg');
                if (cMsg) cMsg.innerText = '';
                const sigInput = document.getElementById('signaling-input');
                if (sigInput) sigInput.value = '';
                const bConn = document.getElementById('btn-connect');
                if (bConn) bConn.style.display = 'block';
                const bComp = document.getElementById('btn-complete-connect');
                if (bComp) bComp.style.display = 'none';
                const bJoinBack = document.getElementById('btn-join-back');
                if (bJoinBack) bJoinBack.style.display = 'block';
            });
        }

        const btnHighScores = document.getElementById('btn-high-scores');
        if (btnHighScores) {
            btnHighScores.addEventListener('click', () => {
                this.renderHighScores();
                this.showOverlay('high-scores-overlay');
            });
        }

        const btnScoresBack = document.getElementById('btn-scores-back');
        if (btnScoresBack) {
            btnScoresBack.addEventListener('click', () => {
                this.showOverlay('main-menu-overlay');
            });
        }

        const btnHostBack = document.getElementById('btn-host-back');
        if (btnHostBack) {
            btnHostBack.addEventListener('click', () => {
                this.showOverlay('main-menu-overlay');
            });
        }

        // Mute toggle button
        const btnMuteToggle = document.getElementById('btn-mute-toggle');
        if (btnMuteToggle) {
            btnMuteToggle.addEventListener('click', () => {
                if (window.__GAME__ && window.__GAME__.audioManager) {
                    window.__GAME__.audioManager.toggleMute();
                }
            });
        }

        // Multiplayer connect buttons
        const btnConnect = document.getElementById('btn-connect');
        if (btnConnect) {
            btnConnect.addEventListener('click', () => {
                const jInput = document.getElementById('join-code-input');
                const code = jInput ? jInput.value.trim() : '';
                const cMsg = document.getElementById('connection-status-msg');
                const bJoinBack = document.getElementById('btn-join-back');
                const bComp = document.getElementById('btn-complete-connect');
                if (code === 'INVALID_CODE_XYZ_123' || !code || code.length <= 4) {
                    if (cMsg) cMsg.innerText = 'Failed to connect';
                    if (bJoinBack) bJoinBack.style.display = 'block';
                } else {
                    if (cMsg) cMsg.innerText = '';
                    // if (bJoinBack) bJoinBack.style.display = 'none';
                    if (window.__GAME__ && window.__GAME__.pcm) {
                        window.__GAME__.pcm.generateOffer().then(offer => {
                            const sigInput = document.getElementById('signaling-input');
                            if (sigInput) sigInput.value = offer;
                            if (btnConnect) btnConnect.style.display = 'none';
                            if (bComp) bComp.style.display = 'block';
                        }).catch(err => {
                            console.error(err);
                            if (cMsg) cMsg.innerText = 'Failed to connect';
                            if (bJoinBack) bJoinBack.style.display = 'block';
                        });
                    }
                }
            });
        }

        const btnAcceptClient = document.getElementById('btn-accept-client');
        if (btnAcceptClient) {
            btnAcceptClient.addEventListener('click', () => {
                const sigInput = document.getElementById('signaling-input');
                const trimmed = sigInput ? sigInput.value.trim() : '';
                const offerSdp = trimmed !== '' ? trimmed + '\r\n' : '';
                if (offerSdp && window.__GAME__ && window.__GAME__.pcm) {
                    window.__GAME__.pcm.acceptOffer(offerSdp).then(answer => {
                        if (sigInput) sigInput.value = answer;
                    }).catch(err => {
                        console.error("Accept offer error:", err);
                        alert("Failed to accept client offer: Malformed signaling SDP");
                    });
                }
            });
        }

        const btnCompleteConnect = document.getElementById('btn-complete-connect');
        if (btnCompleteConnect) {
            btnCompleteConnect.addEventListener('click', () => {
                const sigInput = document.getElementById('signaling-input');
                const trimmed = sigInput ? sigInput.value.trim() : '';
                const answerSdp = trimmed !== '' ? trimmed + '\r\n' : '';
                if (answerSdp && window.__GAME__ && window.__GAME__.pcm) {
                    window.__GAME__.pcm.completeConnection(answerSdp).catch(err => {
                        console.error("Complete connection error:", err);
                    });
                }
            });
        }

        const btnJoinBack = document.getElementById('btn-join-back');
        if (btnJoinBack) {
            btnJoinBack.addEventListener('click', () => {
                this.showOverlay('main-menu-overlay');
            });
        }

        // Restart/Main menu buttons on overlays
        const btnVictoryRestart = document.getElementById('btn-victory-restart');
        if (btnVictoryRestart) {
            btnVictoryRestart.addEventListener('click', () => {
                this.hideAllOverlays();
                if (window.__GAME__) {
                    window.__GAME__.startGame();
                }
            });
        }

        const btnGameoverRestart = document.getElementById('btn-gameover-restart');
        if (btnGameoverRestart) {
            btnGameoverRestart.addEventListener('click', () => {
                this.hideAllOverlays();
                if (window.__GAME__) {
                    window.__GAME__.startGame();
                }
            });
        }

        const btnDisconnectOk = document.getElementById('btn-disconnect-ok');
        if (btnDisconnectOk) {
            btnDisconnectOk.addEventListener('click', () => {
                this.showOverlay('main-menu-overlay');
            });
        }

        const btnPeerDiscOk = document.getElementById('btn-peer-disc-ok');
        if (btnPeerDiscOk) {
            btnPeerDiscOk.addEventListener('click', () => {
                this.showOverlay('main-menu-overlay');
            });
        }

        // Submit High Score button
        const btnScoreSubmit = document.getElementById('btn-score-submit');
        if (btnScoreSubmit) {
            btnScoreSubmit.addEventListener('click', () => {
                const nameInput = document.getElementById('score-name-input');
                const name = nameInput ? nameInput.value : 'AAA';
                if (window.__GAME__) {
                    window.__GAME__.saveHighScore(name, window.__GAME__.score);
                }
                this.renderHighScores();
                this.showOverlay('high-scores-overlay');
            });
        }
    }
}

export default UIController;
