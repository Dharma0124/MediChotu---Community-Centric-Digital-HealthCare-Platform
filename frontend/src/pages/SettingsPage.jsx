import React, { useState, useEffect } from 'react';
import api from '../api';
import { User, Phone, Save, ArrowLeft, Mail, Calendar, Shield, Heart, AlertCircle, UserCheck, MapPin, X, Camera } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ProfilePictureUpload from '../components/ProfilePictureUpload';
import { InlineSpinner } from '../components/LoadingSpinner';

export default function SettingsPage() {
  const navigate = useNavigate();
  const role = localStorage.getItem('role') || 'PATIENT';

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    contactNumber: '',
    email: '',
    age: '',
    dateOfBirth: '',
    gender: '',
    bloodGroup: '',
    allergies: '',
    preExistingConditions: '',
    emergencyContactName: '',
    emergencyContactNumber: '',
    address: '',
    city: ''
  });
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [profile, setProfile] = useState(null);
  const [showProfilePictureUpload, setShowProfilePictureUpload] = useState(false);
  const [userType, setUserType] = useState('patient'); // 'patient' or 'doctor'

  // Determine the correct dashboard route per role
  const getDashboardRoute = () => {
    if (role === 'DOCTOR') return '/doctor-dashboard';
    if (role === 'RECEPTIONIST') return '/receptionist-dashboard';
    return '/dashboard';
  };

  // Determine the correct profile API per role
  const getProfileApi = () => {
    if (role === 'DOCTOR') return '/api/doctor/profile';
    if (role === 'RECEPTIONIST') return '/api/hospital/profile';
    return '/api/patient/profile';
  };

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem('token');
        const userRole = localStorage.getItem('role') || 'PATIENT';
        setUserType(userRole === 'DOCTOR' ? 'doctor' : 'patient');
        const response = await api.get(`${getProfileApi()}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = response.data;
        setProfile(data);
        setFormData({
          firstName: data.firstName || '',
          lastName: data.lastName || '',
          contactNumber: data.contactNumber || data.contact || '',
          email: data.email || '',
          age: data.age || '',
          dateOfBirth: data.dateOfBirth || '',
          gender: data.gender || '',
          bloodGroup: data.bloodGroup || '',
          allergies: data.allergies || '',
          preExistingConditions: data.preExistingConditions || '',
          emergencyContactName: data.emergencyContactName || '',
          emergencyContactNumber: data.emergencyContactNumber || '',
          address: data.address || '',
          city: data.city || ''
        });
      } catch (err) {
        console.error("Failed to load profile", err);
      } finally {
        setLoading(false);
      }
    };
    fetchProfile();
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (role !== 'PATIENT') {
      setMessage('Profile editing is only available for patients. Contact your admin for changes.');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const payload = {
        firstName: formData.firstName || null,
        lastName: formData.lastName || null,
        contactNumber: formData.contactNumber || null,
        age: formData.age ? parseInt(formData.age) : 0,
        dateOfBirth: formData.dateOfBirth ? new Date(formData.dateOfBirth).toISOString().split('T')[0] : null,
        gender: formData.gender || null,
        bloodGroup: formData.bloodGroup || null,
        allergies: formData.allergies || null,
        preExistingConditions: formData.preExistingConditions || null,
        emergencyContactName: formData.emergencyContactName || null,
        emergencyContactNumber: formData.emergencyContactNumber || null,
        address: formData.address || null,
        city: formData.city || null
      };
      const response = await api.put(`/api/patient/profile/update`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMessage('Profile updated successfully!');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      console.error('Profile update error:', err.response?.data || err.message);
      setMessage(err.response?.data?.message || 'Failed to update profile. Please try again.');
    }
  };

  const canEdit = role === 'PATIENT';

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        
        <button onClick={() => navigate(getDashboardRoute())} className="flex items-center text-gray-500 hover:text-blue-600 mb-6">
          <ArrowLeft size={20} className="mr-2"/> Back to Dashboard
        </button>

        <h2 className="text-2xl font-bold text-gray-900 mb-2 flex items-center gap-2">
          <User className="text-blue-600" /> Account Settings
        </h2>

        {!canEdit && (
          <div className="mb-6 p-3 bg-amber-50 text-amber-700 text-sm rounded-lg flex items-center gap-2 border border-amber-200">
            <Shield size={16}/> Your profile details are managed by your administrator. This page is read-only.
          </div>
        )}

        {loading ? <InlineSpinner message="Loading settings..." /> : (
          <>
            {/* Profile Picture Upload Modal */}
            {showProfilePictureUpload && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
                  <div className="bg-blue-600 p-4 flex justify-between items-center text-white">
                    <h3 className="font-bold text-lg">Update Profile Picture</h3>
                    <button onClick={() => setShowProfilePictureUpload(false)}><X size={24} /></button>
                  </div>
                  <div className="p-6">
                    <ProfilePictureUpload
                      userType={userType}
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

            {/* Profile Picture Section */}
            <div className="flex items-center gap-4 mb-8 pb-6 border-b border-gray-200">
              <div className="relative group">
                <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center font-bold text-2xl overflow-hidden text-blue-600">
                  {profile?.profilePictureUrl ? (
                    <img src={`${import.meta.env.VITE_API_URL || 'http://localhost:8080'}/api/uploads/profile-pictures/${profile.profilePictureUrl}`} alt={profile?.firstName} className="w-full h-full object-cover" />
                  ) : (
                    profile?.firstName ? profile.firstName[0] : <User size={32} />
                  )}
                </div>
                {canEdit && (
                  <button
                    onClick={() => setShowProfilePictureUpload(true)}
                    className="absolute inset-0 bg-black/40 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Camera size={24} className="text-white" />
                  </button>
                )}
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">{profile?.firstName} {profile?.lastName}</h3>
                <p className="text-sm text-gray-500">{profile?.email}</p>
                {canEdit && (
                  <button
                    onClick={() => setShowProfilePictureUpload(true)}
                    className="text-xs text-blue-600 hover:text-blue-700 font-semibold mt-1 flex items-center gap-1"
                  >
                    <Camera size={12} /> Change Picture
                  </button>
                )}
              </div>
            </div>

            {/* Profile Form */}
            <form onSubmit={handleUpdate} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">First Name</label>
                <input 
                  type="text" 
                  value={formData.firstName}
                  onChange={(e) => setFormData({...formData, firstName: e.target.value})}
                  disabled={!canEdit}
                  className={`w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${!canEdit ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Last Name</label>
                <input 
                  type="text" 
                  value={formData.lastName}
                  onChange={(e) => setFormData({...formData, lastName: e.target.value})}
                  disabled={!canEdit}
                  className={`w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${!canEdit ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 text-gray-400" size={18} />
                <input 
                  type="text" 
                  value={formData.contactNumber}
                  onChange={(e) => setFormData({...formData, contactNumber: e.target.value})}
                  disabled={!canEdit}
                  className={`w-full pl-10 p-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${!canEdit ? 'bg-gray-100 text-gray-500 cursor-not-allowed' : ''}`}
                />
              </div>
            </div>

            {role === 'PATIENT' && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Age</label>
                  <input 
                    type="number" 
                    value={formData.age}
                    onChange={(e) => setFormData({...formData, age: e.target.value})}
                    className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({...formData, gender: e.target.value})}
                    className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            )}

            {/* Date of Birth (Patients only) */}
            {role === 'PATIENT' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
                <input 
                  type="date" 
                  value={formData.dateOfBirth}
                  onChange={(e) => setFormData({...formData, dateOfBirth: e.target.value})}
                  className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}

            {/* Address & City (Patients only) */}
            {role === 'PATIENT' && (
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1"><MapPin size={14} className="text-blue-500"/> City</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Mumbai, Delhi"
                    value={formData.city}
                    onChange={(e) => setFormData({...formData, city: e.target.value})}
                    className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
                  <input 
                    type="text" 
                    placeholder="Street, Area, Locality"
                    value={formData.address}
                    onChange={(e) => setFormData({...formData, address: e.target.value})}
                    className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            )}

            {/* Medical Profile Section (Patients only) */}
            {role === 'PATIENT' && (
              <div className="mt-2 pt-6 border-t border-slate-200 space-y-5">
                <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                  <Heart className="text-rose-500" size={20}/> Medical Profile
                </h3>
                <p className="text-xs text-slate-500 -mt-3">This information helps doctors provide better care during your appointments.</p>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Blood Group</label>
                    <select
                      value={formData.bloodGroup}
                      onChange={(e) => setFormData({...formData, bloodGroup: e.target.value})}
                      className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select</option>
                      {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Known Allergies</label>
                    <input 
                      type="text" 
                      placeholder="e.g. Penicillin, Peanuts"
                      value={formData.allergies}
                      onChange={(e) => setFormData({...formData, allergies: e.target.value})}
                      className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Pre-existing Conditions</label>
                  <input 
                    type="text" 
                    placeholder="e.g. Diabetes, Hypertension, Asthma"
                    value={formData.preExistingConditions}
                    onChange={(e) => setFormData({...formData, preExistingConditions: e.target.value})}
                    className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="bg-amber-50 p-4 rounded-lg border border-amber-200">
                  <h4 className="text-sm font-bold text-amber-800 flex items-center gap-2 mb-3">
                    <AlertCircle size={16}/> Emergency Contact
                  </h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Contact Name</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Parent, Spouse"
                        value={formData.emergencyContactName}
                        onChange={(e) => setFormData({...formData, emergencyContactName: e.target.value})}
                        className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Contact Number</label>
                      <input 
                        type="tel" 
                        placeholder="9876543210"
                        value={formData.emergencyContactNumber}
                        onChange={(e) => setFormData({...formData, emergencyContactNumber: e.target.value})}
                        className="w-full p-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-400 mb-1">Email (Cannot be changed)</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 text-gray-400" size={18} />
                <input 
                  type="text" 
                  value={formData.email} 
                  disabled 
                  className="w-full pl-10 p-2 border bg-gray-100 rounded-lg text-gray-500 cursor-not-allowed"
                />
              </div>
            </div>

            {message && (
              <div className={`p-3 rounded-lg text-sm ${message.includes('success') ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                {message}
              </div>
            )}

            {canEdit && (
              <button type="submit" className="flex items-center justify-center gap-2 w-full bg-blue-600 text-white py-3 rounded-lg font-bold hover:bg-blue-700 transition-colors">
                <Save size={18} /> Save Changes
              </button>
            )}
          </form>
          </>
        )}
      </div>
    </div>
  );
}