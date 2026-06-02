/**
 * EA Youth Union - Master Maintenance System
 * በ አድሚን የሚዘመን ጠንካራ የመቆለፊያ ሲስተም
 */

(function() {
    // 1. Firebase ሎድ መደረጉን ማረጋገጥ
    function checkFirebase() {
        if (typeof firebase !== 'undefined' && firebase.database) {
            initMaintenanceSystem(firebase.database());
        } else {
            // Firebase እስኪነሳ በየ 100 ሚሊሰከንድ ይፈትሻል
            setTimeout(checkFirebase, 100);
        }
    }

    // 2. ዋናው የመቆጣጠሪያ ሲስተም
    function initMaintenanceSystem(db) {
        // አሁን ያለንበትን የገፅ ስም መለየት (ምሳሌ: choir.html)
        const currentPage = window.location.pathname.split('/').pop() || 'index.html';

        // አድሚን ፓነሉ ራሱ እንዳይቆለፍ መከላከል
        if (currentPage === 'maintenance-admin.html') return;

        // የ Maintenance ዳታቤዙን በሪል-ታይም (Real-time) መከታተል
        db.ref('MaintenanceConfig').on('value', (snapshot) => {
            const config = snapshot.val();
            
            if (!config) {
                releaseMaintenanceLock();
                return;
            }

            const isGlobalLock = config.globalLock === true; // መላው አፕ ከተቆለፈ
            const specificLockedPages = config.lockedPages || []; // የተወሰኑ ገፆች ብቻ ከተቆለፉ (Array)
            const message = config.message || "ለተሻለ አገልግሎት የጥገና ስራ እያከናወንን ነው። እባክዎ ጥቂት ቆይተው ይመለሱ።";

            // ይህ ገፅ መቆለፍ አለበት ወይስ የለበትም?
            const isThisPageLocked = isGlobalLock || specificLockedPages.includes(currentPage);

            if (isThisPageLocked) {
                enforceMaintenanceLock(message);
            } else {
                releaseMaintenanceLock();
            }
        });
    }

    // 3. እጅግ ጠንካራ (Strict) የ UI መቆለፊያ መፍጠሪያ
    function enforceMaintenanceLock(message) {
        let overlay = document.getElementById('ea-master-maintenance-lock');
        
        if (!overlay) {
            // መቆለፊያው ከሌለ አዲስ ይፈጥራል
            overlay = document.createElement('div');
            overlay.id = 'ea-master-maintenance-lock';
            overlay.innerHTML = `
                <div class="maint-card">
                    <i class="fas fa-tools maint-icon"></i>
                    <h2 class="maint-title">ጊዜያዊ ጥገና</h2>
                    <p id="ea-maintenance-msg" class="maint-desc">${message}</p>
                    <div class="maint-loader"></div>
                </div>
            `;

            // ማንም ሊያጠፋው የማይችል CSS
            const style = document.createElement('style');
            style.innerHTML = `
                #ea-master-maintenance-lock {
                    position: fixed !important; top: 0 !important; left: 0 !important; 
                    width: 100vw !important; height: 100vh !important;
                    background: rgba(5, 5, 5, 0.98) !important; 
                    backdrop-filter: blur(25px) !important; -webkit-backdrop-filter: blur(25px) !important;
                    z-index: 2147483647 !important; /* የ z-index የመጨረሻው ጣሪያ */
                    display: flex !important; justify-content: center !important; align-items: center !important;
                    user-select: none !important; -webkit-user-select: none !important;
                }
                .maint-card {
                    background: linear-gradient(145deg, rgba(20,20,20,0.9), rgba(0,0,0,0.95));
                    padding: 45px 30px; border-radius: 30px; text-align: center; 
                    border: 1px solid rgba(255, 215, 0, 0.3); 
                    box-shadow: 0 30px 60px rgba(0,0,0,0.9), inset 0 2px 20px rgba(255,215,0,0.05); 
                    max-width: 85%; width: 380px; 
                    animation: maintPop 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                }
                .maint-icon {
                    font-size: 65px; color: #ffd700; margin-bottom: 25px; 
                    filter: drop-shadow(0 10px 20px rgba(255,215,0,0.4)); 
                    animation: toolPulse 2s infinite alternate;
                }
                .maint-title {
                    color: #ffd700; font-family: 'Poppins', sans-serif; font-weight: 900; 
                    margin: 0 0 15px 0; font-size: 26px; letter-spacing: 1px;
                }
                .maint-desc {
                    color: #e0e0e0; font-family: 'Noto Sans Ethiopic', sans-serif; 
                    font-size: 15px; line-height: 1.7; margin-bottom: 30px; font-weight: 500;
                }
                .maint-loader {
                    width: 50px; height: 4px; background: rgba(255,215,0,0.2); 
                    margin: 0 auto; border-radius: 10px; overflow: hidden; position: relative;
                }
                .maint-loader::after {
                    content: ''; position: absolute; left: -50%; width: 50%; height: 100%;
                    background: #ffd700; border-radius: 10px; 
                    animation: loadBar 1.5s ease-in-out infinite;
                }
                @keyframes maintPop { 0% { transform: scale(0.8) translateY(30px); opacity: 0; } 100% { transform: scale(1) translateY(0); opacity: 1; } }
                @keyframes toolPulse { 0% { transform: scale(1); filter: drop-shadow(0 5px 15px rgba(255,215,0,0.3)); } 100% { transform: scale(1.05); filter: drop-shadow(0 15px 30px rgba(255,215,0,0.6)); } }
                @keyframes loadBar { 100% { left: 100%; } }
            `;
            document.head.appendChild(style);
            document.body.appendChild(overlay);

            // ከጀርባ ያለውን ስክሪን ማንቀሳቀስ (Scroll) ማቆም
            document.body.style.overflow = 'hidden';
        } else {
            // አስቀድሞ ተቆልፎ ከሆነ እና አድሚኑ ሜሴጁን ብቻ ከቀየረ
            document.getElementById('ea-maintenance-msg').innerText = message;
        }
    }

    // 4. መቆለፊያውን ማንሳት
    function releaseMaintenanceLock() {
        const overlay = document.getElementById('ea-master-maintenance-lock');
        if (overlay) {
            overlay.remove();
            document.body.style.overflow = ''; // ስክሪኑ እንደገና እንዲንቀሳቀስ መፍቀድ
        }
    }

    // ሲስተሙን ማስጀመር
    checkFirebase();

})();
