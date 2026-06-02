// sw.js - Ultra Pro Enterprise Cache Engine
const CACHE_VERSION = 'EA_YOUTH_UNION_CORE_V10';
const DYNAMIC_CACHE = 'EA_YOUTH_UNION_DYNAMIC_V10';
const MEDIA_CACHE = 'EA_YOUTH_UNION_MEDIA_V10'; // የድምፅ ፋይሎች ማከማቻ

const MAX_DYNAMIC_ITEMS = 50; // የስልኩን ማህደረ ትውስታ ለመቆጠብ

// ዋና ዋና ፋይሎች (ከመስመር ውጭ ወዲያውኑ እንዲከፈቱ) - 'offline.html' ተጨምሯል
const CORE_ASSETS = [
    './',
    './index.html',
    './home.html',
    './choir.html',
    './hyminal.html',
    './lesson.html',
    './live.html',
    './mezmur.html',
    './player.html',
    './sabbath.html',
    './thanks.html',
    './style.css',
    './nav.css',
    './transition.css',
    './ea.js',
    './nav.js',
    './ea-keyboard.js',
    './logo.png',
    './offline.html'
];

// 1. አፕሊኬሽኑ ሲጫን ዋና ዋና ፋይሎችን በቋሚነት መጫን
self.addEventListener('install', (event) => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE_VERSION).then((cache) => {
            console.log('[Service Worker] Core Assets በታማኝነት ተጭነዋል');
            return cache.addAll(CORE_ASSETS);
        })
    );
});

// 2. አሮጌ Cache ን አጥፍቶ በአዲሱ መተካት (የማህደረ ትውስታ ማጽጃ)
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.filter((key) => key !== CACHE_VERSION && key !== DYNAMIC_CACHE && key !== MEDIA_CACHE)
                    .map((key) => caches.delete(key))
            );
        }).then(() => self.clients.claim())
    );
});

// 3. የ Dynamic Cache መጠንን መቆጣጠሪያ (የስልክ ፍጥነት እንዳይቀንስ)
const limitCacheSize = (name, maxItems) => {
    caches.open(name).then((cache) => {
        cache.keys().then((keys) => {
            if (keys.length > maxItems) {
                cache.delete(keys[0]).then(() => limitCacheSize(name, maxItems));
            }
        });
    });
};

// 4. ዋናው የ Fetch (የኔትወርክ ጥያቄዎች) ማስተናገጃ ሞተር
self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);

    // ሀ. የ Firebase Database እና External API ጥያቄዎችን በ Service Worker አናቋርጥም
    if (url.hostname.includes('firebaseio.com') || 
        url.hostname.includes('firestore') || 
        url.hostname.includes('googleapis.com') || 
        url.hostname.includes('firebasestorage.googleapis.com') && !url.pathname.match(/\.(mp3|m4a|wav)$/)) {
        return; 
    }

    // ለ. የድምፅ ፋይሎች (Audio Streams - mp3, m4a) ጥያቄ ከሆነ በልዩ ሁኔታ ማስተናገድ
    if (request.headers.get('range') || url.pathname.match(/\.(mp3|m4a|wav)$/)) {
        event.respondWith(handleAudioFetch(request));
        return;
    }

    // ሐ. ተራ የገጽ ማሰሻ (Navigation/HTML) ጥያቄዎችን ማስተናገድ
    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then((networkResponse) => {
                    // ኔትወርክ ካለ ገጹን በ Dynamic Cache ውስጥ ማደስ
                    const responseClone = networkResponse.clone();
                    caches.open(DYNAMIC_CACHE).then((cache) => cache.put(request, responseClone));
                    return networkResponse;
                })
                .catch(() => {
                    // ሙሉ በሙሉ ኔትወርክ ከጠፋ በመጀመሪያ ከመሸጎጫ (Cache) መፈለግ፣ ካልተገኘ ጸጥተኛውን offline.html መክፈት
                    return caches.match(request).then((cachedResponse) => {
                        return cachedResponse || caches.match('./offline.html');
                    });
                })
        );
        return;
    }

    // መ. የ "Stale-While-Revalidate" ሲስተም (ለፎቶዎች፣ ለስክሪፕቶች እና ለ-CSS)
    event.respondWith(
        caches.match(request).then((cachedResponse) => {
            const networkFetch = fetch(request).then((networkResponse) => {
                if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
                    const responseClone = networkResponse.clone();
                    caches.open(DYNAMIC_CACHE).then((cache) => {
                        cache.put(request, responseClone);
                        limitCacheSize(DYNAMIC_CACHE, MAX_DYNAMIC_ITEMS);
                    });
                }
                return networkResponse;
            }).catch(() => {
                // ኔትወርክ ሲቋረጥ ኤረር እንዳይፈጠር መከላከል
                return null;
            });

            return cachedResponse || networkFetch;
        })
    );
});

// 5. ለ Spotify-Level መዝሙር ማጫወቻ የተሰራ የ Range Request ማስተናገጃ ፈንክሽን
async function handleAudioFetch(request) {
    const cache = await caches.open(MEDIA_CACHE);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
        // ኦዲዮው አስቀድሞ ካለ እና ስልኩ ወደ ፊት/ወደ ኋላ መውሰጃ (Range) ከጠየቀ ቆርሶ መስጠት
        if (request.headers.has('range')) {
            return generateRangeResponse(request, cachedResponse);
        }
        return cachedResponse;
    }

    // በካሽ ውስጥ ከሌለ ከኢንተርኔት ማውረድ እና ወደ ሚዲያ ካሽ ማስገባት
    try {
        const networkResponse = await fetch(request);
        if (networkResponse.status === 200 || networkResponse.status === 206) {
            const responseClone = networkResponse.clone();
            cache.put(request, responseClone);
        }
        return networkResponse;
    } catch (error) {
        // ኢንተርኔት በሌለበት ሰዓት ዝግጁ የሆነ አጭር ባዶ ኦዲዮ Response መመለስ (አፑ እንዳይዘጋ)
        return new Response('', { status: 408, statusText: 'Network Timeout' });
    }
}

// 6. የኦዲዮ ፋይልን በባይት (Bytes) ከፍሎ ለስልኩ ሚዲያ ማጫወቻ የሚያስተላልፍ ሞተር
async function generateRangeResponse(request, response) {
    const arrayBuffer = await response.arrayBuffer();
    const rangeHeader = request.headers.get('range');
    const bytesMatch = rangeHeader.match(/bytes=(\d+)-(\d*)/);
    
    if (!bytesMatch) return response;

    const start = Number(bytesMatch[1]);
    const end = bytesMatch[2] ? Number(bytesMatch[2]) : arrayBuffer.byteLength - 1;

    const slicedBuffer = arrayBuffer.slice(start, end + 1);

    return new Response(slicedBuffer, {
        status: 206,
        statusText: 'Partial Content',
        headers: {
            'Content-Range': `bytes ${start}-${end}/${arrayBuffer.byteLength}`,
            'Content-Length': end - start + 1,
            'Content-Type': response.headers.get('Content-Type') || 'audio/mpeg',
            'Accept-Ranges': 'bytes'
        }
    });
}
