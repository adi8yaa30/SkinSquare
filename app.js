/* app.js - Main Logic */

document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    initRouter();
});

function checkAuth() {
    const role = localStorage.getItem('clinic_role');
    if (!role) {
        document.getElementById('auth-screen').classList.remove('hidden');
        document.getElementById('app-layout').classList.add('hidden');
    } else {
        document.getElementById('auth-screen').classList.add('hidden');
        document.getElementById('app-layout').classList.remove('hidden');
        document.getElementById('current-user-role').innerText = role;
    }
}

async function selectRole(role) {
    await api.login(role);
    location.reload();
}

function logout() {
    localStorage.removeItem('clinic_role');
    location.reload();
}

function initRouter() {
    window.addEventListener('hashchange', renderRoute);
    if (!location.hash) location.hash = '#/dashboard';
    renderRoute();
}

function renderRoute() {
    const hash = location.hash || '#/dashboard';
    const container = document.getElementById('view-container');
    const title = document.getElementById('page-title');
    
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    const activeLink = document.querySelector(`a[href="${hash}"]`);
    if (activeLink) activeLink.classList.add('active');

    container.innerHTML = ''; 
    
    switch(hash) {
        case '#/dashboard':
            title.innerText = 'Dashboard';
            renderDashboard(container);
            break;
        case '#/appointments':
            title.innerText = 'Appointments';
            renderAppointments(container);
            break;
        case '#/queue':
            title.innerText = 'Live Queue';
            renderQueue(container);
            break;
        case '#/patients':
            title.innerText = 'Patient Database';
            renderPatients(container);
            break;
        case '#/whatsapp':
            title.innerText = 'WhatsApp Logs';
            renderWhatsApp(container);
            break;
        default:
            container.innerHTML = '<h1>Coming Soon</h1>';
    }
}

// --- VIEWS ---

function renderDashboard(container) {
    const stats = api.getStats();
    
    container.innerHTML = `
        <div class="stats-grid animate-fade">
            <div class="stat-card">
                <div>
                    <p class="text-muted text-sm">Today's Tokens</p>
                    <h2 class="text-xl font-bold">${stats.total}</h2>
                </div>
                <div class="stat-icon bg-blue"><i class="fa-solid fa-ticket"></i></div>
            </div>
            <div class="stat-card">
                <div>
                    <p class="text-muted text-sm">In Queue</p>
                    <h2 class="text-xl font-bold">${stats.queue}</h2>
                </div>
                <div class="stat-icon bg-orange"><i class="fa-solid fa-hourglass-half"></i></div>
            </div>
            <div class="stat-card">
                <div>
                    <p class="text-muted text-sm">Completed</p>
                    <h2 class="text-xl font-bold">${stats.done}</h2>
                </div>
                <div class="stat-icon bg-green"><i class="fa-solid fa-check"></i></div>
            </div>
            <div class="stat-card">
                <div>
                    <p class="text-muted text-sm">Next Token</p>
                    <h2 class="text-xl font-bold text-primary">${stats.nextToken}</h2>
                </div>
                <div class="stat-icon bg-purple"><i class="fa-solid fa-arrow-right"></i></div>
            </div>
        </div>

        <div class="card glass" style="padding: 1.5rem; border-radius: 16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem;">
                <h3>Recent Registrations</h3>
                <button class="btn btn-outline btn-sm" onclick="location.hash='#/appointments'">View All</button>
            </div>
            <div id="dash-list">Loading...</div>
        </div>
    `;

    // Load list
    api.getAppointments().then(list => {
        if(list.length === 0) {
            document.getElementById('dash-list').innerHTML = '<p class="text-muted">No appointments yet.</p>';
            return;
        }
        // Show last 5
        const recent = list.slice(-5).reverse(); 
        const rows = recent.map(appt => `
            <div style="display:flex; justify-content:space-between; align-items:center; padding: 10px 0; border-bottom:1px solid #eee;">
                <div>
                    <span class="token-text">${appt.tokenId}</span>
                    <span style="font-weight:600; margin-left:10px;">${appt.patientName}</span>
                    <span class="text-muted text-sm"> - ${appt.reason}</span>
                </div>
                <span class="badge ${appt.status}">${appt.status}</span>
            </div>
        `).join('');
        document.getElementById('dash-list').innerHTML = rows;
    });
}

async function renderAppointments(container) {
    const list = await api.getAppointments();
    
    let rows = list.map(appt => `
        <tr class="animate-fade">
            <td><span class="token-text">${appt.tokenId}</span></td>
            <td>
                <div style="font-weight: 600;">${appt.patientName}</div>
                <div class="text-muted text-xs">${appt.phone}</div>
            </td>
            <td>${appt.reason}</td>
            <td>${appt.estTime}</td>
            <td><span class="badge ${appt.status}">${appt.status}</span></td>
            <td>
                ${appt.status === 'scheduled' ? 
                `<button class="btn btn-sm btn-success" onclick="confirmAndNotify('${appt.id}')"><i class="fa-brands fa-whatsapp"></i> Confirm</button>` 
                : ''}
                ${appt.status === 'confirmed' ? 
                `<button class="btn btn-sm btn-primary" onclick="updateStatus('${appt.id}', 'in-queue')">Check In</button>` 
                : ''}
            </td>
        </tr>
    `).join('');

    container.innerHTML = `
        <div class="table-container animate-fade">
            <table>
                <thead>
                    <tr>
                        <th>Token</th>
                        <th>Patient</th>
                        <th>Reason</th>
                        <th>Est. Time</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>${rows || '<tr><td colspan="6" class="text-center p-3 text-muted">No data found</td></tr>'}</tbody>
            </table>
        </div>
    `;
}

