class EnterprisePermissionsManager {
    constructor() {
        // አፕሊኬሽኑ በስልክ (Native App) ነው ወይስ በብሮውዘር (PWA) የተከፈተው የሚለውን ለመለየት
        this.isNative = !!window.cordova;
    }

    // ሁሉንም ፈቃዶች በአንድ ጊዜ ለመጠየቅ የሚያስችል ዋና ፈንክሽን
    async requestAllPermissions() {
        console.log("[Permissions] ፈቃዶችን በመፈተሽ ላይ...");
        await this.requestNotificationPermission();
        
        if (this.isNative) {
            this.requestBatteryOptimizationExemption();
        }
    }

    // 1. የ Notification ፈቃድ (ለ Android 13+ እና ለ Web PWA)
    async requestNotificationPermission() {
        if (this.isNative) {
            // Cordova / Native App
            document.addEventListener("deviceready", () => {
                if (window.FirebasePlugin && window.FirebasePlugin.grantPermission) {
                    window.FirebasePlugin.grantPermission((hasPermission) => {
                        console.log("[Permissions] Native Notification Permission: ", hasPermission ? "ተፈቅዷል" : "ተከልክሏል");
                    }, (error) => {
                        console.error("[Permissions] Native Notification Error: ", error);
                    });
                }
            }, false);
        } else {
            // Web / PWA
            if ("Notification" in window) {
                try {
                    const permission = await Notification.requestPermission();
                    if (permission === "granted") {
                        console.log("[Permissions] PWA Notification ተፈቅዷል።");
                    } else {
                        console.warn("[Permissions] PWA Notification ተከልክሏል።");
                    }
                } catch (error) {
                    console.error("[Permissions] PWA Notification Request Error:", error);
                }
            } else {
                console.warn("[Permissions] ይህ ብሮውዘር Notification Support አያደርግም።");
            }
        }
    }

    // 2. የ Battery Optimization ፈቃድ (ሙዚቃ እና ማሳወቂያ Background ላይ እንዳይቋረጥ)
    requestBatteryOptimizationExemption() {
        document.addEventListener("deviceready", () => {
            // ይህ እንዲሰራ 'cordova.plugins.diagnostic' ፕለጊን መጫን አለበት
            if (window.cordova && cordova.plugins && cordova.plugins.diagnostic) {
                cordova.plugins.diagnostic.isIgnoringBatteryOptimizations((isIgnoring) => {
                    if (!isIgnoring) {
                        // ተጠቃሚው Battery Optimization አልፈቀደም፣ ስለዚህ ፈቃድ እንጠይቃለን
                        console.log("[Permissions] Battery Optimization ፈቃድ እየጠየቀ ነው...");
                        cordova.plugins.diagnostic.requestIgnoreBatteryOptimizations((status) => {
                            console.log("[Permissions] Battery Optimization Status: ", status);
                        }, (error) => {
                            console.error("[Permissions] Battery Request Error: ", error);
                        });
                    } else {
                        // አስቀድሞ ተፈቅዷል
                        console.log("[Permissions] አፑ አስቀድሞ ከ Battery Optimization ነፃ ነው። (Background ላይ ያለችግር ይሰራል)");
                    }
                }, (error) => {
                    console.error("[Permissions] Battery Check Error: ", error);
                });
            } else {
                console.warn("[Permissions] cordova.plugins.diagnostic አልተጫነም። Battery Optimization ማለፍ አልተቻለም።");
            }
        }, false);
    }
}

// ክላሱን Initialize አድርጎ ለሌሎች ፋይሎች ክፍት ማድረግ
window.AppPermissions = new EnterprisePermissionsManager();

/* 
አፑ ሲከፈት ፈቃድ ወዲያውኑ እንዲጠይቅ ከፈለግክ ከታች ያለውን ኮድ ከኮመንት (Comment) አውጣው፤ 
ነገር ግን በ UI (ለምሳሌ ተጠቃሚው 'ጀምር' የሚለውን በተን ሲጫን) ፈቃድ መጠየቅ የተሻለ (Best Practice) ነው።
*/
// document.addEventListener('DOMContentLoaded', () => {
//     window.AppPermissions.requestAllPermissions();
// });
