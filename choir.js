// =========================================================================
// EA YOUTH UNION – CHOIR HUB PRO MAX (PRODUCTION SYNC ENGINE)
// =========================================================================

// 1. REAL FIREBASE INITIALIZATION
const firebaseConfig = {
    apiKey: "AIzaSyBERVjtc0sX_douQdDRL8amgLkbf9Rnvqs",
    authDomain: "ea-youth-union-d22b1.firebaseapp.com",
    databaseURL: "https://ea-youth-union-d22b1-default-rtdb.firebaseio.com",
    projectId: "ea-youth-union-d22b1",
    storageBucket: "ea-youth-union-d22b1.firebasestorage.app",
    messagingSenderId: "712139060952",
    appId: "1:712139060952:web:56553176494e3f4e8689ad"
};

if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.database();
const storage = firebase.storage();

// 2. GLOBAL APP STATE
let currentUser = JSON.parse(localStorage.getItem('ea_user_session')) || null;
let currentChoirId = localStorage.getItem('ea_choir_id') || null;
let activeTab = 'dashboard';
let chatFileAttached = null;
let customSongFileAttached = null;
let directMessageFileAttached = null;

// =========================================================================
// core CORE SYSTEM & RECONNECT LOGIC
// =========================================================================
const AppCore = {
    init: () => {
        AppCore.checkSabbathMode();
        AppCore.loadLocalTheme();
        AppCore.checkAuth();
        AppCore.setupOnlineStatus();
        
        // Dynamic Interval checks
        setInterval(AppCore.checkSabbathMode, 60000); 
    },

    switchTab: (tabId) => {
        activeTab = tabId;
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        
        // Find the button and activate
        const targetBtn = Array.from(document.querySelectorAll('.tab-btn')).find(btn => btn.getAttribute('onclick').includes(tabId));
        if (targetBtn) targetBtn.classList.add('active');
        
        const targetContent = document.getElementById(`tab-${tabId}`);
        if (targetContent) targetContent.classList.add('active');

        // Lazy loads per tab
        if (tabId === 'chat') ChoirChat.scrollToBottom();
    },

    showToast: (msg, icon = "fa-info-circle") => {
        const toast = document.getElementById('app-toast');
        const toastMsg = document.getElementById('toast-msg');
        if (!toast || !toastMsg) return;
        
        toast.innerHTML = `<i class="fas ${icon}"></i> <span>${msg}</span>`;
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 4000);
    },

    checkSabbathMode: () => {
        const now = new Date();
        const day = now.getDay(); // 5 = Friday, 6 = Saturday
        const hours = now.getHours();
        
        let isSabbath = false;
        if (day === 5 && hours >= 18) isSabbath = true; // Friday after 6 PM
        if (day === 6 && hours < 18) isSabbath = true;  // Saturday before 6 PM

        if (isSabbath) {
            document.body.classList.add('sabbath-mode');
            document.getElementById('theme-meta').setAttribute('content', '#00f3ff');
        } else {
            document.body.classList.remove('sabbath-mode');
        }
    },

    loadLocalTheme: () => {
        const savedTheme = localStorage.getItem('ea_theme') || 'dark';
        if (savedTheme === 'dark') {
            document.body.classList.add('dark-mode');
            document.getElementById('theme-icon').className = "fas fa-sun";
        } else {
            document.body.classList.remove('dark-mode');
            document.getElementById('theme-icon').className = "fas fa-moon";
        }
    },

    setupOnlineStatus: () => {
        if (!currentUser || !currentChoirId || currentUser.role !== 'member' || currentUser.status === 'pending') return;
        
        const myPresenceRef = db.ref(`choirs/${currentChoirId}/live_attendance/${currentUser.id}`);
        const connectedRef = db.ref(".info/connected");
        
        connectedRef.on("value", (snap) => {
            if (snap.val() === true) {
                myPresenceRef.onDisconnect().remove();
                myPresenceRef.set({
                    name: currentUser.name,
                    lastActive: firebase.database.ServerValue.TIMESTAMP
                });
            }
        });
    },

    checkAuth: () => {
        const authScreen = document.getElementById('auth-screen');
        const mainApp = document.getElementById('main-app');
        const quickLoginSec = document.getElementById('quick-login-section');

        // Check if there's an existing token/session code for quick login
        const savedCode = localStorage.getItem('ea_quick_code');
        if (savedCode) {
            quickLoginSec.style.display = 'block';
            document.getElementById('auth-quick-code').value = savedCode;
        }

        if (currentUser && currentChoirId) {
            authScreen.style.display = 'none';
            mainApp.style.display = 'block';
            
            // Set Role Classes to isolate views
            document.body.className = document.body.className.replace(/role-\w+/g, '');
            document.body.classList.add(`role-${currentUser.role}`);
            
            if (currentUser.status === 'pending') {
                document.body.classList.add('status-pending');
                document.getElementById('pending-alert').style.display = 'block';
            } else {
                document.body.classList.remove('status-pending');
                document.getElementById('pending-alert').style.display = 'none';
            }

            // Fill header profile info
            document.getElementById('ui-user-name').innerText = currentUser.name;
            document.getElementById('ui-user-role').innerText = currentUser.role.toUpperCase();
            
            // Fetch configuration details from choir
            db.ref(`choirs/${currentChoirId}/details`).on('value', snap => {
                if(snap.exists()){
                    const data = snap.val();
                    document.getElementById('ui-choir-name').innerText = data.name;
                    document.getElementById('prof-name-display').innerText = currentUser.name;
                    document.getElementById('prof-role-display').innerText = currentUser.role === 'leader' ? 'የመዘምራን መሪ (Leader)' : 'የኳየር አባል (Member)';
                    document.getElementById('prof-user-code').innerText = data.userCode || '...';
                    if(data.logoUrl) {
                        document.getElementById('header-logo').src = data.logoUrl;
                        document.getElementById('prof-logo').src = data.logoUrl;
                    }
                }
            });

            // Start Sync Listeners
            AppSync.startListeners();
            AppTour.checkTourStatus();
        } else {
            authScreen.style.display = 'flex';
            mainApp.style.display = 'none';
        }
    }
};

