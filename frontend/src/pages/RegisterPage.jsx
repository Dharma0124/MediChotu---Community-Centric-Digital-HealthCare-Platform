import React, { useState } from 'react';
import api from '../api';
import toast from 'react-hot-toast';
import { useNavigate, Link } from 'react-router-dom';
import SPECIALTIES from '../constants/specialties';
import { User, Mail, Lock, Phone, ArrowRight, Eye, EyeOff, Heart, Stethoscope, Building2, MapPin, Briefcase, Calendar, Upload, ShieldCheck } from 'lucide-react';
import LocationPicker from '../components/LocationPicker';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState('patient'); // 'patient' | 'doctor' | 'hospital'
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState('');

  // Unified State for all forms
  const [formData, setFormData] = useState({
    firstName: '', lastName: '', email: '', phone: '', password: '', confirmPassword: '',
    // Patient Specific
    age: '', gender: 'Male', dateOfBirth: '',
    // Patient location
    address: '', city: '',
    // Doctor Specific
    specialty: '',
    clinicName: '', clinicAddress: '', clinicCity: '',
    // Hospital Specific
    hospitalName: '', hospitalAddress: '', hospitalCity: '', state: '',
    hospitalType: '', totalBeds: '', emergencyServices: false,
    contactNumber: '', registrationDocument: '',
    // Location (shared for hospital & doctor)
    latitude: null, longitude: null
  });

  // Reset form when role changes
  const handleRoleChange = (newRole) => {
    setRole(newRole);
    setError('');
    setFormData({
      firstName: '', lastName: '', email: '', phone: '', password: '', confirmPassword: '',
      age: '', gender: 'Male', dateOfBirth: '',
      address: '', city: '',
      specialty: '', clinicName: '', clinicAddress: '', clinicCity: '',
      hospitalName: '', hospitalAddress: '', hospitalCity: '', state: '',
      hospitalType: '', totalBeds: '', emergencyServices: false,
      contactNumber: '', registrationDocument: '',
      latitude: null, longitude: null
    });
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      if (role === 'hospital') {
         // 1. HOSPITAL REGISTRATION PAYLOAD
         const payload = {
             hospitalName: formData.hospitalName,
             address: formData.hospitalAddress,
             city: formData.hospitalCity,
             state: formData.state,
             hospitalType: formData.hospitalType,
             totalBeds: formData.totalBeds ? parseInt(formData.totalBeds) : null,
             emergencyServices: formData.emergencyServices,
             contactNumber: formData.contactNumber,
             registrationDocument: formData.registrationDocument,
             adminFirstName: formData.firstName,
             adminLastName: formData.lastName,
             email: formData.email,
             password: formData.password,
             latitude: formData.latitude,
             longitude: formData.longitude
         };
         await api.post('/api/auth/register/hospital', payload);
         toast.success('Hospital Registered! Login with your Admin email.');

      } else if (role === 'doctor') {
        // 2. DOCTOR REGISTRATION PAYLOAD
        const payload = {
            firstName: formData.firstName,
            lastName: formData.lastName,
            email: formData.email,
            password: formData.password,
            contact: formData.phone,
            specialty: formData.specialty,
            clinicName: formData.clinicName,
            clinicAddress: formData.clinicAddress,
            clinicCity: formData.clinicCity,
            latitude: formData.latitude,
            longitude: formData.longitude
        };
        await api.post('/api/auth/register/doctor', payload);
        toast.success('Doctor Registration Successful! Please Login.');

      } else {
        // 3. PATIENT REGISTRATION PAYLOAD
        const payload = {
            firstName: formData.firstName,
            lastName: formData.lastName,
            email: formData.email,
            password: formData.password,
            contactNumber: formData.phone,
            age: formData.age,
            gender: formData.gender,
            dateOfBirth: formData.dateOfBirth || null,
            address: formData.address,
            city: formData.city
        };
        await api.post('/api/auth/register/patient', payload);
        toast.success('Patient Registration Successful! Please Login.');
      }

      localStorage.setItem('registerEmail', formData.email);

      navigate('/login');

    } catch (err) {
      console.error(err);
      setError(err.response?.data || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setResendLoading(true);
    setResendMessage('');
    try {
      await api.post('/api/auth/resend-verification', { email: formData.email });
      setResendMessage('Verification email sent! Please check your inbox.');
    } catch (err) {
      setResendMessage(err.response?.data?.message || 'Failed to resend verification email.');
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div 
      className="relative min-h-screen w-full bg-cover bg-center flex items-center justify-center"
      style={{ backgroundImage: "url('/login-bg.jpg')" }}
    >
      {/* Dark Overlay */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[3px]"></div>

      <div className="relative z-10 w-full max-w-5xl p-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        
        {/* LEFT SIDE: Branding Text */}
        <div className="text-white space-y-6 hidden lg:block">
          <h1 className="text-5xl font-extrabold leading-tight tracking-wide drop-shadow-lg">
            Start Your Health <br/> Journey.
          </h1>
          <p className="text-xl font-serif italic text-blue-100/90 leading-relaxed border-l-4 border-orange-500 pl-4">
            "The greatest wealth is health." <br/>
            Join MediChotu to manage yours better.
          </p>
        </div>

        {/* RIGHT SIDE: Register Form */}
        <div className="w-full max-w-md mx-auto">
          <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl border border-white/20 shadow-2xl">
            
            <div className="mb-6 text-center">
              <h2 className="text-3xl font-bold text-white mb-1">Create Account</h2>
              <p className="text-gray-200 text-sm">Join MediChotu today</p>
            </div>

            {/* 3-Way Role Toggle */}
            <div className="flex bg-black/30 p-1 rounded-lg mb-6 gap-1">
                <button type="button" onClick={() => handleRoleChange('patient')}
                  className={`flex-1 flex flex-col items-center justify-center py-2 rounded-md transition-all font-bold text-xs ${role === 'patient' ? 'bg-orange-500 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}>
                  <Heart size={16} className="mb-1"/> Patient
                </button>
                <button type="button" onClick={() => handleRoleChange('doctor')}
                  className={`flex-1 flex flex-col items-center justify-center py-2 rounded-md transition-all font-bold text-xs ${role === 'doctor' ? 'bg-blue-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}>
                  <Stethoscope size={16} className="mb-1"/> Doctor
                </button>
                <button type="button" onClick={() => handleRoleChange('hospital')}
                  className={`flex-1 flex flex-col items-center justify-center py-2 rounded-md transition-all font-bold text-xs ${role === 'hospital' ? 'bg-purple-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}>
                  <Building2 size={16} className="mb-1"/> Hospital
                </button>
            </div>

            <form onSubmit={handleRegister} className="space-y-4">

              {/* HOSPITAL SPECIFIC FIELDS */}
              {role === 'hospital' && (
                  <div className="space-y-4 mb-4 p-4 bg-purple-900/30 rounded-lg border border-purple-500/30">
                      <div className="relative">
                          <Building2 className="absolute left-3 top-3.5 text-gray-400" size={18} />
                          <input required name="hospitalName" value={formData.hospitalName} onChange={handleChange} 
                              className="w-full pl-10 pr-3 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="Hospital Name" />
                      </div>
                      <div className="flex gap-3">
                          <input required name="hospitalCity" value={formData.hospitalCity} onChange={handleChange} 
                              className="w-1/2 px-3 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="City" />
                          <input name="state" value={formData.state} onChange={handleChange} 
                              className="w-1/2 px-3 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="State" />
                      </div>
                      <input required name="hospitalAddress" value={formData.hospitalAddress} onChange={handleChange} 
                          className="w-full px-3 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="Full Address" />
                      <div className="flex gap-3">
                          <select name="hospitalType" value={formData.hospitalType} onChange={handleChange}
                              className="w-1/2 px-3 py-3 bg-black/20 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-purple-500 appearance-none">
                              <option value="" className="text-black">Hospital Type</option>
                              <option value="Government" className="text-black">Government</option>
                              <option value="Private" className="text-black">Private</option>
                              <option value="Trust" className="text-black">Trust</option>
                              <option value="Clinic" className="text-black">Clinic</option>
                          </select>
                          <input type="number" name="totalBeds" value={formData.totalBeds} onChange={handleChange} 
                              className="w-1/2 px-3 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="Total Beds (optional)" />
                      </div>
                      <div className="flex gap-3 items-center">
                          <input type="text" name="contactNumber" value={formData.contactNumber} onChange={handleChange} 
                              className="flex-1 px-3 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500" placeholder="Hospital Phone" />
                          <label className="flex items-center gap-2 text-white text-sm whitespace-nowrap">
                              <input type="checkbox" name="emergencyServices" checked={formData.emergencyServices} 
                                  onChange={(e) => setFormData({...formData, emergencyServices: e.target.checked})}
                                  className="w-4 h-4 accent-purple-500" />
                              Emergency Services
                          </label>
                      </div>
                      {/* Document upload */}
                      <div className="space-y-2">
                          <label className="text-xs text-purple-200 font-bold uppercase tracking-wider flex items-center gap-1">
                              <Upload size={12}/> Registration Certificate / License <span className="text-red-400">*</span>
                          </label>
                          <input type="file" accept="image/*,.pdf" required
                              onChange={async (e) => {
                                  const file = e.target.files[0];
                                  if (!file) return;
                                  const fd = new FormData();
                                  fd.append('file', file);
                                  try {
                                      const res = await api.post('/api/files/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                                      setFormData(prev => ({...prev, registrationDocument: res.data.url }));
                                      toast.success('Document uploaded!');
                                  } catch { toast.error('Upload failed'); }
                              }}
                              className="w-full text-sm text-gray-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-purple-600 file:text-white file:text-sm file:font-medium hover:file:bg-purple-500 file:cursor-pointer"
                          />
                          {formData.registrationDocument && <p className="text-xs text-green-400 flex items-center gap-1"><ShieldCheck size={12}/> Document uploaded</p>}
                      </div>
                      <div className="text-xs text-purple-200 font-bold uppercase tracking-wider text-center">Admin Details</div>
                      {/* Location Picker for Hospital */}
                      <div className="mt-2">
                        <LocationPicker
                          value={formData.latitude ? { lat: formData.latitude, lng: formData.longitude } : null}
                          onChange={({ lat, lng }) => setFormData({ ...formData, latitude: lat, longitude: lng })}
                          label="Hospital Location (optional — auto-detected from address)"
                          height="180px"
                          darkMode={true}
                        />
                      </div>
                  </div>
              )}

              {/* COMMON: Name Fields */}
              <div className="flex gap-3">
                <div className="relative w-1/2">
                    <User className="absolute left-3 top-3.5 text-gray-400" size={18} />
                    <input type="text" name="firstName" required value={formData.firstName} onChange={handleChange}
                      placeholder="First Name"
                      className="w-full pl-10 pr-3 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                </div>
                <div className="relative w-1/2">
                    <input type="text" name="lastName" required value={formData.lastName} onChange={handleChange}
                      placeholder="Last Name"
                      className="w-full px-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                </div>
              </div>

              {/* COMMON: Email */}
              <div className="relative">
                <Mail className="absolute left-3 top-3.5 text-gray-400" size={18} />
                <input type="email" name="email" required value={formData.email} onChange={handleChange}
                  placeholder="Email Address"
                  className="w-full pl-10 pr-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              {/* DOCTOR & PATIENT ONLY: Phone */}
              {role !== 'hospital' && (
                 <div className="relative">
                    <Phone className="absolute left-3 top-3.5 text-gray-400" size={18} />
                    <input type="text" name="phone" required value={formData.phone} onChange={handleChange}
                      placeholder="Phone Number"
                      className="w-full pl-10 pr-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                 </div>
              )}

              {/* DOCTOR SPECIFIC: Specialty */}
              {role === 'doctor' && (
                  <>
                  <div className="relative">
                     <Briefcase className="absolute left-3 top-3.5 text-gray-400" size={18} />
                     <select name="specialty" value={formData.specialty} onChange={handleChange}
                        className="w-full pl-10 pr-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none">
                        <option value="" className="text-black">Select Specialty</option>
                        {SPECIALTIES.map(s => <option key={s} value={s} className="text-black">{s}</option>)}
                     </select>
                  </div>
                  {/* Clinic Details */}
                  <div className="p-3 bg-blue-900/30 rounded-lg border border-blue-500/30 space-y-3">
                    <p className="text-xs text-blue-200 font-bold uppercase tracking-wider">Clinic Details</p>
                    <input name="clinicName" value={formData.clinicName} onChange={handleChange}
                        className="w-full px-3 py-2.5 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" placeholder="Clinic Name" />
                    <div className="flex gap-3">
                        <input name="clinicCity" value={formData.clinicCity} onChange={handleChange}
                            className="w-1/2 px-3 py-2.5 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" placeholder="Clinic City" />
                        <input name="clinicAddress" value={formData.clinicAddress} onChange={handleChange}
                            className="w-1/2 px-3 py-2.5 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm" placeholder="Clinic Address" />
                    </div>
                    <LocationPicker
                      value={formData.latitude ? { lat: formData.latitude, lng: formData.longitude } : null}
                      onChange={({ lat, lng }) => setFormData({ ...formData, latitude: lat, longitude: lng })}
                      label="Clinic Location (optional — auto-detected from address)"
                      height="180px"
                      darkMode={true}
                    />
                  </div>
                  </>
              )}

              {/* PATIENT SPECIFIC: Age, Gender & DOB */}
              {role === 'patient' && (
                 <>
                 <div className="flex gap-3">
                    <input type="number" name="age" value={formData.age} onChange={handleChange}
                      placeholder="Age (optional)"
                      className="w-1/2 px-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                    <select name="gender" value={formData.gender} onChange={handleChange}
                       className="w-1/2 px-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-orange-500 appearance-none">
                       <option value="Male" className="text-black">Male</option>
                       <option value="Female" className="text-black">Female</option>
                    </select>
                 </div>
                 <div className="relative">
                    <Calendar className="absolute left-3 top-3.5 text-gray-400" size={18} />
                    <input type="date" name="dateOfBirth" required value={formData.dateOfBirth} onChange={handleChange}
                      max={new Date().toISOString().split('T')[0]}
                      className="w-full pl-10 pr-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                      title="Date of Birth"
                    />
                 </div>
                 {/* Address & City */}
                 <div className="flex gap-3">
                    <input name="city" value={formData.city} onChange={handleChange}
                      placeholder="City"
                      className="w-1/2 px-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                    <input name="address" value={formData.address} onChange={handleChange}
                      placeholder="Address (optional)"
                      className="w-1/2 px-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                 </div>
                 </>
              )}

              {/* COMMON: Password */}
              <div className="relative">
                <Lock className="absolute left-3 top-3.5 text-gray-400" size={18} />
                <input type={showPassword ? "text" : "password"} name="password" required value={formData.password} onChange={handleChange}
                  placeholder="Create Password (min 8 chars)"
                  className="w-full pl-10 pr-12 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-3.5 text-gray-400 hover:text-white cursor-pointer">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {/* COMMON: Confirm Password */}
              <div className="relative">
                <Lock className="absolute left-3 top-3.5 text-gray-400" size={18} />
                <input type={showPassword ? "text" : "password"} name="confirmPassword" required value={formData.confirmPassword} onChange={handleChange}
                  placeholder="Confirm Password"
                  className="w-full pl-10 pr-12 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              {error && (
                <div className="p-3 bg-red-500/80 text-white text-sm rounded-lg text-center backdrop-blur-sm">
                  {error}
                  {error.includes('verify your email') && (
                    <div className="mt-3">
                      <button
                        type="button"
                        disabled={resendLoading}
                        onClick={handleResendVerification}
                        className="bg-orange-500 hover:bg-orange-600 text-white px-4 py-2 rounded-lg font-semibold mt-2"
                      >
                        {resendLoading ? 'Sending...' : 'Resend Verification Email'}
                      </button>
                      {resendMessage && <div className="text-green-200 mt-2 text-sm">{resendMessage}</div>}
                    </div>
                  )}
                </div>
              )}

              <button type="submit" disabled={loading}
                className={`w-full text-white py-3 rounded-lg font-bold transition-all flex items-center justify-center gap-2 shadow-lg hover:scale-[1.02]
                  ${role === 'patient' ? 'bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700' : 
                    role === 'doctor' ? 'bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700' :
                    'bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700'
                  }`}
              >
                {loading ? 'Creating Account...' : `Register as ${role.charAt(0).toUpperCase() + role.slice(1)}`}
                {!loading && <ArrowRight size={18} />}
              </button>

              <div className="text-center mt-4">
                <p className="text-gray-300 text-sm">
                  Already have an account?{' '}
                  <Link to="/login" className="text-orange-400 font-bold hover:text-orange-300 hover:underline">
                    Sign In
                  </Link>
                </p>
              </div>

            </form>
          </div>
        </div>
      </div>
    </div>
  );
}