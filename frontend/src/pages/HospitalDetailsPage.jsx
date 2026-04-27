import toast from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import api from '../api';
import { useParams, useNavigate } from 'react-router-dom';
import { 
  Building2, MapPin, Phone, ArrowLeft, Stethoscope, Star, 
  Calendar, Clock, X, ShieldCheck, Users, Heart, Navigation
} from 'lucide-react';
import BookingReceipt from '../components/BookingReceipt';
import { PageSpinner } from '../components/LoadingSpinner';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const hospitalPinIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

export default function HospitalDetailsPage() {
  const { id } = useParams(); 
  const navigate = useNavigate();
  
  const [hospital, setHospital] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);

  // Booking State
  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [bookingDate, setBookingDate] = useState('');
  
  // New States for Slot Selection
  const [availableSlots, setAvailableSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [receiptAppointment, setReceiptAppointment] = useState(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const hospRes = await api.get(`/api/public/hospitals/${id}`);
        setHospital(hospRes.data);
        const docsRes = await api.get(`/api/public/hospitals/${id}/doctors`);
        setDoctors(docsRes.data);
      } catch (err) {
        console.error("Failed to load hospital data", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [id]);

  // --- NEW: Fetch Slots when Date or Doctor changes ---
  useEffect(() => {
    if (selectedDoctor && bookingDate) {
        fetchSlots();
    }
  }, [bookingDate, selectedDoctor]);

  const fetchSlots = async () => {
    setLoadingSlots(true);
    setAvailableSlots([]); // Clear previous slots
    setSelectedSlot(null); // Clear previous selection
    try {
        const res = await api.get(`/api/public/hospitals/doctors/${selectedDoctor.id}/slots?date=${bookingDate}`);
        setAvailableSlots(res.data);
    } catch (err) {
        console.error("Failed to fetch slots", err);
    } finally {
        setLoadingSlots(false);
    }
  };

  const handleBookAppointment = async (e) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      const userId = localStorage.getItem('userId');
      
      if (!token || !userId) {
        toast.success("Please login to book an appointment");
        navigate('/login');
        return;
      }

      if (!selectedSlot) {
        toast.success("Please select a time slot.");
        return;
      }

      const payload = {
        doctorId: selectedDoctor.id,
        patientId: userId,
        appointmentDate: bookingDate,
        appointmentTime: selectedSlot // Using the selected slot
      };

      await api.post('/api/appointments/book', payload, {
        headers: { Authorization: `Bearer ${token}` }
      }).then(res => {
        const booked = res.data?.data || res.data;
        toast.success(`Appointment booked with Dr. ${selectedDoctor.lastName} at ${selectedSlot}`);
        setReceiptAppointment(booked);
      });

      // Reset Modal
      setSelectedDoctor(null);
      setSelectedSlot(null);
      setBookingDate('');
    } catch (err) {
      toast.success("Booking Failed. Please try again.");
    }
  };

  if (loading) return <PageSpinner message="Loading Hospital Details" />;
  if (!hospital) return <div className="p-10 text-center">Hospital not found.</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-slate-900 text-white p-8 md:p-12 relative overflow-hidden">
        <button onClick={() => navigate('/dashboard')} className="flex items-center text-slate-300 hover:text-white mb-6">
          <ArrowLeft size={20} className="mr-2"/> Back to Dashboard
        </button>
        
        <div className="relative z-10 max-w-4xl">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 bg-blue-600 rounded-lg shadow-lg">
              <Building2 size={32} />
            </div>
            <div className="flex items-center gap-3">
              <h1 className="text-4xl font-bold">{hospital.name}</h1>
              {hospital.verificationStatus === 'VERIFIED' && (
                <span className="flex items-center gap-1 bg-green-500 text-white text-xs font-bold px-3 py-1.5 rounded-full">
                  <ShieldCheck size={14}/> Verified
                </span>
              )}
              {hospital.verificationStatus === 'PENDING' && (
                <span className="flex items-center gap-1 bg-amber-500 text-white text-xs font-bold px-3 py-1.5 rounded-full">
                  <Clock size={14}/> Pending Verification
                </span>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-6 text-slate-300">
            <div className="flex items-center gap-2"><MapPin size={18}/> {hospital.address}, {hospital.city}</div>
            <div className="flex items-center gap-2"><Phone size={18}/> {hospital.contactNumber}</div>
          </div>
          {/* Stats */}
          <div className="flex gap-6 mt-6">
            {hospital.doctorCount != null && (
              <div className="bg-slate-800/60 px-4 py-2 rounded-lg border border-slate-700">
                <p className="text-2xl font-bold">{hospital.doctorCount}</p>
                <p className="text-xs text-slate-400">Doctors</p>
              </div>
            )}
            {hospital.averageRating != null && hospital.averageRating > 0 && (
              <div className="bg-slate-800/60 px-4 py-2 rounded-lg border border-slate-700">
                <p className="text-2xl font-bold flex items-center gap-1"><Star size={18} className="text-yellow-400 fill-yellow-400"/> {hospital.averageRating.toFixed(1)}</p>
                <p className="text-xs text-slate-400">{hospital.totalReviews || 0} reviews</p>
              </div>
            )}
            {hospital.specialties && hospital.specialties.length > 0 && (
              <div className="bg-slate-800/60 px-4 py-2 rounded-lg border border-slate-700">
                <p className="text-2xl font-bold">{hospital.specialties.length}</p>
                <p className="text-xs text-slate-400">Specialties</p>
              </div>
            )}
          </div>
          {hospital.specialties && hospital.specialties.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {hospital.specialties.map(s => (
                <span key={s} className="px-2 py-1 bg-slate-700 text-slate-300 text-xs rounded-full">{s}</span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6 md:p-8">
        {/* Mini Map Section */}
        {hospital.latitude && hospital.longitude && (
          <div className="mb-8 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
              <h3 className="font-semibold text-slate-700 flex items-center gap-2">
                <MapPin size={16} className="text-red-500" /> Location
              </h3>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Navigation size={12} /> Get Directions
              </a>
            </div>
            <div style={{ height: '220px' }}>
              <MapContainer
                center={[hospital.latitude, hospital.longitude]}
                zoom={15}
                style={{ height: '100%', width: '100%' }}
                scrollWheelZoom={false}
                dragging={false}
                zoomControl={false}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <Marker position={[hospital.latitude, hospital.longitude]} icon={hospitalPinIcon}>
                  <Popup>
                    <strong>{hospital.name}</strong><br/>
                    <span className="text-xs text-gray-600">{hospital.address}, {hospital.city}</span>
                  </Popup>
                </Marker>
              </MapContainer>
            </div>
          </div>
        )}

        <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
          <Stethoscope className="text-blue-600"/> Available Doctors
        </h2>

        {doctors.length === 0 ? (
          <div className="bg-white p-8 rounded-xl shadow-sm text-center text-gray-500">
            No doctors currently registered in this hospital.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {doctors.map((doc) => (
              <div key={doc.id} className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
                <div className="flex justify-between items-start mb-4">
                  <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 font-bold text-xl uppercase">
                    {doc.firstName[0]}
                  </div>
                  <div className="flex items-center gap-1 text-sm font-medium text-slate-500">
                    <Star size={14} className="text-yellow-400 fill-current" /> 4.9
                  </div>
                </div>
                
                <h3 className="text-lg font-bold text-slate-800">Dr. {doc.firstName} {doc.lastName}</h3>
                <p className="text-blue-600 font-medium text-sm mb-4">{doc.specialty}</p>
                
                {doc.managedBy && (
                  <span className="inline-block px-2 py-1 bg-gray-100 text-gray-600 text-xs rounded mb-4">
                      Block: {doc.managedBy}
                  </span>
                )}

                <button 
                  onClick={() => { setSelectedDoctor(doc); setBookingDate(''); setAvailableSlots([]); }}
                  className="w-full mt-2 bg-blue-600 text-white py-2 rounded-lg font-medium hover:bg-blue-700 transition-colors"
                >
                  Book Appointment
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* --- SMART BOOKING MODAL --- */}
      {selectedDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh]">
                <div className="bg-blue-600 p-4 flex justify-between items-center text-white shrink-0">
                    <h3 className="font-bold text-lg">Book Dr. {selectedDoctor.lastName}</h3>
                    <button onClick={() => setSelectedDoctor(null)}><X size={24} className="hover:text-red-200"/></button>
                </div>
                
                <form onSubmit={handleBookAppointment} className="p-6 space-y-6 overflow-y-auto">
                    {/* Date Selection */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Select Date</label>
                        <div className="relative">
                            <Calendar className="absolute left-3 top-2.5 text-gray-400" size={18}/>
                            <input 
                                type="date" 
                                required 
                                className="w-full pl-10 p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                                min={new Date().toISOString().split('T')[0]} // Disable Past Dates
                                value={bookingDate}
                                onChange={(e) => setBookingDate(e.target.value)} 
                            />
                        </div>
                    </div>

                    {/* Slot Selection */}
                    {bookingDate && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">Available Slots</label>
                            {loadingSlots ? (
                                <p className="text-sm text-gray-500 animate-pulse">Checking availability...</p>
                            ) : availableSlots.length === 0 ? (
                                <p className="text-sm text-red-500 bg-red-50 p-3 rounded-lg border border-red-100">
                                    No slots available for this date. (Doctor may be off or fully booked).
                                </p>
                            ) : (
                                <div className="grid grid-cols-3 gap-2">
                                    {availableSlots.filter(s => s.available).map(slot => (
                                        <button
                                            key={slot.time}
                                            type="button"
                                            onClick={() => setSelectedSlot(slot.time)}
                                            className={`py-2 px-1 text-sm rounded-lg border transition-all ${
                                                selectedSlot === slot.time 
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-md transform scale-105' 
                                                : 'bg-white text-gray-700 border-gray-200 hover:border-blue-400 hover:bg-blue-50'
                                            }`}
                                        >
                                            {slot.time}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    <button 
                        type="submit" 
                        disabled={!selectedSlot}
                        className={`w-full py-3 rounded-xl font-bold transition-colors shadow-lg ${
                            selectedSlot 
                            ? 'bg-blue-600 text-white hover:bg-blue-700' 
                            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                    >
                        Confirm Appointment
                    </button>
                </form>
            </div>
        </div>
      )}

      {receiptAppointment && (
        <BookingReceipt
          appointment={receiptAppointment}
          onClose={() => setReceiptAppointment(null)}
        />
      )}
    </div>
  );
}