// =========================================================================
// SYSTEM REAL-TIME DATA SYNC ENGINE
// =========================================================================
const AppSync = {
    startListeners: () => {
        if (!currentChoirId) return;

        // 1. Announcements Sync
        db.ref(`choirs/${currentChoirId}/announcements`).on('value', snap => {
            const list = document.getElementById('announcement-list');
            list.innerHTML = '';
            if(!snap.exists()) {
                list.innerHTML = `<p style="font-size:13px; font-weight:600; color:var(--text-muted);">ምንም አዲስ ማስታወቂያ የለም።</p>`;
                return;
            }
            snap.forEach(child => {
                const item = child.val();
                list.innerHTML = `
                    <div style="padding:15px; background:var(--bg-color); border-radius:18px; border:1px solid var(--border); margin-bottom:10px;">
                        <p style="font-size:14px; font-weight:700; color:var(--text-main);">${item.text}</p>
                        <small style="font-size:10px; font-weight:800; color:var(--text-muted); display:block; margin-top:5px;"><i class="fas fa-clock"></i> ${new Date(item.timestamp).toLocaleDateString()}</small>
                    </div>
                ` + list.innerHTML;
            });
        });

        // 2. Voting & Practice Songs Sync
        db.ref(`choirs/${currentChoirId}/settings`).on('value', snap => {
            if(!snap.exists()) return;
            const settings = snap.val();
            const badge = document.getElementById('vote-status-badge');
            const suggestSec = document.getElementById('suggest-section');
            const toggleBtn = document.getElementById('btn-vote-toggle');

            if (settings.isVotingOpen) {
                if(badge) badge.innerText = "ምርጫ ክፍት ነው";
                if(suggestSec) suggestSec.style.display = 'block';
                if(toggleBtn) { toggleBtn.innerText = "ምርጫ ዝጋ"; toggleBtn.className = "ea-btn"; }
            } else {
                if(badge) badge.innerText = "ምርጫ ተዘግቷል";
                if(suggestSec) suggestSec.style.display = 'none';
                if(toggleBtn) { toggleBtn.innerText = "ምርጫ ክፈት"; toggleBtn.className = "ea-btn outline"; }
            }

            // Sync Fullscreen Presentation Mode Globally
            if (settings.activePresentation) {
                ChoirPresentation.openLocal(settings.activePresentation);
            } else {
                ChoirPresentation.closeLocal();
            }
        });

        // 3. Songs List Update
        db.ref(`choirs/${currentChoirId}/practice_songs`).on('value', snap => {
            const container = document.getElementById('practice-songs-list');
            container.innerHTML = '';
            let songCount = 0;
            
            if(!snap.exists()){
                container.innerHTML = `<p style="font-size:13px; font-weight:600; color:var(--text-muted); text-align:center;">ምንም የተመረጠ መዝሙር የለም።</p>`;
                document.getElementById('dash-songs-count').innerText = 0;
                return;
            }

            snap.forEach(child => {
                songCount++;
                const song = child.val();
                const songKey = child.key;
                const votesCount = song.votes ? Object.keys(song.votes).length : 0;
                const hasVoted = song.votes && song.votes[currentUser?.id] ? true : false;

                const item = document.createElement('div');
                item.style = "padding:16px; background:var(--bg-color); border-radius:20px; border:1px solid var(--border); margin-bottom:12px; display:flex; justify-content:space-between; align-items:center;";
                item.innerHTML = `
                    <div style="flex:1; cursor:pointer;" onclick="ChoirPresentation.launchGlobal('${songKey}')">
                        <h4 style="font-size:15px; font-weight:800; color:var(--text-main);">${song.title}</h4>
                        <p style="font-size:11px; font-weight:700; color:var(--text-muted); margin-top:4px;"><i class="fas fa-layer-group"></i> ${song.source || 'የኳየር አባል የጫነው'}</p>
                    </div>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <button onclick="ChoirData.voteSong('${songKey}')" style="background:${hasVoted ? 'var(--primary)' : 'var(--card-bg)'}; color:${hasVoted ? '#000' : 'var(--text-main)'}; border:1px solid var(--border); padding:10px 16px; border-radius:14px; font-weight:900; font-size:13px; display:flex; align-items:center; gap:6px; cursor:pointer;">
                            <i class="fas fa-thumbs-up"></i> <span>${votesCount}</span>
                        </button>
                        <button class="leader-only" onclick="ChoirData.removeSong('${songKey}')" style="background:transparent; border:none; color:var(--danger); font-size:16px; cursor:pointer; padding:5px;"><i class="fas fa-trash-alt"></i></button>
                    </div>
                `;
                container.appendChild(item);
            });
            document.getElementById('dash-songs-count').innerText = songCount;
        });

        // 4. Live Attendance Sync (Admin Dashboard View)
        db.ref(`choirs/${currentChoirId}/live_attendance`).on('value', snap => {
            const list = document.getElementById('live-attendance-list');
            if(!list) return;
            list.innerHTML = '';
            if(!snap.exists()){
                list.innerHTML = `<p style="font-size:12px; font-weight:700; color:var(--text-muted);">በአሁኑ ሰዓት ማንም አባል በመስመር ላይ የለም።</p>`;
                return;
            }
            snap.forEach(child => {
                const member = child.val();
                list.innerHTML += `
                    <div class="att-card">
                        <div class="att-pulse"></div>
                        <div class="att-info">
                            <h4>${member.name}</h4>
                            <p>ኦንላይን</p>
                        </div>
                    </div>
                `;
            });
        });

        // 5. Admin Members Pending Requests
        if (currentUser.role === 'leader') {
            db.ref(`choirs/${currentChoirId}/pending`).on('value', snap => {
                const reqBox = document.getElementById('pending-requests');
                reqBox.innerHTML = '';
                if(!snap.exists()){
                    reqBox.innerHTML = `<p style="font-size:13px; font-weight:700; color:var(--text-muted);">ምንም አዲስ የአባልነት ጥያቄ የለም።</p>`;
                    return;
                }
                snap.forEach(child => {
                    const req = child.val();
                    const reqId = child.key;
                    reqBox.innerHTML += `
                        <div style="padding:15px; background:var(--bg-color); border-radius:18px; border:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
                            <div>
                                <h4 style="font-size:14px; font-weight:800;">${req.name}</h4>
                                <small style="color:var(--text-muted); font-weight:600; font-size:11px;">የመጠየቂያ ሰዓት: ${new Date(req.requestedAt).toLocaleTimeString()}</small>
                            </div>
                            <div style="display:flex; gap:8px;">
                                <button onclick="ChoirAdmin.handleJoinRequest('${reqId}', 'approve')" style="background:var(--success); color:#fff; border:none; padding:8px 14px; border-radius:10px; font-weight:800; font-size:12px;">ፍቀድ</button>
                                <button onclick="ChoirAdmin.handleJoinRequest('${reqId}', 'reject')" style="background:var(--danger); color:#fff; border:none; padding:8px 14px; border-radius:10px; font-weight:800; font-size:12px;">ሰርዝ</button>
                            </div>
                        </div>
                    `;
                });
            });

            // 6. Monitor Members Counts
            db.ref(`choirs/${currentChoirId}/members`).on('value', snap => {
                const count = snap.exists() ? snap.numChildren() : 0;
                document.getElementById('dash-members-count').innerText = count;
                
                // Manage Tab Member Settings Sync
                const manageList = document.getElementById('manage-members-list');
                if(manageList){
                    manageList.innerHTML = '';
                    snap.forEach(child => {
                        const m = child.val();
                        manageList.innerHTML += `
                            <div style="padding:12px; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
                                <span style="font-weight:700; font-size:14px;">${m.name}</span>
                                <button onclick="ChoirAdmin.removeMember('${child.key}')" style="color:var(--danger); background:transparent; border:none; font-weight:800; font-size:12px; cursor:pointer;"><i class="fas fa-user-minus"></i> አስወግድ</button>
                            </div>
                        `;
                    });
                }
            });

            // 7. Inbox Messaging View for Leaders
            db.ref(`choirs/${currentChoirId}/inbox`).on('value', snap => {
                const inboxBox = document.getElementById('admin-inbox-list');
                if(!inboxBox) return;
                inboxBox.innerHTML = '';
                if(!snap.exists()){
                    inboxBox.innerHTML = `<p style="font-size:13px; font-weight:700; color:var(--text-muted);">የደረሰ መልዕክት የለም።</p>`;
                    return;
                }
                snap.forEach(child => {
                    const boxMsg = child.val();
                    let attachmentLink = boxMsg.fileUrl ? `<br><a href="${boxMsg.fileUrl}" target="_blank" style="color:var(--primary); font-size:12px; font-weight:800;"><i class="fas fa-paperclip"></i> ፋይል ይመልከቱ</a>` : '';
                    inboxBox.innerHTML += `
                        <div style="padding:15px; background:var(--bg-color); border-radius:16px; border:1px solid var(--border); margin-bottom:10px;">
                            <strong style="font-size:13px; color:var(--primary-dark); display:block; margin-bottom:4px;">ከ ${boxMsg.sender}</strong>
                            <p style="font-size:13px; font-weight:600; margin:0;">${boxMsg.message}</p>
                            ${attachmentLink}
                        </div>
                    `;
                });
            });

            // 8. Historic Saved Attendance Reports List
            db.ref(`choirs/${currentChoirId}/attendance_history`).on('value', snap => {
                const historyList = document.getElementById('attendance-history-list');
                if(!historyList) return;
                historyList.innerHTML = '';
                if(!snap.exists()) return;
                snap.forEach(child => {
                    historyList.innerHTML += `
                        <div style="padding:12px; background:var(--bg-color); border-radius:14px; margin-bottom:8px; font-size:12px; font-weight:700;">
                            <i class="fas fa-check-circle" style="color:var(--success); margin-right:6px;"></i> ቀን: ${child.key} | የተገኙ አባላት ቁጥር: ${child.val().count}
                        </div>
                    `;
                });
            });
        }

        // 9. Sync Practice History Data
        db.ref(`choirs/${currentChoirId}/practice_history`).on('value', snap => {
            const histBox = document.getElementById('practice-history-list');
            if(!histBox) return;
            histBox.innerHTML = '';
            if(!snap.exists()){
                histBox.innerHTML = `<p style="font-size:12px; font-weight:600; color:var(--text-muted);">የተጠና መዝሙር ታሪክ የለም።</p>`;
                return;
            }
            snap.forEach(child => {
                const h = child.val();
                histBox.innerHTML += `
                    <div style="padding:12px; background:var(--bg-color); border-radius:14px; margin-bottom:8px; font-size:13px; font-weight:700;">
                        <i class="fas fa-music" style="color:var(--primary); margin-right:8px;"></i> ${h.title} <span style="float:right; font-size:11px; color:var(--text-muted);">${h.date}</span>
                    </div>
                `;
            });
        });
    }
};

