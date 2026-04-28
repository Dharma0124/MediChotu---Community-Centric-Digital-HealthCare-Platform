import toast from 'react-hot-toast';
import React, { useState, useEffect, useMemo } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import SPECIALTIES from '../constants/specialties';
import LocationPicker from '../components/LocationPicker';
import { EmptyAppointments, EmptyDoctors, EmptyPatients } from '../components/EmptyState';
import { InlineSpinner } from '../components/LoadingSpinner';
import { 
  LayoutDashboard, UserPlus, Users, Calendar, 
  LogOut, Search, MapPin, Phone, Stethoscope, 
  ArrowLeft, Clock, Mail, ChevronRight, X, 
  Eye, EyeOff, HeartPulse, Pencil, Star, MessageSquare,
  Power, CalendarOff, Trash2, AlertCircle, Plus, CheckCircle, ClipboardList,
  Building2, Upload, Save, ShieldCheck, Bell, Menu, User
} from 'lucide-react';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  BarChart, Bar,
} from 'recharts';

export default function ReceptionistDashboard() {
  const navigate = useNavigate();
  
  // --- STATE MANAGEMENT ---
  const [activeTab, setActiveTab] = useState('doctors');
  const [adminProfile, setAdminProfile] = useState(null); 
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); // Mobile sidebar toggle 
  
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  const [selectedDoctorId, setSelectedDoctorId] = useState(null);
  const [doctorDetails, setDoctorDetails] = useState({ profile: null, schedule: [], bookings: [], reviews: [] });

  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState({
    startTime: '09:00', endTime: '17:00', 
    slotDurationMinutes: 15, isHoliday: false,
    breakStartTime: '', breakEndTime: '', maxOnlineSlots: 10
  });
  const [selectedDays, setSelectedDays] = useState(['MONDAY']);

  // Doctor check-in & leave state
  const [doctorCheckIn, setDoctorCheckIn] = useState({ checkedIn: false });
  const [checkInLoading, setCheckInLoading] = useState(false);

  // Notification state
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [doctorLeaves, setDoctorLeaves] = useState([]);
  const [leaveDate, setLeaveDate] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveLoading, setLeaveLoading] = useState(false);

  // Form State with Password
  const [newDoc, setNewDoc] = useState({
    firstName: '', lastName: '', email: '', 
    specialty: '', contact: '', password: '' 
  });
  
  // Toggle for Add Doctor Password
  const [showDocPassword, setShowDocPassword] = useState(false);

  // Edit Doctor Modal State
  const [isEditDoctorOpen, setIsEditDoctorOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState({
    firstName: '', lastName: '', specialty: '',
    contact: '', location: '', available: true
  });

  // Walk-in booking state
  const [walkInDoctorId, setWalkInDoctorId] = useState('');
  const [walkInForm, setWalkInForm] = useState({
    patientPhone: '', patientEmail: '', appointmentDate: '', appointmentTime: '',
    symptoms: '', visitPriority: 'NORMAL'
  });
  const [walkInLoading, setWalkInLoading] = useState(false);
  const [patientLookup, setPatientLookup] = useState(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [quickRegForm, setQuickRegForm] = useState({ firstName: '', lastName: '', phone: '', email: '', age: '', gender: '' });
  const [quickRegLoading, setQuickRegLoading] = useState(false);
  const [showQuickReg, setShowQuickReg] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Hospital Settings state
  const [hospitalData, setHospitalData] = useState(null);
  const [hospitalForm, setHospitalForm] = useState({
    address: '', city: '', state: '', contactNumber: '',
    hospitalType: '', totalBeds: '', emergencyServices: false,
    latitude: null, longitude: null, registrationDocument: ''
  });
  const [hospitalSaving, setHospitalSaving] = useState(false);
  const [docUploading, setDocUploading] = useState(false);

  // --- INITIAL LOAD ---
  useEffect(() => {
    fetchProfile(); 
    fetchMyDoctors();
    fetchHospitalDetails();
  }, []);

  // --- API CALLS ---
  const fetchProfile = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await api.get('/api/hospital/profile', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setAdminProfile(res.data);
      
      // Fetch notifications for hospital admin
      if (res.data?.id) {
        const notifRes = await api.get(`/api/notifications/user/${res.data.id}`, {
          headers: { Authorization: `Bearer ${token}` }
        }).catch(() => ({ data: [] }));
        setNotifications(notifRes.data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)));
      }
    } catch (err) {
      console.error("Failed to load profile", err);
    }
  };

  const fetchHospitalDetails = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await api.get('/api/hospital/details', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const h = res.data;
      setHospitalData(h);
      setHospitalForm({
        address: h.address || '', city: h.city || '', state: h.state || '',
        contactNumber: h.contactNumber || '', hospitalType: h.hospitalType || '',
        totalBeds: h.totalBeds || '', emergencyServices: h.emergencyServices || false,
        latitude: h.latitude || null, longitude: h.longitude || null,
        registrationDocument: h.registrationDocument || ''
      });
    } catch (err) {
      console.error('Failed to load hospital details', err);
    }
  };

  const handleHospitalSave = async (e) => {
    e.preventDefault();
    setHospitalSaving(true);
    try {
      const token = localStorage.getItem('token');
      await api.put('/api/hospital/location', hospitalForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Hospital settings saved!');
      fetchHospitalDetails();
      fetchProfile();
    } catch (err) {
      console.error(err);
      toast.error('Failed to save hospital settings');
    } finally {
      setHospitalSaving(false);
    }
  };

  const handleDocUpload = async (file) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('File must be under 5 MB'); return; }
    setDocUploading(true);
    try {
      const token = localStorage.getItem('token');
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/api/files/upload', fd, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'multipart/form-data' }
      });
      setHospitalForm(prev => ({ ...prev, registrationDocument: res.data.url }));
      toast.success('Document uploaded!');
    } catch (err) {
      toast.error('Upload failed');
    } finally {
      setDocUploading(false);
    }
  };

  const fetchMyDoctors = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await api.get('/api/hospital/doctors/my-department', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDoctors(response.data);
    } catch (err) {
      console.error("Failed to fetch doctors", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDoctorClick = async (doctorId) => {
    setSelectedDoctorId(doctorId);
    try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };
        
        const [profileRes, scheduleRes, bookingsRes, reviewsRes] = await Promise.all([
            api.get(`/api/hospital/doctors/${doctorId}`, { headers }),
            api.get(`/api/hospital/doctors/${doctorId}/schedule`, { headers }),
            api.get(`/api/hospital/doctors/${doctorId}/appointments`, { headers }),
            api.get(`/api/reviews/doctor/${doctorId}`, { headers }).catch(() => ({ data: [] }))
        ]);

        setDoctorDetails({
            profile: profileRes.data,
            schedule: scheduleRes.data,
            bookings: bookingsRes.data,
            reviews: reviewsRes.data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        });

        // Fetch check-in status & leaves
        setDoctorCheckIn({ checkedIn: profileRes.data.checkedIn || false, checkedInAt: profileRes.data.checkedInAt });
        const leavesRes = await api.get(`/api/hospital/doctors/${doctorId}/leave`, { headers }).catch(() => ({ data: [] }));
        setDoctorLeaves(leavesRes.data);
    } catch (err) {
        console.error("Failed to load doctor details", err);
        toast.success("Error loading details. Ensure you manage this doctor.");
        setSelectedDoctorId(null);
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
            const payload = { ...editingSchedule, dayOfWeek: day, doctorId: selectedDoctorId };
            await api.post('/api/hospital/schedule/update', payload, {
                headers: { Authorization: `Bearer ${token}` }
            });
        }
        toast.success(`Schedule updated for ${selectedDays.length} day(s)`);
        setIsScheduleModalOpen(false);
        handleDoctorClick(selectedDoctorId); 
    } catch (err) {
        console.error(err);
        toast.error("Failed to update schedule");
    }
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await api.post('/api/hospital/doctors/add', newDoc, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      toast.success("Doctor added successfully!");
      setNewDoc({ firstName: '', lastName: '', email: '', specialty: '', contact: '', password: '' });
      setActiveTab('doctors'); 
      fetchMyDoctors(); 
    } catch (err) {
      toast.error(err.response?.data || "Failed to add doctor");
    }
  };

  const openEditDoctor = () => {
    const p = doctorDetails.profile;
    setEditingDoctor({
      firstName: p.firstName || '', lastName: p.lastName || '',
      specialty: p.specialty || '', contact: p.contact || '',
      location: p.location || '', available: p.available ?? true
    });
    setIsEditDoctorOpen(true);
  };

  const handleUpdateDoctor = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await api.put(`/api/hospital/doctors/${selectedDoctorId}/update`, editingDoctor, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("Doctor details updated!");
      setIsEditDoctorOpen(false);
      handleDoctorClick(selectedDoctorId);
      fetchMyDoctors();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data || "Failed to update doctor details");
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  // --- Walk-in: Patient Lookup (phone-first) ---
  const handlePatientLookup = async () => {
    const { patientPhone, patientEmail } = walkInForm;
    if (!patientPhone && !patientEmail) return;
    setLookupLoading(true);
    try {
      const token = localStorage.getItem('token');
      const params = patientPhone ? `phone=${encodeURIComponent(patientPhone)}` : `email=${encodeURIComponent(patientEmail)}`;
      const res = await api.get(`/api/hospital/patients/lookup?${params}`, {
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

  // --- Walk-in: Quick Register ---
  const handleQuickRegister = async (e) => {
    e.preventDefault();
    if (!quickRegForm.firstName || !quickRegForm.phone) {
      toast.error('First name and phone required.');
      return;
    }
    setQuickRegLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await api.post('/api/hospital/patients/quick-register', quickRegForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`Patient registered: ${res.data.firstName} ${res.data.lastName}`);
      setPatientLookup({ name: `${res.data.firstName} ${res.data.lastName}`, email: res.data.email, id: res.data.id, contactNumber: res.data.contactNumber });
      setWalkInForm(prev => ({ ...prev, patientPhone: quickRegForm.phone, patientEmail: quickRegForm.email || '' }));
      setShowQuickReg(false);
      setQuickRegForm({ firstName: '', lastName: '', phone: '', email: '', age: '', gender: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data || 'Registration failed.');
    } finally {
      setQuickRegLoading(false);
    }
  };

  // --- Walk-in: Book ---
  const handleWalkInBooking = async (e) => {
    e.preventDefault();
    if (!walkInDoctorId || !walkInForm.appointmentDate || !walkInForm.appointmentTime || !patientLookup) {
      toast.error('Select doctor, patient, date, and time.');
      return;
    }
    setWalkInLoading(true);
    try {
      const token = localStorage.getItem('token');
      await api.post(`/api/hospital/doctors/${walkInDoctorId}/walk-in`, walkInForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Walk-in appointment booked!');
      setWalkInForm({ patientPhone: '', patientEmail: '', appointmentDate: '', appointmentTime: '', symptoms: '', visitPriority: 'NORMAL' });
      setPatientLookup(null);
      setWalkInDoctorId('');
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data || 'Booking failed.');
    } finally {
      setWalkInLoading(false);
    }
  };

  // --- Check-in / Check-out doctor ---
  const handleCheckInDoctor = async () => {
    setCheckInLoading(true);
    try {
      const token = localStorage.getItem('token');
      await api.post(`/api/hospital/doctors/${selectedDoctorId}/check-in`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDoctorCheckIn({ checkedIn: true, checkedInAt: new Date().toISOString() });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to check in doctor.');
    } finally { setCheckInLoading(false); }
  };

  const handleCheckOutDoctor = async () => {
    setCheckInLoading(true);
    try {
      const token = localStorage.getItem('token');
      await api.post(`/api/hospital/doctors/${selectedDoctorId}/check-out`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDoctorCheckIn({ checkedIn: false, checkedInAt: null });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to check out doctor.');
    } finally { setCheckInLoading(false); }
  };

  // --- Doctor leave management ---
  const handleAddDoctorLeave = async (e) => {
    e.preventDefault();
    if (!leaveDate) return;
    setLeaveLoading(true);
    try {
      const token = localStorage.getItem('token');
      await api.post(`/api/hospital/doctors/${selectedDoctorId}/leave`, { leaveDate, reason: leaveReason }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setLeaveDate(''); setLeaveReason('');
      const res = await api.get(`/api/hospital/doctors/${selectedDoctorId}/leave`, { headers: { Authorization: `Bearer ${token}` } });
      setDoctorLeaves(res.data);
      toast.success('Leave added. Affected appointments cancelled and patients notified.');
    } catch (err) {
      toast.error(err.response?.data?.message || err.response?.data || 'Failed to add leave.');
    } finally { setLeaveLoading(false); }
  };

  const handleDeleteDoctorLeave = async (date) => {
    if (!window.confirm(`Remove leave for ${date}?`)) return;
    try {
      const token = localStorage.getItem('token');
      await api.delete(`/api/hospital/doctors/${selectedDoctorId}/leave/${date}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDoctorLeaves(prev => prev.filter(l => l.leaveDate !== date));
    } catch (err) {
      toast.error(err.response?.data || 'Failed to remove leave.');
    }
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

  const filteredDoctors = doctors.filter(doc => 
    `${doc.firstName} ${doc.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    doc.specialty.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // --- CHART DATA ---
  const REC_CHART_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7', '#ec4899', '#14b8a6'];
  const specialtyDistribution = useMemo(() => {
    const counts = {};
    doctors.forEach(d => { counts[d.specialty] = (counts[d.specialty] || 0) + 1; });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value]) => ({ name, value }));
  }, [doctors]);

  const bookingTrend = useMemo(() => {
    if (!doctorDetails?.bookings?.length) return [];
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(d.getDate() - (6 - i));
      const dateStr = d.toISOString().split('T')[0];
      return {
        date: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        count: doctorDetails.bookings.filter(a => a.appointmentDate === dateStr).length,
      };
    });
  }, [doctorDetails?.bookings]);

  const bookingStatusBreakdown = useMemo(() => {
    if (!doctorDetails?.bookings?.length) return [];
    const counts = {};
    doctorDetails.bookings.forEach(a => { counts[a.status] = (counts[a.status] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [doctorDetails?.bookings]);

  const STATUS_COLORS_REC = {
    COMPLETED: '#10b981', CONFIRMED: '#6366f1', PENDING: '#f59e0b',
    CANCELLED: '#ef4444', RESCHEDULED: '#06b6d4', NO_SHOW: '#64748b',
  };

  // --- RENDER HELPERS ---

  const Sidebar = () => (
    <div className={`w-64 bg-slate-900 text-white min-h-screen fixed left-0 top-0 p-4 flex flex-col transform transition-transform duration-300 ease-in-out md:translate-x-0 z-40 md:z-20 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
      {/* Close button on mobile */}
      <button onClick={() => setIsSidebarOpen(false)} className="md:hidden absolute top-4 right-4 p-2 hover:bg-slate-800 rounded-lg">
        <X size={20} />
      </button>
      
      {/* BRANDING HEADER */}
      <div className="mb-8 px-2 mt-10 md:mt-0">
        <div className="flex items-center gap-2 text-orange-500 mb-1">
            <HeartPulse size={18} />
            <span className="font-bold text-sm tracking-wider uppercase">MediChotu</span>
        </div>
        
        <div className="flex items-center gap-3 bg-slate-800/50 p-2 rounded-lg border border-slate-700">
            <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center font-bold text-white">
                {adminProfile?.hospitalName ? adminProfile.hospitalName[0] : 'H'}
            </div>
            <div className="min-w-0">
                <h1 className="text-sm font-bold truncate leading-tight">
                    {adminProfile?.hospitalName || 'Loading...'}
                </h1>
                <p className="text-[10px] text-slate-400">ADMIN PORTAL</p>
            </div>
        </div>
      </div>

      <nav className="space-y-1 flex-1">
        <button 
          onClick={() => { setActiveTab('doctors'); setSelectedDoctorId(null); setIsSidebarOpen(false); }}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'doctors' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
        >
          <Users size={18} /> My Doctors
        </button>
        
        <button 
          onClick={() => { setActiveTab('add-doctor'); setSelectedDoctorId(null); setIsSidebarOpen(false); }}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'add-doctor' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
        >
          <UserPlus size={18} /> Register Doctor
        </button>
        
        <button 
          onClick={() => { setActiveTab('walk-in'); setSelectedDoctorId(null); setIsSidebarOpen(false); }}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'walk-in' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
        >
          <ClipboardList size={18} /> Walk-In Booking
        </button>

        <div className="mt-4 pt-4 border-t border-slate-700">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-2 px-4">Hospital</p>
          <button 
            onClick={() => { setActiveTab('settings'); setSelectedDoctorId(null); setIsSidebarOpen(false); }}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${activeTab === 'settings' ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/50' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
          >
            <Building2 size={18} /> Hospital Settings
          </button>
        </div>
      </nav>

      <div className="mt-auto pt-6 border-t border-slate-700 space-y-2">
        <div className="flex items-center gap-3 px-2 mb-4">
            <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-slate-300">
                <LayoutDashboard size={18} />
            </div>
            <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{adminProfile?.email || 'Admin'}</p>
                <p className="text-xs text-slate-500 truncate">{adminProfile?.designation || 'Receptionist'}</p>
            </div>
        </div>
        <button onClick={handleLogout} className="flex items-center gap-3 px-4 py-2 text-red-400 hover:bg-red-900/20 rounded-lg w-full transition-colors text-sm">
            <LogOut size={16} /> Sign Out
        </button>
      </div>
    </div>
  );

  const DoctorDetailView = () => {
    if (!doctorDetails.profile) return <div className="p-8 flex items-center justify-center"><InlineSpinner message="Loading Doctor Details..." /></div>;
    const { profile, schedule, bookings, reviews } = doctorDetails;

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center gap-4 mb-6">
                <button onClick={() => setSelectedDoctorId(null)} className="p-2 hover:bg-white rounded-full transition-colors">
                    <ArrowLeft size={24} className="text-slate-500"/>
                </button>
                <h2 className="text-2xl font-bold text-slate-800">Managing Dr. {profile.lastName}</h2>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 flex gap-6 items-start">
                <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 text-2xl font-bold">
                    {profile.firstName[0]}
                </div>
                <div className="flex-1">
                    <div className="flex justify-between items-start">
                        <div>
                            <h3 className="text-xl font-bold text-slate-900">Dr. {profile.firstName} {profile.lastName}</h3>
                            <p className="text-blue-600 font-medium">{profile.specialty}</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <button 
                                onClick={openEditDoctor}
                                className="flex items-center gap-1 text-xs text-blue-600 font-bold hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors border border-blue-200"
                            >
                                <Pencil size={12} /> Edit Details
                            </button>
                            <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide ${profile.available ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                                {profile.available ? 'Active' : 'Away'}
                            </span>
                        </div>
                    </div>
                    <div className="mt-3 flex gap-6 text-sm text-slate-500">
                        <span className="flex items-center gap-1"><Mail size={14}/> {profile.email}</span>
                        <span className="flex items-center gap-1"><Phone size={14}/> {profile.contact}</span>
                        <span className="flex items-center gap-1"><MapPin size={14}/> {profile.location || 'Main Block'}</span>
                    </div>
                </div>
            </div>

            {/* CHECK-IN TOGGLE */}
            <div className={`p-5 rounded-xl shadow-sm border flex items-center justify-between ${doctorCheckIn.checkedIn ? 'bg-green-50 border-green-200' : 'bg-white border-slate-200'}`}>
                <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${doctorCheckIn.checkedIn ? 'bg-green-500' : 'bg-slate-200'}`}>
                        <Power size={24} className={doctorCheckIn.checkedIn ? 'text-white' : 'text-slate-400'} />
                    </div>
                    <div>
                        <h3 className="font-bold text-slate-800">{doctorCheckIn.checkedIn ? 'Doctor is IN CLINIC' : 'Doctor is Offline'}</h3>
                        <p className="text-xs text-slate-500">
                            {doctorCheckIn.checkedIn
                                ? `Checked in ${doctorCheckIn.checkedInAt ? 'at ' + new Date(doctorCheckIn.checkedInAt).toLocaleTimeString('en-IN', {hour: '2-digit', minute:'2-digit'}) : ''}. Visible to patients as live.`
                                : 'Check in the doctor so patients can see them as available in real-time.'}
                        </p>
                    </div>
                </div>
                <button
                    onClick={doctorCheckIn.checkedIn ? handleCheckOutDoctor : handleCheckInDoctor}
                    disabled={checkInLoading}
                    className={`px-6 py-2.5 rounded-lg font-bold text-sm transition-colors disabled:opacity-50 ${
                        doctorCheckIn.checkedIn
                            ? 'bg-red-100 text-red-700 hover:bg-red-200 border border-red-200'
                            : 'bg-green-600 text-white hover:bg-green-700 shadow-lg'
                    }`}>
                    {checkInLoading ? '...' : doctorCheckIn.checkedIn ? 'Check Out' : 'Check In'}
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-1 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    <div className="flex justify-between items-center mb-4">
                        <h4 className="font-bold text-slate-800 flex items-center gap-2"><Clock size={18}/> Work Schedule</h4>
                        <button onClick={() => setIsScheduleModalOpen(true)} className="text-xs text-blue-600 font-bold hover:underline">Edit Hours</button>
                    </div>
                    {schedule.length === 0 ? (
                        <div className="text-center py-8 text-slate-400 bg-slate-50 rounded-lg border border-dashed">
                            <p className="text-sm">No schedule set.</p>
                            <button onClick={() => setIsScheduleModalOpen(true)} className="text-xs text-blue-600 mt-1 font-bold">Set Default Hours</button>
                        </div>
                    ) : (
                        <ul className="space-y-3">
                            {schedule.map(slot => (
                                <li key={slot.id} className="flex justify-between text-sm items-center">
                                    <span className="font-medium text-slate-700 w-24">{slot.dayOfWeek}</span>
                                    {(slot.isHoliday || slot.holiday) ? (
                                        <span className="px-2 py-1 bg-red-100 text-red-700 text-[10px] font-bold uppercase rounded">Closed</span>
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

                <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                    {/* Booking Charts */}
                    {bookings.length > 0 && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div>
                          <h4 className="text-sm font-bold text-slate-700 mb-2">Booking Trend — 7 Days</h4>
                          <ResponsiveContainer width="100%" height={160}>
                            <AreaChart data={bookingTrend}>
                              <defs>
                                <linearGradient id="recAreaGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                              <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 10 }} />
                              <YAxis allowDecimals={false} tick={{ fill: '#64748b', fontSize: 10 }} />
                              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                              <Area type="monotone" dataKey="count" stroke="#6366f1" fill="url(#recAreaGrad)" strokeWidth={2} name="Bookings" />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                        <div>
                          <h4 className="text-sm font-bold text-slate-700 mb-2">Status Breakdown</h4>
                          <ResponsiveContainer width="100%" height={160}>
                            <PieChart>
                              <Pie data={bookingStatusBreakdown} cx="50%" cy="50%" innerRadius={35} outerRadius={60} dataKey="value" paddingAngle={3}>
                                {bookingStatusBreakdown.map((d, i) => <Cell key={i} fill={STATUS_COLORS_REC[d.name] || REC_CHART_COLORS[i % REC_CHART_COLORS.length]} />)}
                              </Pie>
                              <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                            </PieChart>
                          </ResponsiveContainer>
                          <div className="flex flex-wrap gap-2 justify-center">
                            {bookingStatusBreakdown.map((d, i) => (
                              <span key={i} className="flex items-center gap-1 text-[10px] text-slate-500">
                                <span className="w-2 h-2 rounded-full inline-block" style={{ background: STATUS_COLORS_REC[d.name] || REC_CHART_COLORS[i] }} />
                                {d.name} ({d.value})
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><Calendar size={18}/> Recent Bookings</h4>
                    {bookings.length === 0 ? (
                        <p className="text-slate-500 text-sm">No recent bookings found for this doctor.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="text-xs text-slate-500 uppercase bg-slate-50">
                                    <tr>
                                        <th className="p-3">Date</th>
                                        <th className="p-3">Time</th>
                                        <th className="p-3">Patient</th>
                                        <th className="p-3">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {bookings.slice(0, 5).map(b => (
                                        <tr key={b.id}>
                                            <td className="p-3 font-medium">{b.appointmentDate}</td>
                                            <td className="p-3">{b.appointmentTime}</td>
                                            <td className="p-3">{b.patientName}</td>
                                            <td className="p-3">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                    b.status === 'CONFIRMED' ? 'bg-green-100 text-green-700' 
                                                    : b.status === 'COMPLETED' ? 'bg-blue-100 text-blue-700' 
                                                    : b.status === 'CANCELLED' ? 'bg-red-100 text-red-700' 
                                                    : 'bg-yellow-100 text-yellow-700'
                                                }`}>
                                                    {b.status || 'PENDING'}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>

            {/* LEAVE MANAGEMENT */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <h4 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><CalendarOff size={18} /> Leave Management</h4>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Add Leave */}
                    <form onSubmit={handleAddDoctorLeave} className="space-y-3 bg-slate-50 p-4 rounded-lg border border-slate-100">
                        <p className="text-sm font-medium text-slate-700">Add Leave for Dr. {profile.lastName}</p>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs text-slate-500 mb-1">Date *</label>
                                <input type="date" required min={new Date().toISOString().split('T')[0]}
                                    value={leaveDate} onChange={(e) => setLeaveDate(e.target.value)}
                                    className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>
                            <div>
                                <label className="block text-xs text-slate-500 mb-1">Reason</label>
                                <input type="text" placeholder="Optional reason"
                                    value={leaveReason} onChange={(e) => setLeaveReason(e.target.value)}
                                    className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                                />
                            </div>
                        </div>
                        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded p-2">
                            <AlertCircle size={14} className="text-amber-600 mt-0.5 flex-shrink-0" />
                            <p className="text-[10px] text-amber-700">Adding leave cancels all appointments for that date and notifies patients.</p>
                        </div>
                        <button type="submit" disabled={leaveLoading || !leaveDate}
                            className="w-full py-2 bg-orange-600 text-white rounded-lg font-bold text-xs hover:bg-orange-700 disabled:opacity-50">
                            {leaveLoading ? 'Adding...' : 'Add Leave'}
                        </button>
                    </form>
                    {/* Upcoming Leaves */}
                    <div>
                        {doctorLeaves.length === 0 ? (
                            <div className="text-center py-8 text-slate-400">
                                <CalendarOff size={32} className="mx-auto mb-2 opacity-20" />
                                <p className="text-sm">No upcoming leaves.</p>
                            </div>
                        ) : (
                            <div className="space-y-2 max-h-64 overflow-y-auto">
                                {doctorLeaves.sort((a, b) => a.leaveDate.localeCompare(b.leaveDate)).map(leave => {
                                    const d = new Date(leave.leaveDate + 'T00:00:00');
                                    return (
                                        <div key={leave.id || leave.leaveDate} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg border border-orange-200">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-orange-500 text-white flex flex-col items-center justify-center">
                                                    <span className="text-[8px] font-bold uppercase">{d.toLocaleDateString('en-US', { month: 'short' })}</span>
                                                    <span className="text-sm font-bold leading-none">{d.getDate()}</span>
                                                </div>
                                                <div>
                                                    <p className="text-sm font-medium text-slate-800">{d.toLocaleDateString('en-US', { weekday: 'short', month: 'long', day: 'numeric' })}</p>
                                                    <p className="text-[10px] text-slate-500">{leave.reason || 'No reason'}</p>
                                                </div>
                                            </div>
                                            <button onClick={() => handleDeleteDoctorLeave(leave.leaveDate)}
                                                className="p-1.5 text-red-400 hover:bg-red-50 rounded transition-colors" title="Remove">
                                                <Trash2 size={16} />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* PATIENT REVIEWS */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <div className="flex justify-between items-center mb-4">
                    <h4 className="font-bold text-slate-800 flex items-center gap-2"><Star size={18} className="text-yellow-500"/> Patient Reviews</h4>
                    {reviews.length > 0 && (
                        <div className="flex items-center gap-2">
                            <div className="flex items-center gap-0.5">
                                {[1,2,3,4,5].map(s => (
                                    <Star key={s} size={12} className={`${(reviews.reduce((a,r) => a+r.rating, 0) / reviews.length) >= s ? 'text-yellow-400 fill-yellow-400' : 'text-slate-200'}`} />
                                ))}
                            </div>
                            <span className="text-sm font-bold text-slate-700">{(reviews.reduce((a,r) => a+r.rating, 0) / reviews.length).toFixed(1)}</span>
                            <span className="text-xs text-slate-400">({reviews.length})</span>
                        </div>
                    )}
                </div>
                {reviews.length === 0 ? (
                    <div className="text-center py-6 text-slate-400 bg-slate-50 rounded-lg border border-dashed">
                        <MessageSquare size={28} className="mx-auto mb-2 opacity-20" />
                        <p className="text-sm">No patient reviews yet.</p>
                    </div>
                ) : (
                    <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                        {reviews.slice(0, 8).map(review => (
                            <div key={review.id} className="bg-slate-50 rounded-lg p-3 border border-slate-100">
                                <div className="flex items-center justify-between mb-1.5">
                                    <div className="flex items-center gap-0.5">
                                        {[1,2,3,4,5].map(s => (
                                            <Star key={s} size={12} className={`${review.rating >= s ? 'text-yellow-400 fill-yellow-400' : 'text-slate-200'}`} />
                                        ))}
                                    </div>
                                    <span className="text-[10px] text-slate-400">{review.timestamp ? new Date(review.timestamp).toLocaleDateString() : ''}</span>
                                </div>
                                {review.comment ? <p className="text-sm text-slate-600">{review.comment}</p> : <p className="text-xs text-slate-400 italic">No written comment</p>}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar Overlay (mobile) */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      <Sidebar />
      {/* Header with Notification Bell */}
      <div className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-sm md:ml-64">
        <div className="px-3 sm:px-4 md:px-8 py-3 sm:py-4 flex items-center justify-between gap-2">
          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="md:hidden p-2 hover:bg-slate-100 rounded-lg transition-colors -ml-2 flex-shrink-0"
            title="Toggle sidebar"
          >
            <Menu size={22} className="text-slate-600" />
          </button>
          <h1 className="text-lg sm:text-xl font-bold text-gray-900 flex-1 truncate">MediChotu Hospital</h1>
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Notification Bell */}
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 rounded-full hover:bg-slate-100 transition-colors flex-shrink-0"
              >
                <Bell size={20} className="text-slate-600" />
                {notifications.filter(n => !n.isRead).length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[8px] font-bold w-4 h-4 flex items-center justify-center rounded-full">
                    {notifications.filter(n => !n.isRead).length}
                  </span>
                )}
              </button>
              {showNotifications && (
                <div className="absolute right-0 top-12 w-72 sm:w-80 bg-white rounded-xl shadow-2xl border border-slate-200 z-50 max-h-96 overflow-y-auto">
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
                className="md:hidden p-2 rounded-full hover:bg-slate-100 transition-colors flex-shrink-0"
              >
                <User size={20} className="text-slate-600" />
              </button>
              {showProfileMenu && (
                <div className="absolute right-0 top-12 w-48 bg-white rounded-xl shadow-2xl border border-slate-200 z-50">
                  <div className="p-3 border-b border-slate-100 bg-slate-50">
                    <p className="font-semibold text-slate-800 text-sm">{adminProfile?.hospitalName || 'Admin'}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{adminProfile?.email || 'Receptionist'}</p>
                  </div>
                  <button onClick={() => { handleLogout(); setShowProfileMenu(false); }} className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 font-medium transition-colors">
                    <LogOut size={16} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <main className="md:ml-64 p-4 md:p-8 max-w-7xl mx-auto w-full">
        {selectedDoctorId ? (
            <DoctorDetailView />
        ) : (
            <>
                <div className="flex justify-between items-end mb-8">
                  <div>
                    <h2 className="text-2xl font-bold text-slate-800">Department Overview</h2>
                    <p className="text-slate-500 mt-1">
                        Welcome back, <span className="font-semibold text-slate-700">{adminProfile?.email?.split('@')[0] || 'Admin'}</span>
                    </p>
                  </div>
                  {activeTab === 'doctors' && (
                      <div className="relative">
                        <Search className="absolute left-3 top-3 text-slate-400" size={18} />
                        <input 
                            type="text" 
                            placeholder="Search doctors..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-64"
                        />
                      </div>
                  )}
                </div>

                {/* Stats Cards */}
                {activeTab === 'doctors' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                    <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-slate-500">Total Doctors</p>
                          <p className="text-2xl font-bold text-slate-800">{doctors.length}</p>
                        </div>
                        <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center">
                          <Stethoscope size={24} className="text-blue-600" />
                        </div>
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-slate-500">Available Now</p>
                          <p className="text-2xl font-bold text-green-600">{doctors.filter(d => d.available).length}</p>
                        </div>
                        <div className="w-12 h-12 bg-green-50 rounded-full flex items-center justify-center">
                          <Users size={24} className="text-green-600" />
                        </div>
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-slate-500">Specialties</p>
                          <p className="text-2xl font-bold text-purple-600">{new Set(doctors.map(d => d.specialty)).size}</p>
                        </div>
                        <div className="w-12 h-12 bg-purple-50 rounded-full flex items-center justify-center">
                          <LayoutDashboard size={24} className="text-purple-600" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Charts Row */}
                {activeTab === 'doctors' && doctors.length > 0 && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-8">
                    <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                      <h3 className="text-sm font-bold text-slate-700 mb-3">Specialty Distribution</h3>
                      <ResponsiveContainer width="100%" height={200}>
                        <PieChart>
                          <Pie data={specialtyDistribution} cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" paddingAngle={2}>
                            {specialtyDistribution.map((_, i) => <Cell key={i} fill={REC_CHART_COLORS[i % REC_CHART_COLORS.length]} />)}
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="flex flex-wrap gap-2 justify-center mt-2">
                        {specialtyDistribution.map((d, i) => (
                          <span key={i} className="flex items-center gap-1 text-[10px] text-slate-500">
                            <span className="w-2 h-2 rounded-full inline-block" style={{ background: REC_CHART_COLORS[i % REC_CHART_COLORS.length] }} />
                            {d.name} ({d.value})
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200">
                      <h3 className="text-sm font-bold text-slate-700 mb-3">Doctor Availability</h3>
                      <ResponsiveContainer width="100%" height={200}>
                        <PieChart>
                          <Pie
                            data={[
                              { name: 'Available', value: doctors.filter(d => d.available).length },
                              { name: 'Unavailable', value: doctors.filter(d => !d.available).length },
                            ].filter(d => d.value > 0)}
                            cx="50%" cy="50%" innerRadius={45} outerRadius={75} dataKey="value" paddingAngle={3}
                            label={({ name, value }) => `${name}: ${value}`}
                          >
                            <Cell fill="#10b981" />
                            <Cell fill="#ef4444" />
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                {activeTab === 'doctors' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {filteredDoctors.map((doc) => (
                      <div 
                        key={doc.id} 
                        onClick={() => handleDoctorClick(doc.id)}
                        className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 hover:shadow-lg hover:border-blue-300 transition-all cursor-pointer group"
                      >
                        <div className="flex justify-between items-start mb-4">
                          <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                            <Stethoscope size={24} />
                          </div>
                          <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wide ${doc.available ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                            {doc.available ? 'Active' : 'Away'}
                          </span>
                          {doc.checkedIn && (
                            <span className="flex items-center gap-1 px-2 py-1 rounded bg-green-500 text-white text-[10px] font-bold">
                              <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse"/> IN CLINIC
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg font-bold text-slate-800 truncate">Dr. {doc.firstName} {doc.lastName}</h3>
                        <p className="text-slate-500 text-sm mb-4 truncate">{doc.specialty}</p>
                        <div className="space-y-2 text-xs text-slate-500 border-t pt-4">
                          <div className="flex items-center gap-2"><Phone size={12}/> {doc.contact}</div>
                          <div className="flex items-center gap-2 truncate"><MapPin size={12}/> {doc.location || 'General Ward'}</div>
                        </div>
                        <div className="mt-4 flex items-center text-blue-600 text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                            Manage Details <ChevronRight size={14} />
                        </div>
                      </div>
                    ))}
                    <div onClick={() => setActiveTab('add-doctor')} className="bg-slate-50 border-2 border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center p-6 cursor-pointer hover:bg-slate-100 hover:border-blue-400 transition-colors group">
                        <div className="w-12 h-12 rounded-full bg-slate-200 flex items-center justify-center text-slate-400 mb-3 group-hover:bg-blue-100 group-hover:text-blue-600"><UserPlus size={24} /></div>
                        <span className="text-slate-500 font-bold text-sm group-hover:text-blue-600">Register New Doctor</span>
                    </div>
                  </div>
                )}

                {activeTab === 'add-doctor' && (
                  <div className="max-w-2xl mx-auto bg-white p-4 sm:p-8 rounded-xl shadow-sm border">
                    <h3 className="text-lg sm:text-xl font-bold mb-6 text-slate-800">Register New Doctor</h3>
                    <form onSubmit={handleAddDoctor} className="space-y-6">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">First Name</label>
                            <input required type="text" className="w-full p-2 sm:p-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                                value={newDoc.firstName} onChange={e => setNewDoc({...newDoc, firstName: e.target.value})} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Last Name</label>
                            <input required type="text" className="w-full p-2 sm:p-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                                value={newDoc.lastName} onChange={e => setNewDoc({...newDoc, lastName: e.target.value})} />
                        </div>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                        <input required type="email" className="w-full p-2 sm:p-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                            value={newDoc.email} onChange={e => setNewDoc({...newDoc, email: e.target.value})} />
                      </div>
                      
                      {/* --- NEW PASSWORD FIELD WITH EYE ICON --- */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Default Password</label>
                        <div className="relative">
                            <input 
                                type={showDocPassword ? "text" : "password"}
                                className="w-full p-2 sm:p-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 pr-10 text-sm"
                                placeholder="Set initial password (e.g. Welcome123)"
                                value={newDoc.password} 
                                onChange={e => setNewDoc({...newDoc, password: e.target.value})} 
                            />
                            <button
                                type="button"
                                onClick={() => setShowDocPassword(!showDocPassword)}
                                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                            >
                                {showDocPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Specialty</label>
                            <select required className="w-full p-2 sm:p-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                                value={newDoc.specialty} onChange={e => setNewDoc({...newDoc, specialty: e.target.value})}>
                                <option value="">Select Specialty</option>
                                {SPECIALTIES.map(s => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Contact</label>
                            <input required type="text" className="w-full p-2 sm:p-2.5 border rounded-lg focus:ring-2 focus:ring-blue-500 text-sm"
                                value={newDoc.contact} onChange={e => setNewDoc({...newDoc, contact: e.target.value})} />
                        </div>
                      </div>
                      <div className="pt-4 flex gap-2 sm:gap-4 flex-col sm:flex-row">
                        <button type="button" onClick={() => setActiveTab('doctors')} className="px-6 py-2 border rounded-lg hover:bg-slate-50 text-sm font-medium">Cancel</button>
                        <button type="submit" className="px-6 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 text-sm">Register</button>
                      </div>
                    </form>
                  </div>
                )}

                {activeTab === 'walk-in' && (
                  <div className="max-w-2xl mx-auto bg-white p-4 sm:p-8 rounded-xl shadow-sm border">
                    <h3 className="text-lg sm:text-xl font-bold mb-6 text-slate-800 flex items-center gap-2"><ClipboardList size={20}/> Walk-In Appointment</h3>
                    <form onSubmit={handleWalkInBooking} className="space-y-5">
                      {/* Select Doctor */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Doctor *</label>
                        <select value={walkInDoctorId} onChange={e => setWalkInDoctorId(e.target.value)} required
                          className="w-full p-2 sm:p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                          <option value="">Select a doctor</option>
                          {doctors.map(d => <option key={d.id} value={d.id}>Dr. {d.firstName} {d.lastName} — {d.specialty}</option>)}
                        </select>
                      </div>
                      {/* Patient Phone */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Patient Phone *</label>
                        <div className="flex gap-2">
                          <input type="tel" placeholder="9876543210"
                            value={walkInForm.patientPhone}
                            onChange={e => { setWalkInForm({...walkInForm, patientPhone: e.target.value}); setPatientLookup(null); }}
                            className="flex-1 p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                          />
                          <button type="button" onClick={handlePatientLookup}
                            disabled={lookupLoading || (!walkInForm.patientPhone && !walkInForm.patientEmail)}
                            className="px-4 py-2.5 bg-slate-700 text-white rounded-lg text-sm font-medium hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap">
                            {lookupLoading ? 'Searching...' : 'Find Patient'}
                          </button>
                        </div>
                      </div>
                      {/* Email (optional) */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Patient Email <span className="text-slate-400">(optional)</span></label>
                        <input type="email" placeholder="patient@example.com"
                          value={walkInForm.patientEmail}
                          onChange={e => { setWalkInForm({...walkInForm, patientEmail: e.target.value}); setPatientLookup(null); }}
                          className="w-full p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                        />
                      </div>
                      {/* Patient found */}
                      {patientLookup && (
                        <div className="p-3 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-bold">
                            {patientLookup.name?.charAt(0)}
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-green-800">{patientLookup.name}</p>
                            <p className="text-xs text-green-600">{patientLookup.email} {patientLookup.contactNumber && `| ${patientLookup.contactNumber}`}</p>
                          </div>
                        </div>
                      )}
                      {/* Quick register */}
                      {!patientLookup && (walkInForm.patientPhone || walkInForm.patientEmail) && !lookupLoading && (
                        <div className="text-xs text-slate-500 flex items-center justify-between">
                          <span>Not found? </span>
                          <button type="button" onClick={() => { setShowQuickReg(true); setQuickRegForm(prev => ({ ...prev, phone: walkInForm.patientPhone, email: walkInForm.patientEmail })); }}
                            className="text-blue-600 hover:underline font-semibold">Quick Register</button>
                        </div>
                      )}
                      {showQuickReg && (
                        <div className="p-3 sm:p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-3">
                          <h4 className="text-sm font-bold text-blue-800 flex items-center gap-1"><UserPlus size={14}/> Quick Register</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                            <input placeholder="First Name *" value={quickRegForm.firstName} onChange={e => setQuickRegForm({...quickRegForm, firstName: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                            <input placeholder="Last Name" value={quickRegForm.lastName} onChange={e => setQuickRegForm({...quickRegForm, lastName: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                            <input placeholder="Phone *" value={quickRegForm.phone} onChange={e => setQuickRegForm({...quickRegForm, phone: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                            <input placeholder="Email" value={quickRegForm.email} onChange={e => setQuickRegForm({...quickRegForm, email: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                            <input placeholder="Age" type="number" value={quickRegForm.age} onChange={e => setQuickRegForm({...quickRegForm, age: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none" />
                            <select value={quickRegForm.gender} onChange={e => setQuickRegForm({...quickRegForm, gender: e.target.value})} className="p-2 border border-blue-200 rounded-lg text-sm outline-none">
                              <option value="">Gender</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option>
                            </select>
                          </div>
                          <div className="flex gap-2 flex-col sm:flex-row">
                            <button type="button" onClick={handleQuickRegister} disabled={quickRegLoading}
                              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 disabled:opacity-50 flex-1 sm:flex-none">
                              {quickRegLoading ? 'Registering...' : 'Register & Select'}
                            </button>
                            <button type="button" onClick={() => setShowQuickReg(false)}
                              className="px-4 py-2 bg-white text-slate-600 border border-slate-200 rounded-lg text-sm hover:bg-slate-50">Cancel</button>
                          </div>
                        </div>
                      )}
                      {/* Date & Time */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Date *</label>
                          <input type="date" required min={new Date().toISOString().split('T')[0]}
                            value={walkInForm.appointmentDate} onChange={e => setWalkInForm({...walkInForm, appointmentDate: e.target.value})}
                            className="w-full p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Time *</label>
                          <input type="time" required
                            value={walkInForm.appointmentTime} onChange={e => setWalkInForm({...walkInForm, appointmentTime: e.target.value})}
                            className="w-full p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                        </div>
                      </div>
                      {/* Priority */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
                        <div className="flex gap-2">
                          {['NORMAL', 'URGENT', 'EMERGENCY'].map(p => (
                            <button key={p} type="button" onClick={() => setWalkInForm({...walkInForm, visitPriority: p})}
                              className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-colors ${
                                walkInForm.visitPriority === p
                                  ? p === 'NORMAL' ? 'bg-green-50 border-green-300 text-green-700' : p === 'URGENT' ? 'bg-amber-50 border-amber-300 text-amber-700' : 'bg-red-50 border-red-300 text-red-700'
                                  : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50'
                              }`}>{p === 'NORMAL' ? '🟢' : p === 'URGENT' ? '🟡' : '🔴'} {p}</button>
                          ))}
                        </div>
                      </div>
                      {/* Symptoms */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Symptoms / Reason</label>
                        <textarea rows={2} placeholder="e.g. Fever for 2 days..."
                          value={walkInForm.symptoms} onChange={e => setWalkInForm({...walkInForm, symptoms: e.target.value})}
                          className="w-full p-2.5 border border-slate-200 rounded-lg text-sm resize-none focus:ring-2 focus:ring-blue-500 outline-none" />
                      </div>
                      <button type="submit" disabled={walkInLoading || !patientLookup || !walkInDoctorId}
                        className="w-full py-2.5 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700 disabled:opacity-50">
                        {walkInLoading ? 'Booking...' : `Book Walk-In${patientLookup ? ` for ${patientLookup.name}` : ''}`}
                      </button>
                    </form>
                  </div>
                )}

                {/* ── Hospital Settings Tab ── */}
                {activeTab === 'settings' && (
                  <div className="max-w-3xl mx-auto bg-white p-4 sm:p-8 rounded-xl shadow-sm border">
                    <h3 className="text-lg sm:text-xl font-bold mb-6 text-slate-800 flex items-center gap-2"><Building2 size={20}/> Hospital Settings</h3>

                    {hospitalData?.verificationStatus && (
                      <div className={`mb-6 p-3 rounded-lg text-sm flex items-center gap-2 ${hospitalData.verificationStatus === 'VERIFIED' ? 'bg-green-50 border border-green-200 text-green-700' : hospitalData.verificationStatus === 'REJECTED' ? 'bg-red-50 border border-red-200 text-red-700' : 'bg-amber-50 border border-amber-200 text-amber-700'}`}>
                        <ShieldCheck size={16}/> Verification: <span className="font-bold">{hospitalData.verificationStatus}</span>
                        {hospitalData.verificationNote && <span className="ml-2 text-xs">— {hospitalData.verificationNote}</span>}
                      </div>
                    )}

                    <form onSubmit={handleHospitalSave} className="space-y-5">

                      {/* Name (read-only) */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Hospital Name</label>
                        <input readOnly value={hospitalData?.name || ''} className="w-full p-2 sm:p-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-500 cursor-not-allowed text-sm" />
                      </div>

                      {/* City + State */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">City *</label>
                          <input required value={hospitalForm.city} onChange={e => setHospitalForm({...hospitalForm, city: e.target.value})}
                            className="w-full p-2 sm:p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">State</label>
                          <select value={hospitalForm.state} onChange={e => setHospitalForm({...hospitalForm, state: e.target.value})}
                            className="w-full p-2 sm:p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                            <option value="">Select State</option>
                            {['Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal','Delhi','Chandigarh','Puducherry','Jammu and Kashmir','Ladakh'].map(s => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Full Address */}
                      <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Full Address</label>
                        <input value={hospitalForm.address} onChange={e => setHospitalForm({...hospitalForm, address: e.target.value})}
                          placeholder="Building, Street, Area"
                          className="w-full p-2 sm:p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                      </div>

                      {/* Type + Beds */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Hospital Type</label>
                          <select value={hospitalForm.hospitalType} onChange={e => setHospitalForm({...hospitalForm, hospitalType: e.target.value})}
                            className="w-full p-2 sm:p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                            <option value="">Select Type</option>
                            <option value="Government">Government</option>
                            <option value="Private">Private</option>
                            <option value="Trust">Trust / NGO</option>
                            <option value="Clinic">Clinic / Polyclinic</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Total Beds</label>
                          <input type="number" min="0" value={hospitalForm.totalBeds} onChange={e => setHospitalForm({...hospitalForm, totalBeds: e.target.value})}
                            className="w-full p-2 sm:p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                        </div>
                      </div>

                      {/* Contact + Emergency */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-700 mb-1">Contact Number</label>
                          <input value={hospitalForm.contactNumber} onChange={e => setHospitalForm({...hospitalForm, contactNumber: e.target.value})}
                            placeholder="Phone number" 
                            className="w-full p-2 sm:p-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
                        </div>
                        <div className="flex items-end pb-1">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={hospitalForm.emergencyServices}
                              onChange={e => setHospitalForm({...hospitalForm, emergencyServices: e.target.checked})}
                              className="w-4 h-4 text-blue-600 rounded" />
                            <span className="text-sm text-slate-700 font-medium">Emergency Services Available</span>
                          </label>
                        </div>
                      </div>

                      {/* Registration Document */}
                      <div className="p-3 sm:p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
                        <label className="block text-sm font-medium text-slate-700">Registration Document</label>
                        {hospitalForm.registrationDocument ? (
                          <div className="flex items-center gap-3">
                            <CheckCircle size={16} className="text-green-500" />
                            <a href={hospitalForm.registrationDocument.startsWith('http') ? hospitalForm.registrationDocument : `${api.defaults.baseURL}${hospitalForm.registrationDocument}`} target="_blank" rel="noreferrer" className="text-sm text-blue-600 hover:underline truncate max-w-xs">
                              View current document
                            </a>
                            <button type="button" onClick={() => setHospitalForm({...hospitalForm, registrationDocument: ''})} className="text-xs text-red-500 hover:underline">Remove</button>
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400">No document uploaded yet.</p>
                        )}
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-300 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors text-sm text-slate-600">
                            <Upload size={14} /> {docUploading ? 'Uploading...' : 'Upload New'}
                            <input type="file" accept="image/*,.pdf" className="hidden" disabled={docUploading}
                              onChange={e => handleDocUpload(e.target.files[0])} />
                          </label>
                          <span className="text-[10px] text-slate-400">PDF or image, max 5 MB</span>
                        </div>
                      </div>

                      {/* Location Picker */}
                      <div className="p-4 bg-blue-50/50 rounded-lg border border-blue-200">
                        <label className="block text-sm font-medium text-slate-700 mb-2">Pin Location on Map</label>
                        <p className="text-xs text-slate-500 mb-3">Optional — if not set, location is auto-detected from your address.</p>
                        <LocationPicker
                          value={hospitalForm.latitude ? { lat: hospitalForm.latitude, lng: hospitalForm.longitude } : null}
                          onChange={({ lat, lng }) => setHospitalForm({...hospitalForm, latitude: lat, longitude: lng})}
                          label=""
                          height="220px"
                        />
                        {hospitalForm.latitude && (
                          <p className="text-xs text-slate-500 mt-2">📍 {hospitalForm.latitude.toFixed(5)}, {hospitalForm.longitude.toFixed(5)}</p>
                        )}
                      </div>

                      <button type="submit" disabled={hospitalSaving}
                        className="w-full py-3 bg-blue-600 text-white rounded-lg font-bold text-sm hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg">
                        <Save size={16} /> {hospitalSaving ? 'Saving...' : 'Save Hospital Settings'}
                      </button>
                    </form>
                  </div>
                )}
            </>
        )}

      {isScheduleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-slate-800">Set Weekly Schedule</h3>
                    <button onClick={() => setIsScheduleModalOpen(false)}><X size={20} className="text-slate-400 hover:text-red-500"/></button>
                </div>
                <form onSubmit={handleUpdateSchedule} className="space-y-4">
                    {/* Quick Fill Presets */}
                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-2">Quick Fill</label>
                        <div className="grid grid-cols-2 gap-2">
                            {[
                                { label: '\u{1F305} Morning OPD', startTime: '09:00', endTime: '13:00', breakStartTime: '', breakEndTime: '', slotDurationMinutes: 15, days: ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'] },
                                { label: '\u{2600}\uFE0F Full Day', startTime: '09:00', endTime: '17:00', breakStartTime: '13:00', breakEndTime: '14:00', slotDurationMinutes: 15, days: ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'] },
                                { label: '\u{1F319} Evening Clinic', startTime: '17:00', endTime: '21:00', breakStartTime: '', breakEndTime: '', slotDurationMinutes: 15, days: ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'] },
                                { label: '\u{1F504} Split OPD', startTime: '09:00', endTime: '20:00', breakStartTime: '13:00', breakEndTime: '17:00', slotDurationMinutes: 15, days: ['MONDAY','TUESDAY','WEDNESDAY','THURSDAY','FRIDAY','SATURDAY'] },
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
                                    <span className="block text-[10px] text-slate-400 mt-0.5">{preset.startTime}\u2013{preset.endTime}{preset.breakStartTime ? `, break ${preset.breakStartTime}\u2013${preset.breakEndTime}` : ''}</span>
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
                            <input type="time" className="w-full p-2 border rounded-lg" value={editingSchedule.startTime} onChange={e => setEditingSchedule({...editingSchedule, startTime: e.target.value})} disabled={editingSchedule.isHoliday} />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">End Time</label>
                            <input type="time" className="w-full p-2 border rounded-lg" value={editingSchedule.endTime} onChange={e => setEditingSchedule({...editingSchedule, endTime: e.target.value})} disabled={editingSchedule.isHoliday} />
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
                        <input type="checkbox" id="recep-holiday" className="w-4 h-4 text-blue-600 rounded" checked={editingSchedule.isHoliday} onChange={e => setEditingSchedule({...editingSchedule, isHoliday: e.target.checked})} />
                        <label htmlFor="recep-holiday" className="text-sm text-slate-700 font-medium cursor-pointer">Mark as Holiday (No Slots)</label>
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

      {/* --- EDIT DOCTOR DETAILS MODAL --- */}
      {isEditDoctorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
                <div className="flex justify-between items-center mb-4">
                    <h3 className="text-xl font-bold text-slate-800">Edit Doctor Details</h3>
                    <button onClick={() => setIsEditDoctorOpen(false)}><X size={20} className="text-slate-400 hover:text-red-500"/></button>
                </div>
                <form onSubmit={handleUpdateDoctor} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">First Name</label>
                            <input type="text" required className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                value={editingDoctor.firstName}
                                onChange={e => setEditingDoctor({...editingDoctor, firstName: e.target.value})}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Last Name</label>
                            <input type="text" required className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                                value={editingDoctor.lastName}
                                onChange={e => setEditingDoctor({...editingDoctor, lastName: e.target.value})}
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Specialty</label>
                        <select required className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={editingDoctor.specialty}
                            onChange={e => setEditingDoctor({...editingDoctor, specialty: e.target.value})}
                        >
                            <option value="">Select Specialty</option>
                            {SPECIALTIES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Contact</label>
                        <input type="tel" required className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={editingDoctor.contact}
                            onChange={e => setEditingDoctor({...editingDoctor, contact: e.target.value})}
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-slate-700 mb-1">Location / Ward</label>
                        <input type="text" className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={editingDoctor.location}
                            onChange={e => setEditingDoctor({...editingDoctor, location: e.target.value})}
                        />
                    </div>

                    <div className="flex items-center gap-2 bg-slate-50 p-3 rounded-lg border">
                        <input type="checkbox" id="docAvailable" className="w-4 h-4 text-blue-600 rounded"
                            checked={editingDoctor.available}
                            onChange={e => setEditingDoctor({...editingDoctor, available: e.target.checked})}
                        />
                        <label htmlFor="docAvailable" className="text-sm text-slate-700 font-medium cursor-pointer">Currently Available</label>
                    </div>

                    <div className="flex gap-3 mt-6 pt-4 border-t">
                        <button type="button" onClick={() => setIsEditDoctorOpen(false)} className="flex-1 py-2 border rounded-lg hover:bg-slate-50">Cancel</button>
                        <button type="submit" className="flex-1 py-2 bg-blue-600 text-white font-bold rounded-lg hover:bg-blue-700 shadow-lg">Save Changes</button>
                    </div>
                </form>
            </div>
        </div>
      )}

      </main>
    </div>
  );
}