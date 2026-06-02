/**
 * ============================================================================
 * EA YOUTH UNION - MASTER CORE ENGINE (ea.js)
 * Version: 8.5 Ultra Native Pro Max | Optimized for Cordova & Node.js
 * ============================================================================
 */

const EASystem = {
    config: {
        appName: "EA Youth Union",
        version: "8.5",
        tourCompletedKey: "ea_universal_tour_done",
        themeKey: "ea_theme",
        isMaintenance: false // አድሚን ሲፈልግ ይህንን true ያደርገዋል (ከ ዳታቤዝ በሚመጣ ዳታ ሊቀየር ይችላል)
    },

    state: {
        currentUser: null,
        isSabbath: false,
        isOnline: navigator.onLine
    },

    init() {
        // Cordova እስኪነሳ ይጠብቃል፣ በብራውዘር ከሆነ ደግሞ ወዲያውኑ DOMContentLoaded ላይ ይነሳል
        const startApp = () => {
            this.enforceFullScreen();
            this.preventWebBehaviors();
            this.manageKeyboardBehavior(); // የተስተካከለው የኪቦርድ እና ናቪጌሽን መቆጣጠሪያ
            this.checkMaintenance();
            this.setupCustomAlerts();
            this.applyTheme();
            this.checkSabbathMode();
            
            // ገጹ ሎድ ሲያደርግ ቱር መጀመር ካለበት ያረጋግጣል (በዋናው ገጽ ላይ ብቻ)
            if (!localStorage.getItem(this.config.tourCompletedKey) && (window.location.pathname.includes('home.html') || window.location.pathname === '/' || window.location.pathname.includes('index.html'))) {
                setTimeout(() => this.TourSystem.start(), 1000);
            }

            // የኢንተርኔት ግንኙነት መቆጣጠሪያ
            window.addEventListener('online', () => this.handleConnectionChange(true));
            window.addEventListener('offline', () => this.handleConnectionChange(false));
            
            // Background Sync መጀመር
            this.SyncEngine.startPeriodicSync();
        };

        if (window.cordova) {
            document.addEventListener('deviceready', startApp, false);
            document.addEventListener('resume', () => this.checkSabbathMode(), false); // አፑ ከባክግራውንድ ሲመለስ የሰንበት ሰዓትን ቼክ ያደርጋል
        } else {
            window.addEventListener('DOMContentLoaded', startApp);
        }
    },

    // 1. SYSTEM SECURITY, NATIVE FEEL & MAINTENANCE
    checkMaintenance() {
        if (this.config.isMaintenance && !window.location.pathname.includes('maintenance.html')) {
            document.body.innerHTML = `
                <div style="height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#050505; color:#ffd700; font-family:Poppins, sans-serif; text-align:center; padding:20px; z-index:999999; position:fixed; width:100%; top:0; left:0;">
                    <i class="fas fa-tools" style="font-size:50px; margin-bottom:20px;"></i>
                    <h2 style="margin:0;">System in Maintenance</h2>
                    <p style="color:#aaa;">የ EA Youth Union አፕሊኬሽን በአሁኑ ሰዓት እድሳት ላይ ነው። እባክዎ ትንሽ ቆይተው ይሞክሩ።</p>
                </div>
            `;
        }
    },

    preventWebBehaviors() {
        // የዌብሳይት ስሜት እንዳይሰጥ (Zoom, Text Selection, Long Press) ይከለክላል
        document.body.style.userSelect = 'none';
        document.body.style.webkitUserSelect = 'none';
        document.body.style.webkitTouchCallout = 'none';
        
        document.addEventListener('contextmenu', event => event.preventDefault());
        
        // አላስፈላጊ የ Double-click ዙምን መከላከል
        document.addEventListener('dblclick', event => {
            event.preventDefault();
        }, { passive: false });
    },

    enforceFullScreen() {
        // አፑ ሁልጊዜ Full Screen እንዲሆን ያስገድዳል
        if (window.StatusBar) {
            StatusBar.hide(); // ስታተስ ባርን ይደብቃል
            StatusBar.overlaysWebView(true);
        }
        
        // HTML5 Fullscreen API (ለ Android WebView ተጨማሪ ጥንካሬ)
        const docElm = document.documentElement;
        if (docElm.requestFullscreen) {
            docElm.requestFullscreen().catch(err => console.log(`Fullscreen info: ${err.message}`));
        }
    },

    manageKeyboardBehavior() {
        // 1. ኪቦርድ ሲከፈት ናቪጌሽን ወደ ላይ እንዳይገፋ መደበቂያ CSS ኮድ በራሱ ጊዜ ይጨምራል
        const style = document.createElement('style');
        style.innerHTML = `
            /* ኪቦርድ ሲወጣ ከስር ያሉትን ናቪጌሽኖች መደበቅ (ቦታ እንዳይወስዱ እና ወደላይ እንዳይገፉ) */
            body.ea-keyboard-is-open nav, 
            body.ea-keyboard-is-open footer, 
            body.ea-keyboard-is-open .bottom-nav, 
            body.ea-keyboard-is-open .navigation,
            body.ea-keyboard-is-open .tab-bar,
            body.ea-keyboard-is-open [style*="bottom: 0"] {
                display: none !important;
                opacity: 0 !important;
                pointer-events: none !important;
            }
        `;
        document.head.appendChild(style);

        const initialHeight = window.innerHeight;

        const scrollToElement = (element) => {
            setTimeout(() => {
                element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
            }, 300);
        };

        // 2. Input ላይ focus ሲደረግ ኪቦርድ መውጣቱን ማሳወቅ (Class መጨመር)
        document.addEventListener('focusin', (e) => {
            const target = e.target;
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
                document.body.classList.add('ea-keyboard-is-open'); // ይሄ ሲገባ ናቪጌሽኑ ይጠፋል
                scrollToElement(target);
            }
        });

        // 3. ኪቦርድ ሲዘጋ (Focus out) ፔጁን ማስተካከል እና ናቪጌሽኑን መመለስ
        document.addEventListener('focusout', (e) => {
            const target = e.target;
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
                setTimeout(() => {
                    document.body.classList.remove('ea-keyboard-is-open'); // ይሄ ሲወጣ ናቪጌሽኑ ይመለሳል
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }, 150);
            }
        });

        // 4. Android/Cordova ላይ ኪቦርድ ስክሪኑን Resize ሲያደርገው በትክክል ለመቆጣጠር
        window.addEventListener('resize', () => {
            if (window.innerHeight < initialHeight - 150) {
                // የስክሪኑ ቁመት ካጠረ (ኪቦርዱ ወጥቷል ማለት ነው)
                document.body.classList.add('ea-keyboard-is-open');
                
                const activeElement = document.activeElement;
                if (activeElement && (activeElement.tagName === 'INPUT' || activeElement.tagName === 'TEXTAREA')) {
                    setTimeout(() => {
                        activeElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }, 100);
                }
            } else {
                // ስክሪኑ ወደነበረበት ሲመለስ (ኪቦርዱ ተዘግቷል)
                document.body.classList.remove('ea-keyboard-is-open');
            }
        });
    },

    handleConnectionChange(isOnline) {
        this.state.isOnline = isOnline;
        if(!isOnline) {
            console.warn("EA System: You are currently offline.");
            // እዚህ ጋር የ Offline ምልክት ማሳየት ትችላለህ
        } else {
            console.log("EA System: Connection restored.");
            this.SyncEngine.fetchUpdates();
        }
    },

    // 2. CUSTOM NATIVE ALERTS (Replacing "localhost says")
    setupCustomAlerts() {
        const createDialogOverlay = () => {
            const overlay = document.createElement('div');
            overlay.id = 'ea-dialog-overlay';
            overlay.style.cssText = `
                position: fixed; top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(0, 0, 0, 0.75); backdrop-filter: blur(8px);
                -webkit-backdrop-filter: blur(8px); display: flex; align-items: center; 
                justify-content: center; z-index: 999999; opacity: 0; 
                transition: opacity 0.3s ease;
            `;
            return overlay;
        };

        const createDialogBox = (message) => {
            const box = document.createElement('div');
            box.style.cssText = `
                background: var(--body-bg, #1e1e1e); color: var(--text-color, #fff);
                width: 85%; max-width: 340px; border-radius: 20px; padding: 25px 20px;
                text-align: center; box-shadow: 0 15px 35px rgba(0,0,0,0.6);
                border: 1px solid var(--primary, #ffd700); transform: scale(0.7); 
                transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
            `;
            
            box.innerHTML = `
                <h3 style="margin: 0 0 15px 0; color: var(--primary, #ffd700); font-family: Poppins, sans-serif; font-size: 18px;">
                    <i class="fas fa-shield-alt"></i> ${this.config.appName}
                </h3>
                <p style="margin: 0 0 25px 0; font-size: 15px; font-family: 'Noto Sans Ethiopic', sans-serif; line-height:1.6;">${message}</p>
                <div style="display: flex; gap: 10px; justify-content: center;" id="ea-dialog-buttons"></div>
            `;
            return box;
        };

        // Override window.alert
        window.alert = (message) => {
            const overlay = createDialogOverlay();
            const box = createDialogBox(message);
            const btn = document.createElement('button');
            btn.innerText = "እሺ (OK)";
            btn.style.cssText = `background: var(--primary, #ffd700); color: #000; border: none; padding: 12px 25px; border-radius: 12px; font-weight: bold; width: 100%; font-size: 16px;`;
            btn.onclick = () => { overlay.style.opacity = '0'; setTimeout(() => { if(document.body.contains(overlay)) document.body.removeChild(overlay); }, 300); };
            
            box.querySelector('#ea-dialog-buttons').appendChild(btn);
            overlay.appendChild(box);
            document.body.appendChild(overlay);
            
            requestAnimationFrame(() => { overlay.style.opacity = '1'; box.style.transform = 'scale(1)'; });
        };

        // Custom Confirm (Async)
        window.eaConfirm = (message, callback) => {
            const overlay = createDialogOverlay();
            const box = createDialogBox(message);
            
            const btnNo = document.createElement('button');
            btnNo.innerText = "አይ (No)";
            btnNo.style.cssText = `background: transparent; color: var(--text-color, #fff); border: 1px solid #666; padding: 12px 20px; border-radius: 12px; flex: 1; font-size: 16px;`;
            btnNo.onclick = () => { closeDialog(false); };

            const btnYes = document.createElement('button');
            btnYes.innerText = "አዎ (Yes)";
            btnYes.style.cssText = `background: var(--primary, #ffd700); color: #000; border: none; padding: 12px 20px; border-radius: 12px; font-weight: bold; flex: 1; font-size: 16px;`;
            btnYes.onclick = () => { closeDialog(true); };

            const closeDialog = (result) => {
                overlay.style.opacity = '0'; box.style.transform = 'scale(0.8)';
                setTimeout(() => { 
                    if(document.body.contains(overlay)) document.body.removeChild(overlay); 
                    if(callback) callback(result); 
                }, 300);
            };

            box.querySelector('#ea-dialog-buttons').append(btnNo, btnYes);
            overlay.appendChild(box);
            document.body.appendChild(overlay);
            
            requestAnimationFrame(() => { overlay.style.opacity = '1'; box.style.transform = 'scale(1)'; });
        };
    },

    // 3. GLOBAL THEME & SABBATH MODE
    applyTheme() {
        const theme = localStorage.getItem(this.config.themeKey) || 'light';
        if (theme === 'dark') {
            document.body.classList.add('dark-mode');
        } else {
            document.body.classList.remove('dark-mode');
        }
    },

    toggleTheme() {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        localStorage.setItem(this.config.themeKey, isDark ? 'dark' : 'light');
        
        const themeIcon = document.getElementById('theme-icon');
        if(themeIcon) themeIcon.className = isDark ? 'fas fa-sun' : 'fas fa-moon';
    },

    checkSabbathMode() {
        const now = new Date();
        const day = now.getDay();
        const hour = now.getHours();
        
        // ዓርብ ከምሽቱ 12 ሰዓት (18:00) እስከ ቅዳሜ ምሽት 12 ሰዓት (18:00)
        const isSabbathTime = (day === 5 && hour >= 18) || (day === 6 && hour < 18);
        
        if (isSabbathTime) {
            document.body.classList.add('sabbath-mode');
            this.state.isSabbath = true;
            let metaTheme = document.getElementById('theme-meta');
            if(metaTheme) metaTheme.setAttribute('content', '#00f3ff');
        } else {
            document.body.classList.remove('sabbath-mode');
            this.state.isSabbath = false;
        }
    },

    // 4. ADMIN <-> USER SYNC ENGINE
    SyncEngine: {
        syncInterval: null,
        async fetchUpdates() {
            if(!EASystem.state.isOnline) return;
            
            try {
                // Example Fetch (Replace with actual API later)
                // const response = await fetch('/api/get-updates');
                // const data = await response.json();
                console.log("EA Sync: Background sync checked & active.");
            } catch (error) {
                console.warn("EA Sync: Failed to connect to server.");
            }
        },
        startPeriodicSync() {
            if(this.syncInterval) clearInterval(this.syncInterval);
            this.syncInterval = setInterval(() => this.fetchUpdates(), 60000); // በየ 1 ደቂቃው
        },
        stopPeriodicSync() {
            if(this.syncInterval) clearInterval(this.syncInterval);
        }
    },

    // 5. MODERN ONBOARDING TOUR SYSTEM
    TourSystem: {
        steps: [
            { title: "እንኳን ደህና መጡ!", text: "ወደ ዘመናዊው የ EA Youth Union አፕሊኬሽን እንኳን በሰላም መጡ። ይህ አፕ ሁሉንም መንፈሳዊ አገልግሎቶች በአንድ የያዘ ነው።" },
            { title: "የዳርክ ሞድ እና ሰንበት ሞድ", text: "አፕሊኬሽኑ በራሱ ጊዜ የሰንበት ሰዓትን አውቆ ዲዛይኑን ይቀይራል፣ እንዲሁም አይንዎን ለመጠበቅ ዳርክ ሞድን ይደግፋል።" },
            { title: "ሙሉ ስክሪን እና ደህንነት", text: "ምንም አይነት ትኩረት የሚከፋፍሉ ነገሮች ሳይኖሩ ሙሉ ስክሪን ላይ ይሰራል።" },
            { title: "ፈጣን መረጃዎች", text: "ከአድሚን የሚላኩ አዳዲስ መረጃዎች እና መልእክቶች ያለምንም መቆራረጥ በቀጥታ ይደርሰዎታል።" }
        ],
        currentStep: 0,
        
        start() {
            this.createTourDOM();
            this.showStep();
        },
        
        createTourDOM() {
            const overlay = document.createElement('div');
            overlay.id = 'ea-tour-master-overlay';
            overlay.style.cssText = `
                position: fixed; top: 0; left: 0; width: 100%; height: 100%;
                background: rgba(0, 0, 0, 0.85); z-index: 9999999;
                display: flex; align-items: center; justify-content: center; flex-direction: column;
                opacity: 0; transition: opacity 0.5s ease; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
            `;
            
            const card = document.createElement('div');
            card.id = 'ea-tour-master-card';
            card.style.cssText = `
                background: var(--body-bg, #1a1a1a); width: 85%; max-width: 400px;
                border-radius: 25px; padding: 30px; text-align: center;
                box-shadow: 0 20px 40px rgba(255, 215, 0, 0.2);
                border: 2px solid var(--primary, #ffd700);
            `;
            
            card.innerHTML = `
                <div style="font-size: 45px; color: var(--primary, #ffd700); margin-bottom: 15px;"><i class="fas fa-magic"></i></div>
                <h2 id="ea-tour-title" style="margin-top:0; color:var(--text-color, #fff); font-family: Poppins, sans-serif; font-size:22px;"></h2>
                <p id="ea-tour-text" style="color:var(--text-muted, #ccc); line-height: 1.6; font-size: 15px;"></p>
                
                <div style="display:flex; justify-content: space-between; align-items: center; margin-top: 30px;">
                    <div id="ea-tour-indicators" style="display:flex; gap: 6px;"></div>
                    <button id="ea-tour-next-btn" style="background: var(--primary, #ffd700); color: #000; border: none; padding: 12px 25px; border-radius: 15px; font-weight: bold; font-family: Poppins; cursor: pointer; font-size: 15px; box-shadow: 0 4px 10px rgba(255,215,0,0.3);">ቀጣይ</button>
                </div>
            `;
            
            overlay.appendChild(card);
            document.body.appendChild(overlay);
            
            document.getElementById('ea-tour-next-btn').onclick = () => this.nextStep();
            
            requestAnimationFrame(() => overlay.style.opacity = '1');
        },
        
        showStep() {
            const step = this.steps[this.currentStep];
            document.getElementById('ea-tour-title').innerText = step.title;
            document.getElementById('ea-tour-text').innerText = step.text;
            
            const indicators = document.getElementById('ea-tour-indicators');
            indicators.innerHTML = '';
            for(let i = 0; i < this.steps.length; i++) {
                const dot = document.createElement('div');
                dot.style.cssText = `width: 8px; height: 8px; border-radius: 50%; background: ${i === this.currentStep ? 'var(--primary, #ffd700)' : '#555'}; transition: 0.3s;`;
                if(i === this.currentStep) dot.style.width = '24px'; // Active indicator (pill shape)
                else dot.style.width = '8px';
                indicators.appendChild(dot);
            }
            
            if(this.currentStep === this.steps.length - 1) {
                document.getElementById('ea-tour-next-btn').innerText = "ጀምር (Finish)";
            }
        },
        
        nextStep() {
            if (this.currentStep < this.steps.length - 1) {
                this.currentStep++;
                this.showStep();
            } else {
                this.endTour();
            }
        },
        
        endTour() {
            const overlay = document.getElementById('ea-tour-master-overlay');
            overlay.style.opacity = '0';
            setTimeout(() => {
                if(document.body.contains(overlay)) document.body.removeChild(overlay);
                localStorage.setItem(EASystem.config.tourCompletedKey, "true");
            }, 500);
        }
    }
};

// Initialize the Master System
EASystem.init();