// =========================================================================
// CHOIR AUTHENTICATION ENGINE
// =========================================================================
const ChoirAuth = {
    switchUI: (uiType) => {
        document.querySelectorAll('.auth-card').forEach(card => card.style.display = 'none');
        if (uiType === 'join') document.getElementById('card-join').style.display = 'block';
        if (uiType === 'leader-login') document.getElementById('card-leader-login').style.display = 'block';
        if (uiType === 'create') document.getElementById('card-create').style.display = 'block';
    },

    createChoir: async () => {
        const choirName = document.getElementById('create-choir-name').value.trim();
        const leaderName = document.getElementById('create-leader-name').value.trim();

        if (!choirName || !leaderName) {
            AppCore.showToast("እባክዎ ሁሉንም መረጃዎች ያስገቡ!", "fa-exclamation-triangle");
            return;
        }

        const choirId = "CH-" + Math.floor(100000 + Math.random() * 900000);
        const leaderCode = "LR-" + Math.floor(1000 + Math.random() * 9000);
        const userCode = "EA-" + Math.floor(1000 + Math.random() * 9000);

        const newChoir = {
            details: {
                id: choirId,
                name: choirName,
                leaderName: leaderName,
                leaderCode: leaderCode,
                userCode: userCode,
                timestamp: firebase.database.ServerValue.TIMESTAMP
            },
            settings: { isVotingOpen: false, activePresentation: null }
        };

        try {
            await db.ref(`choirs/${choirId}`).set(newChoir);
            alert(`ኳየር በተሳካ ሁኔታ ተፈጥሯል!\n\nየኳየር ስም: ${choirName}\nየመሪ ኮድ (Leader Code): ${leaderCode}\nየአባል መግቢያ ኮድ (User Code): ${userCode}\n\nእባክዎ እነዚህን ኮዶች በጥንቃቄ ይቅዱ!`);
            ChoirAuth.switchUI('leader-login');
        } catch (err) {
            AppCore.showToast("ስህተት ተከስቷል: " + err.message);
        }
    },

    leaderLogin: async () => {
        const choirName = document.getElementById('login-choir').value.trim();
        const leaderCode = document.getElementById('login-leader-code').value.trim();

        if (!choirName || !leaderCode) {
            AppCore.showToast("እባክዎ መረጃዎችን ይሙሉ!");
            return;
        }

        AppCore.showToast("በማረጋገጥ ላይ...", "fa-spinner fa-spin");
        db.ref('choirs').once('value', snap => {
            let found = false;
            snap.forEach(choirChild => {
                const details = choirChild.val().details;
                if (details && details.name.toLowerCase() === choirName.toLowerCase() && details.leaderCode === leaderCode) {
                    found = true;
                    currentUser = { id: 'LEAD-' + Date.now(), name: details.leaderName, role: 'leader', status: 'approved' };
                    currentChoirId = choirChild.key;
                    
                    localStorage.setItem('ea_user_session', JSON.stringify(currentUser));
                    localStorage.setItem('ea_choir_id', currentChoirId);
                    localStorage.setItem('ea_quick_code', details.userCode); // Cache for potential testing access
                    
                    AppCore.checkAuth();
                }
            });
            if (!found) AppCore.showToast("የኳየር ስም ወይም የመሪ ኮድ አልተገኘም!", "fa-times-circle");
        });
    },

    requestJoin: async () => {
        const name = document.getElementById('auth-name').value.trim();
        const choirName = document.getElementById('auth-choir-name').value.trim();
        const code = document.getElementById('auth-code').value.trim();

        if (!name || !choirName || !code) {
            AppCore.showToast("እባክዎ መረጃዎችን ሙሉ በሙሉ ይሙሉ!");
            return;
        }

        db.ref('choirs').once('value', snap => {
            let foundChoirKey = null;
            snap.forEach(child => {
                if (child.val().details.name.toLowerCase() === choirName.toLowerCase() && child.val().details.userCode === code) {
                    foundChoirKey = child.key;
                }
            });

            if (foundChoirKey) {
                const generatedUserId = 'USER-' + Math.floor(100000 + Math.random() * 900000);
                const joinRequest = { id: generatedUserId, name: name, requestedAt: firebase.database.ServerValue.TIMESTAMP };
                
                db.ref(`choirs/${foundChoirKey}/pending/${generatedUserId}`).set(joinRequest);
                
                currentUser = { id: generatedUserId, name: name, role: 'member', status: 'pending' };
                currentChoirId = foundChoirKey;
                
                localStorage.setItem('ea_user_session', JSON.stringify(currentUser));
                localStorage.setItem('ea_choir_id', currentChoirId);
                localStorage.setItem('ea_quick_code', code);
                
                AppCore.checkAuth();
            } else {
                AppCore.showToast("የመግቢያ ኮድ ወይም የኳየር ስም አልተገኘም!", "fa-times-circle");
            }
        });
    },

    loginWithCode: () => {
        const quickCode = document.getElementById('auth-quick-code').value.trim();
        if (!quickCode) return AppCore.showToast("እባክዎ የኳየር ኮድ ያስገቡ!");

        db.ref('choirs').once('value', snap => {
            let matchedChoir = null;
            snap.forEach(child => {
                if (child.val().details.userCode === quickCode) matchedChoir = child;
            });

            if (matchedChoir) {
                const choirData = matchedChoir.val();
                const savedUser = JSON.parse(localStorage.getItem('ea_user_session'));
                
                if (savedUser && savedUser.role === 'member') {
                    // Check if approved in active DB
                    db.ref(`choirs/${matchedChoir.key}/members/${savedUser.id}`).once('value', memberSnap => {
                        if (memberSnap.exists()) {
                            currentUser.status = 'approved';
                        } else {
                            currentUser.status = 'pending';
                        }
                        currentChoirId = matchedChoir.key;
                        localStorage.setItem('ea_user_session', JSON.stringify(currentUser));
                        localStorage.setItem('ea_choir_id', currentChoirId);
                        AppCore.checkAuth();
                    });
                } else {
                    AppCore.showToast("አዲስ ተጠቃሚ ነዎት፣ መረጃዎን ሞልተው Join Request ይላኩ!");
                }
            } else {
                AppCore.showToast("የተሳሳተ የኳየር ኮድ!", "fa-times-circle");
            }
        });
    },

    logout: () => {
        if(currentChoirId && currentUser && currentUser.role === 'member') {
            db.ref(`choirs/${currentChoirId}/live_attendance/${currentUser.id}`).remove();
        }
        localStorage.removeItem('ea_user_session');
        localStorage.removeItem('ea_choir_id');
        currentUser = null;
        currentChoirId = null;
        window.location.reload();
    }
};

