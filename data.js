/* data.js - Real Data Handling */

const STORE_KEY = 'clinicos_db';

// Empty State - NO FAKE DATA
const INITIAL_DB = {
    appointments: [], 
    patients: [],
    messages: [],
    // You can customize clinic hours here
    settings: {
        startTime: '09:00',
        avgTimePerPatient: 15 // minutes
    }
};

const store = {
    data: JSON.parse(localStorage.getItem(STORE_KEY)) || INITIAL_DB,
    
    save() {
        localStorage.setItem(STORE_KEY, JSON.stringify(this.data));
    }
};

const api = {
    // Helpers
    delay: (ms) => new Promise(resolve => setTimeout(resolve, ms)),

    // Auth
    login: async (role) => {
        await api.delay(500);
        localStorage.setItem('clinic_role', role);
        return true;
    },

    // 1. Get Appointments
    getAppointments: async () => {
        return store.data.appointments;
    },

    // 2. Create Appointment (The Core Logic)
    createAppointment: async (details) => {
        await api.delay(300);
        
        // Check if patient exists, else create (simplified)
        let patient = store.data.patients.find(p => p.phone === details.phone);
        if (!patient) {
            patient = { 
                id: 'p-' + Date.now(), 
                name: details.patientName, 
                phone: details.phone, 
                history: 'New Patient' 
            };
            store.data.patients.push(patient);
        }

        // --- TOKEN LOGIC ---
        // Count how many appointments are on this specific date to assign T-101, T-102...
        const countForDate = store.data.appointments.filter(a => a.date === details.date).length;
        const tokenId = `T-${101 + countForDate}`;

        // --- TIME ESTIMATION LOGIC ---
        // Start at 9:00 AM. Add 15 mins * countForDate
        let estDate = new Date(`${details.date}T${store.data.settings.startTime}:00`);
        estDate.setMinutes(estDate.getMinutes() + (countForDate * store.data.settings.avgTimePerPatient));
        const estTime = estDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

        const newAppt = {
            id: 'a-' + Date.now(),
            tokenId: tokenId,
            patientId: patient.id,
            patientName: patient.name,
            phone: patient.phone, // Store phone for WhatsApp
            reason: details.reason, // Derma reason
            date: details.date,
            estTime: estTime, // The calculated estimated time
            status: 'scheduled', // scheduled -> confirmed -> in-queue -> completed
            timestamp: new Date()
        };

        store.data.appointments.push(newAppt);
        store.save();
        return newAppt;
    },

    // 3. Status Update & WhatsApp Trigger
    updateStatus: async (id, status) => {
        const appt = store.data.appointments.find(a => a.id === id);
        if (appt) {
            appt.status = status;
            store.save();
        }
        return appt;
    },

    // 4. WhatsApp
    getMessages: () => store.data.messages,
    
    sendWhatsApp: (phone, text) => {
        const msg = {
            id: 'msg-' + Date.now(),
            phone,
            text,
            sender: 'system',
            timestamp: new Date()
        };
        store.data.messages.push(msg);
        store.save();
        window.dispatchEvent(new CustomEvent('whatsapp-updated', { detail: msg }));
    },

    // 5. Stats (Fixed to not show revenue)
    getStats: () => {
        const todayStr = new Date().toISOString().split('T')[0];
        const todayAppts = store.data.appointments.filter(a => a.date === todayStr);
        
        return {
            total: todayAppts.length,
            queue: todayAppts.filter(a => a.status === 'in-queue').length,
            done: todayAppts.filter(a => a.status === 'completed').length,
            nextToken: todayAppts.find(a => a.status === 'in-queue')?.tokenId || '--'
        };
    }
};