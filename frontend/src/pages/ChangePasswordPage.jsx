import toast from 'react-hot-toast';
import React, { useState, useEffect } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import { Lock, ShieldCheck, AlertTriangle, Eye, EyeOff, HeartPulse, UserCircle } from 'lucide-react';

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const role = localStorage.getItem('role') || 'PATIENT';
  
  // User Details State
  const [userProfile, setUserProfile] = useState(null);
  
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  
  // Toggles
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Determine the correct dashboard route and profile API per role
  const getDashboardRoute = () => {
    if (role === 'DOCTOR') return '/doctor-dashboard';
    if (role === 'RECEPTIONIST') return '/receptionist-dashboard';
    return '/dashboard';
  };

  const getProfileApi = () => {
    if (role === 'DOCTOR') return '/api/doctor/profile';
    if (role === 'RECEPTIONIST') return '/api/hospital/profile';
    return '/api/patient/profile';
  };

  // --- 1. FETCH USER DETAILS ON LOAD ---
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await api.get(`${getProfileApi()}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        setUserProfile(res.data);
      } catch (err) {
        console.error("Failed to load profile for security check", err);
      }
    };
    fetchProfile();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (passwords.newPassword.length < 8) {
        setError("Password must be at least 8 characters long.");
        return;
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
        setError("Passwords do not match.");
        return;
    }

    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      await api.post('/api/auth/change-password', 
        { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword }, 
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success("Password updated successfully! Redirecting to Dashboard...");
      localStorage.setItem('requiresPasswordChange', 'false');
      navigate(getDashboardRoute());

    } catch (err) {
      const d = err.response?.data;
      const msg = typeof d === 'string' ? d : d?.message || d?.error || "Failed to update password. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Display name based on role
  const displayName = userProfile 
    ? (role === 'DOCTOR' 
        ? `Dr. ${userProfile.firstName} ${userProfile.lastName}` 
        : `${userProfile.firstName} ${userProfile.lastName}`)
    : null;

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl overflow-hidden">
        
        {/* HEADER */}
        <div className="bg-orange-600 p-6 text-center">
            {/* BRANDING */}
            <div className="flex items-center justify-center gap-2 text-white/80 mb-6">
                <HeartPulse size={18} />
                <span className="font-bold text-sm tracking-wider uppercase">MediChotu Security</span>
            </div>

            <div className="mx-auto w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mb-4">
                <ShieldCheck className="text-white" size={32} />
            </div>
            <h2 className="text-2xl font-bold text-white">Security Update Required</h2>
            <p className="text-orange-100 text-sm mt-2 mb-4">
                You must change your default password to continue.
            </p>

            {/* --- NEW: USER IDENTITY CARD --- */}
            {userProfile && (
                <div className="bg-orange-700/50 rounded-lg p-3 flex items-center gap-3 text-left border border-orange-500/30">
                    <div className="bg-white/20 p-2 rounded-full text-white">
                        <UserCircle size={24} />
                    </div>
                    <div>
                        <p className="text-white font-bold text-sm">
                            {displayName}
                        </p>
                        <p className="text-orange-200 text-xs font-mono">
                            {userProfile.email}
                        </p>
                    </div>
                </div>
            )}
        </div>

        <div className="p-8">
            <form onSubmit={handleSubmit} className="space-y-5">
                {error && (
                    <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-center gap-2 border border-red-100">
                        <AlertTriangle size={16} /> {error}
                    </div>
                )}

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Current Password</label>
                    <div className="relative">
                        <Lock className="absolute left-3 top-3 text-slate-400" size={18} />
                        <input 
                            type={showCurrent ? "text" : "password"} 
                            required 
                            className="w-full pl-10 pr-10 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                            placeholder="Enter current password"
                            value={passwords.currentPassword}
                            onChange={e => setPasswords({...passwords, currentPassword: e.target.value})}
                        />
                        <button
                            type="button"
                            onClick={() => setShowCurrent(!showCurrent)}
                            className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                        >
                            {showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">New Password</label>
                    <div className="relative">
                        <Lock className="absolute left-3 top-3 text-slate-400" size={18} />
                        <input 
                            type={showNew ? "text" : "password"} 
                            required 
                            className="w-full pl-10 pr-10 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                            placeholder="Enter new password"
                            value={passwords.newPassword}
                            onChange={e => setPasswords({...passwords, newPassword: e.target.value})}
                        />
                        <button
                            type="button"
                            onClick={() => setShowNew(!showNew)}
                            className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                        >
                            {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Confirm Password</label>
                    <div className="relative">
                        <Lock className="absolute left-3 top-3 text-slate-400" size={18} />
                        <input 
                            type={showConfirm ? "text" : "password"} 
                            required 
                            className="w-full pl-10 pr-10 py-2 border rounded-lg focus:ring-2 focus:ring-orange-500 outline-none transition-all"
                            placeholder="Confirm new password"
                            value={passwords.confirmPassword}
                            onChange={e => setPasswords({...passwords, confirmPassword: e.target.value})}
                        />
                        <button
                            type="button"
                            onClick={() => setShowConfirm(!showConfirm)}
                            className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                        >
                            {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </div>
                </div>

                <button 
                    type="submit" 
                    disabled={loading}
                    className="w-full bg-slate-900 text-white py-3 rounded-xl font-bold hover:bg-slate-800 transition-colors shadow-lg disabled:opacity-50"
                >
                    {loading ? "Updating..." : "Update Password & Login"}
                </button>
            </form>
        </div>
      </div>
    </div>
  );
}