// =========================================================================
// INTER-APP IMPORT & PRACTICE LOGIC
// =========================================================================
const ChoirData = {
    toggleVoting: () => {
        if (currentUser.role !== 'leader') return;
        db.ref(`choirs/${currentChoirId}/settings/isVotingOpen`).once('value', snap => {
            const currentStatus = snap.val() || false;
            db.ref(`choirs/${currentChoirId}/settings/isVotingOpen`).set(!currentStatus);
            AppCore.showToast(!currentStatus ? "የመዝሙር ምርጫ ክፍለ ጊዜ ተከፍቷል" : "የመዝሙር ምርጫ ክፍለ ጊዜ ተዘግቷል", "fa-gavel");
        });
    },

    finishPractice: async () => {
        if (currentUser.role !== 'leader') return;
        if (!confirm("የዛሬውን ልምምድ ማጠናቀቅ ይፈልጋሉ? የተመረጡ መዝሙሮች ወደ ታሪክ ይዘዋወራሉ።")) return;

        const snap = await db.ref(`choirs/${currentChoirId}/practice_songs`).once('value');
        if (snap.exists()) {
            const todayStr = new Date().toLocaleDateString('am-ET', { year: 'numeric', month: 'short', day: 'numeric' });
            snap.forEach(child => {
                const s = child.val();
                db.ref(`choirs/${currentChoirId}/practice_history`).push({
                    title: s.title,
                    date: todayStr
                });
            });
            // Clear current list
            await db.ref(`choirs/${currentChoirId}/practice_songs`).remove();
            AppCore.showToast("ልምምድ በተሳካ ሁኔታ ተጠናቋል!", "fa-flag-checkered");
        }
    },

    importFromGlobalDB: async () => {
        const inputNum = document.getElementById('import-id').value.trim();
        if (!inputNum) return AppCore.showToast("የመዝሙር ቁጥር ያስገቡ!");

        AppCore.showToast("ከ Hymnal/Mezmur ላይ እየፈለገ ነው...", "fa-spinner fa-spin");
        
        // Dynamic structural pull from global database node setup across mezmur.html/hymnal.html
        db.ref(`global_songs/${inputNum}`).once('value', snap => {
            if (snap.exists()) {
                const globalSong = snap.val();
                db.ref(`choirs/${currentChoirId}/practice_songs`).push({
                    title: globalSong.title,
                    lyrics: globalSong.lyrics,
                    audioUrl: globalSong.audioUrl || "",
                    source: globalSong.source || "Hymnal / መዝሙር ደብተር"
                });
                AppCore.showToast("መዝሙር አውቶማቲካሊ ኢምፖርት ተደርጓል!", "fa-check-circle");
                document.getElementById('import-id').value = '';
            } else {
                AppCore.showToast("መዝሙሩ በጋራ ዳታቤዙ ውስጥ አልተገኘም።", "fa-times-circle");
            }
        });
    },

    uploadSuggestion: async () => {
        const title = document.getElementById('custom-song-title').value.trim();
        const lyrics = document.getElementById('custom-song-lyrics').value.trim();
        const fileInput = document.getElementById('custom-song-file');

        if (!title || !lyrics) return AppCore.showToast("እባክዎ ርዕስ እና ግጥም ያስገቡ!");
        
        let audioUrl = "";
        if (fileInput.files.length > 0) {
            AppCore.showToast("ፋይል በመጫን ላይ...", "fa-spinner fa-spin");
            const file = fileInput.files[0];
            const ref = storage.ref(`choirs/${currentChoirId}/practice_files/${Date.now()}_${file.name}`);
            const meta = await ref.put(file);
            audioUrl = await meta.ref.getDownloadURL();
        }

        db.ref(`choirs/${currentChoirId}/practice_songs`).push({
            title: title,
            lyrics: lyrics,
            audioUrl: audioUrl,
            source: `በ ${currentUser.name} የተጠቆመ`
        });

        AppCore.showToast("የመዝሙር ጥቆማዎ ተልኳል!");
        document.getElementById('custom-song-title').value = '';
        document.getElementById('custom-song-lyrics').value = '';
        fileInput.value = '';
    },

    voteSong: (songKey) => {
        if (!currentUser || currentUser.status === 'pending') return;
        const ref = db.ref(`choirs/${currentChoirId}/practice_songs/${songKey}/votes/${currentUser.id}`);
        ref.once('value', snap => {
            if (snap.exists()) {
                ref.remove(); // Toggle Off
            } else {
                ref.set(true); // Toggle On
            }
        });
    },

    removeSong: (songKey) => {
        if (currentUser.role !== 'leader') return;
        db.ref(`choirs/${currentChoirId}/practice_songs/${songKey}`).remove();
    }
};

