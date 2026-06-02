// 1. የ Firebase Background Service Worker ቤተ-መጻሕፍትን (Libraries) ማምጣት
importScripts("https://www.gstatic.com/firebasejs/10.8.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.8.1/firebase-messaging-compat.js");

// 2. የ EA Youth Union Firebase Configuration (የሰጠኸኝን ትክክለኛ መረጃ በመጠቀም)
firebase.initializeApp({
    apiKey: "AIzaSyBERVjtc0sX_douQdDRL8amgLkbf9Rnvqs",
    projectId: "ea-youth-union-d22b1",
    messagingSenderId: "712139060952",
    appId: "1:712139060952:web:56553176494e3f4e8689ad"
});

const messaging = firebase.messaging();

// 3. አፕሊኬሽኑ ዝግ (Background/Terminated) ሲሆን Notification ሲመጣ የሚያስተናግደው ክፍል
messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Background message received: ', payload);

    const notificationTitle = payload.notification?.title || 'EA Youth Union';
    const notificationOptions = {
        body: payload.notification?.body || 'አዲስ መረጃ አለ',
        // የ Notification አይከን (Icon) እና ባጅ (Badge) - ፎልደሩ ውስጥ መኖራቸውን አረጋግጥ
        icon: '/img/icons/icon-192x192.png',
        badge: '/img/icons/monochrome-badge.png',
        tag: payload.data?.group || 'general', // ተደጋጋሚ ሜሴጆችን Group ለማድረግ
        data: payload.data || {},
        requireInteraction: false
    };

    return self.registration.showNotification(notificationTitle, notificationOptions);
});

// 4. ተጠቃሚው Notification-ኑን ሲጫነው (Click ሲያደርግ) አፑን ከፍቶ ወደሚፈለገው ፔጅ (Deep-link) የሚወስድበት
self.addEventListener('notificationclick', (event) => {
    event.notification.close(); // Notification-ኑን ይዘጋዋል
    
    // በ payload.data ውስጥ deep_link ከተላከ ወደዛ ይወስደዋል፤ ካልሆነ ደግሞ ወደ ዋናው ፔጅ ('/')
    const targetUrl = event.notification.data?.deep_link || '/';

    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            // አፑ Background ላይ ክፍት ከሆነ ወደ ፊት ለፊት (Foreground) ያመጣዋል
            for (let i = 0; i < windowClients.length; i++) {
                const client = windowClients[i];
                if (client.url.includes(self.location.origin) && 'focus' in client) {
                    client.navigate(targetUrl);
                    return client.focus();
                }
            }
            // አፑ ሙሉ በሙሉ ዝግ ከሆነ አዲስ Window/App ከፍቶ ሊንኩን ያስነብባል
            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
        })
    );
});
