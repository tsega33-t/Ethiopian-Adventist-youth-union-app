import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getMessaging, getToken, onMessage } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-messaging.js";

const firebaseConfig = {
    apiKey: "AIzaSyBERVjtc0sX_douQdDRL8amgLkbf9Rnvqs",
    authDomain: "ea-youth-union-d22b1.firebaseapp.com",
    databaseURL: "https://ea-youth-union-d22b1-default-rtdb.firebaseio.com",
    projectId: "ea-youth-union-d22b1",
    storageBucket: "ea-youth-union-d22b1.firebasestorage.app",
    messagingSenderId: "712139060952",
    appId: "1:712139060952:web:56553176494e3f4e8689ad"
};

class EnterpriseFirebaseManager {
    constructor() {
        this.app = null;
        this.messaging = null;
        // አፕሊኬሽኑ በስልክ (Native App) ነው ወይስ በብሮውዘር (PWA) የተከፈተው የሚለውን ለመለየት
        this.isNative = !!window.cordova;
    }

    async init() {
        if (this.isNative) {
            this.initNativeCordova();
        } else {
            await this.initPWAMessaging();
        }
    }

    initNativeCordova() {
        // Cordova ፕለጊኖች ዝግጁ ሲሆኑ የሚሰራ
        document.addEventListener("deviceready", () => {
            if (!window.FirebasePlugin) {
                console.warn("FirebasePlugin አልተገኘም! ፕለጊኑ መጫኑን አረጋግጥ።");
                return;
            }

            // Crashlytics (Error መቆጣጠሪያ) ማብራት
            window.FirebasePlugin.setCrashlyticsCollectionEnabled(true);
            
            // የ FCM Token መቀበል (ለ Notification መላኪያ)
            window.FirebasePlugin.getToken((token) => {
                this.syncTokenWithServer(token, 'android_native');
            }, (error) => console.error("Native Token Error:", error));

            // Token Update ሲደረግ
            window.FirebasePlugin.onTokenRefresh((token) => {
                this.syncTokenWithServer(token, 'android_native');
            }, (error) => console.error("Token Refresh Error:", error));

            // አፑ ክፍት (Foreground) እያለ Notification ሲመጣ
            window.FirebasePlugin.onMessageReceived((message) => {
                console.log("አዲስ መልዕክት ደርሷል (Native):", message);
                if (message.messageType === "notification") {
                    this.handleNativeNotification(message);
                } else {
                    this.handleSilentDataPush(message);
                }
            });
        }, false);
    }

    async initPWAMessaging() {
        try {
            this.app = initializeApp(firebaseConfig);
            
            // Service Worker መኖሩን ማረጋገጥ
            if ('serviceWorker' in navigator) {
                const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
                this.messaging = getMessaging(this.app);
                
                // PWA Token መቀበያ (VAPID Key እዚህ ጋር አስገባ)
                const currentToken = await getToken(this.messaging, { 
                    vapidKey: "YOUR_PUBLIC_VAPID_KEY_HERE", // ከ Firebase Console Web Push Certificates ላይ አምጥተህ ቀይረው
                    serviceWorkerRegistration: registration 
                });

                if (currentToken) {
                    this.syncTokenWithServer(currentToken, 'pwa');
                }

                // አፑ PWA ላይ ክፍት (Foreground) እያለ Notification ሲመጣ
                onMessage(this.messaging, (payload) => {
                    console.log("አዲስ መልዕክት ደርሷል (PWA Foreground): ", payload);
                    this.handlePWAForeground(payload);
                });
            }
        } catch (error) {
            console.error("PWA Messaging Initialization Failed:", error);
        }
    }

    syncTokenWithServer(token, platform) {
        // ቶከኑን (Token) እና ፕላትፎርሙን (Android/PWA) ወደ ራስህ ሰርቨር (Database) ለመላክ
        const payload = { token, platform, timestamp: Date.now() };
        localStorage.setItem('ea_fcm_token_cache', JSON.stringify(payload));
        
        console.log(`[${platform}] Token Syncing: `, token);
        // እዚህ ጋር ወደ ሰርቨርህ (ለምሳሌ በ Fetch API) የመላክ ኮድ መጨመር ትችላለህ
    }

    handleNativeNotification(message) {
        if (message.tap === "background") {
            // ተጠቃሚው ከ Notification አሞሌ (Tray) ላይ ሲነካው ወደ ሚፈለገው ፔጅ መውሰድ (Deep-link)
            const route = message.deep_link || '/';
            console.log("Navigating to: ", route);
            // window.location.href = route; // (የምትጠቀመውን ራውተር (Router) እዚህ ጋር ጥራ)
        } else {
            // አፑ ክፍት እያለ (Foreground) ከመጣ የውስጥ (In-app) ማሳወቂያ ማሳየት
            alert(`አዲስ መልዕክት: ${message.title}\n${message.body}`);
        }
    }

    handleSilentDataPush(message) {
        // ያለድምጽ እና Notification ሳይታይ ዳታ ሲላክ (Background Sync)
        console.log("Silent Data Push Received, syncing...");
        if (window.OfflineManager) {
            window.OfflineManager.triggerBackgroundSync(message.sync_endpoint);
        }
    }

    handlePWAForeground(payload) {
        // PWA ላይ ክፍት እያለ ከመጣ ማሳወቂያ (Alert/Toast) ማሳየት
        const title = payload.notification?.title || "አዲስ መልዕክት";
        const body = payload.notification?.body || "";
        alert(`አዲስ መረጃ: ${title}\n${body}`);
    }
}

// ክላሱን Initialize አድርጎ ለሌሎች ፋይሎች ክፍት ማድረግ
window.FirebaseManager = new EnterpriseFirebaseManager();
window.FirebaseManager.init();