// =========================================================================
// SYNCHRONIZED PRESENTATION PRO MAX SYSTEM
// =========================================================================
const ChoirPresentation = {
    launchGlobal: (songKey) => {
        if (currentUser.role !== 'leader') {
            // Member clicks to view locally only
            db.ref(`choirs/${currentChoirId}/practice_songs/${songKey}`).once('value', snap => {
                if (snap.exists()) ChoirPresentation.displayModal(snap.val(), false);
            });
            return;
        }
        // Leader controls global live sync
        db.ref(`choirs/${currentChoirId}/settings/activePresentation`).set(songKey);
    },

    openLocal: (songKey) => {
        db.ref(`choirs/${currentChoirId}/practice_songs/${songKey}`).once('value', snap => {
            if(snap.exists()) ChoirPresentation.displayModal(snap.val(), true);
        });
    },

    displayModal: (songData, isGlobalControlled) => {
        const modal = document.getElementById('presentation-modal');
        document.getElementById('pres-title').innerText = songData.title;
        document.getElementById('pres-lyrics').innerText = songData.lyrics;
        
        const audio = document.getElementById('pres-audio');
        if (songData.audioUrl) {
            audio.src = songData.audioUrl;
            audio.style.display = 'block';
        } else {
            audio.style.display = 'none';
            audio.src = '';
        }

        modal.style.display = 'flex';
        setTimeout(() => modal.classList.add('active'), 10);
    },

    closeGlobal: () => {
        if (currentUser.role !== 'leader') return;
        db.ref(`choirs/${currentChoirId}/settings/activePresentation`).remove();
    },

    closeLocal: () => {
        const modal = document.getElementById('presentation-modal');
        const audio = document.getElementById('pres-audio');
        if(audio) audio.pause();
        
        modal.classList.remove('active');
        setTimeout(() => modal.style.display = 'none', 400);
    }
};

