import toast from 'react-hot-toast';
import React, { useState, useEffect, useRef } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import { 
  Menu, Bell, Map as MapIcon, User, Settings, HelpCircle,
  Search, LogOut, X, Star, MapPin, Calendar, Clock, Building2, CheckCircle, XCircle, AlertCircle, Loader2,
  MessageSquare, Check, RefreshCw, ChevronLeft, ChevronRight, Stethoscope, ShieldCheck, FileText, CalendarClock, Download, Phone, ClipboardList
} from 'lucide-react';
import MediChotuWidget from './MediChotuWidget';
import SlotGrid from '../components/SlotGrid';
import DateStrip from '../components/DateStrip';
import MapView from '../components/MapView';
import HealthTips from '../components/HealthTips';
import LocationSelector from '../components/LocationSelector';
import BookingReceipt from '../components/BookingReceipt';
import ProfilePictureImage from '../components/ProfilePictureImage';
import ProfilePictureModal from '../components/ProfilePictureModal';
import { DashboardSpinner } from '../components/LoadingSpinner';


export default function DashboardPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('home');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setIsProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);
  
  // --- STATE ---
  const [profile, setProfile] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [doctorRatings, setDoctorRatings] = useState({}); // { doctorId: avgRating }

  // --- Review State ---
  const [reviewingAppointment, setReviewingAppointment] = useState(null);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewHover, setReviewHover] = useState(0);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [existingReviews, setExistingReviews] = useState({}); // { appointmentId: true }

  // --- Slot Booking State ---
  const [selectedDoctor, setSelectedDoctor] = useState(null); 
  const [bookingStep, setBookingStep] = useState('date'); // date → slot → details → confirm
  const [slotDate, setSlotDate] = useState(null); // selected date
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [bookingSymptoms, setBookingSymptoms] = useState('');
  const [bookingAllergies, setBookingAllergies] = useState('');
  const [bookingConditions, setBookingConditions] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [receiptAppointment, setReceiptAppointment] = useState(null);

  // --- Availability & Live Doctors ---
  const [liveDoctors, setLiveDoctors] = useState([]);
  const [doctorAvailability, setDoctorAvailability] = useState({});

  // --- Specialty Filter ---
  const [specialties, setSpecialties] = useState([]);
  const [specialtyFilter, setSpecialtyFilter] = useState('');

  // --- Reschedule State ---
  const [rescheduleAppt, setRescheduleAppt] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState(null);
  const [rescheduleSlots, setRescheduleSlots] = useState([]);
  const [rescheduleSlotsLoading, setRescheduleSlotsLoading] = useState(false);
  const [rescheduleSelectedSlot, setRescheduleSelectedSlot] = useState(null);
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);

  // --- Appointment Tab ---
  const [apptTab, setApptTab] = useState('upcoming'); // 'upcoming' | 'history'

  // --- Location Filter ---
  const [selectedCity, setSelectedCity] = useState(null); // null = show all
  const [allCities, setAllCities] = useState([]);

  // --- Profile Picture Modal ---
  const [showPictureModal, setShowPictureModal] = useState(false);
  const [selectedDoctorForPreview, setSelectedDoctorForPreview] = useState(null);

  // --- Doctor Profile Modal ---
  const [showDoctorProfileModal, setShowDoctorProfileModal] = useState(false);
  const [selectedDoctorProfile, setSelectedDoctorProfile] = useState(null);

  const handleShowPicturePreview = (doctor) => {
    setSelectedDoctorForPreview(doctor);
    setShowPictureModal(true);
  };

  const handleShowDoctorProfile = (doctor) => {
    setSelectedDoctorProfile(doctor);
    setShowDoctorProfileModal(true);
  };

  // --- FETCH DATA ---
  useEffect(() => {
    const fetchData = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) { navigate('/login'); return; }

        const config = { headers: { Authorization: `Bearer ${token}` } };

        // First fetch profile to get default city
        const profileRes = await api.get(`/api/patient/profile`, config);
        setProfile(profileRes.data);

        // Set default city from profile (if available)
        const defaultCity = profileRes.data?.city || null;
        setSelectedCity(defaultCity);

        // Fetch cities list
        const citiesRes = await api.get(`/api/public/cities`).catch(() => ({ data: [] }));
        setAllCities(citiesRes.data);

        // Fetch data filtered by city (or all if no city)
        const [apptRes, docRes, hospRes, liveRes] = await Promise.all([
            api.get(`/api/patient/appointments`, config),
            defaultCity
              ? api.get(`/api/public/doctors/by-city?city=${encodeURIComponent(defaultCity)}`).catch(() => ({ data: [] }))
              : api.get(`/api/public/doctors/all`, config),
            defaultCity
              ? api.get(`/api/public/hospitals/by-city?city=${encodeURIComponent(defaultCity)}`).catch(() => ({ data: [] }))
              : api.get(`/api/public/hospitals/all`).catch(() => ({ data: [] })),
            defaultCity
              ? api.get(`/api/public/doctors/live?city=${encodeURIComponent(defaultCity)}`).catch(() => ({ data: [] }))
              : api.get(`/api/public/doctors/live`).catch(() => ({ data: [] }))
        ]);

        setAppointments(apptRes.data);
        setDoctors(docRes.data);
        setHospitals(hospRes.data);
        setLiveDoctors(liveRes.data);

        const patientId = profileRes.data.id;
        if (patientId) {
          const notifRes = await api.get(`/api/notifications/user/${patientId}`, config).catch(() => ({ data: [] }));
          setNotifications(notifRes.data.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)));

          const reviewsRes = await api.get(`/api/reviews/patient/${patientId}`, config).catch(() => ({ data: [] }));
          const reviewedMap = {};
          reviewsRes.data.forEach(r => { reviewedMap[r.appointmentId] = true; });
          setExistingReviews(reviewedMap);
        }

        const ratingsRes = await api.get(`/api/reviews/ratings`, config).catch(() => ({ data: {} }));
        setDoctorRatings(ratingsRes.data);

        // Fetch specialties for filter dropdown
        const specRes = await api.get(`/api/public/doctors/specialties`).catch(() => ({ data: [] }));
        setSpecialties(specRes.data);

        // Fetch availability for all doctors (batch)
        const docIds = docRes.data.map(d => d.id).join(',');
        if (docIds) {
          const availRes = await api.get(`/api/public/doctors/availability-batch?doctorIds=${docIds}`).catch(() => ({ data: {} }));
          setDoctorAvailability(availRes.data);
        }

      } catch (err) {
        console.error("Error loading dashboard data", err);
        if (err.response?.status === 403) {
            toast.success("Session expired. Please login again.");
            navigate('/login');
        }
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [navigate]);

  // Re-fetch doctors, hospitals, live doctors when selectedCity changes (skip initial load)
  const cityLoadRef = useRef(false);
  useEffect(() => {
    if (!cityLoadRef.current) { cityLoadRef.current = true; return; }
    const loadByCity = async () => {
      setLoading(true);
      try {
        const [docRes, hospRes, liveRes] = await Promise.all([
          selectedCity
            ? api.get(`/api/public/doctors/by-city?city=${encodeURIComponent(selectedCity)}`).catch(() => ({ data: [] }))
            : api.get(`/api/public/doctors/all`),
          selectedCity
            ? api.get(`/api/public/hospitals/by-city?city=${encodeURIComponent(selectedCity)}`).catch(() => ({ data: [] }))
            : api.get(`/api/public/hospitals/all`).catch(() => ({ data: [] })),
          selectedCity
            ? api.get(`/api/public/doctors/live?city=${encodeURIComponent(selectedCity)}`).catch(() => ({ data: [] }))
            : api.get(`/api/public/doctors/live`).catch(() => ({ data: [] }))
        ]);
        setDoctors(docRes.data);
        setHospitals(hospRes.data);
        setLiveDoctors(liveRes.data);

        // Refresh availability batch
        const docIds = docRes.data.map(d => d.id).join(',');
        if (docIds) {
          const availRes = await api.get(`/api/public/doctors/availability-batch?doctorIds=${docIds}`).catch(() => ({ data: {} }));
          setDoctorAvailability(availRes.data);
        } else {
          setDoctorAvailability({});
        }

        // Always fetch all specialties from API, don't filter by city
        const specRes = await api.get(`/api/public/doctors/specialties`).catch(() => ({ data: [] }));
        setSpecialties(specRes.data);
      } catch (err) {
        console.error('Error loading location data', err);
      } finally {
        setLoading(false);
      }
    };
    loadByCity();
  }, [selectedCity]);

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const refreshAppointments = async () => {
    const token = localStorage.getItem('token');
    const res = await api.get(`/api/patient/appointments`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    setAppointments(res.data);
  };

  // --- Handle Cancel Appointment ---
  const handleCancelAppointment = async (appointmentId) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) return;
    try {
      const token = localStorage.getItem('token');
      await api.put(`/api/appointments/${appointmentId}/cancel`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      await refreshAppointments();
      toast.success('Appointment cancelled successfully.');
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.response?.data || 'Failed to cancel appointment.');
    }
  };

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

  // --- Handle Submit Review ---
  const handleSubmitReview = async () => {
    if (reviewRating === 0) { toast.success('Please select a rating.'); return; }
    setSubmittingReview(true);
    try {
      const token = localStorage.getItem('token');
      const patientId = localStorage.getItem('userId') || profile?.id;
      await api.post(`/api/reviews/add`, {
        doctorId: reviewingAppointment.doctorId,
        patientId: patientId,
        appointmentId: reviewingAppointment.id,
        rating: reviewRating,
        comment: reviewComment
      }, { headers: { Authorization: `Bearer ${token}` } });

      toast.success('Review submitted successfully!');
      setExistingReviews(prev => ({ ...prev, [reviewingAppointment.id]: true }));
      setReviewingAppointment(null);
      setReviewRating(0);
      setReviewComment('');
      // Refetch doctor ratings to show updated average
      try {
        const token = localStorage.getItem('token');
        const ratingsRes = await api.get(`/api/reviews/ratings`, { headers: { Authorization: `Bearer ${token}` } });
        setDoctorRatings(ratingsRes.data);
      } catch (err) {
        console.error('Failed to refetch ratings:', err);
      }
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  // === SLOT BOOKING LOGIC ===
  
  const formatDateISO = (d) => d.toISOString().split('T')[0];

  // Fetch slots when date is selected
  const handleSlotDateSelect = async (date, doctorId) => {
    const dateStr = formatDateISO(date);
    setSlotDate(dateStr);
    setSelectedSlot(null);
    setSlotsLoading(true);
    try {
      const res = await api.get(`/api/public/hospitals/doctors/${doctorId}/slots?date=${dateStr}`);
      setSlots(res.data);
    } catch (err) {
      console.error('Failed to fetch slots', err);
      setSlots([]);
    } finally {
      setSlotsLoading(false);
    }
  };

  // Open booking modal
  const openBookingModal = (doc) => {
    setSelectedDoctor(doc);
    setBookingStep('date');
    setSlotDate(null);
    setSlots([]);
    setSelectedSlot(null);
    setBookingSymptoms('');
    setBookingAllergies('');
    setBookingConditions('');
  };

  // Call clinic handler
  const callClinic = (phoneNumber) => {
    if (!phoneNumber) {
      alert('Clinic phone number not available');
      return;
    }
    // Clean phone number and open tel link
    const cleanPhone = phoneNumber.replace(/[^0-9+]/g, '');
    window.location.href = `tel:${cleanPhone}`;
  };

  // Submit booking
  const handleBookAppointment = async () => {
    if (!selectedSlot || !slotDate) return;
    setBookingSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const patientId = localStorage.getItem('userId') || profile?.id;

      const payload = {
        doctorId: selectedDoctor.id,
        patientId: patientId,
        appointmentDate: slotDate,
        appointmentTime: selectedSlot,
        symptoms: bookingSymptoms || null,
        allergies: bookingAllergies || null,
        preExistingConditions: bookingConditions || null,
        bookingSource: 'ONLINE'
      };

      const res = await api.post(`/api/appointments/book`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const booked = res.data?.data || res.data;
      toast.success(`Appointment booked! Booking ID: ${booked.bookingId}. You'll receive a confirmation email once the doctor accepts.`);
      setSelectedDoctor(null);
      await refreshAppointments();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.response?.data || 'Booking failed. Please try again.');
    } finally {
      setBookingSubmitting(false);
    }
  };

  // === RESCHEDULE LOGIC ===
  const openRescheduleModal = (appt) => {
    setRescheduleAppt(appt);
    setRescheduleDate(null);
    setRescheduleSlots([]);
    setRescheduleSelectedSlot(null);
  };

  const handleRescheduleDateSelect = async (date, doctorId) => {
    const dateStr = formatDateISO(date);
    setRescheduleDate(dateStr);
    setRescheduleSelectedSlot(null);
    setRescheduleSlotsLoading(true);
    try {
      const res = await api.get(`/api/public/hospitals/doctors/${doctorId}/slots?date=${dateStr}`);
      setRescheduleSlots(res.data);
    } catch (err) {
      setRescheduleSlots([]);
    } finally {
      setRescheduleSlotsLoading(false);
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleDate || !rescheduleSelectedSlot) return;
    setRescheduleSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      await api.put(`/api/appointments/${rescheduleAppt.id}/reschedule`, {
        newDate: rescheduleDate,
        newTime: rescheduleSelectedSlot
      }, { headers: { Authorization: `Bearer ${token}` } });

      toast.success('Appointment rescheduled successfully!');
      setRescheduleAppt(null);
      await refreshAppointments();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || err.response?.data || 'Reschedule failed.');
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  // --- COMPONENT: SIDEBAR ---
  const Sidebar = () => {
    const historyAppointments = appointments.filter(a => ['COMPLETED', 'CANCELLED'].includes(a.status));
    const isExpanded = isSidebarOpen || isSidebarHovered;
    
    return (
    <div 
      className={`fixed md:relative top-0 left-0 h-screen z-40 bg-white border-r border-gray-200 transform transition-all duration-300 ease-in-out flex flex-col ${
        isExpanded ? 'w-64 shadow-xl md:shadow-sm' : 'w-20 shadow-md md:shadow-none'
      } ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      onMouseEnter={() => setIsSidebarHovered(true)}
      onMouseLeave={() => setIsSidebarHovered(false)}
    >
      {/* Header */}
      <div className={`px-4 py-6 border-b border-gray-100 flex items-center flex-shrink-0 ${isExpanded ? 'justify-between' : 'justify-center'}`}>
        {isExpanded ? (
          <>
            <h2 className="text-lg font-bold text-gray-900">MediChotu</h2>
            <button onClick={() => setIsSidebarOpen(false)} className="md:hidden text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100">
              <X size={20} />
            </button>
          </>
        ) : (
          <div className="text-orange-600 font-bold text-sm">MC</div>
        )}
      </div>
      
      <nav className="flex flex-col flex-shrink-0 p-3 space-y-1">
        
        {/* PRIMARY NAVIGATION */}
        <div>
          {isExpanded && <p className="text-xs font-bold text-gray-400 uppercase px-3 py-2 tracking-widest">Navigation</p>}
          
          <button 
            onClick={() => { setActiveTab('home'); setIsSidebarOpen(false); }} 
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
              activeTab === 'home' 
                ? 'bg-orange-50 text-orange-600' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
            title="Find Doctors"
          >
            <Stethoscope size={20} className="flex-shrink-0" />
            {isExpanded && <span className="font-medium">Find Doctors</span>}
          </button>
          
          <button 
            onClick={() => { setActiveTab('maps'); setIsSidebarOpen(false); }} 
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
              activeTab === 'maps' 
                ? 'bg-orange-50 text-orange-600' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
            title="Find Clinics"
          >
            <MapIcon size={20} className="flex-shrink-0" />
            {isExpanded && <span className="font-medium">Find Clinics</span>}
          </button>

          <button 
            onClick={() => { setActiveTab('notifications'); setIsSidebarOpen(false); }} 
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all relative ${
              activeTab === 'notifications' 
                ? 'bg-orange-50 text-orange-600' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
            title="Notifications"
          >
            <div className="relative flex-shrink-0">
              <Bell size={20} />
              {notifications.filter(n => !n.isRead).length > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full">
                  {notifications.filter(n => !n.isRead).length > 9 ? '9+' : notifications.filter(n => !n.isRead).length}
                </span>
              )}
            </div>
            {isExpanded && <span className="font-medium">Notifications</span>}
          </button>
        </div>

        {/* SEPARATOR */}
        <div className={`my-3 border-t border-gray-200 ${!isExpanded ? 'mx-1' : ''}`}></div>

        {/* MY CARE SECTION */}
        <div>
          {isExpanded && <p className="text-xs font-bold text-gray-400 uppercase px-3 py-2 tracking-widest">My Care</p>}
          
          <button 
            onClick={() => { setActiveTab('history'); setIsSidebarOpen(false); }} 
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all ${
              activeTab === 'history' 
                ? 'bg-blue-50 text-blue-600' 
                : 'text-gray-600 hover:bg-gray-50'
            }`}
            title="Appointment History"
          >
            <ClipboardList size={20} className="flex-shrink-0" />
            {isExpanded && (
              <div className="flex-1 text-left">
                <span className="font-medium">History</span>
                {historyAppointments.length > 0 && (
                  <p className="text-xs text-gray-500">{historyAppointments.length} visits</p>
                )}
              </div>
            )}
          </button>
        </div>
      </nav>

      {/* BOTTOM SECTION - ALWAYS AT BOTTOM */}
      <div className="flex-shrink-0 border-t border-gray-200 bg-white p-3 space-y-1 mt-auto">
        <button 
          onClick={() => navigate('/help')} 
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors duration-200`}
          title="Help & Support"
        >
          <HelpCircle size={20} className="flex-shrink-0" />
          {isExpanded && <span className="font-medium">Help & Support</span>}
        </button>
        
        <button 
          onClick={() => navigate('/settings')} 
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-600 hover:bg-gray-50 transition-colors duration-200`}
          title="Settings"
        >
          <Settings size={20} className="flex-shrink-0" />
          {isExpanded && <span className="font-medium">Settings</span>}
        </button>
        
        <button 
          onClick={handleLogout} 
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-red-600 hover:bg-red-50 transition-colors duration-200`}
          title="Sign Out"
        >
          <LogOut size={20} className="flex-shrink-0" />
          {isExpanded && <span className="font-medium">Sign Out</span>}
        </button>
      </div>
    </div>
  );
  };

  // --- COMPONENT: DOCTOR PROFILE MODAL ---
  const DoctorProfileModal = () => {
    if (!showDoctorProfileModal || !selectedDoctorProfile) return null;
    const doc = selectedDoctorProfile;
    const avgRating = doctorRatings[doc.id] || 0;

    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header with Close Button */}
          <div className="sticky top-0 bg-gradient-to-r from-orange-500 to-red-500 p-6 flex justify-between items-start">
            <h2 className="text-2xl font-bold text-white">Doctor Profile</h2>
            <button onClick={() => setShowDoctorProfileModal(false)} className="text-white hover:bg-white/20 p-2 rounded-lg transition-colors">
              <X size={24} />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Profile Header */}
            <div className="flex gap-6 items-start">
              <div 
                className="w-24 h-24 bg-gradient-to-br from-orange-400 to-red-500 rounded-full flex-shrink-0 flex items-center justify-center border-4 border-white shadow-lg overflow-hidden cursor-pointer hover:opacity-80 transition-opacity"
                onClick={() => { doc.profilePictureUrl && handleShowPicturePreview(doc); setShowDoctorProfileModal(false); }}
              >
                <ProfilePictureImage
                  pictureId={doc.profilePictureUrl}
                  firstName={doc.firstName}
                  lastName={doc.lastName}
                  className="w-full h-full object-cover"
                  fallbackClass="w-full h-full flex items-center justify-center font-bold text-2xl bg-gradient-to-br from-orange-400 to-red-500 text-white"
                />
              </div>
              <div className="flex-1">
                <h3 className="text-2xl font-bold text-gray-900">Dr. {doc.firstName} {doc.lastName}</h3>
                <p className="text-orange-600 font-semibold text-lg">{doc.specialty || 'General Physician'}</p>
                
                {/* Rating and Reviews */}
                <div className="flex items-center gap-3 mt-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map(i => (
                      <Star key={i} size={16} className={i <= Math.floor(avgRating) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'} />
                    ))}
                  </div>
                  <span className="font-bold text-gray-800">{avgRating > 0 ? avgRating.toFixed(1) : 'New'}</span>
                </div>

                {/* Status Badge */}
                <div className="mt-3">
                  {doc.available ? (
                    <span className="inline-block bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold">Available</span>
                  ) : (
                    <span className="inline-block bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold">Unavailable</span>
                  )}
                </div>
              </div>
            </div>

            {/* Consultation Fee */}
            {doc.consultationFee && (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                <p className="text-sm text-blue-700">Consultation Fee</p>
                <p className="text-2xl font-bold text-blue-900">₹{doc.consultationFee}</p>
              </div>
            )}

            {/* Professional Info */}
            <div className="grid grid-cols-2 gap-4">
              {doc.yearsOfExperience && (
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                  <p className="text-xs text-gray-600 font-semibold uppercase">Experience</p>
                  <p className="text-lg font-bold text-gray-900">{doc.yearsOfExperience} years</p>
                </div>
              )}
              
              {doc.qualifications && (
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                  <p className="text-xs text-gray-600 font-semibold uppercase">Qualifications</p>
                  <p className="text-sm font-bold text-gray-900">{doc.qualifications}</p>
                </div>
              )}
              
              {doc.gender && (
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                  <p className="text-xs text-gray-600 font-semibold uppercase">Gender</p>
                  <p className="text-lg font-bold text-gray-900">{doc.gender}</p>
                </div>
              )}
              
              {doc.dateOfBirth && (
                <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                  <p className="text-xs text-gray-600 font-semibold uppercase">DOB</p>
                  <p className="text-lg font-bold text-gray-900">{new Date(doc.dateOfBirth).toLocaleDateString('en-IN')}</p>
                </div>
              )}
            </div>

            {/* Bio */}
            {doc.bio && (
              <div>
                <h4 className="font-bold text-gray-900 mb-2">Professional Bio</h4>
                <p className="text-gray-700 leading-relaxed">{doc.bio}</p>
              </div>
            )}

            {/* Specializations */}
            {doc.specializations && (
              <div>
                <h4 className="font-bold text-gray-900 mb-2">Specializations</h4>
                <div className="flex flex-wrap gap-2">
                  {doc.specializations.split(',').map((spec, i) => (
                    <span key={i} className="bg-orange-100 text-orange-700 px-3 py-1 rounded-full text-xs font-medium">
                      {spec.trim()}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* License Number */}
            {doc.licenseNumber && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                <p className="text-xs text-amber-700 font-semibold">License Number</p>
                <p className="text-sm text-amber-900 font-mono">{doc.licenseNumber}</p>
              </div>
            )}

            {/* Languages */}
            {doc.languagesSpoken && (
              <div>
                <h4 className="font-bold text-gray-900 mb-2">Languages Spoken</h4>
                <div className="flex flex-wrap gap-2">
                  {doc.languagesSpoken.split(',').map((lang, i) => (
                    <span key={i} className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-xs font-medium">
                      {lang.trim()}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Location Info */}
            <div className="border-t pt-4">
              {doc.doctorType === 'INDIVIDUAL' && (
                <div className="mb-3">
                  <p className="text-sm text-gray-600 font-semibold">Clinic</p>
                  <p className="text-gray-900 font-medium">{doc.clinicName}</p>
                  <p className="text-sm text-gray-600 flex items-center gap-1 mt-1">
                    <MapPin size={14} /> {doc.clinicAddress}
                  </p>
                </div>
              )}
              
              {doc.doctorType === 'HOSPITAL' && (
                <div className="mb-3">
                  <p className="text-sm text-gray-600 font-semibold">Hospital</p>
                  <p className="text-gray-900 font-medium">{doc.hospitalName}</p>
                  <p className="text-sm text-gray-600 flex items-center gap-1 mt-1">
                    <Building2 size={14} /> {doc.hospitalAddress}
                  </p>
                </div>
              )}

              <div className="flex items-center gap-2 text-sm text-gray-600 mt-2">
                <Phone size={14} />
                <span>{doc.contact || 'N/A'}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button onClick={() => callClinic(doc.contact)} className="flex-1 bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition-all shadow-lg flex items-center justify-center gap-2">
                <Phone size={18} /> Call Clinic
              </button>
              <button onClick={() => { setShowDoctorProfileModal(false); openBookingModal(doc); }} className="flex-1 bg-gradient-to-r from-orange-500 to-red-500 text-white py-3 rounded-lg font-bold text-lg hover:from-orange-600 hover:to-red-600 transition-all shadow-lg flex items-center justify-center gap-2">
                <Calendar size={18} /> Book Now
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // --- VIEW: HOME (Appointments + Live Doctors + Doctors + Hospitals) ---
  const HomeView = () => (
    <div className="space-y-8">
      
      {/* 1. MY APPOINTMENTS SECTION */}
      <div className="bg-blue-50 rounded-xl p-6 border border-blue-100">
        <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Calendar className="text-blue-600" size={24}/> Your Appointments
        </h2>
        {(() => {
          const upcoming = appointments.filter(a => ['PENDING', 'CONFIRMED', 'RESCHEDULED'].includes(a.status));
          if (upcoming.length === 0) return (
            <p className="text-slate-500 text-sm italic">No upcoming appointments. Book one below!</p>
          );
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {upcoming.map(appt => (
                    <div key={appt.id} className="bg-white p-4 rounded-lg shadow-sm border border-slate-200 flex flex-col gap-2">
                        <div className="flex justify-between items-start">
                             <div>
                               <h3 className="font-bold text-slate-800">Dr. {appt.doctorName || 'Unknown'}</h3>
                               {appt.bookingId && <span className="text-[11px] text-slate-400 font-mono">{appt.bookingId}</span>}
                             </div>
                             <span className={`text-xs px-2 py-0.5 rounded font-bold uppercase ${
                                appt.status === 'COMPLETED' ? 'bg-blue-100 text-blue-700' :
                                appt.status === 'CANCELLED' ? 'bg-red-100 text-red-700' :
                                appt.status === 'RESCHEDULED' ? 'bg-purple-100 text-purple-700' :
                                appt.status === 'CONFIRMED' ? 'bg-green-100 text-green-700' :
                                'bg-yellow-100 text-yellow-700'
                             }`}>
                                {appt.status || 'PENDING'}
                             </span>
                        </div>
                        <div className="text-sm text-slate-600 flex items-center gap-2">
                            <Clock size={14}/> {appt.appointmentDate} at {appt.appointmentTime}
                        </div>
                        {appt.bookingSource && appt.bookingSource !== 'ONLINE' && (
                          <span className="text-[10px] text-slate-400">via {appt.bookingSource}</span>
                        )}
                        <div className="flex gap-2 mt-1">
                          {/* Cancel button */}
                          {(appt.status === 'PENDING' || appt.status === 'CONFIRMED') && (
                            <button
                                onClick={() => handleCancelAppointment(appt.id)}
                                className="flex-1 flex items-center justify-center gap-1 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 py-1.5 px-3 rounded-lg transition-colors"
                            >
                                <XCircle size={14} /> Cancel
                            </button>
                          )}
                          {/* Reschedule button — only for PENDING, not after doctor confirms */}
                          {appt.status === 'PENDING' && (
                            <button
                                onClick={() => openRescheduleModal(appt)}
                                className="flex-1 flex items-center justify-center gap-1 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 py-1.5 px-3 rounded-lg transition-colors"
                            >
                                <RefreshCw size={14} /> Reschedule
                            </button>
                          )}
                          {/* Download Receipt — only for confirmed appointments */}
                          {appt.status === 'CONFIRMED' && (
                            <button
                                onClick={() => setReceiptAppointment(appt)}
                                className="flex-1 flex items-center justify-center gap-1 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 py-1.5 px-3 rounded-lg transition-colors"
                            >
                                <Download size={14} /> Receipt
                            </button>
                          )}
                        </div>
                        {/* Write Review button */}
                        {appt.status === 'COMPLETED' && !existingReviews[appt.id] && (
                            <button
                                onClick={() => { setReviewingAppointment(appt); setReviewRating(0); setReviewComment(''); }}
                                className="mt-1 flex items-center justify-center gap-1 text-xs font-semibold text-orange-600 bg-orange-50 hover:bg-orange-100 border border-orange-200 py-1.5 px-3 rounded-lg transition-colors"
                            >
                                <Star size={14} /> Write Review
                            </button>
                        )}
                        {appt.status === 'COMPLETED' && existingReviews[appt.id] && (
                            <div className="mt-1 flex items-center justify-center gap-1 text-xs font-semibold text-green-600 bg-green-50 border border-green-200 py-1.5 px-3 rounded-lg">
                                <CheckCircle size={14} /> Reviewed
                            </div>
                        )}
                        {/* Consultation Summary */}
                        {appt.status === 'COMPLETED' && appt.consultationSummary && (
                          <div className="mt-1 bg-indigo-50 border border-indigo-200 rounded-lg p-2">
                            <p className="text-[11px] font-semibold text-indigo-700 flex items-center gap-1 mb-0.5"><FileText size={12}/> Doctor's Summary</p>
                            <p className="text-xs text-indigo-600 leading-relaxed">{appt.consultationSummary}</p>
                          </div>
                        )}
                        {/* Follow-up Date */}
                        {appt.followUpDate && (
                          <div className="mt-1 bg-amber-50 border border-amber-200 rounded-lg p-2 flex items-center gap-2">
                            <CalendarClock size={14} className="text-amber-600 flex-shrink-0"/>
                            <div>
                              <p className="text-[11px] font-semibold text-amber-700">Follow-up</p>
                              <p className="text-xs text-amber-600">{new Date(appt.followUpDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                            </div>
                          </div>
                        )}
                    </div>
                ))}
            </div>
          );
        })()}
      </div>

      {/* 2. DOCTORS AVAILABLE NOW (Live) */}
      {liveDoctors.length > 0 && (
        <div className="bg-green-50 rounded-xl p-6 border border-green-200">
          <h2 className="text-lg font-bold text-green-800 mb-3 flex items-center gap-2">
            <Stethoscope className="text-green-600" size={22}/> Doctors Available Now
            <span className="ml-2 w-2 h-2 bg-green-500 rounded-full animate-pulse"/>
          </h2>
          <div className="flex overflow-x-auto gap-4 pb-2">
            {liveDoctors.map(doc => (
              <div key={doc.id} className="flex-shrink-0 bg-white rounded-xl shadow-md border border-green-200 w-80 hover:shadow-lg transition-shadow overflow-hidden">
                {/* Profile Picture Section - Medium & Beautiful */}
                <div 
                  className="h-40 bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center relative cursor-pointer hover:opacity-90 transition-opacity"
                  onClick={() => doc.profilePictureUrl && handleShowPicturePreview(doc)}
                >
                  <div className="w-24 h-24 rounded-full border-4 border-white shadow-lg overflow-hidden bg-white flex items-center justify-center">
                    <ProfilePictureImage
                      pictureId={doc.profilePictureUrl}
                      firstName={doc.firstName}
                      lastName={doc.lastName}
                      className="w-full h-full object-cover"
                      fallbackClass="w-full h-full flex items-center justify-center font-bold text-lg bg-gradient-to-br from-orange-400 to-red-500 text-white"
                      onClick={() => doc.profilePictureUrl && handleShowPicturePreview(doc)}
                    />
                  </div>
                  {/* Live Badge */}
                  <div className="absolute top-3 right-3 flex items-center gap-1 bg-white text-green-600 font-bold px-3 py-1 rounded-full text-sm shadow-md">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" /> 
                    LIVE
                  </div>
                </div>

                {/* Info Section */}
                <div className="p-4">
                  <h4 className="font-bold text-lg text-slate-800">Dr. {doc.firstName} {doc.lastName}</h4>
                  <p className="text-sm text-green-600 font-medium mb-2">{doc.specialty}</p>
                  {doc.checkedInAt && <p className="text-xs text-slate-500 mb-3">In clinic • {new Date(doc.checkedInAt).toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'})}</p>}
                  <div className="flex gap-2">
                    <button onClick={() => callClinic(doc.contact)} className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-bold hover:bg-blue-700 transition-colors flex items-center justify-center gap-1 text-sm">
                      <Phone size={16} /> Call
                    </button>
                    <button onClick={() => openBookingModal(doc)} className="flex-1 bg-green-600 text-white py-2 rounded-lg font-bold hover:bg-green-700 transition-colors">
                      Book Now
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. DOCTORS & CLINICS SECTION */}
      <div>
        <h2 className="text-xl font-bold text-gray-800 mb-4">Book a Doctor {selectedCity ? <span className="text-orange-500 text-base font-semibold">in {selectedCity}</span> : ''}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {doctors.filter(d => {
            const term = searchTerm.toLowerCase();
            const fullName = `${d.firstName} ${d.lastName}`.toLowerCase();
            const matchesSearch = fullName.includes(term) || d.specialty?.toLowerCase().includes(term) || d.clinicName?.toLowerCase().includes(term) || d.hospitalName?.toLowerCase().includes(term);
            const matchesSpecialty = !specialtyFilter || d.specialty === specialtyFilter;
            return matchesSearch && matchesSpecialty;
          }).map((doc) => {
            const avail = doctorAvailability[doc.id];
            const isLive = liveDoctors.some(ld => ld.id === doc.id);
            return (
            <div key={doc.id} className="bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden hover:shadow-xl transition-all hover:-translate-y-1 cursor-pointer" onClick={() => handleShowDoctorProfile(doc)}>
               <div className="h-40 bg-gradient-to-r from-orange-400 to-red-500 relative flex items-center justify-center">
                 <div 
                   className="w-20 h-20 bg-white rounded-full p-1 shadow-lg overflow-hidden flex items-center justify-center border-4 border-white hover:scale-105 transition-transform"
                   onClick={(e) => { e.stopPropagation(); doc.profilePictureUrl && handleShowPicturePreview(doc); }}
                 >
                   <ProfilePictureImage
                     pictureId={doc.profilePictureUrl}
                     firstName={doc.firstName}
                     lastName={doc.lastName}
                     className="w-full h-full object-cover rounded-full"
                     fallbackClass="w-full h-full flex items-center justify-center font-bold text-sm bg-gradient-to-br from-orange-400 to-red-500 text-white rounded-full"
                     onClick={(e) => { e.stopPropagation(); doc.profilePictureUrl && handleShowPicturePreview(doc); }}
                   />
                 </div>
                 {/* Live badge */}
                 {isLive && (
                   <div className="absolute top-4 right-4 flex items-center gap-1 bg-green-500 text-white font-bold px-3 py-1 rounded-full text-sm shadow-lg">
                     <span className="w-2 h-2 bg-white rounded-full animate-pulse"/> IN CLINIC
                   </div>
                 )}
               </div>
               <div className="pt-4 px-4 pb-4">
                 <h3 className="text-lg font-bold text-gray-900">Dr. {doc.firstName} {doc.lastName}</h3>
                 <p className="text-orange-600 font-medium text-xs mb-2">{doc.specialty || 'General Physician'}</p>
                 
                 {doc.doctorType === 'INDIVIDUAL' && (
                   <div className="text-xs text-gray-600 mb-2 bg-blue-50 p-1.5 rounded-lg border border-blue-100">
                     <p className="font-semibold text-blue-700 text-xs">{doc.clinicName || 'Clinic'}</p>
                     <p className="flex items-center gap-1 text-xs"><MapPin size={10} /> {doc.clinicCity || doc.clinicAddress}</p>
                   </div>
                 )}
                 
                 {doc.doctorType === 'HOSPITAL' && (
                   <div className="text-xs text-gray-600 mb-2 bg-green-50 p-1.5 rounded-lg border border-green-100">
                     <p className="font-semibold text-green-700 text-xs">{doc.hospitalName || 'Hospital'}</p>
                     <p className="flex items-center gap-1 text-xs"><Building2 size={10} /> {doc.hospitalCity || doc.hospitalAddress}</p>
                   </div>
                 )}
                 
                 <div className="flex items-center gap-2 text-xs text-gray-500 mb-2">
                    <div className="flex items-center gap-1">
                      <Star size={14} className={`${doctorRatings[doc.id] ? 'text-yellow-400 fill-yellow-400' : 'text-slate-300'}`} />
                      {doctorRatings[doc.id] ? doctorRatings[doc.id] : <span className="text-xs italic">New</span>}
                    </div>
                    <div className="flex items-center gap-1"><MapPin size={14} /> {doc.location || 'Location'}</div>
                 </div>

                 {/* Consultation Fee Badge */}
                 {doc.consultationFee && (
                   <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 mb-2 text-center">
                     <p className="text-[10px] text-blue-600 font-semibold uppercase">Consultation Fee</p>
                     <p className="text-sm font-bold text-blue-900">₹{doc.consultationFee}</p>
                   </div>
                 )}

                 {/* Availability badge */}
                 {avail && (
                   <div className={`text-xs font-medium mb-2 px-2 py-1.5 rounded-lg inline-block text-xs ${
                     avail.availableToday ? 'bg-green-50 text-green-700 border border-green-200' : 
                     avail.nextAvailableDate ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                     'bg-red-50 text-red-600 border border-red-200'
                   }`}>
                     {avail.availableToday 
                       ? `${avail.todaySlotsRemaining} slot${avail.todaySlotsRemaining > 1 ? 's' : ''} available today`
                       : avail.nextAvailableDate 
                         ? `Next: ${new Date(avail.nextAvailableDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
                         : 'No slots available'}
                   </div>
                 )}

                 <div className="flex gap-2">
                   <button onClick={(e) => { e.stopPropagation(); callClinic(doc.contact); }} className="flex-1 bg-blue-600 text-white py-2 rounded-lg font-semibold text-sm hover:bg-blue-700 transition-all shadow-md flex items-center justify-center gap-1">
                     <Phone size={14} /> Call
                   </button>
                   <button onClick={(e) => { e.stopPropagation(); openBookingModal(doc); }} className="flex-1 bg-gradient-to-r from-orange-500 to-red-500 text-white py-2 rounded-lg font-semibold text-sm hover:from-orange-600 hover:to-red-600 transition-all shadow-md">
                     Book Now
                   </button>
                 </div>
               </div>
            </div>
          )})}
        </div>
      </div>

      {/* 4. HOSPITALS SECTION */}
      <div>
        <h2 className="text-xl font-bold text-gray-800 mb-4">Featured Hospitals {selectedCity ? <span className="text-orange-500 text-base font-semibold">in {selectedCity}</span> : ''}</h2>
        <div className="flex overflow-x-auto gap-6 pb-4">
          {hospitals.length === 0 ? <p className="text-gray-500 text-sm">{selectedCity ? `No hospitals found in ${selectedCity}. Try changing location.` : 'No hospitals registered yet.'}</p> : 
           hospitals.map((hosp) => (
            <div 
              key={hosp.id} 
              onClick={() => navigate(`/hospital/${hosp.id}`)}
              className="min-w-[280px] bg-white rounded-xl shadow-sm border border-gray-100 cursor-pointer hover:shadow-md transition-all hover:scale-[1.02]"
            >
              <div className="h-32 bg-slate-800 flex items-center justify-center rounded-t-xl text-slate-500 relative">
                <Building2 className="text-slate-600" size={48} />
                {hosp.verificationStatus === 'VERIFIED' && (
                  <div className="absolute top-2 right-2 flex items-center gap-1 bg-green-500 text-white text-[10px] font-bold px-2 py-1 rounded-full">
                    <ShieldCheck size={12}/> Verified
                  </div>
                )}
                {hosp.verificationStatus === 'PENDING' && (
                  <div className="absolute top-2 right-2 flex items-center gap-1 bg-amber-500 text-white text-[10px] font-bold px-2 py-1 rounded-full">
                    <Clock size={12}/> Pending
                  </div>
                )}
              </div>
              <div className="p-4">
                <h3 className="font-bold text-gray-800 truncate">{hosp.name}</h3>
                <p className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                  <MapPin size={14} /> {hosp.city || 'City Center'}
                </p>
                <div className="mt-3 text-xs font-semibold text-orange-600 uppercase tracking-wide">View Details &rarr;</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. HEALTH TIPS */}
      <HealthTips />

    </div>
  );

  // --- VIEW: APPOINTMENT HISTORY ---
  const HistoryView = () => {
    const historyAppointments = appointments.filter(a => ['COMPLETED', 'CANCELLED'].includes(a.status));
    
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
            <ClipboardList className="text-blue-600" size={32} /> Appointment History
          </h1>
          <button onClick={() => setActiveTab('home')} className="text-blue-600 hover:text-blue-800 flex items-center gap-1 text-sm font-semibold">
            ← Back to Home
          </button>
        </div>

        {historyAppointments.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-gray-200 shadow-sm">
            <ClipboardList className="mx-auto text-gray-300 mb-4" size={48}/>
            <p className="text-gray-600 text-lg font-medium">No appointment history</p>
            <p className="text-gray-400 text-sm mt-2">Your past appointments will appear here</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Filter Tabs */}
            <div className="flex gap-2 bg-white p-4 rounded-xl border border-gray-200">
              <button onClick={() => setApptTab('history')} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${apptTab === 'history' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-slate-600 hover:bg-gray-200'}`}>
                All ({historyAppointments.length})
              </button>
              <button onClick={() => setApptTab('completed')} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${apptTab === 'completed' ? 'bg-green-600 text-white' : 'bg-gray-100 text-slate-600 hover:bg-gray-200'}`}>
                Completed ({historyAppointments.filter(a => a.status === 'COMPLETED').length})
              </button>
              <button onClick={() => setApptTab('cancelled')} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${apptTab === 'cancelled' ? 'bg-red-600 text-white' : 'bg-gray-100 text-slate-600 hover:bg-gray-200'}`}>
                Cancelled ({historyAppointments.filter(a => a.status === 'CANCELLED').length})
              </button>
            </div>

            {/* Appointments List */}
            <div className="grid grid-cols-1 gap-4">
              {historyAppointments.filter(a => 
                apptTab === 'history' ? true :
                apptTab === 'completed' ? a.status === 'COMPLETED' :
                apptTab === 'cancelled' ? a.status === 'CANCELLED' :
                true
              ).map(appt => (
                <div key={appt.id} className={`bg-white rounded-xl p-6 border-l-4 shadow-sm hover:shadow-md transition-all ${
                  appt.status === 'COMPLETED' ? 'border-l-green-500' : 'border-l-red-500'
                }`}>
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-bold text-slate-800">Dr. {appt.doctorName || 'Unknown'}</h3>
                        <span className={`text-xs px-3 py-1 rounded-full font-bold uppercase ${
                          appt.status === 'COMPLETED' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                        }`}>{appt.status}</span>
                      </div>
                      <p className="text-sm text-slate-600 flex items-center gap-2 mb-2">
                        <Calendar size={16} /> {appt.appointmentDate} at {appt.appointmentTime}
                      </p>
                      {appt.bookingId && <p className="text-xs text-slate-500 font-mono">Booking ID: {appt.bookingId}</p>}
                    </div>

                    <div className="flex flex-col gap-2">
                      {/* Consultation Summary */}
                      {appt.status === 'COMPLETED' && appt.consultationSummary && (
                        <button className="text-xs text-blue-600 hover:text-blue-800 font-semibold">
                          View Summary
                        </button>
                      )}
                      {/* Follow-up Date */}
                      {appt.followUpDate && (
                        <div className="text-xs bg-amber-50 text-amber-700 px-3 py-2 rounded-lg border border-amber-200">
                          <p className="font-semibold">Follow-up: {new Date(appt.followUpDate).toLocaleDateString('en-IN')}</p>
                        </div>
                      )}
                      {appt.status === 'COMPLETED' && existingReviews[appt.id] && (
                        <div className="text-xs bg-green-50 text-green-700 px-3 py-2 rounded-lg border border-green-200 flex items-center gap-1">
                          <CheckCircle size={14} /> Reviewed
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  if (loading) return <DashboardSpinner />;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sidebar Overlay (mobile) */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      <div className="flex flex-1">
        {Sidebar()}
        {/* Main Content Wrapper */}
        <div className="flex-1 flex flex-col min-h-screen">
          {/* Header */}
          <header className="bg-white shadow-sm sticky top-0 z-20 px-4 md:px-8 py-4 flex items-center justify-between">
            <div className="flex items-center gap-2 md:gap-4">
              <button onClick={() => setIsSidebarOpen(true)} className="md:hidden p-2 hover:bg-gray-100 rounded-full"><Menu size={24} /></button>
              <h1 onClick={() => setActiveTab('home')} className="text-lg md:text-2xl font-bold text-gray-900 cursor-pointer hover:text-orange-600 transition-colors">MediChotu</h1>
            </div>
            <div ref={profileRef} className="flex items-center gap-3 relative">
              {/* Location selector */}
              <LocationSelector
                currentCity={selectedCity}
                cities={allCities}
                onCityChange={setSelectedCity}
                profileCity={profile?.city}
              />
              {/* Notification bell with unread badge */}
              <button onClick={() => setActiveTab('notifications')} className="relative p-2 hover:bg-gray-100 rounded-full">
                <Bell size={20} className="text-gray-600" />
                {notifications.filter(n => !n.isRead).length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-red-500 text-white text-[9px] font-bold w-4 h-4 flex items-center justify-center rounded-full">
                    {notifications.filter(n => !n.isRead).length > 9 ? '9+' : notifications.filter(n => !n.isRead).length}
                  </span>
                )}
              </button>
              <span className="text-sm font-bold text-gray-700 hidden sm:block">Welcome, {profile?.firstName || 'Patient'}</span>
              <button onClick={() => setIsProfileOpen(!isProfileOpen)} className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center text-orange-600 font-bold">
                {profile?.firstName ? profile.firstName[0] : <User size={20}/>}
              </button>
              {isProfileOpen && (
                <div className="absolute right-0 top-12 w-56 bg-white rounded-xl shadow-lg border py-2 z-50">
                  <div className="px-4 py-3 border-b bg-orange-50">
                    <p className="font-semibold text-gray-900 text-sm">{profile?.firstName} {profile?.lastName}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{profile?.email}</p>
                  </div>
                  <button onClick={() => { navigate('/settings'); setIsProfileOpen(false); }} className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 font-medium transition-colors">
                    <User size={16} /> View/Edit Profile
                  </button>
                  <button onClick={handleLogout} className="flex items-center gap-2 w-full px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 font-medium transition-colors border-t">
                    <LogOut size={16} /> Sign Out
                  </button>
                </div>
              )}
            </div>
          </header>
          
          <main className="flex-1 p-6 max-w-7xl mx-auto w-full">
           {activeTab === 'home' && (
             <>
               {/* Search Bar at Top */}
               <div className="mb-6 bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex gap-3 flex-col md:flex-row">
                 <div className="flex-1 relative">
                   <Search className="absolute left-3 top-3 text-gray-400" size={20} />
                   <input type="text" placeholder="Search doctors, specialties..." className="w-full pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                 </div>
                 <select
                   value={specialtyFilter}
                   onChange={(e) => setSpecialtyFilter(e.target.value)}
                   className="px-4 py-2.5 border border-gray-200 rounded-lg bg-gray-50 text-gray-700 font-medium focus:outline-none focus:ring-2 focus:ring-orange-500"
                 >
                   <option value="">All Specialties</option>
                   {specialties.map(s => <option key={s} value={s}>{s}</option>)}
                 </select>
               </div>
               {HomeView()}
             </>
           )}
           {activeTab === 'notifications' && (
             <div className="space-y-4">
               <div className="flex items-center justify-between">
                 <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                   <Bell className="text-orange-500" size={22} /> Notifications
                 </h2>
                 <div className="flex items-center gap-3">
                   {notifications.filter(n => !n.isRead).length > 0 && (
                     <span className="text-xs text-slate-500">{notifications.filter(n => !n.isRead).length} unread</span>
                   )}
                   {notifications.filter(n => !n.isRead).length > 0 && (
                     <button
                       onClick={handleMarkAllNotificationsRead}
                       className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:bg-blue-50 px-3 py-1 rounded-lg transition-colors flex items-center gap-1"
                     >
                       <CheckCircle size={14} /> Mark all read
                     </button>
                   )}
                 </div>
               </div>
               {notifications.length === 0 ? (
                 <div className="bg-white rounded-xl p-8 shadow-sm border text-center">
                   <Bell className="mx-auto text-slate-300 mb-3" size={40}/>
                   <p className="text-slate-500 text-sm">No notifications yet.</p>
                   <p className="text-slate-400 text-xs mt-1">You'll receive notifications when your appointments are updated.</p>
                 </div>
               ) : (
                 <div className="space-y-2">
                   {notifications.map(notif => (
                     <div 
                       key={notif.id} 
                       onClick={() => !notif.isRead && handleMarkNotificationRead(notif.id)}
                       className={`bg-white rounded-xl p-4 shadow-sm border flex items-start gap-3 transition-colors ${
                         notif.isRead ? 'border-slate-100 opacity-70' : 'border-orange-200 bg-orange-50/30 cursor-pointer hover:bg-orange-50/60'
                       }`}
                     >
                       <div className={`mt-1 w-2.5 h-2.5 rounded-full flex-shrink-0 ${notif.isRead ? 'bg-slate-300' : 'bg-orange-500 animate-pulse'}`} />
                       <div className="flex-1 min-w-0">
                         <p className={`text-sm ${notif.isRead ? 'text-slate-600' : 'text-slate-800 font-medium'}`}>{notif.message}</p>
                         <p className="text-[11px] text-slate-400 mt-1">
                           {notif.timestamp ? new Date(notif.timestamp).toLocaleString() : ''}
                         </p>
                       </div>
                       {!notif.isRead && (
                         <span className="flex-shrink-0 text-[10px] text-orange-500 font-medium mt-1">NEW</span>
                       )}
                     </div>
                   ))}
                 </div>
               )}
             </div>
           )}
           {activeTab === 'maps' && (
             <MapView
               hospitals={hospitals}
               doctors={doctors}
               liveDoctors={liveDoctors}
               doctorRatings={doctorRatings}
               onBookDoctor={openBookingModal}
             />
           )}
           {activeTab === 'history' && HistoryView()}
         </main>
      </div>

      </div>

      {/* --- SLOT BOOKING MODAL (Multi-step) --- */}
      {selectedDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
                <div className="bg-slate-900 p-4 flex justify-between items-center text-white flex-shrink-0">
                    <div>
                      <h3 className="font-bold text-lg">Book Dr. {selectedDoctor.firstName} {selectedDoctor.lastName}</h3>
                      <p className="text-slate-400 text-xs">{selectedDoctor.specialty}</p>
                    </div>
                    <button onClick={() => setSelectedDoctor(null)}><X size={24} /></button>
                </div>

                <div className="p-6 overflow-y-auto flex-1 space-y-5">
                  {/* Step indicator */}
                  <div className="flex items-center gap-2 text-xs">
                    {['date', 'slot', 'details'].map((step, i) => (
                      <React.Fragment key={step}>
                        {i > 0 && <ChevronRight size={14} className="text-slate-300"/>}
                        <span className={`px-3 py-1 rounded-full font-semibold ${
                          bookingStep === step ? 'bg-orange-500 text-white' : 
                          ['date','slot','details'].indexOf(bookingStep) > i ? 'bg-green-100 text-green-700' :
                          'bg-slate-100 text-slate-400'
                        }`}>{i+1}. {step === 'date' ? 'Date' : step === 'slot' ? 'Time' : 'Details'}</span>
                      </React.Fragment>
                    ))}
                  </div>

                  {/* STEP 1: Date Selection */}
                  {bookingStep === 'date' && (
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-3">Select a Date</label>
                      <DateStrip selectedDate={slotDate} onSelect={(d) => { handleSlotDateSelect(d, selectedDoctor.id); setBookingStep('slot'); }} doctorId={selectedDoctor.id}/>
                    </div>
                  )}

                  {/* STEP 2: Slot Selection */}
                  {bookingStep === 'slot' && (
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <label className="text-sm font-semibold text-slate-700">Pick a Time Slot — {slotDate}</label>
                        <button onClick={() => setBookingStep('date')} className="text-xs text-blue-600 hover:underline flex items-center gap-1"><ChevronLeft size={14}/> Change date</button>
                      </div>
                      <SlotGrid slotData={slots} selected={selectedSlot} onSelect={(time) => { setSelectedSlot(time); setBookingStep('details'); }} isLoading={slotsLoading}/>
                    </div>
                  )}

                  {/* STEP 3: Pre-consultation Details + Confirm */}
                  {bookingStep === 'details' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-sm font-semibold text-slate-700">Pre-consultation Info (optional)</label>
                        <button onClick={() => setBookingStep('slot')} className="text-xs text-blue-600 hover:underline flex items-center gap-1"><ChevronLeft size={14}/> Change slot</button>
                      </div>

                      {/* Booking summary */}
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-sm">
                        <div className="flex justify-between"><span className="text-slate-500">Doctor</span><span className="font-semibold">Dr. {selectedDoctor.firstName} {selectedDoctor.lastName}</span></div>
                        <div className="flex justify-between mt-1"><span className="text-slate-500">Date</span><span className="font-semibold">{slotDate}</span></div>
                        <div className="flex justify-between mt-1"><span className="text-slate-500">Time</span><span className="font-semibold text-orange-600">{selectedSlot}</span></div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Symptoms / Reason for visit</label>
                        <textarea rows={2} value={bookingSymptoms} onChange={e => setBookingSymptoms(e.target.value)} placeholder="e.g. Fever for 3 days, headache..." className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 resize-none"/>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Allergies</label>
                        <input value={bookingAllergies} onChange={e => setBookingAllergies(e.target.value)} placeholder="e.g. Penicillin, dust" className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"/>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Pre-existing Conditions</label>
                        <input value={bookingConditions} onChange={e => setBookingConditions(e.target.value)} placeholder="e.g. Diabetes, hypertension" className="w-full p-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"/>
                      </div>

                      <button 
                        onClick={handleBookAppointment} 
                        disabled={bookingSubmitting}
                        className="w-full bg-orange-600 text-white py-3 rounded-xl font-bold hover:bg-orange-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {bookingSubmitting ? <><Loader2 size={18} className="animate-spin"/> Booking...</> : <><CheckCircle size={18}/> Confirm Appointment</>}
                      </button>
                    </div>
                  )}
                </div>
            </div>
        </div>
      )}

      {/* --- RESCHEDULE MODAL --- */}
      {rescheduleAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="bg-blue-700 p-4 flex justify-between items-center text-white flex-shrink-0">
              <div>
                <h3 className="font-bold text-lg flex items-center gap-2"><RefreshCw size={20}/> Reschedule Appointment</h3>
                <p className="text-blue-200 text-xs">Dr. {rescheduleAppt.doctorName} — {rescheduleAppt.appointmentDate} at {rescheduleAppt.appointmentTime}</p>
              </div>
              <button onClick={() => setRescheduleAppt(null)}><X size={24} /></button>
            </div>
            <div className="p-6 overflow-y-auto flex-1 space-y-5">
              <label className="block text-sm font-semibold text-slate-700 mb-2">Pick a new date</label>
              <DateStrip selectedDate={rescheduleDate} onSelect={(d) => handleRescheduleDateSelect(d, rescheduleAppt.doctorId)} doctorId={rescheduleAppt.doctorId}/>

              {rescheduleDate && (
                <>
                  <label className="block text-sm font-semibold text-slate-700">Pick a new time — {rescheduleDate}</label>
                  <SlotGrid slotData={rescheduleSlots} selected={rescheduleSelectedSlot} onSelect={setRescheduleSelectedSlot} isLoading={rescheduleSlotsLoading}/>
                </>
              )}

              {rescheduleSelectedSlot && (
                <div className="bg-blue-50 p-3 rounded-lg border border-blue-200 text-sm">
                  <p className="text-slate-600">New appointment: <span className="font-bold text-blue-700">{rescheduleDate} at {rescheduleSelectedSlot}</span></p>
                </div>
              )}

              <button
                onClick={handleReschedule}
                disabled={!rescheduleSelectedSlot || rescheduleSubmitting}
                className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {rescheduleSubmitting ? <><Loader2 size={18} className="animate-spin"/> Rescheduling...</> : <><RefreshCw size={18}/> Confirm Reschedule</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- REVIEW MODAL --- */}
      {reviewingAppointment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-4 flex justify-between items-center text-white">
              <h3 className="font-bold text-lg">Review Dr. {reviewingAppointment.doctorName || 'Doctor'}</h3>
              <button onClick={() => setReviewingAppointment(null)}><X size={24} /></button>
            </div>
            <div className="p-6 space-y-5">
              <div className="text-center">
                <p className="text-sm text-slate-500 mb-3">How was your experience?</p>
                <div className="flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      key={star}
                      onMouseEnter={() => setReviewHover(star)}
                      onMouseLeave={() => setReviewHover(0)}
                      onClick={() => setReviewRating(star)}
                      className="transition-transform hover:scale-125"
                    >
                      <Star
                        size={32}
                        className={`${(reviewHover || reviewRating) >= star ? 'text-yellow-400 fill-yellow-400' : 'text-slate-300'} transition-colors`}
                      />
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  {reviewRating === 1 ? 'Poor' : reviewRating === 2 ? 'Fair' : reviewRating === 3 ? 'Good' : reviewRating === 4 ? 'Very Good' : reviewRating === 5 ? 'Excellent' : 'Select a rating'}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Your Review (optional)</label>
                <textarea
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share your experience with the doctor..."
                  className="w-full p-3 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 resize-none"
                />
              </div>
              <button
                onClick={handleSubmitReview}
                disabled={submittingReview || reviewRating === 0}
                className="w-full bg-orange-600 text-white py-3 rounded-xl font-bold hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {submittingReview ? <><Loader2 size={18} className="animate-spin" /> Submitting...</> : <><Star size={18} /> Submit Review</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- MEDICHOTU FLOATING CHAT WIDGET --- */}
      <MediChotuWidget />

      {/* --- BOOKING RECEIPT MODAL --- */}
      {receiptAppointment && (
        <BookingReceipt
          appointment={receiptAppointment}
          onClose={() => setReceiptAppointment(null)}
        />
      )}

      {/* --- PROFILE PICTURE PREVIEW MODAL --- */}
      <ProfilePictureModal
        isOpen={showPictureModal}
        pictureUrl={selectedDoctorForPreview?.profilePictureUrl ? 
          `${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/api/uploads/profile-pictures/${selectedDoctorForPreview.profilePictureUrl}` 
          : null}
        pictureId={selectedDoctorForPreview?.profilePictureUrl}
        doctorName={selectedDoctorForPreview ? `Dr. ${selectedDoctorForPreview.firstName} ${selectedDoctorForPreview.lastName}` : ''}
        onClose={() => setShowPictureModal(false)}
      />

      {/* Doctor Profile Modal */}
      <DoctorProfileModal />
    </div>
  );
}