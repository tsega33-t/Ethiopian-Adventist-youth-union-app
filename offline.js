// offline.js - Ultra Pro Network & Queue Engine
class EnterpriseOfflineManager {
    constructor() {
        this.isOnline = navigator.onLine;
        this.queueKey = 'ea_youth_offline_queue';
        
        this.initNetworkData();
        this.initListeners();
    }

    // 1. የአሁኑን የኔትወርክ ሁኔታ መፈተሻ
    initNetworkData() {
        this.handleNetworkChange(navigator.onLine);
    }

    // 2. ኢንተርኔት ሲመጣ እና ሲጠፋ የሚሰሩ ክስተቶች (Listeners)
    initListeners() {
        window.addEventListener('online', () => this.handleNetworkChange(true));
        window.addEventListener('offline', () => this.handleNetworkChange(false));
    }

    // 3. የኔትወርክ ለውጥ ሲኖር ሁኔታዎችን ማስተናገጃ
    handleNetworkChange(status) {
        this.isOnline = status;
        console.log(`[Offline Manager] የኔትወርክ ሁኔታ: ${status ? 'ኦንላይን (Online)' : 'ኦፍላይን (Offline)'}`);

        if (status) {
            // ኢንተርኔት ሲመጣ በኦፍላይን የተቋጠሩ ስራዎችን ወደ ሰርቨር መላክ
            this.processOfflineQueue();
            
            // ያንተ የቆዩ የ HTML ፋይሎች ኢንተርኔት መምጣቱን እንዲያውቁ Event መላክ
            window.dispatchEvent(new CustomEvent('app-online', { detail: { timestamp: Date.now() } }));
        } else {
            // ያንተ የቆዩ የ HTML ፋይሎች ኢንተርኔት መጥፋቱን አውቀው የራሳቸውን UI እንዲያሳዩ Event መላክ
            window.dispatchEvent(new CustomEvent('app-offline', { detail: { timestamp: Date.now() } }));
        }
    }

    // 4. ኢንተርኔት በሌለበት ሰዓት የተሰሩ ስራዎችን (Requests) ወደ ማህደር (Queue) መጨመሪያ
    async queueRequest(endpoint, method = 'POST', data = {}) {
        console.warn(`[Offline Manager] ኢንተርኔት ስለሌለ ይህ ጥያቄ ወደ ማህደር ተላኳል: ${endpoint}`);
        
        const queue = this.getQueue();
        const newItem = {
            id: `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            endpoint,
            method,
            data,
            timestamp: Date.now()
        };

        queue.push(newItem);
        localStorage.setItem(this.queueKey, JSON.stringify(queue));
        
        // አፑ ውስጥ ላለ UI ማሳወቂያ ለመስጠት
        window.dispatchEvent(new CustomEvent('queue-updated', { detail: { queueLength: queue.length } }));
    }

    // 5. ከማህደሩ ውስጥ የተቋጠሩትን መረጃዎች ማውጫ
    getQueue() {
        const savedQueue = localStorage.getItem(this.queueKey);
        return savedQueue ? JSON.parse(savedQueue) : [];
    }

    // 6. ኢንተርኔት ሲመጣ በጀርባ የተቋጠሩትን ስራዎች በሙሉ ወደ ሰርቨር መላኪያ (Background Sync)
    async processOfflineQueue() {
        const queue = this.getQueue();
        if (queue.length === 0) return;

        console.log(`[Offline Manager] ${queue.length} የተቋጠሩ ስራዎችን ወደ ሰርቨር በመላክ ላይ...`);

        // እያንዳንዱን የተቋጠረ ስራ በቅደም ተከተል መላክ (FIFO - First In First Out)
        for (const item of queue) {
            try {
                const response = await fetch(item.endpoint, {
                    method: item.method,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(item.data)
                });

                if (response.ok) {
                    console.log(`[Offline Manager] ስራው በተሳካ ሁኔታ ተልኳል ID: ${item.id}`);
                    this.removeFromQueue(item.id);
                }
            } catch (error) {
                console.error(`[Offline Manager] የተቋጠረውን መረጃ ለመላክ ሲሞከር አልተሳካም (ወደ ቀጣዩ ግንኙነት ይተላለፋል):`, error);
                break; // አንድ ስህተት ካጋጠመ የኔትወርክ ችግር ሊሆን ስለሚችል ቀሪዎቹን ለሌላ ጊዜ ማቆየት
            }
        }
    }

    // 7. በተሳካ ሁኔታ የተላከን መረጃ ከማህደሩ ማጽጃ
    removeFromQueue(id) {
        let queue = this.getQueue();
        queue = queue.filter(item => item.id !== id);
        localStorage.setItem(this.queueKey, JSON.stringify(queue));
    }

    // 8. ከ Firebase Silent Push የመጣ የጀርባ ማመሳሰል ትዕዛዝ ሲደርሰው (ለ Background Sync)
    triggerBackgroundSync(specificEndpoint) {
        if (this.isOnline) {
            console.log(`[Offline Manager] በ Firebase ትዕዛዝ የጀርባ ዳታ ማመሳሰል ተጀምሯል...`);
            this.processOfflineQueue();
        }
    }
}

// ክላሱን Initialize አድርጎ በግሎባል ደረጃ ዝግጁ ማድረግ
window.OfflineManager = new EnterpriseOfflineManager();