// =========================================================================
// REAL-TIME CHAT SYSTEM
// =========================================================================
const ChoirChat = {
    previewFile: (event) => {
        const previewBox = document.getElementById('chat-file-preview');
        previewBox.innerHTML = '';
        if(event.target.files.length === 0) return;
        
        const file = event.target.files[0];
        previewBox.innerHTML = `
            <div class="preview-item">
                <i class="fas fa-file-alt" style="font-size:24px; margin:18px 0 0 18px; color:var(--primary);"></i>
                <div class="remove-preview" onclick="ChoirChat.clearAttachedFile()"><i class="fas fa-times"></i></div>
            </div>
        `;
    },

    clearAttachedFile: () => {
        document.getElementById('chat-file').value = '';
        document.getElementById('chat-file-preview').innerHTML = '';
    },

    sendMessage: async () => {
        const textIn = document.getElementById('chat-input');
        const fileIn = document.getElementById('chat-file');
        const msgText = textIn.value.trim();

        if(!msgText && fileIn.files.length === 0) return;

        let fileUrl = null;
        if(fileIn.files.length > 0) {
            AppCore.showToast("ፋይል በመጫን ላይ...", "fa-circle-notch fa-spin");
            const file = fileIn.files[0];
            const ref = storage.ref(`choirs/${currentChoirId}/chat_media/${Date.now()}_${file.name}`);
            const meta = await ref.put(file);
            fileUrl = await meta.ref.getDownloadURL();
        }

        const chatMessage = {
            sender: currentUser.name,
            text: msgText,
            fileUrl: fileUrl,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        };

        db.ref(`choirs/${currentChoirId}/chat`).push(chatMessage);
        
        textIn.value = '';
        ChoirChat.clearAttachedFile();
    },

    scrollToBottom: () => {
        const container = document.getElementById('chat-container');
        if (container) container.scrollTop = container.scrollHeight;
    },

    listenChatRoom: () => {
        if (!currentChoirId) return;
        db.ref(`choirs/${currentChoirId}/chat`).on('child_added', snap => {
            const m = snap.val();
            const container = document.getElementById('chat-container');
            if(!container) return;

            const isMe = m.sender === currentUser.name;
            let fileLink = m.fileUrl ? `<div class="msg-media"><a href="${m.fileUrl}" target="_blank" style="color:var(--primary); font-weight:800; text-decoration:underline;"><i class="fas fa-download"></i> ፋይል ክፈት/አውርድ</a></div>` : '';

            const bubble = document.createElement('div');
            bubble.className = `msg-bubble ${isMe ? 'msg-sent' : 'msg-recv'}`;
            bubble.innerHTML = `
                ${!isMe ? `<span class="msg-sender">${m.sender}</span>` : ''}
                <div>${m.text}</div>
                ${fileLink}
            `;
            container.appendChild(bubble);
            ChoirChat.scrollToBottom();
        });
    }
};

