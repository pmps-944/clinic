/* ═══════════════════════════════════════════════════════
   J.A.A.P Clinic — Frontend Logic
   ═══════════════════════════════════════════════════════ */

// ─── API Helper ───────────────────────────────────────────
async function fetchAPI(endpoint, options = {}) {
    const response = await fetch(endpoint, options);
    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.error || 'Request failed');
    }
    return response.json();
}

// ─── Theme Management ─────────────────────────────────────
const savedTheme = localStorage.getItem('theme') || 'dark';
document.documentElement.setAttribute('data-theme', savedTheme);

function toggleTheme() {
    const html = document.documentElement;
    const current = html.getAttribute('data-theme');
    const next = current === 'light' ? 'dark' : 'light';
    html.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.className = next === 'light' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
}

// ─── Status Badge Helper ──────────────────────────────────
function statusBadge(status) {
    const s = (status || 'Pending').toLowerCase();
    const icons = { pending: 'fa-clock', completed: 'fa-check-circle', cancelled: 'fa-times-circle' };
    return `<span class="status-badge status-${s}">
        <i class="fa-solid ${icons[s] || 'fa-clock'}"></i> ${status || 'Pending'}
    </span>`;
}

// ─── Toast Notifications ──────────────────────────────────
function showToast(message, type = 'success') {
    const existing = document.querySelector('.toast-notification');
    if (existing) existing.remove();

    const toast = document.createElement('div');
    toast.className = `toast-notification toast-${type}`;
    const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };
    toast.innerHTML = `<i class="fa-solid ${icons[type]}"></i> ${message}`;

    Object.assign(toast.style, {
        position: 'fixed', top: '24px', right: '24px', zIndex: '9999',
        padding: '14px 24px', borderRadius: '14px', fontFamily: "'Outfit', sans-serif",
        fontSize: '0.95rem', fontWeight: '500', display: 'flex', alignItems: 'center',
        gap: '10px', animation: 'fadeIn 0.3s ease', boxShadow: '0 8px 30px rgba(0,0,0,0.3)',
        backdropFilter: 'blur(10px)', color: 'white',
        background: type === 'success' ? 'rgba(16,185,129,0.9)' :
            type === 'error' ? 'rgba(239,68,68,0.9)' : 'rgba(59,130,246,0.9)'
    });

    document.body.appendChild(toast);
    setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3500);
}

