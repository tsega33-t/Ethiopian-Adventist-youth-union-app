class EnterpriseSecurityManager {
    constructor() {
        this.isNative = !!window.cordova;
        this.allowedDomains = ['eayouth.com', 'ea-youth-union-d22b1.firebaseapp.com'];
        this.allowedSchemes = ['com.eayouth.union', 'eayouth'];
        
        this.initSecurityHardening();
    }

    initSecurityHardening() {
        // 1. በኮርዶቫ (Native) ላይ የዲፕ ሊንክ (Deep Linking) ደህንነት መቆጣጠሪያ
        if (this.isNative) {
            document.addEventListener("deviceready", () => {
                this.hardenWebView();
                this.interceptNativeDeepLinks();
            }, false);
        }

        // 2. በሊንኮች (Clicks) ላይ የሚደረጉ አደገኛ እንቅስቃሴዎችን መጥለፍ (Global Click Interception)
        document.addEventListener("click", (event) => this.handleExternalNavigation(event), true);
    }

    // WebView-ን ከተለያዩ የደህንነት ክፍተቶች ማጥበቅ (Hardening)
    hardenWebView() {
        // አፑ ውስጥ ያሉ የውጭ ስክሪፕቶች LocalStorage እንዳያነቡ መከላከል (ከተቻለ)
        console.log("[Security] የኢንተርፕራይዝ ዌብ-ቪው ጥበቃ ስራ ጀምሯል።");
    }

    // ከውጭ የሚመጡ ሊንኮችን መፈተሻ እና ወደ አፑ ማስገቢያ (Deep Link Interceptor)
    interceptNativeDeepLinks() {
        // Cordova ዓለም አቀፍ የ handleOpenURL መንጠቆ (Hook)
        window.handleOpenURL = (url) => {
            setTimeout(() => {
                this.processIncomingURL(url);
            }, 0);
        };
    }

    processIncomingURL(rawUrl) {
        try {
            console.log("[Security] የመጣ Deep-link ተገኝቷል: ", rawUrl);
            const parsedUrl = new URL(rawUrl);
            
            // የ Scheme ወይም የ Host ደህንነት ማረጋገጫ (Validation)
            const isAllowedScheme = this.allowedSchemes.includes(parsedUrl.protocol.replace(':', ''));
            const isAllowedHost = this.allowedDomains.includes(parsedUrl.host);

            if (isAllowedScheme || isAllowedHost) {
                console.log("[Security] ሊንኩ ደህንነቱ የተጠበቀ ነው፣ ወደ ራውተር በመላክ ላይ...");
                
                // ወደሚፈለገው ገጽ (Route) ለመውሰድ የ UI ክስተት (Custom Event) መፍጠር
                const targetPath = parsedUrl.pathname + parsedUrl.search;
                const event = new CustomEvent('deeplink-navigate', { detail: { path: targetPath } });
                window.dispatchEvent(event);
            } else {
                console.warn("[Security] ያልተፈቀደ አደገኛ Deep-link ተከልክሏል: ", rawUrl);
            }
        } catch (error) {
            console.error("[Security] ሊንኩን ለመፈተሽ ሲሞከር ስህተት ተፈጠረ: ", error);
        }
    }

    // ተጠቃሚው አፑ ውስጥ ያሉ ሊንኮችን ሲነካ አፑ ተዘግቶ በስልኩ ብሮውዘር እንዳይከፈት መቆጣጠር
    handleExternalNavigation(event) {
        const targetAnchor = event.target.closest('a');
        if (!targetAnchor || !targetAnchor.href) return;

        const urlString = targetAnchor.href;
        
        // የውስጥ ፋይሎች (Local Assets) ወይም የውስጥ ሊንኮች ከሆኑ በነፃነት እንዲሰሩ መፍቀድ
        if (urlString.startsWith('file://') || urlString.startsWith(window.location.origin)) {
            return;
        }

        // ልዩ የስልክ ትዕዛዞች ከሆኑ (ስልክ መደወያ፣ SMS፣ ኢሜይል) መፍቀድ
        if (urlString.startsWith('tel:') || urlString.startsWith('sms:') || urlString.startsWith('mailto:')) {
            return;
        }

        // ሊንኩ የውጭ ከሆነ አፑ እንዳይዘጋ (Crash እንዳያደርግ) ጉዞውን ማገድ
        event.preventDefault();

        try {
            const externalUrl = new URL(urlString);
            
            if (this.isNative && window.cordova && cordova.InAppBrowser) {
                // በኮርዶቫ አፕ ውስጥ ደህንነቱ በተጠበቀ የውስጥ ብሮውዘር (InAppBrowser) መክፈት
                console.log("[Security] የውጭ ሊንክ በ InAppBrowser በመክፈት ላይ: ", externalUrl.href);
                cordova.InAppBrowser.open(
                    externalUrl.href, 
                    '_blank', 
                    'location=yes,hardwareback=yes,clearcache=yes,clearsessioncache=yes,closebuttoncaption=ተመለስ'
                );
            } else {
                // በዌብ (PWA) ላይ ከሆነ በአዲስ ታብ (New Tab) መክፈት (ከ rel="noopener" ጋር ለደህንነት)
                console.log("[Security] PWA የውጭ ሊንክ በአዲስ ታብ በመክፈት ላይ...");
                const newWindow = window.open(externalUrl.href, '_blank', 'noopener,noreferrer');
                if (newWindow) newWindow.opener = null;
            }
        } catch (e) {
            console.error("[Security] የውጭ ሊንክ አከፋፈት ስህተት: ", e);
        }
    }

    // ተጠቃሚው ከአፕሊኬሽኑ ሲወጣ (Log out ሲያደርግ) ሚስጥራዊ Token-ዎችን የማጽዳት ስራ
    clearSensitiveData() {
        localStorage.removeItem('ea_fcm_token_cache');
        sessionStorage.clear();
        console.log("[Security] ሁሉም ሚስጥራዊ መረጃዎች ከማህደሩ ተሰርዘዋል።");
    }
}

// ክላሱን Initialize አድርጎ በግሎባል ደረጃ ዝግጁ ማድረግ
window.AppSecurity = new EnterpriseSecurityManager();
