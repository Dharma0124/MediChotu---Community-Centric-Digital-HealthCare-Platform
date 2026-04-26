import React, { useState, useEffect, useRef } from 'react';
import api from '../api';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import './LoginBot.css'; 

export default function LoginPage() {
  const getErrorMessage = (err, fallback) => {
    const data = err?.response?.data;

    if (typeof data === 'string') return data;
    if (data && typeof data === 'object') {
      return data.message || data.error || fallback;
    }

    if (err?.message && typeof err.message === 'string') return err.message;
    return fallback;
  };

  const wrapBubbleText = (text, maxCharsPerLine = 15) => {
    if (!text) return '';

    const wrapParagraph = (paragraph) => {
      const words = paragraph.trim().split(/\s+/).filter(Boolean);
      if (!words.length) return '';

      const lines = [];
      let currentLine = '';

      words.forEach((originalWord) => {
        let word = originalWord;

        while (word.length > maxCharsPerLine) {
          if (currentLine) {
            lines.push(currentLine);
            currentLine = '';
          }
          lines.push(word.slice(0, maxCharsPerLine));
          word = word.slice(maxCharsPerLine);
        }

        if (!word.length) return;

        if (!currentLine) {
          currentLine = word;
          return;
        }

        if ((currentLine.length + 1 + word.length) <= maxCharsPerLine) {
          currentLine = `${currentLine} ${word}`;
        } else {
          lines.push(currentLine);
          currentLine = word;
        }
      });

      if (currentLine) lines.push(currentLine);
      return lines.join('\n');
    };

    return text
      .split('\n')
      .map((paragraph) => wrapParagraph(paragraph))
      .join('\n');
  };

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  
  const [rememberMe, setRememberMe] = useState(false);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotMessage, setForgotMessage] = useState('');
  const [forgotStep, setForgotStep] = useState(1); // 1 = email, 2 = OTP + new password
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  
  const navigate = useNavigate();

  // BOT STATE
  const [botState, setBotState] = useState('peeking'); 
  const [botMessage, setBotMessage] = useState("Hello! MediChotu Here.");
  const [showBubble, setShowBubble] = useState(true);
  const [revealedMessage, setRevealedMessage] = useState('');
  
  const [position, setPosition] = useState(() => {
    const initialY = typeof window !== 'undefined' ? window.innerHeight - 340 : 300;
    return { x: 50, y: initialY };
  });
  const [isDragging, setIsDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const eyesRef = useRef(null);
  const botRef = useRef(null);
  const revealTimeoutRef = useRef(null);

  useEffect(() => {
    const remembered = localStorage.getItem('rememberedEmail');
    if (remembered) {
      setFormData(f => ({ ...f, email: remembered }));
      setRememberMe(true);
    }
    const timer = setTimeout(() => {
       if(botState === 'peeking') setShowBubble(false);
    }, 4000);
    return () => clearTimeout(timer);
  }, []);

  // MOUSE TRACKING
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (isDragging) {
        setPosition({
          x: e.clientX - dragOffset.current.x,
          y: e.clientY - dragOffset.current.y
        });
      }
      if (['shy', 'sad', 'minimized'].includes(botState)) return;
      const eyes = eyesRef.current;
      if (!eyes) return;
      const rekt = eyes.getBoundingClientRect();
      const anchorX = rekt.left + rekt.width / 2;
      const anchorY = rekt.top + rekt.height / 2;
      const angleDeg = (Math.atan2(e.clientY - anchorY, e.clientX - anchorX) * 180) / Math.PI;
      const moveX = Math.cos(angleDeg * Math.PI/180) * 3;
      const moveY = Math.sin(angleDeg * Math.PI/180) * 3;
      eyes.style.transform = `translate(${moveX}px, ${moveY}px)`;
    };

    const handleMouseUp = () => setIsDragging(false);
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, botState]);

  const handleMouseDown = (e) => {
    if (botState === 'minimized') return;
    if (botState === 'peeking') setBotState('idle');
    setIsDragging(true);
    const rect = botRef.current.getBoundingClientRect();
    dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  useEffect(() => {
    const tips = ["Need help?", "Drink water!", "Health is wealth!", "I'm listening..."];
    const interval = setInterval(() => {
      if (botState === 'idle') {
        setBotMessage(tips[Math.floor(Math.random() * tips.length)]);
        setShowBubble(true);
        setTimeout(() => setShowBubble(false), 3000);
      }
    }, 12000);
    return () => clearInterval(interval);
  }, [botState]);

  useEffect(() => {
    if (!eyesRef.current) return;
    if (botState === 'shy') {
      eyesRef.current.style.transform = 'translate(0px, 0px)';
    }
  }, [botState]);

  useEffect(() => {
    if (revealTimeoutRef.current) {
      clearTimeout(revealTimeoutRef.current);
      revealTimeoutRef.current = null;
    }

    if (!showBubble) {
      setRevealedMessage('');
      return;
    }

    const message = wrapBubbleText(botMessage || '', 15);
    setRevealedMessage('');
    if (!message.length) return;

    let index = 0;
    const revealNext = () => {
      index += 1;
      setRevealedMessage(message.slice(0, index));
      if (index < message.length) {
          revealTimeoutRef.current = setTimeout(revealNext, 36);
      }
    };

      revealTimeoutRef.current = setTimeout(revealNext, 120);

    return () => {
      if (revealTimeoutRef.current) {
        clearTimeout(revealTimeoutRef.current);
        revealTimeoutRef.current = null;
      }
    };
  }, [botMessage, showBubble]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await api.post('/api/auth/login', formData);
      const { token, role, userId, requiresPasswordChange, emailVerified } = response.data;
      
      // Check if email is verified
      if (emailVerified === false) {
        setBotState('sad');
        setBotMessage("Email Not Verified!");
        setShowBubble(true);
        setTimeout(() => { setBotState('idle'); setShowBubble(false); }, 3000);
        setError('Please verify your email address before logging in. Check your inbox for the verification link.');
        setLoading(false);
        return;
      }

      if (!token || !role) throw new Error("Login failed");

      // Store auth data immediately (not in setTimeout)
      localStorage.setItem('token', token);
      localStorage.setItem('role', role);
      if (userId) localStorage.setItem('userId', userId);
      if (rememberMe && formData.email) localStorage.setItem('rememberedEmail', formData.email);
      else localStorage.removeItem('rememberedEmail');

      setBotState('success');
      setBotMessage("Login Success!");
      setShowBubble(true);

      setTimeout(() => {
        setBotState('minimized');
        if (requiresPasswordChange) { navigate('/change-password'); return; }
        const userRole = role.toUpperCase();
        if (userRole === 'PATIENT') navigate('/dashboard');
        else if (userRole === 'RECEPTIONIST') navigate('/receptionist-dashboard');
        else if (userRole === 'DOCTOR') navigate('/doctor-dashboard');
        else navigate('/dashboard');
      }, 1500);

    } catch (err) {
      console.error(err);
      // Check for email verification error (403)
      if (err.response?.status === 403 && err.response?.data?.error === 'Email not verified') {
        setBotState('sad');
        setBotMessage("Email Not Verified!");
        setShowBubble(true);
        setTimeout(() => { setBotState('idle'); setShowBubble(false); }, 3000);
        setError(getErrorMessage(err, 'Please verify your email address before logging in.'));
      } else {
        setBotState('sad');
        setBotMessage("Login Failed!");
        setShowBubble(true);
        setTimeout(() => { setBotState('idle'); setShowBubble(false); }, 3000);
        setError(getErrorMessage(err, 'Invalid credentials.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e && e.preventDefault();
    setForgotLoading(true);
    setForgotMessage('');
    try {
      await api.post('/api/auth/forgot-password', { email: forgotEmail });
      setForgotMessage('OTP sent to your email!');
      setForgotStep(2);
      setBotState('working');
      setBotMessage("OTP sent!");
      setShowBubble(true);
    } catch (err) {
      setForgotMessage(err.response?.data?.message || 'Failed to send OTP.');
      setBotState('sad');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e && e.preventDefault();
    setForgotLoading(true);
    setForgotMessage('');
    try {
      await api.post('/api/auth/reset-password', { email: forgotEmail, otp, newPassword });
      setForgotMessage('Password reset successful! You can now login.');
      setBotState('success');
      setBotMessage("Reset done!");
      setShowBubble(true);
      setTimeout(() => {
        setForgotModalOpen(false);
        setForgotStep(1);
        setOtp('');
        setNewPassword('');
        setForgotEmail('');
        setForgotMessage('');
      }, 2000);
    } catch (err) {
      setForgotMessage(err.response?.data?.message || 'Invalid OTP or reset failed.');
      setBotState('sad');
    } finally {
      setForgotLoading(false);
    }
  };

  // --- Resend Verification Email Logic ---
  const [resendLoading, setResendLoading] = useState(false);
  const [resendMessage, setResendMessage] = useState('');

  const handleResendVerification = async () => {
    setResendLoading(true);
    setResendMessage('');
    try {
      await api.post('/api/auth/resend-verification', { email: formData.email });
      setResendMessage('Verification email sent! Please check your inbox.');
      setBotState('working');
      setBotMessage('Verification email sent!');
      setShowBubble(true);
    } catch (err) {
      setResendMessage(err.response?.data?.message || 'Failed to resend verification email.');
      setBotState('sad');
      setBotMessage('Resend failed!');
      setShowBubble(true);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div 
      className="relative min-h-screen w-full bg-cover bg-center flex items-center justify-center overflow-hidden"
      style={{ backgroundImage: "url('/login-bg.jpg')" }}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-[3px]"></div>

      {/* --- NEW ROBOT + STETHOSCOPE --- */}
      <div 
        className={`robot-wrapper ${botState}`}
        ref={botRef}
        onMouseDown={handleMouseDown}
        style={botState === 'minimized' ? {} : { left: `${position.x}px`, top: `${position.y}px` }}
      >
        <div className={`speech-bubble ${showBubble ? 'visible' : ''}`}>
          {revealedMessage}
        </div>
        
        <div className="medichotu">
          <div className="antenna"></div>
          
          <div className="head">
            <div className="visor">
               <div className="eyes-container" ref={eyesRef}>
                  <div className="eye left"></div>
                  <div className="eye right"></div>
               </div>
               <div className="mouth"></div> 
            </div>
          </div>
          
          <div className="neck"></div>
          
          <div className="body">
             {/* STETHOSCOPE ADDITION */}
             <div className="stethoscope-container">
                <div className="steth-u"></div>
                <div className="steth-connector"></div>
                <div className="steth-tube-down"></div>
                <div className="steth-disc"></div>
             </div>
          </div>

        </div>
      </div>

      {/* --- LOGIN FORM --- */}
      <div className="relative z-10 w-full max-w-6xl p-6 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div className="text-white space-y-6 hidden lg:block">
          <h1 className="text-5xl font-extrabold leading-tight tracking-wide drop-shadow-lg">
            Ease your booking with our MediChotu.
          </h1>
          <p className="text-2xl font-serif italic text-blue-100/90 leading-relaxed border-l-4 border-orange-500 pl-4">
            From anywhere at any time. <br/> Your health, our priority.
          </p>
        </div>

        <div className="w-full max-w-md mx-auto">
          <div className="bg-white/10 backdrop-blur-md p-8 rounded-2xl border border-white/20 shadow-2xl">
            <div className="mb-6 text-center">
              <h2 className="text-3xl font-bold text-white mb-1">Sign In</h2>
              <p className="text-gray-200 text-sm">Welcome back to MediChotu</p>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-200 mb-1">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3.5 text-gray-400" size={18} />
                  <input type="email" name="email" required value={formData.email} onChange={handleChange}
                    onFocus={() => { if(botState !== 'peeking') { setBotState('working'); setBotMessage("Typing..."); setShowBubble(true); }}}
                    onBlur={() => { if(botState !== 'peeking') setBotState('idle'); setShowBubble(false); }}
                    className="w-full pl-10 pr-4 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-200 mb-1">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-3.5 text-gray-400" size={18} />
                  <input type={showPassword ? "text" : "password"} name="password" required value={formData.password} onChange={handleChange}
                    onFocus={() => { setBotState('shy'); setBotMessage("No peeking!"); setShowBubble(true); }}
                    onBlur={() => { setBotState('idle'); setShowBubble(false); }}
                    className="w-full pl-10 pr-12 py-3 bg-black/20 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-3.5 text-gray-400 hover:text-white">
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm text-gray-300">
                <label className="flex items-center gap-2 cursor-pointer hover:text-white">
                  <input type="checkbox" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} className="rounded border-gray-500 bg-transparent focus:ring-orange-500" />
                  <span>Remember Me</span>
                </label>
                <a href="#" onClick={(e) => { e.preventDefault(); setForgotModalOpen(true); }} className="hover:text-orange-400 hover:underline">Forgot Password?</a>
              </div>

              {error && (
                <div className="p-3 bg-red-500/80 text-white text-sm rounded-lg text-center backdrop-blur-sm">
                  {typeof error === 'string' ? error : String(error)}
                  {String(error).includes('verify your email') && (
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

              <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-2 shadow-lg">
                {loading ? 'Checking...' : 'Sign In'} {!loading && <ArrowRight size={18} />}
              </button>
              
              <div className="mt-6 text-center text-gray-300">
                <p>Don't have an account? <Link to="/register" className="text-orange-400 hover:text-orange-300 font-semibold">Sign Up</Link></p>
              </div>
            </form>
          </div>
        </div>
      </div>
      
      {forgotModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="bg-white rounded-xl w-full max-w-md p-6">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-800">Reset Password</h3>
              <button type="button" onClick={() => { setForgotModalOpen(false); setForgotStep(1); setOtp(''); setNewPassword(''); setForgotMessage(''); }} className="text-gray-500 hover:text-gray-900">Close</button>
            </div>
            {forgotStep === 1 ? (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <p className="text-sm text-gray-600">Enter your registered email. We'll send a one-time password (OTP).</p>
                <input type="email" required value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} className="w-full p-2 border rounded text-black" placeholder="Email" />
                {forgotMessage && <div className="text-sm text-green-600">{forgotMessage}</div>}
                <button type="submit" disabled={forgotLoading} className="w-full py-2 bg-orange-600 text-white rounded">{forgotLoading ? 'Sending...' : 'Send OTP'}</button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-sm text-gray-600">OTP sent to <strong>{forgotEmail}</strong>. Enter it below with your new password.</p>
                <input type="text" required value={otp} onChange={e => setOtp(e.target.value)} className="w-full p-2 border rounded text-black" placeholder="Enter OTP" maxLength={6} />
                <input type="password" required value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full p-2 border rounded text-black" placeholder="New Password" minLength={6} />
                {forgotMessage && <div className={`text-sm ${forgotMessage.includes('successful') ? 'text-green-600' : 'text-red-600'}`}>{forgotMessage}</div>}
                <button type="submit" disabled={forgotLoading} className="w-full py-2 bg-orange-600 text-white rounded">{forgotLoading ? 'Resetting...' : 'Reset Password'}</button>
                <button type="button" onClick={() => { setForgotStep(1); setForgotMessage(''); }} className="w-full py-2 text-sm text-gray-500 hover:text-gray-800">← Back / Resend OTP</button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}