import { useEffect, useMemo, useState } from "react";
import {
  Activity, BedDouble, CalendarDays, ChevronDown, ClipboardList, HeartPulse,
  LayoutDashboard, LogOut, Menu, Plus, Search, ShieldCheck, Stethoscope,
  Users, X, Pencil, Trash2, UserRound, Phone, Mail, MapPin, Droplets,
  Calendar, AlertCircle, CheckCircle2, Clock3
} from "lucide-react";
import { apiGet, apiPost, apiPut, apiDelete, saveSession, clearSession, getToken } from "./services/api";

const EMPTY_FORM = {
  name: "", dateOfBirth: "", gender: "", phone: "", email: "",
  bloodGroup: "Unknown", address: "", emergencyContact: "", notes: ""
};

function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("smartCareUser") || "null"); } catch { return null; }
  });
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [page, setPage] = useState("Patients");
  const [mobileNav, setMobileNav] = useState(false);
  const [patients, setPatients] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "" });
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  async function loadPatients(query = search) {
    setLoading(true);
    setError("");
    try {
      const result = await apiGet(`/patients${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ""}`);
      setPatients(result.patients || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let alive = true;
    async function verify() {
      if (!getToken()) { if (alive) setChecking(false); return; }
      try {
        const current = await apiGet("/auth/me");
        if (alive) setUser(current);
      } catch {
        clearSession();
        if (alive) setUser(null);
      } finally {
        if (alive) setChecking(false);
      }
    }
    verify();
    const onExpired = () => { setUser(null); setNotice(""); };
    window.addEventListener("smartcare:session-expired", onExpired);
    return () => { alive = false; window.removeEventListener("smartcare:session-expired", onExpired); };
  }, []);

  useEffect(() => {
    if (user) loadPatients("");
  }, [user]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => loadPatients(search), 250);
    return () => clearTimeout(timer);
  }, [search, user]);

  async function handleAuth(event) {
    event.preventDefault();
    setAuthError("");
    setAuthBusy(true);
    try {
      const endpoint = authMode === "register" ? "/auth/register" : "/auth/login";
      const result = await apiPost(endpoint, authMode === "register" ? authForm : {
        email: authForm.email, password: authForm.password
      });
      saveSession(result);
      setUser(result.user);
      setPage("Patients");
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthBusy(false);
    }
  }

  function logout() {
    clearSession();
    setUser(null);
    setPatients([]);
    setSearch("");
    setNotice("");
    setError("");
  }

  function openAdd() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setError("");
    setNotice("");
    setModalOpen(true);
  }

  function openEdit(patient) {
    setEditing(patient);
    setForm({
      name: patient.name || "", dateOfBirth: patient.dateOfBirth || "",
      gender: patient.gender || "", phone: patient.phone || "",
      email: patient.email || "", bloodGroup: patient.bloodGroup || "Unknown",
      address: patient.address || "", emergencyContact: patient.emergencyContact || "",
      notes: patient.notes || ""
    });
    setError("");
    setNotice("");
    setModalOpen(true);
  }

  async function submitPatient(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (editing) {
        await apiPut(`/patients/${editing._id}`, form);
        setNotice("Patient record updated successfully.");
      } else {
        const result = await apiPost("/patients", form);
        setNotice(`Patient registered successfully. ID: ${result.patient.patientId}`);
      }
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      await loadPatients(search);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function deletePatient(patient) {
    const confirmed = window.confirm(`Delete patient ${patient.name} (${patient.patientId})? This cannot be undone.`);
    if (!confirmed) return;
    setError("");
    setNotice("");
    try {
      await apiDelete(`/patients/${patient._id}`);
      setNotice("Patient record deleted.");
      await loadPatients(search);
    } catch (err) {
      setError(err.message);
    }
  }

  const stats = useMemo(() => ({
    total: patients.length,
    today: patients.filter(p => p.createdAt && new Date(p.createdAt).toDateString() === new Date().toDateString()).length,
    withEmail: patients.filter(p => p.email).length
  }), [patients]);

  if (checking) return <div className="checking"><div className="brand-mark"><HeartPulse size={26}/></div><h2>SmartCare</h2><p>Checking secure session…</p></div>;

  if (!user) {
    return (
      <div className="auth-screen">
        <div className="auth-art">
          <div className="art-brand"><span className="brand-mark"><HeartPulse size={25}/></span><span>SmartCare</span></div>
          <div className="art-copy">
            <span className="eyebrow">SMART HOSPITAL MANAGEMENT</span>
            <h1>Better care starts with better coordination.</h1>
            <p>One simple workspace to organize patient information and support your hospital team.</p>
            <div className="art-points"><span><CheckCircle2 size={17}/> Organized patient records</span><span><CheckCircle2 size={17}/> Secure sign-in</span><span><CheckCircle2 size={17}/> Faster record lookup</span></div>
          </div>
          <div className="art-bottom">SMARTCARE · ACADEMIC PROJECT</div>
        </div>
        <div className="auth-panel">
          <form className="auth-card" onSubmit={handleAuth}>
            <div className="mobile-brand"><span className="brand-mark"><HeartPulse size={23}/></span><b>SmartCare</b></div>
            <span className="eyebrow">{authMode === "login" ? "WELCOME BACK" : "GET STARTED"}</span>
            <h2>{authMode === "login" ? "Sign in to your workspace" : "Create your account"}</h2>
            <p className="muted">{authMode === "login" ? "Enter your account details to continue." : "New accounts are created with receptionist access."}</p>
            {authError && <div className="alert error"><AlertCircle size={17}/>{authError}</div>}
            {authMode === "register" && <label>Full name<input value={authForm.name} onChange={e => setAuthForm({...authForm, name:e.target.value})} placeholder="Enter full name" required maxLength={100}/></label>}
            <label>Email address<input type="email" value={authForm.email} onChange={e => setAuthForm({...authForm, email:e.target.value})} placeholder="you@hospital.com" required autoComplete="email"/></label>
            <label>Password<input type="password" value={authForm.password} onChange={e => setAuthForm({...authForm, password:e.target.value})} placeholder="At least 8 characters" required minLength={8} autoComplete={authMode === "login" ? "current-password" : "new-password"}/></label>
            <button className="primary full" disabled={authBusy}>{authBusy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</button>
            <p className="auth-switch">{authMode === "login" ? "New to SmartCare?" : "Already have an account?"} <button type="button" onClick={() => {setAuthMode(authMode === "login" ? "register" : "login");setAuthError("");}}> {authMode === "login" ? "Create account" : "Sign in"}</button></p>
            <p className="demo-note"><ShieldCheck size={15}/> Academic demo. Use fictional patient information only.</p>
          </form>
        </div>
      </div>
    );
  }

  const navItems = [
    { label: "Overview", icon: LayoutDashboard, disabled: true },
    { label: "Patients", icon: Users, disabled: false },
    { label: "Appointments", icon: CalendarDays, disabled: true },
    { label: "Doctors", icon: Stethoscope, disabled: true },
    { label: "Beds & Wards", icon: BedDouble, disabled: true },
    { label: "Medical Records", icon: ClipboardList, disabled: true }
  ];

  return (
    <div className="app-shell">
      {mobileNav && <button className="nav-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand"><span className="brand-mark"><HeartPulse size={24}/></span><div><b>SmartCare</b><small>HOSPITAL SYSTEM</small></div><button className="icon-btn mobile-close" onClick={() => setMobileNav(false)} aria-label="Close menu"><X size={19}/></button></div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="nav-list">
          {navItems.map(item => <button key={item.label} disabled={item.disabled} title={item.disabled ? "Planned for a later phase" : item.label} className={`nav-item ${page === item.label ? "active" : ""} ${item.disabled ? "coming" : ""}`} onClick={() => {setPage(item.label);setMobileNav(false);}}><item.icon size={18}/><span>{item.label}</span>{item.disabled && <span className="soon-dot"/>}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help"><div className="help-icon"><Activity size={17}/></div><div><b>Phase 1</b><span>Patient management</span></div></div>
          <div className="user-row"><div className="avatar">{(user.name || "U").slice(0,1).toUpperCase()}</div><div className="user-info"><b>{user.name}</b><span>{user.role}</span></div><button className="icon-btn logout-icon" onClick={logout} title="Sign out" aria-label="Sign out"><LogOut size={17}/></button></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-btn menu-toggle" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={21}/></button>
          <div className="breadcrumbs">Workspace <span>/</span> <b>{page}</b></div>
          <div className="topbar-right"><span className="status-dot"/><span className="system-status">System online</span><div className="top-avatar">{(user.name || "U").slice(0,1).toUpperCase()}</div></div>
        </header>

        <div className="page-content">
          {page === "Patients" ? <>
            <div className="page-heading">
              <div><div className="eyebrow">PATIENT CARE / RECORDS</div><h1>Patient management</h1><p>Register, search and maintain patient information in one place.</p></div>
              <button className="primary add-patient" onClick={openAdd}><Plus size={18}/> Register patient</button>
            </div>

            {notice && <div className="alert success"><CheckCircle2 size={18}/>{notice}<button className="alert-close" onClick={() => setNotice("")}><X size={16}/></button></div>}
            {error && <div className="alert error"><AlertCircle size={18}/>{error}<button className="alert-close" onClick={() => setError("")}><X size={16}/></button></div>}

            <div className="stats-grid">
              <div className="stat-card"><div className="stat-top"><span>Total patients</span><span className="stat-icon blue"><Users size={19}/></span></div><div className="stat-number">{stats.total}</div><div className="stat-foot">Matching current search</div></div>
              <div className="stat-card"><div className="stat-top"><span>Added today</span><span className="stat-icon green"><Calendar size={19}/></span></div><div className="stat-number">{stats.today}</div><div className="stat-foot">New records created today</div></div>
              <div className="stat-card"><div className="stat-top"><span>Email on file</span><span className="stat-icon purple"><Mail size={19}/></span></div><div className="stat-number">{stats.withEmail}</div><div className="stat-foot">Patients with email addresses</div></div>
            </div>

            <section className="panel">
              <div className="panel-header"><div><h2>Patient directory</h2><p>Patient details and contact information</p></div><div className="directory-count">{patients.length} records</div></div>
              <div className="table-tools"><div className="search-box"><Search size={18}/><input aria-label="Search patients" placeholder="Search by name, patient ID, phone or email…" value={search} onChange={e => setSearch(e.target.value)}/>{search && <button className="icon-btn clear-search" onClick={() => setSearch("")} aria-label="Clear search"><X size={16}/></button>}</div><button className="secondary" onClick={() => loadPatients(search)}><Activity size={16}/> Refresh</button></div>
              <div className="table-wrap">
                <table><thead><tr><th>PATIENT</th><th>PATIENT ID</th><th>CONTACT</th><th>GENDER / AGE</th><th>BLOOD GROUP</th><th>REGISTERED</th><th className="actions-head">ACTIONS</th></tr></thead>
                  <tbody>
                    {loading ? <tr><td colSpan="7"><div className="table-state"><span className="spinner"/> Loading patient records…</div></td></tr>
                    : patients.length === 0 ? <tr><td colSpan="7"><div className="empty-state"><div className="empty-icon"><Users size={25}/></div><b>{search ? "No matching patients" : "No patients registered yet"}</b><p>{search ? "Try another name, ID or phone number." : "Register your first patient to populate this directory."}</p>{!search && <button className="primary" onClick={openAdd}><Plus size={17}/> Register first patient</button>}</div></td></tr>
                    : patients.map(patient => <tr key={patient._id}>
                      <td><div className="patient-cell"><div className="patient-avatar">{patient.name.slice(0,1).toUpperCase()}</div><div><b>{patient.name}</b><span>{patient.email || "No email provided"}</span></div></div></td>
                      <td><span className="patient-id">{patient.patientId}</span></td>
                      <td><div className="contact-cell"><span><Phone size={13}/>{patient.phone}</span>{patient.emergencyContact && <small>Emergency: {patient.emergencyContact}</small>}</div></td>
                      <td><span>{patient.gender || "—"}</span><small className="subline">{calculateAge(patient.dateOfBirth)}</small></td>
                      <td><span className={`blood-chip ${patient.bloodGroup === "Unknown" ? "unknown" : ""}`}><Droplets size={13}/>{patient.bloodGroup || "Unknown"}</span></td>
                      <td><span>{patient.createdAt ? new Date(patient.createdAt).toLocaleDateString() : "—"}</span></td>
                      <td><div className="row-actions"><button className="action-btn edit" onClick={() => openEdit(patient)} title="Edit patient" aria-label={`Edit ${patient.name}`}><Pencil size={15}/></button><button className="action-btn delete" onClick={() => deletePatient(patient)} title="Delete patient" aria-label={`Delete ${patient.name}`}><Trash2 size={15}/></button></div></td>
                    </tr>)}
                  </tbody>
                </table>
              </div>
              <div className="panel-footer"><span>Showing <b>{patients.length}</b> record{patients.length === 1 ? "" : "s"}{search ? " for your search" : ""}</span><span><span className="status-dot"/> Data synced with database</span></div>
            </section>
            <div className="privacy-note"><ShieldCheck size={16}/><span><b>Privacy reminder:</b> This academic demo should use fictional patient records. Real medical data requires stronger access controls and security review.</span></div>
          </> : <div className="placeholder-panel"><div className="placeholder-icon"><Clock3 size={25}/></div><h2>{page}</h2><p>This module is planned for the next SmartCare implementation phase.</p><button className="secondary" onClick={() => setPage("Patients")}>Return to patient management</button></div>}
        </div>
      </main>

      {modalOpen && <div className="modal-backdrop" onMouseDown={e => {if (e.target === e.currentTarget) setModalOpen(false);}}>
        <section className="patient-modal" role="dialog" aria-modal="true" aria-labelledby="patient-modal-title">
          <div className="modal-header"><div className="modal-title-icon"><UserRound size={21}/></div><div><h2 id="patient-modal-title">{editing ? "Edit patient record" : "Register a patient"}</h2><p>{editing ? `Update details for ${editing.patientId}` : "Enter the patient's basic information below."}</p></div><button className="icon-btn modal-close" onClick={() => setModalOpen(false)} aria-label="Close modal"><X size={20}/></button></div>
          {error && <div className="alert error modal-error"><AlertCircle size={17}/>{error}</div>}
          <form onSubmit={submitPatient}>
            <div className="form-section-title">PERSONAL INFORMATION</div>
            <div className="form-grid">
              <label className="span-2">Full name <em>*</em><input value={form.name} onChange={e => setForm({...form,name:e.target.value})} required maxLength={100} placeholder="Enter patient's full name"/></label>
              <label>Date of birth<input type="date" value={form.dateOfBirth} max={new Date().toISOString().slice(0,10)} onChange={e => setForm({...form,dateOfBirth:e.target.value})}/></label>
              <label>Gender <em>*</em><select value={form.gender} onChange={e => setForm({...form,gender:e.target.value})} required><option value="">Select gender</option><option>Female</option><option>Male</option><option>Other</option><option>Prefer not to say</option></select></label>
              <label>Blood group<select value={form.bloodGroup} onChange={e => setForm({...form,bloodGroup:e.target.value})}><option>Unknown</option><option>A+</option><option>A-</option><option>B+</option><option>B-</option><option>AB+</option><option>AB-</option><option>O+</option><option>O-</option></select></label>
            </div>
            <div className="form-section-title contact-title">CONTACT INFORMATION</div>
            <div className="form-grid">
              <label>Phone number <em>*</em><input type="tel" value={form.phone} onChange={e => setForm({...form,phone:e.target.value})} required maxLength={20} pattern="[+0-9()\\-\\s]{7,20}" title="Enter a valid phone number" placeholder="+91 98765 43210"/></label>
              <label>Email address<input type="email" value={form.email} onChange={e => setForm({...form,email:e.target.value})} maxLength={150} placeholder="patient@example.com"/></label>
              <label>Emergency contact<input type="tel" value={form.emergencyContact} onChange={e => setForm({...form,emergencyContact:e.target.value})} maxLength={20} pattern="[+0-9()\\-\\s]{7,20}" title="Enter a valid phone number" placeholder="Emergency phone number"/></label>
              <label className="span-2">Address<textarea value={form.address} onChange={e => setForm({...form,address:e.target.value})} rows={2} maxLength={500} placeholder="Street, area, city, postal code"/></label>
              <label className="span-2">Notes <span className="optional">(optional; demo only)</span><textarea value={form.notes} onChange={e => setForm({...form,notes:e.target.value})} rows={2} maxLength={1000} placeholder="Additional administrative notes. Avoid sensitive clinical details in this demo."/></label>
            </div>
            <div className="modal-footer"><span className="required-note"><em>*</em> Required fields</span><div><button type="button" className="secondary" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="primary" disabled={saving}>{saving ? "Saving…" : editing ? "Save changes" : <><Plus size={17}/> Register patient</>}</button></div></div>
          </form>
        </section>
      </div>}
    </div>
  );
}

function calculateAge(dateString) {
  if (!dateString) return "Age not provided";
  const dob = new Date(`${dateString}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return "Age unavailable";
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const month = today.getMonth() - dob.getMonth();
  if (month < 0 || (month === 0 && today.getDate() < dob.getDate())) age--;
  return age >= 0 ? `${age} years` : "Age unavailable";
}

export default App;