// ─── Load Doctors (for booking form) ──────────────────────
async function loadDoctors() {
    const doctorSelect = document.getElementById('doctor');
    if (!doctorSelect) return;

    try {
        const doctors = await fetchAPI('/api/doctors');
        doctors.forEach(doc => {
            const option = document.createElement('option');
            option.value = doc.id;
            option.textContent = `${doc.name} — ${doc.specialization}`;
            if (doc.experience_years) {
                option.textContent += ` (${doc.experience_years} yrs exp.)`;
            }
            doctorSelect.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading doctors:', error);
    }
}

// ─── Booking Form Submission ──────────────────────────────
function setupBookingForm() {
    const bookingForm = document.getElementById('bookingForm');
    if (!bookingForm) return;

    bookingForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = bookingForm.querySelector('button[type="submit"]');
        const originalHTML = submitBtn.innerHTML;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Processing...';
        submitBtn.disabled = true;

        const formData = {
            doctor_id: document.getElementById('doctor').value,
            name: document.getElementById('name').value,
            age: document.getElementById('age').value,
            phone: document.getElementById('phone').value,
            email: document.getElementById('email').value,
            address: document.getElementById('address').value,
            problem: document.getElementById('problem').value
        };

        try {
            const result = await fetchAPI('/api/book', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            document.getElementById('opNumberDisplay').textContent = result.op_number;
            document.getElementById('successModal').style.display = 'flex';
            bookingForm.reset();
            // Restore pre-filled values
            const nameInput = document.getElementById('name');
            const emailInput = document.getElementById('email');
            if (nameInput.defaultValue) nameInput.value = nameInput.defaultValue;
            if (emailInput.defaultValue) emailInput.value = emailInput.defaultValue;

        } catch (error) {
            showToast('Failed to book appointment. Please try again.', 'error');
            console.error(error);
        } finally {
            submitBtn.innerHTML = originalHTML;
            submitBtn.disabled = false;
        }
    });
}

function closeModal() {
    document.getElementById('successModal').style.display = 'none';
    // Refresh appointment history if on dashboard
    loadUserAppointments();
}

// ─── Dashboard Tab Switching ──────────────────────────────
function switchDashTab(tabId, btn) {
    document.querySelectorAll('.dash-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.dash-tab').forEach(b => b.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    if (btn) btn.classList.add('active');

    if (tabId === 'history') loadUserAppointments();
}

// ─── Load User Appointments ───────────────────────────────
async function loadUserAppointments() {
    const container = document.getElementById('userAppointmentsContainer');
    const tableDiv = document.getElementById('userAppointmentsTable');
    const emptyDiv = document.getElementById('noAppointments');
    const tbody = document.getElementById('userAppointmentsBody');

    if (!container) return;

    container.style.display = 'block';
    tableDiv.style.display = 'none';
    emptyDiv.style.display = 'none';

    try {
        const appointments = await fetchAPI('/api/user/appointments');
        container.style.display = 'none';

        if (appointments.length === 0) {
            emptyDiv.style.display = 'block';
            return;
        }

        tbody.innerHTML = appointments.map(appt => `
            <tr>
                <td><span style="color: var(--primary-color); font-weight: 700; letter-spacing: 0.5px;">${appt.op_number}</span></td>
                <td>${appt.doctor_name}</td>
                <td>${appt.specialization}</td>
                <td style="max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${appt.problem}">${appt.problem || '—'}</td>
                <td>${appt.date_created.split(' ')[0]}</td>
                <td>${statusBadge(appt.status)}</td>
            </tr>
        `).join('');
        tableDiv.style.display = 'block';

    } catch (error) {
        container.innerHTML = '<p style="color: var(--accent-red); text-align: center; padding: 20px;">Failed to load appointments</p>';
        console.error(error);
    }
}

// ═══════════════════════════════════════════════════════════
// ADMIN PANEL LOGIC
// ═══════════════════════════════════════════════════════════

let adminData = { appointments: [], patients: [], doctors: [] };

async function loadAdminData() {
    if (!document.querySelector('.admin-body')) return;

    try {
        adminData = await fetchAPI('/api/admin/data');

        // Update stats
        document.getElementById('totalAppointments').textContent = adminData.appointments.length;
        document.getElementById('totalPatients').textContent = adminData.patients.length;
        document.getElementById('totalDoctors').textContent = adminData.doctors.filter(d => d.is_active).length;

        const today = new Date().toISOString().split('T')[0];
        const pendingToday = adminData.appointments.filter(a =>
            a.status === 'Pending' && a.date_created.startsWith(today)
        ).length;
        document.getElementById('pendingToday').textContent = pendingToday;

        // Render tables
        renderRecentAppointments();
        renderDoctorsTable();
        renderPatientsTable();
        renderAllAppointmentsTable();

    } catch (error) {
        console.error('Error loading admin data:', error);
        showToast('Failed to load admin data', 'error');
    }
}

function renderRecentAppointments() {
    const tbody = document.getElementById('recentAppointmentsBody');
    const recent = adminData.appointments.slice(0, 10);
    tbody.innerHTML = recent.map(appt => `
        <tr>
            <td><span style="color: var(--primary-color); font-weight: 700;">${appt.op_number}</span></td>
            <td>${appt.patient_name}</td>
            <td>${appt.doctor_name}</td>
            <td style="max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${appt.problem}">${appt.problem || '—'}</td>
            <td>${appt.date_created.split(' ')[0]}</td>
            <td>${statusBadge(appt.status)}</td>
        </tr>
    `).join('');
}

function renderDoctorsTable() {
    const tbody = document.getElementById('doctorsTableBody');
    tbody.innerHTML = adminData.doctors.map(doc => `
        <tr style="${!doc.is_active ? 'opacity: 0.5;' : ''}">
            <td>#${doc.id}</td>
            <td><strong>${doc.name}</strong></td>
            <td>${doc.specialization}</td>
            <td>${doc.phone || '—'}</td>
            <td>${doc.experience_years ? doc.experience_years + ' yrs' : '—'}</td>
            <td>${doc.is_active ?
            '<span class="status-badge status-completed"><i class="fa-solid fa-check-circle"></i> Active</span>' :
            '<span class="status-badge status-cancelled"><i class="fa-solid fa-times-circle"></i> Inactive</span>'}</td>
            <td>
                <div class="action-btns">
                    ${doc.is_active ? `<button class="btn-icon btn-danger" onclick="deleteDoctor(${doc.id})" title="Remove Doctor">
                        <i class="fa-solid fa-trash"></i>
                    </button>` : ''}
                </div>
            </td>
        </tr>
    `).join('');
}

function renderPatientsTable() {
    const tbody = document.getElementById('patientsTableBody');
    tbody.innerHTML = adminData.patients.map(pat => `
        <tr>
            <td>#${pat.id}</td>
            <td><strong>${pat.name}</strong></td>
            <td>${pat.age}</td>
            <td>${pat.phone}</td>
            <td>${pat.email || '—'}</td>
            <td>${pat.created_at || '—'}</td>
            <td>
                <div class="action-btns">
                    <button class="btn-icon btn-danger" onclick="deletePatient(${pat.id})" title="Delete Patient">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

function renderAllAppointmentsTable() {
    const tbody = document.getElementById('allAppointmentsBody');
    tbody.innerHTML = adminData.appointments.map(appt => `
        <tr>
            <td><span style="color: var(--primary-color); font-weight: 700;">${appt.op_number}</span></td>
            <td>${appt.patient_name}</td>
            <td>${appt.doctor_name}</td>
            <td style="max-width: 150px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${appt.problem}">${appt.problem || '—'}</td>
            <td>${appt.date_created.split(' ')[0]}</td>
            <td>${statusBadge(appt.status)}</td>
            <td>
                <div class="action-btns">
                    ${appt.status === 'Pending' ? `
                        <button class="btn-icon btn-success" onclick="updateAppointmentStatus(${appt.id}, 'Completed')" title="Mark Completed">
                            <i class="fa-solid fa-check"></i>
                        </button>
                        <button class="btn-icon btn-warning" onclick="updateAppointmentStatus(${appt.id}, 'Cancelled')" title="Cancel">
                            <i class="fa-solid fa-ban"></i>
                        </button>
                    ` : ''}
                    <button class="btn-icon btn-danger" onclick="deleteAppointment(${appt.id})" title="Delete">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </td>
        </tr>
    `).join('');
}

// ─── Admin CRUD Operations ────────────────────────────────

// Add Doctor
function setupAddDoctorForm() {
    const form = document.getElementById('addDoctorForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const data = {
            name: document.getElementById('newDoctorName').value,
            specialization: document.getElementById('newDoctorSpec').value,
            phone: document.getElementById('newDoctorPhone').value,
            experience_years: parseInt(document.getElementById('newDoctorExp').value) || 0
        };

        try {
            await fetchAPI('/api/admin/doctors', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            showToast('Doctor added successfully!');
            form.reset();
            loadAdminData();
        } catch (error) {
            showToast('Failed to add doctor', 'error');
        }
    });
}

// Delete Doctor
async function deleteDoctor(id) {
    if (!confirm('Remove this doctor from the active roster?')) return;
    try {
        await fetchAPI(`/api/admin/doctors/${id}`, { method: 'DELETE' });
        showToast('Doctor removed');
        loadAdminData();
    } catch (error) {
        showToast('Failed to remove doctor', 'error');
    }
}

// Update Appointment Status
async function updateAppointmentStatus(id, status) {
    try {
        await fetchAPI(`/api/admin/appointments/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status })
        });
        showToast(`Appointment marked as ${status}`);
        loadAdminData();
    } catch (error) {
        showToast('Failed to update appointment', 'error');
    }
}