async function renderQueue(container) {
    const list = await api.getAppointments();
    const queue = list.filter(a => a.status === 'in-queue');
    const consulting = list.find(a => a.status === 'consulting');

    const waitingRows = queue.map((q) => `
        <div class="card glass" style="padding: 1rem; margin-bottom: 0.5rem; border-radius: 8px; display: flex; justify-content: space-between; align-items: center;">
            <div>
                <span class="token-text" style="font-size: 1.2rem;">${q.tokenId}</span>
                <span style="margin-left: 10px; font-weight:600;">${q.patientName}</span>
            </div>
            <button class="btn btn-sm btn-primary" onclick="updateStatus('${q.id}', 'consulting')">Call In</button>
        </div>
    `).join('') || '<p class="text-muted text-center p-4">Queue is empty</p>';

    container.innerHTML = `
        <div class="queue-display-grid animate-fade">
            <div>
                <div class="big-number-card mb-4">
                    <p class="text-muted">NOW CONSULTING</p>
                    <div class="big-number">${consulting ? consulting.tokenId : '--'}</div>
                    <p class="text-primary font-bold">${consulting ? consulting.patientName : 'Waiting...'}</p>
                    ${consulting ? `<div class="mt-2"><button class="btn btn-success" onclick="updateStatus('${consulting.id}', 'completed')">Finish Visit</button></div>` : ''}
                </div>
            </div>
            <div>
                <h3 class="mb-2">Waiting Area</h3>
                ${waitingRows}
            </div>
        </div>
    `;
}

function renderWhatsApp(container) {
    container.innerHTML = `
        <div class="chat-interface animate-fade">
            <div class="chat-list">
                <div style="padding: 1rem; border-bottom: 1px solid #eee; font-weight: bold;">Chats</div>
                <div style="padding: 1rem; background: #f0f2f5;">
                    <div style="font-weight: 600;">System Bot</div>
                    <div class="text-xs text-muted">Sent Messages</div>
                </div>
            </div>
            <div class="chat-window">
                <div class="chat-header">
                    <i class="fa-brands fa-whatsapp text-success" style="font-size: 1.5rem;"></i>
                    <span>Automated Messages</span>
                </div>
                <div class="chat-messages" id="wa-messages"></div>
            </div>
        </div>
    `;
    refreshChat();
}

function renderPatients(container) {
    const pts = store.data.patients;
    const rows = pts.map(p => `<tr><td>${p.name}</td><td>${p.phone}</td><td>${p.history}</td></tr>`).join('');
    container.innerHTML = `<div class="table-container"><table><thead><tr><th>Name</th><th>Phone</th><th>History</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

// --- ACTIONS ---

function refreshChat() {
    const el = document.getElementById('wa-messages');
    if(!el) return;
    const msgs = api.getMessages();
    el.innerHTML = msgs.map(m => `
        <div class="message sent">
            <div style="font-size:0.7rem; font-weight:bold; margin-bottom:2px;">To: ${m.phone}</div>
            ${m.text}
            <div style="font-size: 0.6rem; text-align: right; opacity: 0.7;">
                ${new Date(m.timestamp).toLocaleTimeString()}
            </div>
        </div>
    `).join('');
    el.scrollTop = el.scrollHeight;
}

window.addEventListener('whatsapp-updated', refreshChat);

function openBookingModal() {
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal">
            <div class="modal-header">
                <h3>New Appointment</h3>
                <button class="icon-btn" onclick="this.closest('.modal-overlay').remove()"><i class="fa-solid fa-times"></i></button>
            </div>
            <form id="booking-form">
                <div class="input-group">
                    <label>Patient Name</label>
                    <input type="text" name="patientName" required>
                </div>
                <div class="input-group">
                    <label>WhatsApp Phone</label>
                    <input type="text" name="phone" placeholder="+1..." required>
                </div>
                <div class="grid" style="grid-template-columns: 1fr 1fr; gap: 1rem;">
                    <div class="input-group">
                        <label>Reason (Derma)</label>
                        <select name="reason">
                            <option>Acne/Pimples</option>
                            <option>Hair Loss</option>
                            <option>Skin Allergy</option>
                            <option>Laser Treatment</option>
                            <option>General Consult</option>
                        </select>
                    </div>
                    <div class="input-group">
                        <label>Date</label>
                        <input type="date" name="date" value="${new Date().toISOString().split('T')[0]}" required>
                    </div>
                </div>
                <button type="submit" class="btn btn-primary btn-block">Generate Token</button>
            </form>
        </div>
    `;
    document.body.appendChild(modal);

    document.getElementById('booking-form').onsubmit = async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target).entries());
        await api.createAppointment(data);
        modal.remove();
        showToast('Token Generated successfully!');
        renderRoute();
    };
}

async function confirmAndNotify(id) {
    const appt = await api.updateStatus(id, 'confirmed');
    
    // Auto Send WhatsApp
    const msg = `Hello ${appt.patientName}. Your appointment at ClinicOS is CONFIRMED. 
    Token: ${appt.tokenId}
    Est. Time: ${appt.estTime}. 
    Please arrive 10 mins early.`;
    
    api.sendWhatsApp(appt.phone, msg);
    
    showToast('Confirmed & WhatsApp Sent', 'success');
    renderRoute();
}

async function updateStatus(id, status) {
    await api.updateStatus(id, status);
    renderRoute();
    showToast('Status updated');
}

function showToast(msg, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${msg}</span>`;
    document.getElementById('toast-container').appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function toggleTheme() {
    showToast('Theme toggle (Visual only)');
}