// Fire localized individual push hooks inside listener trigger sequence
setTimeout(ChoirChat.listenChatRoom, 1000);

// =========================================================================
// LEADER ADMIN PANEL MANAGEMENT CONSOLE
// =========================================================================
const ChoirAdmin = {
    postAnnouncement: () => {
        const txt = document.getElementById('admin-announcement-text').value.trim();
        if(!txt) return AppCore.showToast("ማስታወቂያ ይፃፉ!");

        db.ref(`choirs/${currentChoirId}/announcements`).push({
            text: txt,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        });

        AppCore.showToast("ማስታወቂያ ተሰራጭቷል!", "fa-bullhorn");
        document.getElementById('admin-announcement-text').value = '';
        AppCore.switchTab('dashboard');
    },

    handleJoinRequest: (reqId, decision) => {
        db.ref(`choirs/${currentChoirId}/pending/${reqId}`).once('value', async snap => {
            if(!snap.exists()) return;
            const requestData = snap.val();

            if (decision === 'approve') {
                // Add to active members node
                await db.ref(`choirs/${currentChoirId}/members/${reqId}`).set({
                    id: reqId,
                    name: requestData.name,
                    role: 'member',
                    joinedAt: firebase.database.ServerValue.TIMESTAMP
                });
            }
            // Remove from pending
            db.ref(`choirs/${currentChoirId}/pending/${reqId}`).remove();
            AppCore.showToast(decision === 'approve' ? "አባል ተፈቅዷል!" : "ጥያቄው ተሰርዟል");
        });
    },

    removeMember: (memberId) => {
        if(!confirm("ይህን አባል ከኳየር ማስወገድ ይፈልጋሉ?")) return;
        db.ref(`choirs/${currentChoirId}/members/${memberId}`).remove();
        AppCore.showToast("አባል ተወግዷል");
    },

    saveAttendanceHistory: async () => {
        const snap = await db.ref(`choirs/${currentChoirId}/live_attendance`).once('value');
        const count = snap.exists() ? snap.numChildren() : 0;
        
        const todayKey = new Date().toISOString().split('T')[0];
        await db.ref(`choirs/${currentChoirId}/attendance_history/${todayKey}`).set({
            count: count,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        });

        AppCore.showToast("የዛሬ ክትትል ወደ ታሪክ ተቀምጧል!", "fa-save");
    }
};

