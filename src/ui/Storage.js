export class Storage {
    static getHighScores() {
        let list = [];
        try {
            list = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
            if (!Array.isArray(list)) list = [];
        } catch (e) {
            list = [];
        }

        // Combine with temp memory if any
        if (typeof window !== 'undefined' && window.__GAME__ && window.__GAME__.highScoresTempMemory) {
            // Avoid duplicating elements that might already be in both lists
            window.__GAME__.highScoresTempMemory.forEach(tempItem => {
                if (!list.some(item => item.name === tempItem.name && item.score === tempItem.score)) {
                    list.push(tempItem);
                }
            });
        }

        // Sort descending by score, alphabetical by name on tie
        list.sort((a, b) => {
            if (b.score !== a.score) {
                return b.score - a.score;
            }
            return (a.name || '').localeCompare(b.name || '');
        });

        return list;
    }

    static saveHighScore(name, scoreVal) {
        // Sanitize (escape HTML tags) and truncate to 3 characters, uppercase
        const sanitized = (name || 'AAA')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#x27;')
            .replace(/\//g, '&#x2F;')
            .substring(0, 3)
            .toUpperCase();
        
        const newRecord = { name: sanitized, score: scoreVal };

        try {
            // Test if localStorage is full or writes throw
            let list = [];
            try {
                list = JSON.parse(localStorage.getItem('bubble_high_scores') || '[]');
                if (!Array.isArray(list)) list = [];
            } catch (e) {
                list = [];
            }
            list.push(newRecord);
            list.sort((a, b) => b.score - a.score);
            list = list.slice(0, 10);
            localStorage.setItem('bubble_high_scores', JSON.stringify(list));
        } catch (e) {
            // Quota Exceeded or other localStorage error: save to temp memory fallback
            if (typeof window !== 'undefined' && window.__GAME__) {
                if (!window.__GAME__.highScoresTempMemory) {
                    window.__GAME__.highScoresTempMemory = [];
                }
                window.__GAME__.highScoresTempMemory.push(newRecord);
            }
        }
        return newRecord;
    }

    getHighScores() {
        return Storage.getHighScores();
    }

    saveHighScore(name, scoreVal) {
        return Storage.saveHighScore(name, scoreVal);
    }
}

export default Storage;
