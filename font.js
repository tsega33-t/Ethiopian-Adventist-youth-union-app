/**
 * EA Youth Union - Enterprise Mobile Audio Engine
 * [Native PWA Grade: Silent Orientation Lock, Advanced MediaSession, Background Playback, Queue Ready]
 */

(function () {
    'use strict';

    // --- 1. PWA Viewport & Environment Configuration ---
    const configureViewport = () => {
        let metaViewport = document.querySelector('meta[name="viewport"]');
        if (!metaViewport) {
            metaViewport = document.createElement('meta');
            metaViewport.name = 'viewport';
            document.head.appendChild(metaViewport);
        }
        metaViewport.setAttribute(
            'content', 
            'width=device-width, initial-scale=1.0, maximum-scale=5.0, user-scalable=yes, viewport-fit=cover'
        );
    };

    // --- 2. Silent Native Orientation Lock ---
    const enforcePortraitOrientation = async () => {
        try {
            if (screen.orientation && typeof screen.orientation.lock === 'function') {
                await screen.orientation.lock('portrait');
            }
        } catch (e) {
            // Silently fail: Enforced natively where permitted (PWA/Fullscreen), gracefully ignored otherwise
        }
    };

    // --- 3. Enterprise-Grade Audio Engine ---
    class EAAudioEngine {
        constructor() {
            this.audio = new Audio();
            this.audio.preload = "auto";
            this.audio.crossOrigin = "anonymous";
            
            this.state = {
                isPlaying: false,
                isUnlocked: false,
                isBuffering: false,
                hasError: false,
                userIntent: false 
            };

            this.queue = [];
            this.currentIndex = -1;
            this.lastPositionSync = 0;
            this.syncThrottleMs = 4000; 

            this.currentMetadata = {
                title: "የኢትዮጵያ ወጣቶች ህብረት",
                artist: "EA Youth Union Choir",
                album: "EA Premium Library",
                artwork: "logo.png"
            };

            this._boundEvents = new Map();
            
            this._initializeEngine();
        }

        _initializeEngine() {
            this._bindAudioEvents();
            this._setupAutoplayUnlocker();
            this._initLifecycleHandling();
            this.setupMediaSession();
        }

        // --- Event Management ---
        
        _addEventListenerSafe(target, event, handler, options = false) {
            const boundHandler = handler.bind(this);
            this._boundEvents.set(`${event}_${target.constructor.name}`, { target, event, boundHandler, options });
            target.addEventListener(event, boundHandler, options);
        }

        _bindAudioEvents() {
            this._addEventListenerSafe(this.audio, 'play', () => this._handleStateChange('playing'));
            this._addEventListenerSafe(this.audio, 'playing', () => this._handleStateChange('playing'));
            this._addEventListenerSafe(this.audio, 'pause', () => this._handleStateChange('paused'));
            this._addEventListenerSafe(this.audio, 'waiting', () => this._handleStateChange('buffering'));
            this._addEventListenerSafe(this.audio, 'stalled', () => this._handleStateChange('buffering'));
            this._addEventListenerSafe(this.audio, 'canplay', () => {
                this.state.isBuffering = false;
                if (this.state.userIntent) this.play();
            });
            this._addEventListenerSafe(this.audio, 'ended', this.playNext);
            this._addEventListenerSafe(this.audio, 'error', this._handleAudioError);
            this._addEventListenerSafe(this.audio, 'loadedmetadata', this.updatePositionState);
            this._addEventListenerSafe(this.audio, 'timeupdate', this._throttlePositionSync);
        }

        _setupAutoplayUnlocker() {
            this.unlockHandler = () => {
                if (!this.state.isUnlocked) {
                    const unlockPromise = this.audio.play();
                    if (unlockPromise !== undefined) {
                        unlockPromise.then(() => {
                            this.audio.pause();
                            this.state.isUnlocked = true;
                            this._removeUnlockers();
                        }).catch(() => {
                            // Suppress DOMException for pending play requests
                        });
                    }
                }
            };

            const options = { once: true, passive: true };
            ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(evt => {
                document.addEventListener(evt, this.unlockHandler, options);
            });
        }

        _removeUnlockers() {
            ['pointerdown', 'touchstart', 'click', 'keydown'].forEach(evt => {
                document.removeEventListener(evt, this.unlockHandler);
            });
        }

        _initLifecycleHandling() {
            this._addEventListenerSafe(document, 'visibilitychange', () => {
                // Ensure MediaSession heartbeat remains active when backgrounded
                if (document.hidden && this.state.isPlaying) {
                    this._syncMediaSessionState("playing");
                    this.updatePositionState();
                }
            });
            
            // Interruption recovery map (e.g., resuming after phone call if OS permits)
            this._addEventListenerSafe(navigator.mediaSession, 'change', () => {
                 this.updatePositionState();
            });
        }

        // --- Core Playback API ---

        loadTrack(url, metadata = null, autoPlay = true) {
            this.state.userIntent = autoPlay;
            this.state.hasError = false;

            if (metadata) {
                this.currentMetadata = { ...this.currentMetadata, ...metadata };
            }
            
            this.audio.src = url;
            this.audio.load();
            this.setupMediaSession();
            
            if (autoPlay || this.state.isUnlocked) {
                this.play();
            }
        }

        async play() {
            this.state.userIntent = true;
            try {
                await this.audio.play();
            } catch (err) {
                console.warn("[EAAudioEngine] Playback deferred: User interaction required.");
                this._syncMediaSessionState("paused");
            }
        }

        pause() {
            this.state.userIntent = false;
            this.audio.pause();
        }

        togglePlay() {
            this.state.isPlaying ? this.pause() : this.play();
        }

        stop() {
            this.pause();
            this.seek(0);
            this._syncMediaSessionState("none");
        }

        seek(seconds) {
            if (this.audio.duration && Number.isFinite(this.audio.duration)) {
                this.audio.currentTime = Math.max(0, Math.min(seconds, this.audio.duration));
                this.updatePositionState();
            }
        }

        seekBy(offset) {
            this.seek(this.audio.currentTime + offset);
        }

        // --- Queue Management (Future-Ready Architecture) ---

        setQueue(tracks) {
            if (Array.isArray(tracks)) {
                this.queue = tracks;
                this.currentIndex = 0;
            }
        }

        playNext = () => {
            if (this.queue.length > 0 && this.currentIndex < this.queue.length - 1) {
                this.currentIndex++;
                const nextTrack = this.queue[this.currentIndex];
                this.loadTrack(nextTrack.url, nextTrack.metadata, true);
            } else {
                this.stop(); // End of queue
            }
        }

        playPrevious = () => {
            if (this.audio.currentTime > 3) {
                this.seek(0); // Restart current track if past 3 seconds
            } else if (this.queue.length > 0 && this.currentIndex > 0) {
                this.currentIndex--;
                const prevTrack = this.queue[this.currentIndex];
                this.loadTrack(prevTrack.url, prevTrack.metadata, true);
            }
        }

        // --- Internal Handlers ---

        _handleStateChange(status) {
            switch(status) {
                case 'playing':
                    this.state.isPlaying = true;
                    this.state.isBuffering = false;
                    this._syncMediaSessionState("playing");
                    this.updatePositionState();
                    break;
                case 'paused':
                    this.state.isPlaying = false;
                    this._syncMediaSessionState("paused");
                    break;
                case 'buffering':
                    this.state.isBuffering = true;
                    this._syncMediaSessionState("none");
                    break;
            }
        }

        _handleAudioError = (e) => {
            console.error("[EAAudioEngine] Stream Error:", this.audio.error);
            this.state.isPlaying = false;
            this.state.hasError = true;
            this.state.isBuffering = false;
            this._syncMediaSessionState("none");
            
            // Auto-recovery attempt logic could hook in here for network drops
        }

        // --- MediaSession Integration (Native Controls Sync) ---

        setupMediaSession() {
            if (!('mediaSession' in navigator)) return;

            const sizes = [96, 128, 192, 256, 384, 512];
            const artworkArray = sizes.map(size => ({
                src: this.currentMetadata.artwork,
                sizes: `${size}x${size}`,
                type: 'image/png'
            }));

            navigator.mediaSession.metadata = new MediaMetadata({
                title: this.currentMetadata.title,
                artist: this.currentMetadata.artist,
                album: this.currentMetadata.album,
                artwork: artworkArray
            });

            const actionHandlers = [
                ['play', () => this.play()],
                ['pause', () => this.pause()],
                ['stop', () => this.stop()],
                ['seekbackward', (d) => this.seekBy(-(d.seekOffset || 10))],
                ['seekforward', (d) => this.seekBy(d.seekOffset || 10)],
                ['seekto', (d) => this.seek(d.seekTime)],
                ['previoustrack', this.playPrevious],
                ['nexttrack', this.playNext]
            ];

            for (const [action, handler] of actionHandlers) {
                try {
                    navigator.mediaSession.setActionHandler(action, handler);
                } catch (error) {
                    // Graceful fallback for unsupported actions on certain OS versions
                }
            }
        }

        _syncMediaSessionState(playbackState) {
            if ('mediaSession' in navigator) {
                navigator.mediaSession.playbackState = playbackState;
            }
        }

        updatePositionState = () => {
            if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession) {
                try {
                    const duration = this.audio.duration;
                    if (duration && Number.isFinite(duration) && duration > 0) {
                        navigator.mediaSession.setPositionState({
                            duration: duration,
                            playbackRate: this.audio.playbackRate,
                            position: this.audio.currentTime
                        });
                    }
                } catch (e) {
                    // Silent fail to prevent main thread blocking on OS sync issues
                }
            }
        }

        _throttlePositionSync = () => {
            const now = performance.now();
            if (now - this.lastPositionSync > this.syncThrottleMs) {
                this.updatePositionState();
                this.lastPositionSync = now;
            }
        }

        // --- Teardown & Memory Management ---
        
        destroy() {
            this.pause();
            this.audio.removeAttribute('src');
            this.audio.load();
            this._removeUnlockers();
            
            for (const { target, event, boundHandler, options } of this._boundEvents.values()) {
                target.removeEventListener(event, boundHandler, options);
            }
            this._boundEvents.clear();

            if ('mediaSession' in navigator) {
                navigator.mediaSession.playbackState = "none";
                navigator.mediaSession.metadata = null;
            }
        }
    }

    // --- 4. Application Bootstrap ---
    const bootstrapApplication = () => {
        configureViewport();
        
        // Export secured global instance
        const engineInstance = new EAAudioEngine();
        window.EAMediaEngine = Object.freeze(engineInstance);

        // Bind passive listeners for strictly internal, silent orientation enforcement
        const lockTriggers = ['click', 'touchstart', 'fullscreenchange', 'orientationchange'];
        lockTriggers.forEach(evt => {
            document.addEventListener(evt, enforcePortraitOrientation, { passive: true });
        });
        
        enforcePortraitOrientation();
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootstrapApplication);
    } else {
        bootstrapApplication();
    }

})();