// =========================================================================
// USER PROFILE MANAGEMENT SYSTEM
// =========================================================================
const ChoirProfile = {
    editChoirName: () => {
        if (currentUser.role !== 'leader') return;
        const currentName = document.getElementById('ui-choir-name').innerText;
        const newName = prompt("አዲሱን የኳየር ስም ያስገቡ:", currentName);
        if (newName && newName.trim() !== "") {
            db.ref(`choirs/${currentChoirId}/details/name`).set(newName.trim());
            AppCore.showToast("የኳየር ስም ተቀይሯል");
        }
    },

    updateLogo: async (event) => {
        if (currentUser.role !== 'leader' || event.target.files.length === 0) return;
        AppCore.showToast("አዲስ ሎጎ በመጫን ላይ...", "fa-spinner fa-spin");
        
        const file = event.target.files[0];
        const ref = storage.ref(`choirs/${currentChoirId}/logo/choir_logo.png`);
        
        try {
            const task = await ref.put(file);
            const url = await task.ref.getDownloadURL();
            await db.ref(`choirs/${currentChoirId}/details/logoUrl`).set(url);
            AppCore.showToast("ሎጎ በተሳካ ሁኔታ ተቀይሯል!");
        } catch(e) {
            AppCore.showToast("መጫን አልተቻለም: " + e.message);
        }
    },

    sendDirectMessage: async () => {
        const msgText = document.getElementById('dm-message').value.trim();
        const fileIn = document.getElementById('dm-file');

        if(!msgText && fileIn.files.length === 0) return AppCore.showToast("እባክዎ መልዕክት ያስገቡ!");

        let url = null;
        if(fileIn.files.length > 0) {
            AppCore.showToast("ፋይል በመጫን ላይ...", "fa-spinner fa-spin");
            const file = fileIn.files[0];
            const ref = storage.ref(`choirs/${currentChoirId}/inbox_media/${Date.now()}_${file.name}`);
            const task = await ref.put(file);
            url = await task.ref.getDownloadURL();
        }

        await db.ref(`choirs/${currentChoirId}/inbox`).push({
            sender: currentUser.name,
            message: msgText,
            fileUrl: url,
            timestamp: firebase.database.ServerValue.TIMESTAMP
        });

        AppCore.showToast("መልዕክትዎ ለመሪው ደርሷል!");
        document.getElementById('dm-message').value = '';
        fileIn.value = '';
    },

    generateNewCode: () => {
        if(currentUser.role !== 'leader') return;
        const newCode = "EA-" + Math.floor(1000 + Math.random() * 9000);
        if(confirm(`አዲስ የአባል መግቢያ ኮድ መፍጠር ይፈልጋሉ?\nየድሮው ኮድ መስራት ያቆማል!\n\nአዲስ ኮድ: ${newCode}`)) {
            db.ref(`choirs/${currentChoirId}/details/userCode`).set(newCode);
            localStorage.setItem('ea_quick_code', newCode);
            AppCore.showToast("አዲስ የደህንነት ኮድ ተፈጥሯል!", "fa-key");
        }
    }
};

// =========================================================================
// ONSCREEN INTERACTIVE TOUR LOGIC
// =========================================================================
const AppTour = {
    steps: [
        { title: "እንኳን በደህና መጡ!", desc: "የ EA Youth Union - Choir Hub Pro Max መተግበሪያ ዋና ገጽ መቆጣጠሪያ።", icon: "fa-rocket" },
        { title: "የመዝሙር ልምምድ", desc: "ከመሪው ጋር በመሆን የተመረጡ መዝሙሮችን በግጥም እና በድምፅ የሚለማመዱበት ክፍል።", icon: "fa-music" },
        { title: "የኳየር መወያያ", desc: "ለሁሉም አባላት እና ለመሪው በቅጽበት መልዕክት እና ፋይል መለዋወጫ ቻት ሩም።", icon: "fa-comments" },
        { title: "የክትትል ሲስተም", desc: "መሪው በአሁኑ ሰዓት በመስመር ላይ ያሉትን ለመቆጣጠር እና ታሪክ ለማስቀመጥ ይጠቀምበታል።", icon: "fa-user-check" }
    ],
    currentStep: 0,

    checkTourStatus: () => {
        const toured = localStorage.getItem('ea_app_toured');
        if(!toured) {
            document.getElementById('app-tour-overlay').classList.add('active');
            AppTour.renderStep();
        }
    },

    renderStep: () => {
        const s = AppTour.steps[AppTour.currentStep];
        document.getElementById('tour-icon').innerHTML = `<i class="fas ${s.icon}"></i>`;
        document.getElementById('tour-title').innerText = s.title;
        document.getElementById('tour-desc').innerText = s.desc;

        const dots = document.getElementById('tour-dots').children;
        for(let i=0; i<dots.length; i++) {
            dots[i].className = `tour-dot ${i === AppTour.currentStep ? 'active' : ''}`;
        }
    },

    next: () => {
        AppTour.currentStep++;
        if(AppTour.currentStep >= AppTour.steps.length) {
            AppTour.complete();
        } else {
            AppTour.renderStep();
        }
    },

    complete: () => {
        localStorage.setItem('ea_app_toured', 'true');
        document.getElementById('app-tour-overlay').classList.remove('active');
        AppCore.showToast("የአጠቃቀም መመሪያው ተጠናቋል! መልካም አገልግሎት።");
    }
};

// =========================================================================
// LIGHT / DARK UI THEME TOGGLE ENGINE
// =========================================================================
function toggleTheme() {
    const isDark = document.body.classList.toggle('dark-mode');
    localStorage.setItem('ea_theme', isDark ? 'dark' : 'light');
    document.getElementById('theme-icon').className = isDark ? "fas fa-sun" : "fas fa-moon";
}

// RUN ENGINE CORE INITIALIZATION
window.addEventListener('DOMContentLoaded', AppCore.init);
