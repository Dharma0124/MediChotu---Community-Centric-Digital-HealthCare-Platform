import toast from 'react-hot-toast';
import React, { useState, useEffect, useMemo } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, Calendar, Clock, LogOut,
  User, Mail, Phone, MapPin, HeartPulse, X, CheckCircle, ShieldAlert, Building2,
  Bell, Check, Star, MessageSquare, Search, Filter, TrendingUp,
  UserPlus, Users, Pencil, XCircle, ClipboardList,
  Power, CalendarOff, Trash2, AlertCircle, Plus, Camera, Menu, Eye
} from 'lucide-react';
import ProfilePictureUpload from '../components/ProfilePictureUpload';
import ProfilePictureModal from '../components/ProfilePictureModal';
import LocationPicker from '../components/LocationPicker';
import { EmptyAppointments, EmptyNotifications } from '../components/EmptyState';
import { DashboardSpinner } from '../components/LoadingSpinner';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  BarChart, Bar,
} from 'recharts';

export default function DoctorDashboard() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [schedule, setSchedule] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [appointmentFilter, setAppointmentFilter] = useState('ALL');
  const [appointmentSearch, setAppointmentSearch] = useState('');

  // Modal State for Schedule Editing
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState({
    startTime: '09:00', endTime: '17:00', 
    slotDurationMinutes: 15, isHoliday: false,
    breakStartTime: '', breakEndTime: '', maxOnlineSlots: 10
  });
  const [selectedDays, setSelectedDays] = useState(['MONDAY']);

  // Check-in state
  const [checkInStatus, setCheckInStatus] = useState({ checkedIn: false, checkedInAt: null });
  const [checkInLoading, setCheckInLoading] = useState(false);

  // Leave management state
  const [leaves, setLeaves] = useState([]);
  const [leaveDate, setLeaveDate] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveLoading, setLeaveLoading] = useState(false);

  // Modal State for Clinic Editing (Individual Doctors Only)
  const [isClinicModalOpen, setIsClinicModalOpen] = useState(false);
  const [editingClinic, setEditingClinic] = useState({
    clinicName: '', clinicAddress: '', clinicContact: '', clinicCity: '',
    latitude: null, longitude: null
  });

  // Manage Clinic state (Individual Doctors Only)
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileModalMode, setProfileModalMode] = useState('view'); // 'view' or 'edit'
  const [profileModalLoading, setProfileModalLoading] = useState(false);
  const [showProfilePictureUpload, setShowProfilePictureUpload] = useState(false);
  const [showProfilePictureModal, setShowProfilePictureModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState({
    // Personal & Professional
    firstName: '', lastName: '', specialty: '', contact: '', location: '', available: false,
    // Extended Profile
    gender: '', dateOfBirth: '', qualifications: '', licenseNumber: '', yearsOfExperience: '',
    bio: '', languagesSpoken: '', consultationFee: '', 
    emergencyContactName: '', emergencyContactPhone: '', specializations: ''
  });
  const [walkInForm, setWalkInForm] = useState({
    patientPhone: '', patientEmail: '', appointmentDate: '', appointmentTime: '', symptoms: '',
    allergies: '', preExistingConditions: [], visitPriority: 'NORMAL'
  });
  const [walkInLoading, setWalkInLoading] = useState(false);
  const [patientLookup, setPatientLookup] = useState(null); // { name, email, id } or null
  const [lookupLoading, setLookupLoading] = useState(false);
  const [myPatients, setMyPatients] = useState([]);
  const [manageSubTab, setManageSubTab] = useState('book'); // book | patients | profile

  // Quick-register state
  const [quickRegForm, setQuickRegForm] = useState({ firstName: '', lastName: '', phone: '', email: '', age: '', gender: '' });
  const [quickRegLoading, setQuickRegLoading] = useState(false);
  const [showQuickReg, setShowQuickReg] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Complete-with-summary modal state
  const [completingAppt, setCompletingAppt] = useState(null);
  const [completeSummary, setCompleteSummary] = useState('');
  const [completeFollowUp, setCompleteFollowUp] = useState('');
  const [completeLoading, setCompleteLoading] = useState(false);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      const [profileRes, scheduleRes, appointmentsRes] = await Promise.all([
        api.get('/api/doctor/profile', { headers }),
        api.get('/api/doctor/schedule', { headers }),
        api.get('/api/doctor/appointments', { headers })
      ]);

      setProfile(profileRes.data);
      setSchedule(scheduleRes.data);
      setAppointments(appointmentsRes.data);

      // Fetch notifications and reviews for this doctor
      const doctorId = profileRes.data.id;
      if (doctorId) {
        const [notifRes, reviewsRes] = await Promise.all([
          api.get(`/api/notifications/user/${doctorId}`, { headers }).catch(() => ({ data: [] })),
          api.get(`/api/reviews/doctor/${doctorId}`, { headers }).catch(() => ({ data: [] }))
        ]);
        setNotifications(notifRes.data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)));
        setReviews(reviewsRes.data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)));
      }

      // Fetch check-in status & leaves
      const [checkInRes, leavesRes] = await Promise.all([
        api.get('/api/doctor/check-in/status', { headers }).catch(() => ({ data: { checkedIn: false } })),
        api.get('/api/doctor/leave', { headers }).catch(() => ({ data: [] }))
      ]);
      setCheckInStatus(checkInRes.data);
      setLeaves(leavesRes.data);

      // Initialize clinic data if individual doctor
      if (profileRes.data.doctorType === 'INDIVIDUAL') {
        setEditingClinic({
          clinicName: profileRes.data.clinicName || '',
          clinicAddress: profileRes.data.clinicAddress || '',
          clinicContact: profileRes.data.clinicContact || '',
          clinicCity: profileRes.data.clinicCity || '',
          latitude: profileRes.data.latitude || null,
          longitude: profileRes.data.longitude || null
        });
        setEditingProfile({
          firstName: profileRes.data.firstName || '',
          lastName: profileRes.data.lastName || '',
          specialty: profileRes.data.specialty || '',
          contact: profileRes.data.contact || '',
          location: profileRes.data.location || '',
          available: profileRes.data.available ?? true
        });
      }
    } catch (err) {
      console.error("Failed to load dashboard", err);
      console.error("Error status:", err.response?.status, "Error data:", err.response?.data);
      setLoadError(err.response?.data?.message || err.message || 'Failed to load dashboard');
      if (err.response?.status === 403 || err.response?.status === 401) navigate('/login');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateSchedule = async (e) => {
    e.preventDefault();
    if (selectedDays.length === 0) {
        toast.error("Select at least one day");
        return;
    }
    try {
        const token = localStorage.getItem('token');
        for (const day of selectedDays) {
            await api.post('/api/doctor/schedule/update', { ...editingSchedule, dayOfWeek: day }, {
                headers: { Authorization: `Bearer ${token}` }
            });
        }
        toast.success(`Schedule updated for ${selectedDays.length} day(s)`);
        setIsScheduleModalOpen(false);
        fetchDashboardData();
    } catch (err) {
        console.error(err);
        toast.error("Failed to update schedule");
    }
  };

  const handleUpdateClinic = async (e) => {
    e.preventDefault();
    try {
        const token = localStorage.getItem('token');
        await api.put('/api/doctor/clinic/update', editingClinic, {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        toast.success("Clinic information updated successfully!");
        setIsClinicModalOpen(false);
        fetchDashboardData(); // Refresh data
    } catch (err) {
        console.error(err);
        toast.success("Failed to update clinic info");
    }
  };

  // --- Check-in / Check-out ---
  const handleCheckIn = async () => {
    setCheckInLoading(true);
    try {
      const token = localStorage.getItem('token');
      await api.post('/api/doctor/check-in', {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCheckInStatus({ checkedIn: true, checkedInAt: new Date().toISOString() });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to check in.');
    } finally { setCheckInLoading(false); }
  };

  const handleCheckOut = async () => {
    setCheckInLoading(true);
    try {
      const token = localStorage.getItem('token');
      await api.post('/api/doctor/check-out', {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCheckInStatus({ checkedIn: false, checkedInAt: null });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to check out.');
    } finally { setCheckInLoading(false); }
  };

  // --- Leave management ---
  const handleAddLeave = async (e) => {
    e.preventDefault();
    if (!leaveDate) return;
    setLeaveLoading(true);
    try {
      const token = localStorage.getItem('token');
      await api.post('/api/doctor/leave', { leaveDate, reason: leaveReason }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setLeaveDate(''); setLeaveReason('');
      const res = await api.get('/api/doctor/leave', { headers: { Authorization: `Bearer ${token}` } });
      setLeaves(res.data);
      toast.success('Leave added. Affected appointments have been cancelled and patients notified.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data || 'Failed to add leave.');
    } finally { setLeaveLoading(false); }
  };

  const handleDeleteLeave = async (date) => {
    if (!window.confirm(`Remove leave for ${date}?`)) return;
    try {
      const token = localStorage.getItem('token');
      await api.delete(`/api/doctor/leave/${date}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setLeaves(prev => prev.filter(l => l.leaveDate !== date));
    } catch (err) {
      toast.error(err.response?.data || 'Failed to remove leave.');
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  // --- Handle Mark Notification Read ---
  const handleMarkNotificationRead = async (notificationId) => {
    try {
      const token = localStorage.getItem('token');
      await api.put(`/api/notifications/${notificationId}/read`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotifications(prev => prev.map(n => n.id === notificationId ? { ...n, isRead: true } : n));
    } catch (err) {
      console.error('Failed to mark notification as read', err);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      const token = localStorage.getItem('token');
      await api.put('/api/notifications/read-all', {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      toast.success('All notifications marked as read');
    } catch (err) {
      console.error('Failed to mark all as read', err);
    }
  };

  // --- Handle Confirm Appointment ---
  const handleConfirmAppointment = async (appointmentId) => {
    try {
      const token = localStorage.getItem('token');
      await api.put(`/api/appointments/${appointmentId}/confirm`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Appointment confirmed!');
      fetchDashboardData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to confirm appointment.');
    }
  };

  // --- Handle Complete Appointment (with summary modal) ---
  const handleCompleteAppointment = async (appointmentId) => {
    setCompleteLoading(true);
    try {
      const token = localStorage.getItem('token');
      const body = {};
      if (completeSummary.trim()) body.consultationSummary = completeSummary.trim();
      if (completeFollowUp) body.followUpDate = completeFollowUp;
      await api.put(`/api/appointments/${appointmentId}/complete`, body, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Appointment marked as completed!');
      setCompletingAppt(null);
      setCompleteSummary('');
      setCompleteFollowUp('');
      fetchDashboardData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to complete appointment.');
    } finally {
      setCompleteLoading(false);
    }
  };

  // --- Walk-in Booking ---
  const handlePatientLookup = async (phone, email) => {
    if (!phone && !email) {
      setPatientLookup(null);
      return;
    }
    setLookupLoading(true);
    try {
      const token = localStorage.getItem('token');
      const params = phone ? `phone=${encodeURIComponent(phone)}` : `email=${encodeURIComponent(email)}`;
      const res = await api.get(`/api/doctor/patients/lookup?${params}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPatientLookup(res.data);
      setShowQuickReg(false);
    } catch {
      setPatientLookup(null);
    } finally {
      setLookupLoading(false);
    }
  };

  // --- Quick Register Patient ---
  const handleQuickRegister = async (e) => {
    e.preventDefault();
    if (!quickRegForm.firstName || !quickRegForm.phone) {
      toast.error('First name and phone are required.');
      return;
    }
    setQuickRegLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await api.post('/api/doctor/patients/quick-register', quickRegForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`Patient registered! Name: ${res.data.firstName} ${res.data.lastName}`);
      setPatientLookup({ name: `${res.data.firstName} ${res.data.lastName}`, email: res.data.email, id: res.data.id, contactNumber: res.data.contactNumber, age: res.data.age, gender: res.data.gender });
      setWalkInForm(prev => ({ ...prev, patientPhone: quickRegForm.phone, patientEmail: quickRegForm.email || '' }));
      setShowQuickReg(false);
      setQuickRegForm({ firstName: '', lastName: '', phone: '', email: '', age: '', gender: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data || 'Failed to register patient.');
    } finally {
      setQuickRegLoading(false);
    }
  };

  const handleWalkInBooking = async (e) => {
    e.preventDefault();
    if ((!walkInForm.patientPhone && !walkInForm.patientEmail) || !walkInForm.appointmentDate || !walkInForm.appointmentTime) {
      toast.error('Please fill phone/email, date, and time.');
      return;
    }
    if (!patientLookup) {
      toast.error('Patient not found. Look up or quick-register first.');
      return;
    }
    setWalkInLoading(true);
    try {
      const token = localStorage.getItem('token');
      const payload = {
        ...walkInForm,
        preExistingConditions: walkInForm.preExistingConditions.join(', ')
      };
      await api.post('/api/doctor/appointments/book', payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Walk-in appointment booked successfully!');
      setWalkInForm({ patientPhone: '', patientEmail: '', appointmentDate: '', appointmentTime: '', symptoms: '', allergies: '', preExistingConditions: [], visitPriority: 'NORMAL' });
      setPatientLookup(null);
      fetchDashboardData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data || 'Failed to book appointment.');
    } finally {
      setWalkInLoading(false);
    }
  };

  // --- Cancel Appointment (Doctor-side) ---
  const handleDoctorCancelAppointment = async (appointmentId) => {
    if (!window.confirm('Cancel this appointment? The patient will be notified.')) return;
    try {
      const token = localStorage.getItem('token');
      await api.put(`/api/doctor/appointments/${appointmentId}/cancel`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Appointment cancelled.');
      fetchDashboardData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data || 'Failed to cancel appointment.');
    }
  };

  // --- Update Profile ---
  const handleOpenProfileModal = () => {
    if (profile) {
      setEditingProfile({
        // Personal & Professional
        firstName: profile.firstName || '',
        lastName: profile.lastName || '',
        specialty: profile.specialty || '',
        contact: profile.contact || '',
        location: profile.location || '',
        available: profile.available || false,
        // Extended Profile
        gender: profile.gender || '',
        dateOfBirth: profile.dateOfBirth || '',
        qualifications: profile.qualifications || '',
        licenseNumber: profile.licenseNumber || '',
        yearsOfExperience: profile.yearsOfExperience || '',
        bio: profile.bio || '',
        languagesSpoken: profile.languagesSpoken || '',
        consultationFee: profile.consultationFee || '',
        emergencyContactName: profile.emergencyContactName || '',
        emergencyContactPhone: profile.emergencyContactPhone || '',
        specializations: profile.specializations || ''
      });
      setProfileModalMode('view');
      setIsProfileModalOpen(true);
    }
  };

  const handleEditProfileMode = () => {
    setProfileModalMode('edit');
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileModalLoading(true);
    try {
      const token = localStorage.getItem('token');
      await api.put('/api/doctor/profile/update', editingProfile, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Profile updated!');
      setIsProfileModalOpen(false);
      setProfileModalMode('view');
      fetchDashboardData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.response?.data || 'Failed to update profile.');
    } finally {
      setProfileModalLoading(false);
    }
  };

  const handleCloseProfileModal = () => {
    setIsProfileModalOpen(false);
    setProfileModalMode('view');
  };

  // --- Fetch My Patients ---
  const fetchMyPatients = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await api.get('/api/doctor/patients', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMyPatients(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  // --- Chart Data (hooks MUST be called before any early returns) ---
  const weeklyTrend = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      const dateStr = d.toISOString().split('T')[0];
      return {
        date: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        count: appointments.filter(a => a.appointmentDate === dateStr).length,
      };
    });
  }, [appointments]);

  const statusBreakdown = useMemo(() => {
    const counts = {};
    appointments.forEach(a => { counts[a.status] = (counts[a.status] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [appointments]);

  const ratingDistribution = useMemo(() => {
    const counts = [0, 0, 0, 0, 0];
    reviews.forEach(r => { if (r.rating >= 1 && r.rating <= 5) counts[r.rating - 1]++; });
    return counts.map((count, i) => ({ stars: `${i + 1}★`, count }));
  }, [reviews]);

  if (loading) return <DashboardSpinner />;

  if (loadError) return (
    <div className="p-10 text-center">
      <p className="text-red-600 font-bold text-lg mb-2">Failed to load Doctor Dashboard</p>
      <p className="text-slate-500 text-sm mb-4">{loadError}</p>
      <button onClick={() => { setLoading(true); setLoadError(null); fetchDashboardData(); }} 
        className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm">Retry</button>
    </div>
  );

  // --- LOGIC: IS THIS DOCTOR MANAGED BY A RECEPTIONIST? ---
  // If 'managedBy' is not null, they cannot edit their own schedule.
  const isManaged = profile?.managedBy && profile.managedBy.length > 0;

  // --- Filtered appointments ---
  const filteredAppointments = appointments.filter(app => {
    const matchesFilter = appointmentFilter === 'ALL' || app.status === appointmentFilter;
    const matchesSearch = !appointmentSearch || 
      (app.patientName || '').toLowerCase().includes(appointmentSearch.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  // --- Quick stats ---
  const todayStr = new Date().toISOString().split('T')[0];
  const todayAppointments = appointments.filter(a => a.appointmentDate === todayStr);
  const pendingCount = appointments.filter(a => a.status === 'PENDING').length;
  const completedCount = appointments.filter(a => a.status === 'COMPLETED').length;
  const avgRating = reviews.length > 0 ? (reviews.reduce((a, r) => a + r.rating, 0) / reviews.length) : 0;

  const STATUS_COLORS_MAP = {
    COMPLETED: '#10b981', CONFIRMED: '#6366f1', PENDING: '#f59e0b',
    CANCELLED: '#ef4444', RESCHEDULED: '#06b6d4', NO_SHOW: '#64748b',
  };
  const CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7'];

    return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar Overlay (mobile) */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      
      {/* --- SIDEBAR --- */}
      <div className={`w-64 bg-slate-900 text-white min-h-screen fixed left-0 top-0 p-4 flex flex-col transform transition-transform duration-300 ease-in-out md:translate-x-0 z-40 md:z-20 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="mb-8 px-2">
            <div className="flex items-center gap-2 text-orange-500 mb-4">
                <HeartPulse size={20} />
                <span className="font-bold text-lg tracking-wider uppercase">MediChotu</span>
            </div>
            
            <div className="flex items-center gap-3 bg-slate-800/50 p-3 rounded-xl border border-slate-700 cursor-pointer hover:bg-slate-800/70 transition-colors relative group" onClick={handleOpenProfileModal}>
                <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center font-bold text-white text-xl overflow-hidden flex-shrink-0 relative">
                    {profile?.profilePictureUrl ? (
                        <img src={`${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/api/uploads/profile-pictures/${profile.profilePictureUrl}`} alt={`Dr. ${profile?.firstName}`} className="w-full h-full object-cover cursor-pointer hover:opacity-80 transition-opacity" onClick={(e) => {
                          e.stopPropagation();
                          setShowProfilePictureModal(true);
                        }} />
                    ) : (
                        profile?.firstName ? profile.firstName[0] : 'D'
                    )}
                    <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowProfilePictureUpload(true);
                        }}
                        className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
                        title="Change profile picture"
                    >
                        <Camera size={12} className="text-white" />
                    </button>
                </div>
                <div className="min-w-0">
                    <h1 className="text-sm font-bold truncate">Dr. {profile?.lastName || 'Doctor'}</h1>
                    <p className="text-[10px] text-slate-400 truncate">{profile?.specialty || 'General'}</p>
                </div>
            </div>
        </div>

        <nav className="space-y-2 flex-1">
            <button onClick={() => { setActiveTab('dashboard'); setIsSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    activeTab === 'dashboard' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}>
                <LayoutDashboard size={18} /> Dashboard
            </button>
            <button onClick={() => { setActiveTab('appointments'); setIsSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    activeTab === 'appointments' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}>
                <Calendar size={18} /> Appointments
                {pendingCount > 0 && (
                    <span className="ml-auto bg-yellow-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">{pendingCount}</span>
                )}
            </button>
            <button onClick={() => { setActiveTab('reviews'); setIsSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    activeTab === 'reviews' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}>
                <Star size={18} /> Reviews
                {reviews.length > 0 && (
                    <span className="ml-auto text-[10px] text-slate-500">{avgRating.toFixed(1)} ★</span>
                )}
            </button>
            <button onClick={() => { setActiveTab('leave'); setIsSidebarOpen(false); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    activeTab === 'leave' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}>
                <CalendarOff size={18} /> Leave
                {leaves.length > 0 && (
                    <span className="ml-auto bg-orange-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">{leaves.length}</span>
                )}
            </button>
            {/* Manage Clinic tab — only for INDIVIDUAL doctors */}
            {profile?.doctorType === 'INDIVIDUAL' && (
            <button onClick={() => { setActiveTab('manage'); setIsSidebarOpen(false); fetchMyPatients(); }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    activeTab === 'manage' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                }`}>
                <ClipboardList size={18} /> Manage Clinic
            </button>
            )}
        </nav>

        <div className="mt-auto pt-6 border-t border-slate-700">
            <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-2 text-red-400 hover:bg-red-900/20 rounded-lg w-full transition-colors text-sm font-medium">
                <LogOut size={18} /> Sign Out
            </button>
        </div>
      </div>

      {/* --- MAIN CONTENT --- */}
      <main className="w-full md:ml-64 p-4 md:p-8 flex flex-col">
        <header className="mb-8 flex items-center justify-between sticky top-0 bg-white/80 backdrop-blur p-4 md:p-0 md:bg-transparent md:backdrop-blur-none -mx-4 md:mx-0 px-4 md:px-0 md:mb-8 md:relative">
            {/* Mobile Menu Button */}
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="md:hidden p-2 hover:bg-slate-100 rounded-lg transition-colors -ml-2"
              title="Toggle sidebar"
            >
              <Menu size={24} className="text-slate-600" />
            </button>
            <div className="flex-1 md:flex-none">
              <h1 className="text-2xl font-bold text-slate-800">
                {activeTab === 'dashboard' ? 'My Dashboard' : activeTab === 'appointments' ? 'Appointments' : activeTab === 'reviews' ? 'Patient Reviews' : activeTab === 'leave' ? 'Leave Management' : 'Manage Clinic'}
              </h1>
              <p className="text-slate-500">
                {activeTab === 'dashboard' 
                    ? (isManaged ? "View your hospital schedule and profile." : "Manage your availability and profile.")
                    : activeTab === 'appointments' 
                    ? `${appointments.length} total appointments · ${pendingCount} pending action`
                    : activeTab === 'reviews'
                    ? `${reviews.length} review${reviews.length !== 1 ? 's' : ''} from patients`
                    : activeTab === 'leave'
                    ? `${leaves.length} upcoming leave${leaves.length !== 1 ? 's' : ''} planned`
                    : 'Book walk-ins, manage patients, and edit your profile.'
                }
              </p>
            </div>
            {/* Notification Bell + Profile Menu */}
            <div className="flex items-center gap-2 md:ml-auto">
              <div className="relative">
                <button 
                  onClick={() => setShowNotifications(!showNotifications)}
                  className="relative p-2 rounded-full hover:bg-slate-100 transition-colors"
                >
                  <Bell size={22} className="text-slate-600" />
                  {notifications.filter(n => !n.isRead).length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[9px] font-bold w-4.5 h-4.5 flex items-center justify-center rounded-full min-w-[18px] px-1">
                      {notifications.filter(n => !n.isRead).length}
                    </span>
                  )}
                </button>
                {showNotifications && (
                  <div className="absolute right-0 top-12 w-80 bg-white rounded-xl shadow-2xl border border-slate-200 z-50 max-h-96 overflow-y-auto">
                    <div className="p-3 border-b border-slate-100 flex justify-between items-center sticky top-0 bg-white rounded-t-xl">
                      <h3 className="font-bold text-slate-800 text-sm">Notifications</h3>
                      <div className="flex items-center gap-2">
                        {notifications.filter(n => !n.isRead).length > 0 && (
                          <button onClick={handleMarkAllNotificationsRead} className="text-[10px] font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-2 py-0.5 rounded transition-colors">
                            Mark all read
                          </button>
                        )}
                        <button onClick={() => setShowNotifications(false)} className="text-slate-400 hover:text-slate-600"><X size={16}/></button>
                      </div>
                    </div>
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-sm text-slate-400">No notifications</div>
                    ) : (
                      notifications.slice(0, 15).map(notif => (
                        <div 
                          key={notif.id} 
                          onClick={() => !notif.isRead && handleMarkNotificationRead(notif.id)}
                          className={`p-3 border-b border-slate-50 flex items-start gap-2 transition-colors ${
                            notif.isRead ? 'opacity-60' : 'bg-blue-50/40 cursor-pointer hover:bg-blue-100/40'
                          }`}
                        >
                          <div className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${notif.isRead ? 'bg-slate-300' : 'bg-blue-500 animate-pulse'}`} />
                          <div className="flex-1 min-w-0">
                            <p className={`text-xs ${notif.isRead ? 'text-slate-500' : 'text-slate-700 font-medium'}`}>{notif.message}</p>
                            <p className="text-[10px] text-slate-400 mt-0.5">{notif.timestamp ? new Date(notif.timestamp).toLocaleString() : ''}</p>
                          </div>
                          {!notif.isRead && (
                            <span className="flex-shrink-0 text-[9px] text-blue-500 font-bold mt-1">NEW</span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
              {/* Mobile Profile Menu */}
              <div className="relative">
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="md:hidden p-2 rounded-full hover:bg-slate-100 transition-colors"
                >
                  <User size={22} className="text-slate-600" />
                </button>
                {showProfileMenu && (
                  <div className="absolute right-0 top-12 w-48 bg-white rounded-xl shadow-2xl border border-slate-200 z-50">
                    <div className="p-3 border-b border-slate-100 bg-slate-50">
                      <p className="font-semibold text-slate-800 text-sm">Dr. {profile?.lastName || 'Doctor'}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{profile?.specialty || 'Specialist'}</p>
                    </div>
                    <button onClick={() => { handleOpenProfileModal(); setShowProfileMenu(false); }} className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 font-medium transition-colors">
                      <User size={16} /> Edit Profile
                    </button>
                    <button onClick={handleLogout} className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 font-medium transition-colors border-t border-slate-100">
                      <LogOut size={16} /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
        </header>

        {/* ========== DASHBOARD TAB ========== */}
        {activeTab === 'dashboard' && (
        <>
        {/* Quick Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-6">
            <div className="bg-white p-3 sm:p-4 rounded-lg sm:rounded-xl shadow-sm border border-slate-200 flex flex-col items-center text-center">
                <div className="w-8 h-8 bg-blue-50 rounded-full flex items-center justify-center mb-1">
                    <Calendar size={16} className="text-blue-600" />
                </div>
                <p className="text-[10px] sm:text-xs text-slate-500 uppercase font-medium">Today</p>
                <p className="text-lg sm:text-2xl font-bold text-slate-800">{todayAppointments.length}</p>
            </div>
            <div className="bg-white p-3 sm:p-4 rounded-lg sm:rounded-xl shadow-sm border border-slate-200 flex flex-col items-center text-center">
                <div className="w-8 h-8 bg-yellow-50 rounded-full flex items-center justify-center mb-1">
                    <Clock size={16} className="text-yellow-600" />
                </div>
                <p className="text-[10px] sm:text-xs text-slate-500 uppercase font-medium">Pending</p>
                <p className="text-lg sm:text-2xl font-bold text-yellow-600">{pendingCount}</p>
            </div>
            <div className="bg-white p-3 sm:p-4 rounded-lg sm:rounded-xl shadow-sm border border-slate-200 flex flex-col items-center text-center">
                <div className="w-8 h-8 bg-green-50 rounded-full flex items-center justify-center mb-1">
                    <CheckCircle size={16} className="text-green-600" />
                </div>
                <p className="text-[10px] sm:text-xs text-slate-500 uppercase font-medium">Done</p>
                <p className="text-lg sm:text-2xl font-bold text-green-600">{completedCount}</p>
            </div>
            <div className="bg-white p-3 sm:p-4 rounded-lg sm:rounded-xl shadow-sm border border-slate-200 flex flex-col items-center text-center">
                <div className="w-8 h-8 bg-yellow-50 rounded-full flex items-center justify-center mb-1">
                    <Star size={16} className="text-yellow-500" />
                </div>
                <p className="text-[10px] sm:text-xs text-slate-500 uppercase font-medium">Rating</p>
                <p className="text-lg sm:text-2xl font-bold text-yellow-500">{avgRating > 0 ? avgRating.toFixed(1) : '—'}</p>
            </div>
        </div>

        {/* Charts Row */}
        {appointments.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          {/* Weekly Trend */}
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 lg:col-span-2">
            <h3 className="text-sm font-bold text-slate-700 mb-3">Appointments — Last 7 Days</h3>
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={weeklyTrend}>
                <defs>
                  <linearGradient id="docAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} />
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="count" stroke="#6366f1" fill="url(#docAreaGrad)" strokeWidth={2} name="Appointments" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Status Breakdown Donut */}
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-sm font-bold text-slate-700 mb-3">Status Breakdown</h3>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={statusBreakdown} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" paddingAngle={3}>
                  {statusBreakdown.map((d, i) => <Cell key={i} fill={STATUS_COLORS_MAP[d.name] || CHART_COLORS[i % CHART_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap gap-2 justify-center mt-1">
              {statusBreakdown.map((d, i) => (
                <span key={i} className="flex items-center gap-1 text-[10px] text-slate-500">
                  <span className="w-2 h-2 rounded-full inline-block" style={{ background: STATUS_COLORS_MAP[d.name] || CHART_COLORS[i] }} />
                  {d.name} ({d.value})
                </span>
              ))}
            </div>
          </div>
        </div>
        )}

        {/* Rating Distribution */}
        {reviews.length > 0 && (
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6">
          <h3 className="text-sm font-bold text-slate-700 mb-3">Rating Distribution</h3>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={ratingDistribution} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" allowDecimals={false} tick={{ fill: '#64748b', fontSize: 11 }} />
              <YAxis type="category" dataKey="stars" tick={{ fill: '#64748b', fontSize: 12 }} width={40} />
              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="count" fill="#f59e0b" radius={[0, 6, 6, 0]} name="Reviews" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        )}

        {/* Check-in Toggle */}
        <div className={`mb-6 p-5 rounded-xl shadow-sm border ${checkInStatus.checkedIn ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200'} flex items-center justify-between`}>
            <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${checkInStatus.checkedIn ? 'bg-green-500' : 'bg-slate-200'}`}>
                    <Power size={24} className={checkInStatus.checkedIn ? 'text-white' : 'text-slate-400'} />
                </div>
                <div>
                    <h3 className="font-bold text-slate-800">{checkInStatus.checkedIn ? 'You are IN CLINIC' : 'You are Offline'}</h3>
                    <p className="text-xs text-slate-500">
                        {checkInStatus.checkedIn 
                            ? `Checked in at ${checkInStatus.checkedInAt ? new Date(checkInStatus.checkedInAt).toLocaleTimeString('en-IN', {hour: '2-digit', minute:'2-digit'}) : 'now'}. Patients can see you as available.`
                            : 'Check in to appear as "Live" for patients searching for doctors.'}
                    </p>
                </div>
            </div>
            <button
                onClick={checkInStatus.checkedIn ? handleCheckOut : handleCheckIn}
                disabled={checkInLoading}
                className={`px-6 py-2.5 rounded-lg font-bold text-sm transition-colors disabled:opacity-50 ${
                    checkInStatus.checkedIn
                        ? 'bg-red-100 text-red-700 hover:bg-red-200 border border-red-200'
                        : 'bg-green-600 text-white hover:bg-green-700 shadow-lg'
                }`}>
                {checkInLoading ? '...' : checkInStatus.checkedIn ? 'Check Out' : 'Go Online'}
            </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* 1. PROFILE CARD */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 lg:col-span-3 flex flex-col md:flex-row gap-6 items-start">
                 <div className="w-24 h-24 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 text-3xl font-bold border-4 border-white shadow-sm">
                    {profile?.firstName ? profile.firstName[0] : 'D'}
                </div>
                <div className="flex-1">
                    <div className="flex justify-between items-start">
                        <div>
                            <h2 className="text-xl font-bold text-slate-900">Dr. {profile?.firstName || 'Unknown'} {profile?.lastName || ''}</h2>
                            <span className="inline-block bg-blue-100 text-blue-700 text-xs font-bold px-2 py-1 rounded mt-1">{profile?.specialty || 'Specialist'}</span>
                            
                            {isManaged && (
                                <div className="mt-2 flex items-center gap-1 text-xs text-orange-600 font-medium bg-orange-50 px-2 py-1 rounded w-fit border border-orange-100">
                                    <ShieldAlert size={12}/> Schedule Managed by Hospital Admin
                                </div>
                            )}

                            {profile?.doctorType === 'INDIVIDUAL' && (
                                <div className="mt-2 flex items-center gap-1 text-xs text-green-600 font-medium bg-green-50 px-2 py-1 rounded w-fit border border-green-100">
                                    <HeartPulse size={12}/> Independent Clinic
                                </div>
                            )}
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${profile?.available ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                            {profile?.available ? 'Currently Available' : 'Unavailable'}
                        </span>
                    </div>
                    
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-sm text-slate-500">
                        <div className="flex items-center gap-2"><Mail size={16}/> {profile?.email}</div>
                        <div className="flex items-center gap-2"><Phone size={16}/> {profile?.contact || 'N/A'}</div>
                        <div className="flex items-center gap-2"><MapPin size={16}/> {profile?.location || 'General Ward'}</div>
                    </div>
                </div>
            </div>

            {/* 1.5 CLINIC CARD (Only for INDIVIDUAL Doctors) */}
            {profile?.doctorType === 'INDIVIDUAL' && (
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 lg:col-span-3">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2 text-lg">
                        <Building2 size={20}/> Clinic Information
                    </h3>
                    <button 
                        onClick={() => setIsClinicModalOpen(true)}
                        className="text-xs text-blue-600 font-bold hover:bg-blue-50 px-2 py-1 rounded transition-colors"
                    >
                        Edit
                    </button>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                        <p className="text-xs text-blue-600 font-semibold mb-1">CLINIC NAME</p>
                        <p className="text-slate-800 font-bold">{profile?.clinicName || 'Not set'}</p>
                    </div>
                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                        <p className="text-xs text-blue-600 font-semibold mb-1">CITY</p>
                        <p className="text-slate-800 font-bold">{profile?.clinicCity || 'Not set'}</p>
                    </div>
                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                        <p className="text-xs text-blue-600 font-semibold mb-1">ADDRESS</p>
                        <p className="text-slate-800 font-bold text-sm">{profile?.clinicAddress || 'Not set'}</p>
                    </div>
                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                        <p className="text-xs text-blue-600 font-semibold mb-1">CONTACT</p>
                        <p className="text-slate-800 font-bold">{profile?.clinicContact || 'Not set'}</p>
                    </div>
                </div>
            </div>
            )}

            {/* 2. WEEKLY SCHEDULE */}
            <div className="lg:col-span-1 bg-white p-6 rounded-xl shadow-sm border border-slate-200 h-fit">
                <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2"><Clock size={18}/> Weekly Hours</h3>
                    {!isManaged && (
                        <button 
                            onClick={() => setIsScheduleModalOpen(true)}
                            className="text-xs text-blue-600 font-bold hover:bg-blue-50 px-2 py-1 rounded transition-colors"
                        >
                            Edit
                        </button>
                    )}
                </div>
                {schedule.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 bg-slate-50 rounded-lg border border-dashed">
                        <p className="text-sm">No schedule set.</p>
                        {!isManaged && (
                            <button onClick={() => setIsScheduleModalOpen(true)} className="text-xs text-blue-600 mt-1 font-bold underline">Set Hours</button>
                        )}
                    </div>
                ) : (
                    <ul className="space-y-3">
                        {schedule.map(slot => (
                            <li key={slot.id} className="flex justify-between text-sm items-center border-b border-slate-50 pb-2 last:border-0">
                                <span className="font-medium text-slate-700 w-24 capitalize">{slot.dayOfWeek.toLowerCase()}</span>
                                {(slot.isHoliday || slot.holiday) ? (
                                    <span className="px-2 py-0.5 bg-red-50 text-red-600 text-[10px] font-bold uppercase rounded">Closed</span>
                                ) : (
                                    <div className="text-right">
                                        <span className="text-slate-500 font-mono text-xs">{slot.startTime} - {slot.endTime}</span>
                                        {slot.breakStartTime && slot.breakEndTime && (
                                            <p className="text-[10px] text-orange-500">Break: {slot.breakStartTime}-{slot.breakEndTime}</p>
                                        )}
                                        {slot.maxOnlineSlots != null && (
                                            <p className="text-[10px] text-blue-500">Online cap: {slot.maxOnlineSlots}</p>
                                        )}
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {/* Recent Activity Summary */}
            <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><TrendingUp size={18}/> Quick Overview</h3>
                <div className="space-y-3">
                    {todayAppointments.length > 0 ? (
                        <>
                        <p className="text-sm text-slate-500 mb-3">Today's appointments:</p>
                        {todayAppointments.slice(0, 5).map(app => (
                            <div key={app.id} className="flex items-center justify-between bg-slate-50 rounded-lg p-3 border border-slate-100">
                                <div>
                                    <p className="text-sm font-medium text-slate-800">{app.patientName}</p>
                                    <p className="text-xs text-slate-400">{app.appointmentTime}</p>
                                </div>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    app.status === 'COMPLETED' ? 'bg-blue-100 text-blue-700' :
                                    app.status === 'CANCELLED' ? 'bg-red-100 text-red-700' :
                                    app.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                                    'bg-green-100 text-green-700'
                                }`}>{app.status || 'PENDING'}</span>
                            </div>
                        ))}
                        {todayAppointments.length > 5 && <p className="text-xs text-blue-600 font-medium cursor-pointer" onClick={() => setActiveTab('appointments')}>+{todayAppointments.length - 5} more — View All</p>}
                        </>
                    ) : (
                        <div className="text-center py-8 text-slate-400">
                            <Calendar size={36} className="mx-auto mb-2 opacity-20" />
                            <p className="text-sm">No appointments today. Enjoy your day!</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
        </>
        )}

        {/* ========== APPOINTMENTS TAB ========== */}
        {activeTab === 'appointments' && (
        <>
        {/* Filters */}
        <div className="flex flex-wrap items-center gap-4 mb-6">
            <div className="relative flex-1 max-w-xs">
                <Search className="absolute left-3 top-2.5 text-slate-400" size={18} />
                <input 
                    type="text" 
                    placeholder="Search by patient name..."
                    value={appointmentSearch}
                    onChange={(e) => setAppointmentSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 bg-white border border-slate-200 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
            </div>
            <div className="flex items-center gap-2">
                <Filter size={16} className="text-slate-400" />
                {['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map(status => (
                    <button
                        key={status}
                        onClick={() => setAppointmentFilter(status)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                            appointmentFilter === status 
                                ? 'bg-blue-600 text-white shadow-sm' 
                                : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
                        }`}
                    >
                        {status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()}
                    </button>
                ))}
            </div>
        </div>

        {/* Appointments Table */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200">
            {filteredAppointments.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                    <Calendar size={48} className="mx-auto mb-3 opacity-20" />
                    <p className="text-sm">{appointmentSearch || appointmentFilter !== 'ALL' ? 'No matching appointments found.' : 'No appointments scheduled yet.'}</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b">
                            <tr>
                                <th className="p-4">Date & Time</th>
                                <th className="p-4">Patient Name</th>
                                <th className="p-4">Contact</th>
                                <th className="p-4">Status</th>
                                <th className="p-4">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredAppointments.map(app => (
                                <tr key={app.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-4">
                                        <div className="font-bold text-slate-700">{app.appointmentDate}</div>
                                        <div className="text-xs text-slate-500">{app.appointmentTime}</div>
                                    </td>
                                    <td className="p-4 font-medium text-slate-900">{app.patientName}</td>
                                    <td className="p-4 text-slate-500">{app.patientContact || 'N/A'}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 w-fit ${
                                            app.status === 'COMPLETED' ? 'bg-blue-100 text-blue-700' :
                                            app.status === 'CANCELLED' ? 'bg-red-100 text-red-700' :
                                            app.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                                            'bg-green-100 text-green-700'
                                        }`}>
                                            <CheckCircle size={10} /> {app.status || 'PENDING'}
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex gap-2">
                                            {app.status === 'PENDING' && (
                                                <button
                                                    onClick={() => handleConfirmAppointment(app.id)}
                                                    className="text-[11px] font-semibold text-green-700 bg-green-50 hover:bg-green-100 border border-green-200 px-2.5 py-1 rounded-md transition-colors"
                                                >
                                                    Confirm
                                                </button>
                                            )}
                                            {app.status === 'CONFIRMED' && (
                                                <button
                                                    onClick={() => { setCompletingAppt(app); setCompleteSummary(''); setCompleteFollowUp(''); }}
                                                    className="text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-md transition-colors"
                                                >
                                                    Complete
                                                </button>
                                            )}
                                            {(app.status === 'COMPLETED' || app.status === 'CANCELLED') && (
                                                <span className="text-[11px] text-slate-400 italic">No action</span>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
        </>
        )}

        {/* ========== REVIEWS TAB ========== */}
        {activeTab === 'reviews' && (
        <>
        {/* Rating Summary */}
        {reviews.length > 0 && (
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-6">
                <div className="flex items-center gap-8">
                    <div className="text-center">
                        <p className="text-4xl font-bold text-slate-800">{avgRating.toFixed(1)}</p>
                        <div className="flex items-center gap-0.5 mt-1 justify-center">
                            {[1,2,3,4,5].map(s => (
                                <Star key={s} size={18} className={`${avgRating >= s ? 'text-yellow-400 fill-yellow-400' : 'text-slate-200'}`} />
                            ))}
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{reviews.length} review{reviews.length !== 1 ? 's' : ''}</p>
                    </div>
                    <div className="flex-1 space-y-1.5">
                        {[5,4,3,2,1].map(rating => {
                            const count = reviews.filter(r => r.rating === rating).length;
                            const pct = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
                            return (
                                <div key={rating} className="flex items-center gap-2 text-sm">
                                    <span className="w-3 text-slate-500 text-xs">{rating}</span>
                                    <Star size={12} className="text-yellow-400 fill-yellow-400" />
                                    <div className="flex-1 bg-slate-100 rounded-full h-2.5 overflow-hidden">
                                        <div className="bg-yellow-400 h-full rounded-full transition-all" style={{ width: `${pct}%` }} />
                                    </div>
                                    <span className="w-8 text-xs text-slate-400 text-right">{count}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        )}

        {/* Reviews List */}
        {reviews.length === 0 ? (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 text-center py-16">
                <MessageSquare size={48} className="mx-auto mb-3 text-slate-200" />
                <p className="text-slate-500 text-sm">No reviews yet.</p>
                <p className="text-slate-400 text-xs mt-1">Reviews will appear after patients rate completed appointments.</p>
            </div>
        ) : (
            <div className="space-y-4">
                {reviews.map(review => (
                    <div key={review.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                        <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-0.5">
                                    {[1,2,3,4,5].map(s => (
                                        <Star key={s} size={16} className={`${review.rating >= s ? 'text-yellow-400 fill-yellow-400' : 'text-slate-200'}`} />
                                    ))}
                                </div>
                                <span className="text-sm font-bold text-slate-700">
                                    {review.rating === 5 ? 'Excellent' : review.rating === 4 ? 'Very Good' : review.rating === 3 ? 'Good' : review.rating === 2 ? 'Fair' : 'Poor'}
                                </span>
                            </div>
                            <span className="text-xs text-slate-400">
                                {review.timestamp ? new Date(review.timestamp).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : ''}
                            </span>
                        </div>
                        {review.comment 
                            ? <p className="text-sm text-slate-600 leading-relaxed">{review.comment}</p>
                            : <p className="text-sm text-slate-400 italic">No written comment</p>
                        }
                    </div>
                ))}
            </div>
        )}
        </>
        )}

        {/* ========== LEAVE MANAGEMENT TAB ========== */}
        {activeTab === 'leave' && (
        <>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Add Leave Form */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><Plus size={18} /> Add Leave</h3>
                <form onSubmit={handleAddLeave} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
                        <input type="date" required
                            min={new Date().toISOString().split('T')[0]}
                            value={leaveDate}
                            onChange={(e) => setLeaveDate(e.target.value)}
                            className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Reason (optional)</label>
                        <textarea rows={2} placeholder="e.g. Conference, Personal leave..."
                            value={leaveReason}
                            onChange={(e) => setLeaveReason(e.target.value)}
                            className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm resize-none"
                        />
                    </div>
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <div className="flex items-start gap-2">
                            <AlertCircle size={16} className="text-amber-600 mt-0.5 flex-shrink-0" />
                            <p className="text-xs text-amber-700">Adding leave will automatically <strong>cancel all existing appointments</strong> for that date and notify affected patients.</p>
                        </div>
                    </div>
                    <button type="submit" disabled={leaveLoading || !leaveDate}
                        className="w-full py-2.5 bg-orange-600 text-white rounded-lg font-bold text-sm hover:bg-orange-700 transition-colors disabled:opacity-50">
                        {leaveLoading ? 'Adding...' : 'Add Leave'}
                    </button>
                </form>
            </div>

            {/* Upcoming Leaves */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><CalendarOff size={18} /> Upcoming Leaves</h3>
                {leaves.length === 0 ? (
                    <div className="text-center py-12 text-slate-400">
                        <CalendarOff size={48} className="mx-auto mb-3 opacity-20" />
                        <p className="text-sm">No upcoming leaves planned.</p>
                        <p className="text-xs text-slate-400 mt-1">Use the form to plan your off-days.</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {leaves.sort((a, b) => a.leaveDate.localeCompare(b.leaveDate)).map(leave => {
                            const d = new Date(leave.leaveDate + 'T00:00:00');
                            const isPast = d < new Date(new Date().toDateString());
                            return (
                                <div key={leave.id || leave.leaveDate} className={`flex items-center justify-between p-4 rounded-lg border ${isPast ? 'bg-slate-50 border-slate-200 opacity-60' : 'bg-orange-50 border-orange-200'}`}>
                                    <div className="flex items-center gap-4">
                                        <div className={`w-12 h-12 rounded-lg flex flex-col items-center justify-center ${isPast ? 'bg-slate-200' : 'bg-orange-500 text-white'}`}>
                                            <span className="text-[10px] font-bold uppercase">{d.toLocaleDateString('en-US', { month: 'short' })}</span>
                                            <span className="text-lg font-bold leading-none">{d.getDate()}</span>
                                        </div>
                                        <div>
                                            <p className="font-medium text-slate-800">{d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
                                            <p className="text-xs text-slate-500">{leave.reason || 'No reason specified'}</p>
                                        </div>
                                    </div>
                                    {!isPast && (
                                        <button onClick={() => handleDeleteLeave(leave.leaveDate)}
                                            className="p-2 text-red-400 hover:bg-red-50 rounded-lg transition-colors" title="Remove leave">
                                            <Trash2 size={18} />
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
        </>
        )}

        {/* ========== MANAGE CLINIC TAB (INDIVIDUAL only) ========== */}
        {activeTab === 'manage' && profile?.doctorType === 'INDIVIDUAL' && (
        <>
        {/* Sub-tabs */}
        <div className="flex items-center gap-2 mb-6 border-b border-slate-200 pb-3">
            <button onClick={() => setManageSubTab('book')}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2 ${
                    manageSubTab === 'book' ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
                }`}>
                <UserPlus size={16} /> Book Walk-In
            </button>
            <button onClick={() => { setManageSubTab('patients'); fetchMyPatients(); }}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2 ${
                    manageSubTab === 'patients' ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
                }`}>
                <Users size={16} /> My Patients
            </button>
            <button onClick={() => setManageSubTab('profile')}
                className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2 ${
                    manageSubTab === 'profile' ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
                }`}>
                <Pencil size={16} /> Edit Profile
            </button>
        </div>

        {/* --- Book Walk-In Sub-Tab --- */}
        {manageSubTab === 'book' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Booking Form */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><UserPlus size={18} /> Book Walk-In Appointment</h3>
                <form onSubmit={handleWalkInBooking} className="space-y-4">
                    {/* Patient Phone (Primary) */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Patient Phone *</label>
                        <div className="flex gap-2">
                            <input type="tel" placeholder="9876543210"
                                value={walkInForm.patientPhone}
                                onChange={(e) => {
                                    setWalkInForm({...walkInForm, patientPhone: e.target.value});
                                    setPatientLookup(null);
                                }}
                                className="flex-1 p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                            <button type="button" onClick={() => handlePatientLookup(walkInForm.patientPhone, walkInForm.patientEmail)}
                                disabled={lookupLoading || (!walkInForm.patientPhone && !walkInForm.patientEmail)}
                                className="px-4 py-2.5 bg-slate-700 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap">
                                {lookupLoading ? 'Searching...' : 'Find Patient'}
                            </button>
                        </div>
                    </div>
                    {/* Email (optional fallback) */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Patient Email <span className="text-slate-400">(optional)</span></label>
                        <input type="email" placeholder="patient@example.com"
                            value={walkInForm.patientEmail}
                            onChange={(e) => {
                                setWalkInForm({...walkInForm, patientEmail: e.target.value});
                                setPatientLookup(null);
                            }}
                            className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                        />
                    </div>
                    {/* Patient found card */}
                    {patientLookup && (
                            <div className="p-3 bg-green-50 border border-green-200 rounded-lg">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-bold text-sm">
                                        {patientLookup.name?.charAt(0)}
                                    </div>
                                    <div className="flex-1">
                                        <p className="text-sm font-semibold text-green-800">{patientLookup.name}</p>
                                        <p className="text-xs text-green-600">{patientLookup.email} {patientLookup.contactNumber && `| ${patientLookup.contactNumber}`}</p>
                                    </div>
                                </div>
                                <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                                    <div className="bg-white rounded px-2 py-1 border border-green-100">
                                        <span className="text-slate-400">Age: </span>
                                        <span className="font-medium text-slate-700">{patientLookup.age || 'N/A'}</span>
                                    </div>
                                    <div className="bg-white rounded px-2 py-1 border border-green-100">
                                        <span className="text-slate-400">Gender: </span>
                                        <span className="font-medium text-slate-700">{patientLookup.gender || 'N/A'}</span>
                                    </div>
                                    <div className="bg-white rounded px-2 py-1 border border-green-100">
                                        <span className="text-slate-400">Phone: </span>
                                        <span className="font-medium text-slate-700">{patientLookup.contactNumber || 'N/A'}</span>
                                    </div>
                                </div>
                            </div>
                    )}
                    {/* Not found + Quick Register */}
                    {!patientLookup && (walkInForm.patientPhone || walkInForm.patientEmail) && !lookupLoading && (
                        <div className="text-xs text-slate-500 flex items-center justify-between">
                            <span>Click "Find Patient" to search. Not registered?</span>
                            <button type="button" onClick={() => { setShowQuickReg(true); setQuickRegForm(prev => ({ ...prev, phone: walkInForm.patientPhone, email: walkInForm.patientEmail })); }}
                                className="text-blue-600 hover:underline font-semibold">Quick Register</button>
                        </div>
                    )}
                    {/* Quick Register Form */}
                    {showQuickReg && (
                        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-3">
                            <h4 className="text-sm font-bold text-blue-800 flex items-center gap-1"><UserPlus size={14}/> Quick Register New Patient</h4>
                            <div className="grid grid-cols-2 gap-3">
                                <input placeholder="First Name *" value={quickRegForm.firstName} onChange={e => setQuickRegForm({...quickRegForm, firstName: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                                <input placeholder="Last Name" value={quickRegForm.lastName} onChange={e => setQuickRegForm({...quickRegForm, lastName: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                                <input placeholder="Phone *" value={quickRegForm.phone} onChange={e => setQuickRegForm({...quickRegForm, phone: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                                <input placeholder="Email (optional)" value={quickRegForm.email} onChange={e => setQuickRegForm({...quickRegForm, email: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                                <input placeholder="Age" type="number" value={quickRegForm.age} onChange={e => setQuickRegForm({...quickRegForm, age: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                                <select value={quickRegForm.gender} onChange={e => setQuickRegForm({...quickRegForm, gender: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none">
                                    <option value="">Gender</option>
                                    <option value="MALE">Male</option>
                                    <option value="FEMALE">Female</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </div>
                            <div className="flex gap-2">
                                <button type="button" onClick={handleQuickRegister} disabled={quickRegLoading}
                                    className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 disabled:opacity-50">
                                    {quickRegLoading ? 'Registering...' : 'Register & Select'}
                                </button>
                                <button type="button" onClick={() => setShowQuickReg(false)}
                                    className="px-4 py-2 bg-white text-slate-600 border border-slate-200 rounded-lg text-sm hover:bg-slate-50">
                                    Cancel
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Date & Time */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
                            <input type="date" required
                                min={new Date().toISOString().split('T')[0]}
                                value={walkInForm.appointmentDate}
                                onChange={(e) => setWalkInForm({...walkInForm, appointmentDate: e.target.value})}
                                className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Time *</label>
                            <input type="time" required
                                value={walkInForm.appointmentTime}
                                onChange={(e) => setWalkInForm({...walkInForm, appointmentTime: e.target.value})}
                                className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                        </div>
                    </div>

                    {/* Visit Priority */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Visit Priority *</label>
                        <div className="flex gap-2">
                            {['NORMAL', 'URGENT', 'EMERGENCY'].map(p => (
                                <button key={p} type="button"
                                    onClick={() => setWalkInForm({...walkInForm, visitPriority: p})}
                                    className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors border ${
                                        walkInForm.visitPriority === p
                                            ? p === 'NORMAL' ? 'bg-green-50 border-green-300 text-green-700'
                                            : p === 'URGENT' ? 'bg-amber-50 border-amber-300 text-amber-700'
                                            : 'bg-red-50 border-red-300 text-red-700'
                                        : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50'
                                    }`}>
                                    {p === 'NORMAL' ? '🟢' : p === 'URGENT' ? '🟡' : '🔴'} {p}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Reason / Symptoms */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Reason for Visit / Symptoms</label>
                        <textarea rows={2} placeholder="e.g. Fever and headache for 2 days, follow-up checkup..."
                            value={walkInForm.symptoms}
                            onChange={(e) => setWalkInForm({...walkInForm, symptoms: e.target.value})}
                            className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm resize-none"
                        />
                    </div>

                    {/* Known Allergies */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Known Allergies</label>
                        <input type="text" placeholder="e.g. Penicillin, Aspirin, Peanuts (leave blank if none)"
                            value={walkInForm.allergies}
                            onChange={(e) => setWalkInForm({...walkInForm, allergies: e.target.value})}
                            className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                        />
                    </div>

                    {/* Pre-existing Conditions (checkboxes) */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Pre-existing Conditions</label>
                        <div className="grid grid-cols-2 gap-2">
                            {['Diabetes', 'Hypertension', 'Asthma', 'Heart Disease', 'Thyroid', 'Arthritis'].map(cond => (
                                <label key={cond} className={`flex items-center gap-2 p-2 rounded-lg border text-sm cursor-pointer transition-colors ${
                                    walkInForm.preExistingConditions.includes(cond)
                                        ? 'bg-blue-50 border-blue-300 text-blue-700'
                                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}>
                                    <input type="checkbox"
                                        checked={walkInForm.preExistingConditions.includes(cond)}
                                        onChange={(e) => {
                                            const updated = e.target.checked
                                                ? [...walkInForm.preExistingConditions, cond]
                                                : walkInForm.preExistingConditions.filter(c => c !== cond);
                                            setWalkInForm({...walkInForm, preExistingConditions: updated});
                                        }}
                                        className="rounded text-blue-600"
                                    />
                                    {cond}
                                </label>
                            ))}
                        </div>
                    </div>

                    <button type="submit" disabled={walkInLoading || !patientLookup}
                        className="w-full py-2.5 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700 transition-colors disabled:opacity-50">
                        {walkInLoading ? 'Booking...' : `Book Appointment${patientLookup ? ` for ${patientLookup.name}` : ''}`}
                    </button>
                </form>
            </div>

            {/* Recent Appointments with Cancel */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><Calendar size={18} /> Recent Appointments</h3>
                <div className="space-y-3 max-h-96 overflow-y-auto">
                    {appointments.filter(a => a.status !== 'CANCELLED').slice(0, 15).map(app => (
                        <div key={app.id} className="flex items-center justify-between bg-slate-50 rounded-lg p-3 border border-slate-100">
                            <div>
                                <p className="text-sm font-medium text-slate-800">{app.patientName}</p>
                                <p className="text-xs text-slate-400">{app.appointmentDate} at {app.appointmentTime}</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    app.status === 'COMPLETED' ? 'bg-blue-100 text-blue-700' :
                                    app.status === 'PENDING' ? 'bg-yellow-100 text-yellow-700' :
                                    'bg-green-100 text-green-700'
                                }`}>{app.status}</span>
                                {(app.status === 'PENDING' || app.status === 'CONFIRMED') && (
                                    <button onClick={() => handleDoctorCancelAppointment(app.id)}
                                        className="p-1 text-red-400 hover:bg-red-50 rounded transition-colors" title="Cancel">
                                        <XCircle size={16} />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                    {appointments.filter(a => a.status !== 'CANCELLED').length === 0 && (
                        <div className="text-center py-8 text-slate-400">
                            <Calendar size={36} className="mx-auto mb-2 opacity-20" />
                            <p className="text-sm">No appointments yet.</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
        )}

        {/* --- My Patients Sub-Tab --- */}
        {manageSubTab === 'patients' && (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200">
            {myPatients.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                    <Users size={48} className="mx-auto mb-3 opacity-20" />
                    <p className="text-sm">No patients found. Patients will appear after they book with you.</p>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b">
                            <tr>
                                <th className="p-4">Patient</th>
                                <th className="p-4">Email</th>
                                <th className="p-4">Contact</th>
                                <th className="p-4">Gender / Age</th>
                                <th className="p-4">Visits</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {myPatients.map(p => (
                                <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                                    <td className="p-4 font-medium text-slate-900">{p.name}</td>
                                    <td className="p-4 text-slate-500">{p.email}</td>
                                    <td className="p-4 text-slate-500">{p.contact || 'N/A'}</td>
                                    <td className="p-4 text-slate-500">{p.gender || '—'} / {p.age || '—'}</td>
                                    <td className="p-4">
                                        <span className="text-sm font-bold text-slate-700">{p.completedAppointments}</span>
                                        <span className="text-xs text-slate-400"> / {p.totalAppointments} total</span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
        )}

        {/* --- Edit Profile Sub-Tab --- */}
        {manageSubTab === 'profile' && (
        <div className="max-w-2xl">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2"><Pencil size={18} /> Edit Profile</h3>
                <form onSubmit={handleUpdateProfile} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">First Name</label>
                            <input type="text" value={editingProfile.firstName}
                                onChange={(e) => setEditingProfile({...editingProfile, firstName: e.target.value})}
                                className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Last Name</label>
                            <input type="text" value={editingProfile.lastName}
                                onChange={(e) => setEditingProfile({...editingProfile, lastName: e.target.value})}
                                className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Specialty</label>
                        <select value={editingProfile.specialty}
                            onChange={(e) => setEditingProfile({...editingProfile, specialty: e.target.value})}
                            className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm">
                            <option value="">Select Specialty</option>
                            {['Cardiology','Dermatology','General Practice','Neurology','Orthopedics','Pediatrics','Psychiatry','Radiology','Surgery','Oncology','Gynecology','ENT','Ophthalmology','Urology','Endocrinology'].map(s => (
                                <option key={s} value={s}>{s}</option>
                            ))}
                        </select>
                    </div>

                    {/* Personal Information */}
                    <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                        <h4 className="text-sm font-bold text-blue-900 mb-3">Personal Information</h4>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
                                <input type="date" value={editingProfile.dateOfBirth || ''}
                                    onChange={(e) => setEditingProfile({...editingProfile, dateOfBirth: e.target.value})}
                                    className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                                <select value={editingProfile.gender || ''}
                                    onChange={(e) => setEditingProfile({...editingProfile, gender: e.target.value})}
                                    className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm">
                                    <option value="">Select Gender</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                    <option value="Other">Other</option>
                                    <option value="Prefer not to say">Prefer not to say</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Contact Number</label>
                            <input type="text" value={editingProfile.contact}
                                onChange={(e) => setEditingProfile({...editingProfile, contact: e.target.value})}
                                className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
                            <input type="text" value={editingProfile.location}
                                onChange={(e) => setEditingProfile({...editingProfile, location: e.target.value})}
                                className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                        </div>
                    </div>
                    <div className="flex items-center gap-3 py-2">
                        <label className="text-sm font-medium text-slate-700">Currently Available:</label>
                        <button type="button"
                            onClick={() => setEditingProfile({...editingProfile, available: !editingProfile.available})}
                            className={`relative inline-flex items-center flex-shrink-0 w-11 h-6 rounded-full transition-colors ${
                                editingProfile.available ? 'bg-green-500' : 'bg-slate-300'
                            }`}>
                            <span className={`inline-block w-5 h-5 bg-white rounded-full shadow transform transition-transform ${
                                editingProfile.available ? 'translate-x-[22px]' : 'translate-x-[2px]'
                            }`} />
                        </button>
                        <span className={`text-sm font-medium ${editingProfile.available ? 'text-green-600' : 'text-slate-400'}`}>
                            {editingProfile.available ? 'Available' : 'Unavailable'}
                        </span>
                    </div>
                    <button type="submit"
                        className="w-full py-2.5 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700 transition-colors">
                        Save Changes
                    </button>
                </form>
            </div>
        </div>
        )}
        </>
        )}

      </main>

      {/* --- EDIT SCHEDULE MODAL (Only renders if !isManaged) --- */}
      {isScheduleModalOpen && !isManaged && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-slate-800">Update Availability</h3>
                    <button onClick={() => setIsScheduleModalOpen(false)}><X size={20} className="text-slate-400 hover:text-red-500"/></button>
                </div>
                
                <form onSubmit={handleUpdateSchedule} className="space-y-4">
                    {/* Quick Fill Presets */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Quick Fill</label>
                        <div className="grid grid-cols-2 gap-2">
                            {[
                                { label: '🌅 Morning OPD', startTime: '09:00', endTime: '13:00', breakStartTime: '', breakEndTime: '', slotDurationMinutes: 15, days: ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'] },
                                { label: '☀️ Full Day', startTime: '09:00', endTime: '17:00', breakStartTime: '13:00', breakEndTime: '14:00', slotDurationMinutes: 15, days: ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'] },
                                { label: '🌙 Evening Clinic', startTime: '17:00', endTime: '21:00', breakStartTime: '', breakEndTime: '', slotDurationMinutes: 15, days: ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'] },
                                { label: '🔄 Split OPD', startTime: '09:00', endTime: '20:00', breakStartTime: '13:00', breakEndTime: '17:00', slotDurationMinutes: 15, days: ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'] },
                            ].map(preset => (
                                <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() => {
                                        setEditingSchedule(s => ({
                                            ...s,
                                            startTime: preset.startTime,
                                            endTime: preset.endTime,
                                            breakStartTime: preset.breakStartTime,
                                            breakEndTime: preset.breakEndTime,
                                            slotDurationMinutes: preset.slotDurationMinutes,
                                            isHoliday: false,
                                        }));
                                        setSelectedDays(preset.days);
                                    }}
                                    className="text-xs font-semibold px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 transition-colors text-left"
                                >
                                    {preset.label}
                                    <span className="block text-[10px] text-slate-400 mt-0.5">{preset.startTime}–{preset.endTime}{preset.breakStartTime ? `, break ${preset.breakStartTime}–${preset.breakEndTime}` : ''}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Multi-select Day Chips */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Days</label>
                        <div className="flex flex-wrap gap-2">
                            {['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'].map(day => (
                                <button
                                    key={day}
                                    type="button"
                                    onClick={() => setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day])}
                                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                                        selectedDays.includes(day)
                                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                            : 'bg-white text-slate-600 border-slate-300 hover:border-blue-400'
                                    }`}
                                >
                                    {day.slice(0, 3)}
                                </button>
                            ))}
                        </div>
                        {selectedDays.length === 0 && <p className="text-xs text-red-500 mt-1">Select at least one day</p>}
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Start Time</label>
                            <input type="time" className="w-full p-2 border rounded-lg"
                                value={editingSchedule.startTime}
                                onChange={e => setEditingSchedule({...editingSchedule, startTime: e.target.value})}
                                disabled={editingSchedule.isHoliday}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">End Time</label>
                            <input type="time" className="w-full p-2 border rounded-lg"
                                value={editingSchedule.endTime}
                                onChange={e => setEditingSchedule({...editingSchedule, endTime: e.target.value})}
                                disabled={editingSchedule.isHoliday}
                            />
                        </div>
                    </div>

                    {/* Slot Duration */}
                    {!editingSchedule.isHoliday && (
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Slot Duration (minutes)</label>
                        <div className="flex gap-2">
                            {[10, 15, 20, 30].map(d => (
                                <button
                                    key={d}
                                    type="button"
                                    onClick={() => setEditingSchedule({...editingSchedule, slotDurationMinutes: d})}
                                    className={`flex-1 py-1.5 rounded-lg text-sm font-bold border transition-all ${
                                        editingSchedule.slotDurationMinutes === d
                                            ? 'bg-blue-600 text-white border-blue-600'
                                            : 'bg-white text-slate-600 border-slate-300 hover:border-blue-400'
                                    }`}
                                >
                                    {d} min
                                </button>
                            ))}
                        </div>
                    </div>
                    )}

                    <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-lg border">
                        <input type="checkbox" id="holiday" className="w-4 h-4 text-blue-600 rounded"
                            checked={editingSchedule.isHoliday}
                            onChange={e => setEditingSchedule({...editingSchedule, isHoliday: e.target.checked})}
                        />
                        <label htmlFor="holiday" className="text-sm text-slate-700 font-medium cursor-pointer">Mark as Holiday (No Slots)</label>
                    </div>

                    {/* Break Time */}
                    {!editingSchedule.isHoliday && (
                    <>
                    <div className="bg-orange-50 p-3 rounded-lg border border-orange-100">
                        <label className="block text-sm font-medium text-orange-700 mb-2">Break / Lunch (optional)</label>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs text-slate-500 mb-1">Break Start</label>
                                <input type="time" className="w-full p-2 border rounded-lg text-sm"
                                    value={editingSchedule.breakStartTime || ''}
                                    onChange={e => setEditingSchedule({...editingSchedule, breakStartTime: e.target.value})}
                                />
                            </div>
                            <div>
                                <label className="block text-xs text-slate-500 mb-1">Break End</label>
                                <input type="time" className="w-full p-2 border rounded-lg text-sm"
                                    value={editingSchedule.breakEndTime || ''}
                                    onChange={e => setEditingSchedule({...editingSchedule, breakEndTime: e.target.value})}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Max Online Slots */}
                    <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                        <label className="block text-sm font-medium text-blue-700 mb-1">Max Online Bookings per day</label>
                        <p className="text-xs text-slate-500 mb-2">Limits online/chat bookings to protect walk-in capacity.</p>
                        <input type="number" min="1" max="100" className="w-full p-2 border rounded-lg text-sm"
                            value={editingSchedule.maxOnlineSlots}
                            onChange={e => setEditingSchedule({...editingSchedule, maxOnlineSlots: parseInt(e.target.value) || 10})}
                        />
                    </div>
                    </>
                    )}

                    <div className="flex gap-3 mt-6 pt-4 border-t">
                        <button type="button" onClick={() => setIsScheduleModalOpen(false)} className="flex-1 py-2 border rounded-lg hover:bg-slate-50">Cancel</button>
                        <button type="submit" disabled={selectedDays.length === 0} className="flex-1 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed">
                            Save for {selectedDays.length} Day{selectedDays.length !== 1 ? 's' : ''}
                        </button>
                    </div>
                </form>
            </div>
        </div>
      )}

      {/* --- EDIT CLINIC MODAL (Only for INDIVIDUAL Doctors) --- */}
      {isClinicModalOpen && profile?.doctorType === 'INDIVIDUAL' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in duration-200">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-slate-800">Update Clinic Information</h3>
                    <button onClick={() => setIsClinicModalOpen(false)}><X size={20} className="text-slate-400 hover:text-red-500"/></button>
                </div>
                
                <form onSubmit={handleUpdateClinic} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Clinic Name *</label>
                        <input 
                            type="text" 
                            className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={editingClinic.clinicName}
                            onChange={e => setEditingClinic({...editingClinic, clinicName: e.target.value})}
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Clinic Address *</label>
                        <input 
                            type="text" 
                            className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={editingClinic.clinicAddress}
                            onChange={e => setEditingClinic({...editingClinic, clinicAddress: e.target.value})}
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">City *</label>
                        <input 
                            type="text" 
                            className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={editingClinic.clinicCity}
                            onChange={e => setEditingClinic({...editingClinic, clinicCity: e.target.value})}
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Contact Number *</label>
                        <input 
                            type="tel" 
                            className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={editingClinic.clinicContact}
                            onChange={e => setEditingClinic({...editingClinic, clinicContact: e.target.value})}
                            required
                        />
                    </div>

                    {/* Location Picker */}
                    <div>
                        <LocationPicker
                          value={editingClinic.latitude ? { lat: editingClinic.latitude, lng: editingClinic.longitude } : null}
                          onChange={({ lat, lng }) => setEditingClinic({...editingClinic, latitude: lat, longitude: lng})}
                          label="Clinic Location (pin on map)"
                          height="200px"
                        />
                    </div>

                    <div className="flex gap-3 mt-6 pt-4 border-t">
                        <button type="button" onClick={() => setIsClinicModalOpen(false)} className="flex-1 py-2 border rounded-lg hover:bg-slate-50">Cancel</button>
                        <button type="submit" className="flex-1 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-lg">Update Clinic</button>
                    </div>
                </form>
            </div>
        </div>
      )}

      {/* --- PROFILE PICTURE UPLOAD MODAL --- */}
      {showProfilePictureUpload && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-blue-600 p-4 flex justify-between items-center text-white">
              <h3 className="font-bold text-lg">Update Profile Picture</h3>
              <button onClick={() => setShowProfilePictureUpload(false)}><X size={24} /></button>
            </div>
            <div className="p-6">
              <ProfilePictureUpload
                userType="doctor"
                currentPictureUrl={profile?.profilePictureUrl}
                onUploadSuccess={(url) => {
                  setProfile(prev => ({ ...prev, profilePictureUrl: url }));
                  setShowProfilePictureUpload(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* --- PROFILE PICTURE PREVIEW MODAL --- */}
      <ProfilePictureModal
        isOpen={showProfilePictureModal}
        pictureUrl={profile?.profilePictureUrl ? `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/api/uploads/profile-pictures/${profile.profilePictureUrl}` : ''}
        doctorName={`Dr. ${profile?.firstName} ${profile?.lastName}`}
        onClose={() => setShowProfilePictureModal(false)}
      />

      {/* --- DOCTOR PROFILE VIEW/EDIT MODAL --- */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
                {/* Modal Header */}
                <div className="flex justify-between items-center mb-5">
                    <h3 className="text-xl font-bold text-slate-800">
                        {profileModalMode === 'view' ? 'Doctor Profile' : 'Edit Profile'}
                    </h3>
                    <button onClick={handleCloseProfileModal}><X size={20} className="text-slate-400 hover:text-red-500"/></button>
                </div>

                {/* View Mode */}
                {profileModalMode === 'view' && profile && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-lg border border-blue-100 mb-4">
                            <div className="w-16 h-16 bg-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                                {profile.firstName ? profile.firstName[0] : 'D'}
                            </div>
                            <div>
                                <h4 className="text-lg font-bold text-slate-800">Dr. {profile.lastName} {profile.firstName}</h4>
                                <p className="text-sm text-slate-600">{profile.specialty || 'General Practice'}</p>
                                <span className={`inline-block mt-1 px-2 py-0.5 text-xs font-semibold rounded-full ${profile.available ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                                    {profile.available ? '🟢 Available' : '⚫ Unavailable'}
                                </span>
                            </div>
                        </div>

                        {/* Doctor Type Badge & Info */}
                        <div className={`p-3 rounded-lg border ${profile.doctorType === 'HOSPITAL' ? 'bg-purple-50 border-purple-200' : 'bg-green-50 border-green-200'}`}>
                            <div className="flex items-center gap-2">
                                <Building2 size={16} className={profile.doctorType === 'HOSPITAL' ? 'text-purple-600' : 'text-green-600'} />
                                <span className={`text-xs font-semibold ${profile.doctorType === 'HOSPITAL' ? 'text-purple-700' : 'text-green-700'}`}>
                                    {profile.doctorType === 'HOSPITAL' ? 'Hospital Doctor' : 'Individual Doctor'}
                                </span>
                            </div>
                            {profile.doctorType === 'HOSPITAL' && (
                                <p className="text-xs text-purple-600 mt-1">Hospital assignment & schedule managed by administrator</p>
                            )}
                        </div>

                        <div className="space-y-3 p-3 bg-slate-50 rounded-lg">
                            <div className="flex items-start justify-between">
                                <span className="text-sm text-slate-500 flex items-center gap-1"><Mail size={14}/> Email</span>
                                <span className="text-sm font-medium text-slate-800 text-right">{profile.email || 'N/A'}</span>
                            </div>
                            <div className="flex items-start justify-between border-t pt-3">
                                <span className="text-sm text-slate-500 flex items-center gap-1"><Phone size={14}/> Contact</span>
                                <span className="text-sm font-medium text-slate-800 text-right">{profile.contact || 'Not provided'}</span>
                            </div>
                            <div className="flex items-start justify-between border-t pt-3">
                                <span className="text-sm text-slate-500 flex items-center gap-1"><MapPin size={14}/> Location</span>
                                <span className="text-sm font-medium text-slate-800 text-right">{profile.location || 'Not provided'}</span>
                            </div>
                        </div>

                        {/* Extended Profile Information */}
                        {(profile.gender || profile.qualifications || profile.yearsOfExperience || profile.licenseNumber) && (
                            <div className="space-y-3 p-3 bg-blue-50 rounded-lg border border-blue-100">
                                <h4 className="text-sm font-semibold text-blue-900 mb-2">Professional Details</h4>
                                {profile.gender && (
                                    <div className="flex items-start justify-between text-xs">
                                        <span className="text-blue-600">Gender:</span>
                                        <span className="font-medium text-slate-800">{profile.gender}</span>
                                    </div>
                                )}
                                {profile.dateOfBirth && (
                                    <div className="flex items-start justify-between text-xs">
                                        <span className="text-blue-600">DOB:</span>
                                        <span className="font-medium text-slate-800">{profile.dateOfBirth}</span>
                                    </div>
                                )}
                                {profile.qualifications && (
                                    <div className="flex items-start justify-between text-xs">
                                        <span className="text-blue-600">Qualifications:</span>
                                        <span className="font-medium text-slate-800">{profile.qualifications}</span>
                                    </div>
                                )}
                                {profile.licenseNumber && (
                                    <div className="flex items-start justify-between text-xs">
                                        <span className="text-blue-600">License:</span>
                                        <span className="font-medium text-slate-800">{profile.licenseNumber}</span>
                                    </div>
                                )}
                                {profile.yearsOfExperience && (
                                    <div className="flex items-start justify-between text-xs">
                                        <span className="text-blue-600">Experience:</span>
                                        <span className="font-medium text-slate-800">{profile.yearsOfExperience} years</span>
                                    </div>
                                )}
                                {profile.specializations && (
                                    <div className="flex items-start justify-between text-xs">
                                        <span className="text-blue-600">Specializations:</span>
                                        <span className="font-medium text-slate-800">{profile.specializations}</span>
                                    </div>
                                )}
                                {profile.languagesSpoken && (
                                    <div className="flex items-start justify-between text-xs">
                                        <span className="text-blue-600">Languages:</span>
                                        <span className="font-medium text-slate-800">{profile.languagesSpoken}</span>
                                    </div>
                                )}
                                {profile.consultationFee && profile.doctorType === 'INDIVIDUAL' && (
                                    <div className="flex items-start justify-between text-xs">
                                        <span className="text-blue-600">Consultation Fee:</span>
                                        <span className="font-medium text-slate-800">₹{profile.consultationFee}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        <button 
                            onClick={handleEditProfileMode}
                            className="w-full py-2.5 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700 transition-colors flex items-center justify-center gap-2">
                            <Pencil size={16}/> Edit Profile
                        </button>
                    </div>
                )}

                {/* Edit Mode */}
                {profileModalMode === 'edit' && (
                    <form onSubmit={handleUpdateProfile} className="space-y-4">
                        {/* Hospital Doctor Info */}
                        {profile?.doctorType === 'HOSPITAL' && (
                            <div className="p-3 bg-purple-50 border border-purple-200 rounded-lg">
                                <p className="text-xs text-purple-700 flex items-start gap-2">
                                    <Building2 size={14} className="flex-shrink-0 mt-0.5"/>
                                    <span>You can edit your personal and professional details below. Hospital assignments are managed by your administrator.</span>
                                </p>
                            </div>
                        )}
                        
                        {/* Profile Picture Upload Section */}
                        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                            <h4 className="text-sm font-semibold text-blue-900 mb-3 flex items-center gap-2">
                                <Camera size={16} /> Profile Picture
                            </h4>
                            <div className="flex items-center gap-4">
                                <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white font-bold text-lg overflow-hidden flex-shrink-0">
                                    {profile?.profilePictureUrl ? (
                                        <img src={`${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/api/uploads/profile-pictures/${profile.profilePictureUrl}`} alt="Profile" className="w-full h-full object-cover" />
                                    ) : (
                                        profile?.firstName ? profile.firstName[0] : 'D'
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowProfilePictureUpload(true);
                                        setProfileModalMode('view');
                                    }}
                                    className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2">
                                    <Camera size={14} /> Upload/Change Picture
                                </button>
                            </div>
                            <p className="text-xs text-blue-600 mt-2">Upload a clear portrait photo for better visibility to patients.</p>
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">First Name</label>
                                <input 
                                    type="text" 
                                    value={editingProfile.firstName}
                                    onChange={(e) => setEditingProfile({...editingProfile, firstName: e.target.value})}
                                    className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Last Name</label>
                                <input 
                                    type="text" 
                                    value={editingProfile.lastName}
                                    onChange={(e) => setEditingProfile({...editingProfile, lastName: e.target.value})}
                                    className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Specialty</label>
                            <select 
                                value={editingProfile.specialty}
                                onChange={(e) => setEditingProfile({...editingProfile, specialty: e.target.value})}
                                className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm">
                                <option value="">Select Specialty</option>
                                {['Cardiology','Dermatology','General Practice','Neurology','Orthopedics','Pediatrics','Psychiatry','Radiology','Surgery','Oncology','Gynecology','ENT','Ophthalmology','Urology','Endocrinology'].map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Contact Number</label>
                                <input 
                                    type="text" 
                                    value={editingProfile.contact}
                                    onChange={(e) => setEditingProfile({...editingProfile, contact: e.target.value})}
                                    className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
                                <input 
                                    type="text" 
                                    value={editingProfile.location}
                                    onChange={(e) => setEditingProfile({...editingProfile, location: e.target.value})}
                                    className="w-full p-2.5 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                />
                            </div>
                        </div>

                        {/* Extended Professional Profile */}
                        <div className="bg-blue-50 p-3 rounded-lg border border-blue-200">
                            <h4 className="text-sm font-semibold text-blue-900 mb-3">Professional Details</h4>
                            
                            <div className="grid grid-cols-2 gap-3 mb-3">
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                                    <select 
                                        value={editingProfile.gender}
                                        onChange={(e) => setEditingProfile({...editingProfile, gender: e.target.value})}
                                        className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm">
                                        <option value="">Select Gender</option>
                                        <option value="MALE">Male</option>
                                        <option value="FEMALE">Female</option>
                                        <option value="OTHER">Other</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">Date of Birth</label>
                                    <input 
                                        type="date" 
                                        value={editingProfile.dateOfBirth}
                                        onChange={(e) => setEditingProfile({...editingProfile, dateOfBirth: e.target.value})}
                                        className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 mb-3">
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">Qualifications (e.g., MBBS, MD)</label>
                                    <input 
                                        type="text" 
                                        placeholder="MBBS, MD, DM"
                                        value={editingProfile.qualifications}
                                        onChange={(e) => setEditingProfile({...editingProfile, qualifications: e.target.value})}
                                        className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">License Number</label>
                                    <input 
                                        type="text" 
                                        placeholder="Medical registration number"
                                        value={editingProfile.licenseNumber}
                                        onChange={(e) => setEditingProfile({...editingProfile, licenseNumber: e.target.value})}
                                        className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 mb-3">
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">Years of Experience</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        value={editingProfile.yearsOfExperience}
                                        onChange={(e) => setEditingProfile({...editingProfile, yearsOfExperience: e.target.value})}
                                        className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">Languages Spoken</label>
                                    <input 
                                        type="text" 
                                        placeholder="English, Hindi, Marathi"
                                        value={editingProfile.languagesSpoken}
                                        onChange={(e) => setEditingProfile({...editingProfile, languagesSpoken: e.target.value})}
                                        className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">Specializations (Sub-specialties)</label>
                                <textarea 
                                    placeholder="e.g., Cardiac Surgery, Preventive Care"
                                    value={editingProfile.specializations}
                                    onChange={(e) => setEditingProfile({...editingProfile, specializations: e.target.value})}
                                    className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm resize-none"
                                    rows="2"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-medium text-slate-700 mb-1">Professional Bio</label>
                                <textarea 
                                    placeholder="Brief professional bio or description"
                                    value={editingProfile.bio}
                                    onChange={(e) => setEditingProfile({...editingProfile, bio: e.target.value})}
                                    className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm resize-none"
                                    rows="2"
                                />
                            </div>

                            {/* Individual Doctor Only: Consultation Fee */}
                            {profile?.doctorType === 'INDIVIDUAL' && (
                                <div className="mt-3 pt-3 border-t border-blue-200">
                                    <label className="block text-xs font-medium text-slate-700 mb-1">Consultation Fee (₹)</label>
                                    <input 
                                        type="number" 
                                        min="0"
                                        step="100"
                                        placeholder="500"
                                        value={editingProfile.consultationFee}
                                        onChange={(e) => setEditingProfile({...editingProfile, consultationFee: e.target.value})}
                                        className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                    />
                                </div>
                            )}

                            {/* Emergency Contact */}
                            <div className="mt-3 pt-3 border-t border-blue-200 grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Contact Name</label>
                                    <input 
                                        type="text" 
                                        placeholder="Name"
                                        value={editingProfile.emergencyContactName}
                                        onChange={(e) => setEditingProfile({...editingProfile, emergencyContactName: e.target.value})}
                                        className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Contact Phone</label>
                                    <input 
                                        type="tel" 
                                        placeholder="Phone number"
                                        value={editingProfile.emergencyContactPhone}
                                        onChange={(e) => setEditingProfile({...editingProfile, emergencyContactPhone: e.target.value})}
                                        className="w-full p-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg border">
                            <input 
                                type="checkbox" 
                                id="availableToggle"
                                checked={editingProfile.available}
                                onChange={(e) => setEditingProfile({...editingProfile, available: e.target.checked})}
                                className="w-4 h-4 text-blue-600 rounded cursor-pointer"
                            />
                            <label htmlFor="availableToggle" className="text-sm font-medium text-slate-700 cursor-pointer flex-1">
                                Currently Available
                            </label>
                            <span className={`text-xs font-semibold ${editingProfile.available ? 'text-green-600' : 'text-slate-400'}`}>
                                {editingProfile.available ? '🟢' : '⚫'}
                            </span>
                        </div>

                        <div className="flex gap-3 pt-4 border-t">
                            <button 
                                type="button"
                                onClick={() => setProfileModalMode('view')}
                                className="flex-1 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors">
                                Cancel
                            </button>
                            <button 
                                type="submit"
                                disabled={profileModalLoading}
                                className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors">
                                {profileModalLoading ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
      )}

      {/* --- COMPLETE APPOINTMENT MODAL (with summary + follow-up) --- */}
      {completingAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-4 flex justify-between items-center text-white">
              <div>
                <h3 className="font-bold text-lg">Complete Appointment</h3>
                <p className="text-blue-200 text-xs">{completingAppt.patientName} — {completingAppt.appointmentDate}</p>
              </div>
              <button onClick={() => setCompletingAppt(null)}><X size={24} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Consultation Summary <span className="text-slate-400">(optional)</span></label>
                <textarea
                  rows={3}
                  placeholder="Brief notes about the consultation, diagnosis, prescribed medicines..."
                  value={completeSummary}
                  onChange={(e) => setCompleteSummary(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Follow-up Date <span className="text-slate-400">(optional)</span></label>
                <input
                  type="date"
                  min={new Date(Date.now() + 86400000).toISOString().split('T')[0]}
                  value={completeFollowUp}
                  onChange={(e) => setCompleteFollowUp(e.target.value)}
                  className="w-full p-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-slate-400 mt-1">Patient will receive a reminder email the day before.</p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setCompletingAppt(null)}
                  className="flex-1 py-2.5 border border-slate-200 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleCompleteAppointment(completingAppt.id)}
                  disabled={completeLoading}
                  className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {completeLoading ? 'Saving...' : <><CheckCircle size={16}/> Mark Completed</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
    );
}