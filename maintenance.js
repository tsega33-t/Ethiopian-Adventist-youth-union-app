/**
 * ============================================================================
 * EA SYSTEM - MASTER MAINTENANCE CONTROLLER
 * ይህ ኮድ ከአድሚን ፓኔሉ በሚሰጠው ትዕዛዝ መሰረት ሲስተሙን በሁሉም ገጾች ላይ ይቆልፋል።
 * ============================================================================
 */

(function() {
    // 1. አድሚን ገጹ ላይ ይህ እገዳ እንዳይሰራ መለየት (Admin Bypass)
    const currentPath = window.location.pathname.toLowerCase();
    if (currentPath.includes('admin') || currentPath.includes('system-admin')) {
        return;
    }

    // 2. Firebase በትክክል መኖሩን ማረጋገጥ
    if (typeof firebase === 'undefined' || !firebase.apps.length) {
        console.warn("EA Maintenance: Firebase is not initialized yet.");
        return;
    }

    const db = firebase.database();
    
    // 3. የጥገና (Maintenance) ገፅታን (UI) በራሱ ፈልጎ ማዘጋጀት
    function createMaintenanceOverlay() {
        let overlay = document.getElementById('ea-global-maintenance-lock');
        
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'ea-global-maintenance-lock';
            
            // የገጹ ዲዛይን - የ EA System'ን ጥቁር፣ ቀይ እና ነጭ ዲዛይን የተከተለ
            overlay.innerHTML = `
                <div style="background: #11151c; padding: 40px 30px; border-radius: 24px; text-align: center; border-top: 5px solid #ff003c; box-shadow: 0 25px 50px rgba(0,0,0,0.9); max-width: 400px; width: 85%;">
                    <div style="font-size: 55px; color: #ff003c; margin-bottom: 20px; animation: ea-pulse 2s infinite;">
                        <i class="fas fa-tools"></i>
                    </div>
                    <h2 style="color: #fff; font-family: 'Orbitron', 'Rajdhani', sans-serif; margin: 0 0 15px 0; font-weight: 900; letter-spacing: 1px;">
                        SYSTEM LOCKED
                    </h2>
                    <p id="ea-maintenance-message-text" style="color: #aaa; font-family: 'Noto Sans Ethiopic', 'Poppins', sans-serif; font-size: 15px; line-height: 1.8; font-weight: 600; margin-bottom: 25px;">
                        ሲስተሙ በዝግጅት ላይ ነው...
                    </p>
                    <button onclick="window.location.reload()" style="background: linear-gradient(135deg, #ff003c, #b3002a); color: #fff; border: none; padding: 14px 25px; border-radius: 12px; font-family: 'Orbitron', sans-serif; font-size: 14px
                </div>
            `;
            
            // የ Overlay CSS (ማንም እንዳያልፈው ሆኖ የተሰራ - Highest Z-Index)
            Object.assign(overlay.style, {
                position: 'fixed',
                inset: '0',
                backgroundColor: 'rgba(5, 7, 10, 0.98)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                zIndex: '2147483647', // ከሁሉም በላይ እንዲሆን
                display: 'none',
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'column'
            });
            
            // አኒሜሽን እና ስክሮል መቆለፊያ
            if (!document.getElementById('ea-maintenance-keyframes')) {
                const styleDef = document.createElement('style');
                styleDef.id = 'ea-maintenance-keyframes';
                styleDef.innerHTML = `
                    @keyframes ea-pulse {
                        0% { transform: scale(1); opacity: 1; filter: drop-shadow(0 0 10px rgba(255,0,60,0.4)); }
                        50% { transform: scale(1.15); opacity: 0.8; filter: drop-shadow(0 0 25px rgba(255,0,60,0.8)); }
                        100% { transform: scale(1); opacity: 1; filter: drop-shadow(0 0 10px rgba(255,0,60,0.4)); }
                    }
                    body.ea-system-locked {
                        overflow: hidden !important;
                        touch-action: none !important;
                    }
                `;
                document.head.appendChild(styleDef);
            }
            
            document.body.appendChild(overlay);
        }
        return overlay;
    }

    // 4. ከ Firebase ጋር በቅጽበት መገናኘት
    db.ref('SystemConfig').on('value', snap => {
        const config = snap.val() || {};
        
        // Boolean እና String "true" መሆኑን ያረጋግጣል
        const isLocked = config.maintenanceMode === true || config.maintenanceMode === "true";
        const customMessage = config.maintenanceMsg || "ለተሻለ አገልግሎት አፕሊኬሽኑ ጊዜያዊ ጥገና ላይ ነው። እባክዎ ጥቂት ቆይተው ይመለሱ::";
        
        const overlay = createMaintenanceOverlay();
        const msgDisplay = document.getElementById('ea-maintenance-message-text');
        
        if (isLocked) {
            // ሲስተሙ ከተቆለፈ
            if (msgDisplay) msgDisplay.innerText = customMessage;
            overlay.style.display = 'flex';
            document.body.classList.add('ea-system-locked');
        } else {
            // ሲስተሙ ክፍት ከሆነ
            overlay.style.display = 'none';
            document.body.classList.remove('ea-system-locked');
        }
    });

})();
