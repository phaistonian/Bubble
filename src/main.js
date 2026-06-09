import { Engine } from './game/Engine.js';

function init() {
    const engine = new Engine();
    engine.init();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
