import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { Mail, CheckCircle, AlertCircle, Clock } from 'lucide-react';
import api from '../api';
import './LoginBot.css';

/**
 * Email Verification Page
 * Allows users to verify their email using the token sent to their email
 */
export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  const emailFromUrl = searchParams.get('email');
  
  const [step, setStep] = useState(token ? 'verifying' : 'input'); // 'input', 'verifying', 'success', 'error'
  const [email, setEmail] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [countdownSeconds, setCountdownSeconds] = useState(5);
  const hasAutoVerifiedRef = useRef(false);
  const isSubmittingRef = useRef(false);

  // Auto-verify if token is in URL
  useEffect(() => {
    // React StrictMode runs effects twice in development.
    // Guard to prevent duplicate verification requests for the same link.
    if (token && !hasAutoVerifiedRef.current) {
      hasAutoVerifiedRef.current = true;
      verifyEmailWithToken(token);
    }
  }, [token]);

  // Countdown timer for redirect
  useEffect(() => {
    if (step === 'success' && countdownSeconds > 0) {
      const timer = setTimeout(() => setCountdownSeconds(countdownSeconds - 1), 1000);
      return () => clearTimeout(timer);
    } else if (step === 'success' && countdownSeconds === 0) {
      navigate('/login');
    }
  }, [step, countdownSeconds, navigate]);

  const verifyEmailWithToken = async (verificationToken) => {
    if (isSubmittingRef.current) {
      return;
    }

    if (!email && !token) {
      setStep('error');
      setMessage('Email is required.');
      return;
    }

    isSubmittingRef.current = true;
    setLoading(true);
    setStep('verifying');
    
    try {
      // If token is from URL, prefer email in URL, then typed email, then local storage fallback.
      let emailToVerify = email;
      if (token && !emailToVerify) {
        emailToVerify = emailFromUrl || localStorage.getItem('registerEmail') || '';
      }

      if (!emailToVerify) {
        setStep('input');
        setMessage('Please enter your email address.');
        setLoading(false);
        isSubmittingRef.current = false;
        return;
      }

      const normalizedEmail = emailToVerify.trim().toLowerCase();
      const normalizedToken = verificationToken.trim();

      const response = await api.post('/api/auth/verify-email', {
        email: normalizedEmail,
        token: normalizedToken,
      });

      setStep('success');
      setMessage(response.data.message || 'Email verified successfully! Redirecting to login...');
      setCountdownSeconds(5);
      
      // Clear stored email
      localStorage.removeItem('registerEmail');
    } catch (error) {
      setStep('error');
      setMessage(
        error.response?.data?.message ||
        'Verification failed. The link may have expired or is invalid.'
      );
      console.error('Email verification error:', error);
    } finally {
      setLoading(false);
      isSubmittingRef.current = false;
    }
  };

  const handleManualVerification = (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setMessage('Please enter your email address.');
      return;
    }
    if (!manualToken.trim()) {
      setMessage('Please enter the verification token.');
      return;
    }
    verifyEmailWithToken(manualToken);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-orange-500 to-orange-600 px-6 py-8 text-center">
            <h1 className="text-3xl font-bold text-white mb-2">🤖 MediChotu</h1>
            <p className="text-orange-100">Email Verification</p>
          </div>

          {/* Content */}
          <div className="p-8">
            {/* Success State */}
            {step === 'success' && (
              <div className="text-center space-y-4">
                <div className="flex justify-center">
                  <CheckCircle className="w-16 h-16 text-green-500" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Verification Successful!</h2>
                <p className="text-gray-600 text-sm">{message}</p>
                <p className="text-gray-500 text-xs">
                  Redirecting to login in {countdownSeconds} seconds...
                </p>
                <Link
                  to="/login"
                  className="inline-block mt-4 px-6 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition"
                >
                  Go to Login
                </Link>
              </div>
            )}

            {/* Error State */}
            {step === 'error' && (
              <div className="text-center space-y-4">
                <div className="flex justify-center">
                  <AlertCircle className="w-16 h-16 text-red-500" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Verification Failed</h2>
                <p className="text-gray-600 text-sm">{message}</p>
                
                {/* Manual token input fallback */}
                {!token && (
                  <form onSubmit={handleManualVerification} className="space-y-4 mt-6 pt-6 border-t">
                    <p className="text-gray-600 text-sm">Enter your verification details:</p>
                    
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="your@email.com"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Verification Token</label>
                      <textarea
                        value={manualToken}
                        onChange={(e) => setManualToken(e.target.value)}
                        placeholder="Paste the verification token from your email"
                        rows="3"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent font-mono text-xs"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:bg-gray-400 transition font-medium"
                    >
                      {loading ? 'Verifying...' : 'Verify Email'}
                    </button>
                  </form>
                )}

                <div className="space-y-2 text-sm text-gray-600 mt-6">
                  <p>Tips:</p>
                  <ul className="list-disc list-inside text-left space-y-1 text-xs">
                    <li>Check your spam/junk folder</li>
                    <li>The link expires in 24 hours</li>
                    <li>Copy the entire verification link from the email</li>
                  </ul>
                </div>

                <Link
                  to="/login"
                  className="inline-block mt-4 px-6 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition"
                >
                  Back to Login
                </Link>
              </div>
            )}

            {/* Input State */}
            {step === 'input' && (
              <div className="text-center space-y-4">
                <div className="flex justify-center">
                  <Mail className="w-16 h-16 text-blue-500" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Verify Your Email</h2>
                <p className="text-gray-600 text-sm">
                  Enter your email and verification token to verify your account
                </p>

                <form onSubmit={handleManualVerification} className="space-y-4 mt-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Email Address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Verification Token</label>
                    <textarea
                      value={manualToken}
                      onChange={(e) => setManualToken(e.target.value)}
                      placeholder="Paste the verification token from your email"
                      rows="3"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent font-mono text-xs"
                    />
                  </div>

                  {message && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                      {message}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:bg-gray-400 transition font-medium"
                  >
                    {loading ? 'Verifying...' : 'Verify Email'}
                  </button>
                </form>

                <Link
                  to="/login"
                  className="inline-block mt-4 text-orange-500 hover:text-orange-600 text-sm font-medium"
                >
                  Back to Login
                </Link>
              </div>
            )}

            {/* Verifying State */}
            {step === 'verifying' && (
              <div className="text-center space-y-4">
                <div className="flex justify-center">
                  <Clock className="w-16 h-16 text-blue-500 animate-spin" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Verifying Email...</h2>
                <p className="text-gray-600 text-sm">Please wait while we verify your email address.</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer Help */}
        <div className="mt-6 text-center text-gray-400 text-sm">
          <p>Need help? Check your email for verification instructions.</p>
        </div>
      </div>
    </div>
  );
}
