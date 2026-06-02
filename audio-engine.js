class EnterpriseAudioEngine {
    constructor() {
        this.audio = new Audio();
        this.playlist = [];
        this.currentIndex = 0;
        this.isPlaying = false;

        // የኦዲዮ ክስተቶችን (Audio Events) መከታተያ ማስተካከያ
        this.initAudioListeners();
    }

    // 1. ፕሌይሊስት (የመዝሙር/የድምፅ ዝርዝር) ወደ ኢንጂኑ ለመጫን
    loadPlaylist(tracks, startIndex = 0) {
        if (!Array.isArray(tracks) || tracks.length === 0) return;
        this.playlist = tracks;
        this.currentIndex = startIndex;
        this.loadTrack(this.currentIndex);
    }

    // 2. የተመረጠውን ድምፅ ብቻ ለይቶ ለማዘጋጀት
    loadTrack(index) {
        if (index < 0 || index >= this.playlist.length) return;
        
        this.currentIndex = index;
        const currentTrack = this.playlist[this.currentIndex];
        
        this.audio.src = currentTrack.url;
        this.audio.load();

        // Lock-screen ማሳያውን አዲስ በገባው ዘፈን መረጃ ማደስ
        this.updateLockScreenControls(currentTrack);
    }

    // 3. ድምፅ ለማጫወት እና ለማቆም (Play / Pause)
    togglePlay() {
        if (this.playlist.length === 0) return;

        if (this.isPlaying) {
            this.audio.pause();
        } else {
            // በዘመናዊ ብሮውዘሮች የ Chrome Autoplay ፖሊሲ Error እንዳይፈጥር በ Promise መያዝ አለበት
            this.audio.play()
                .then(() => { this.isPlaying = true; })
                .catch(error => console.error("Play ከተነካ በኋላ Error ተፈጠረ:", error));
        }
    }

    // 4. ወደ ቀጣዩ ድምፅ ለማለፍ (Next)
    next() {
        if (this.playlist.length === 0) return;
        let nextIndex = this.currentIndex + 1;
        if (nextIndex >= this.playlist.length) nextIndex = 0; // ከተጨረሰ ወደ መጀመሪያው ይመለሳል
        this.loadTrack(nextIndex);
        this.audio.play().then(() => { this.isPlaying = true; });
    }

    // 5. ወደ ቀደመው ድምፅ ለመመለስ (Previous)
    previous() {
        if (this.playlist.length === 0) return;
        let prevIndex = this.currentIndex - 1;
        if (prevIndex < 0) prevIndex = this.playlist.length - 1; // ከመጀመሪያው ወደ መጨረሻው ይመለሳል
        this.loadTrack(prevIndex);
        this.audio.play().then(() => { this.isPlaying = true; });
    }

    // 6. የድምፅ ማጫወቻው ሁኔታ ሲቀያየር በ UI ላይ ክስተቶችን ለማሳወቅ
    initAudioListeners() {
        this.audio.addEventListener('play', () => {
            this.isPlaying = true;
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = "playing";
            this.dispatchAppEvent('audio-playing', { track: this.playlist[this.currentIndex] });
        });

        this.audio.addEventListener('pause', () => {
            this.isPlaying = false;
            if ('mediaSession' in navigator) navigator.mediaSession.playbackState = "paused";
            this.dispatchAppEvent('audio-paused', { track: this.playlist[this.currentIndex] });
        });

        this.audio.addEventListener('ended', () => {
            // አንድ ድምፅ ሲያልቅ ራሱ በራስ ሰር ወደ ቀጣዩ እንዲያልፍ ማድረግ
            console.log("ድምፅ አልቋል፣ ወደ ቀጣዩ በመቀየር ላይ...");
            this.next();
        });

        this.audio.addEventListener('timeupdate', () => {
            // የድምፅ ሰዓቱ ሲሄድ UI ላይ ደቂቃውን ለማሳየት እንዲያገለግል
            this.dispatchAppEvent('audio-timeupdate', {
                currentTime: this.audio.currentTime,
                duration: this.audio.duration || 0
            });
        });
    }

    // 7. ስልክ ሎክ ሲሆን ማሳወቂያ ሰሌዳ ላይ አፑን ለመቆጣጠር (Media Session API)
    updateLockScreenControls(track) {
        if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: track.title || 'ያልታወቀ ርዕስ',
                artist: track.artist || 'EA Youth Union',
                album: 'EA Youth App',
                artwork: [
                    { src: track.cover || '/img/icons/icon-192x192.png', sizes: '192x192', type: 'image/png' },
                    { src: track.cover || '/img/icons/icon-512x512.png', sizes: '512x512', type: 'image/png' }
                ]
            });

            // በ Lock Screen ላይ የሚመጡ በተኖችን ማስተሳሰር
            navigator.mediaSession.setActionHandler('play', () => this.togglePlay());
            navigator.mediaSession.setActionHandler('pause', () => this.togglePlay());
            navigator.mediaSession.setActionHandler('previoustrack', () => this.previous());
            navigator.mediaSession.setActionHandler('nexttrack', () => this.next());
            
            // ወደ ፊት እና ወደ ኋላ መውሰጃ (Seek)
            navigator.mediaSession.setActionHandler('seekto', (details) => {
                if (details.fastSeek && 'fastSeek' in this.audio) {
                    this.audio.fastSeek(details.seekTime);
                    return;
                }
                this.audio.currentTime = details.seekTime;
            });
        }
    }

    // የውስጥ Custom Event መፍጠሪያ (UI ፋይሎች የሙዚቃውን መጫወት በቀላሉ እንዲያውቁ)
    dispatchAppEvent(eventName, detail) {
        const event = new CustomEvent(eventName, { detail });
        window.dispatchEvent(event);
    }
}

// ክላሱን Initialize አድርጎ በግሎባል ደረጃ መጠቀም እንዲቻል ማድረግ
window.AudioEngine = new EnterpriseAudioEngine();