// Delete Appointment
async function deleteAppointment(id) {
    if (!confirm('Permanently delete this appointment?')) return;
    try {
        await fetchAPI(`/api/admin/appointments/${id}`, { method: 'DELETE' });
        showToast('Appointment deleted');
        loadAdminData();
    } catch (error) {
        showToast('Failed to delete appointment', 'error');
    }
}

// Delete Patient
async function deletePatient(id) {
    if (!confirm('Delete this patient and all their appointments?')) return;
    try {
        await fetchAPI(`/api/admin/patients/${id}`, { method: 'DELETE' });
        showToast('Patient deleted');
        loadAdminData();
    } catch (error) {
        showToast('Failed to delete patient', 'error');
    }
}

// ─── Admin Tab Switching ──────────────────────────────────
function showTab(tabId, clickedLink) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.sidebar-nav a').forEach(link => link.classList.remove('active'));

    document.getElementById(tabId).classList.add('active');
    if (clickedLink) clickedLink.classList.add('active');

    // Update header title
    const titles = {
        dashboard: 'Dashboard Overview',
        doctors: 'Doctor Management',
        patients: 'Patient Database',
        allAppointments: 'Appointment Management'
    };
    const pageTitle = document.getElementById('adminPageTitle');
    if (pageTitle) pageTitle.textContent = titles[tabId] || 'Dashboard';
}

// ─── Initialize ───────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
    loadDoctors();
    setupBookingForm();
    setupAddDoctorForm();

    // Set theme icon
    const icon = document.getElementById('theme-icon');
    if (icon) {
        icon.className = savedTheme === 'light' ? 'fa-solid fa-moon' : 'fa-solid fa-sun';
    }
});
