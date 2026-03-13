import React, { useState, useRef, useEffect, useCallback } from 'react';
import api, { chatApi } from '../api';
import ReactMarkdown from 'react-markdown';
import { Send, X, Loader2, Bot, User, Trash2, ChevronLeft, Heart, Stethoscope, Search as SearchIcon, MessageCircle, HelpCircle, Home } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ChatDoctorCard from '../components/ChatDoctorCard';
import SpecialtyChips from '../components/SpecialtyChips';
import ChatSlotPanel from '../components/ChatSlotPanel';
import ChatBookingCard from '../components/ChatBookingCard';
import LocationInput from '../components/LocationInput';
import SPECIALTIES from '../constants/specialties';
import './MediChotuWidget.css';

/*
 * Upgraded MediChotu Chat Widget
 * ─────────────────────────────
 * Features:
 *  - Multi-turn conversation memory (sessionId)
 *  - Quick-action categories (like Apollo Assist topic chips)
 *  - Rich doctor cards with availability
 *  - Hybrid booking: doctors in chat, slot selection in mini-panel overlay
 *  - Specialty chips, location input with geolocation
 *  - Booking confirmation cards
 *  - Larger, mobile-responsive chat window
 *  - Trust markers & animated robot button
 *
 * CHAT PHASES (Rule Engine State Machine):
 *   INIT           → Quick-action categories OR "Is this for you or someone else?"
 *   SELF_LOADING   → Fetching patient profile
 *   OTHER_NAME     → Asking for patient name
 *   OTHER_AGE      → Asking for patient age
 *   OTHER_GENDER   → Asking for patient gender
 *   OTHER_COND     → Asking for existing conditions
 *   SYMPTOM_CHAT   → Free-form AI chat with conversation memory
 *   FIND_DOCTOR    → Specialty → Location → show doctor cards
 *   BOOKING        → Slot panel overlay for selected doctor
 */

const PHASES = {
  INIT: 'INIT',
  SELF_LOADING: 'SELF_LOADING',
  OTHER_NAME: 'OTHER_NAME',
  OTHER_AGE: 'OTHER_AGE',
  OTHER_GENDER: 'OTHER_GENDER',
  OTHER_COND: 'OTHER_COND',
  SYMPTOM_CHAT: 'SYMPTOM_CHAT',
  FIND_DOCTOR: 'FIND_DOCTOR',
  BOOKING: 'BOOKING',
};

const QUICK_ACTIONS = [
  { label: 'Describe Symptoms', icon: '🤒', action: 'symptoms' },
  { label: 'Find a Doctor', icon: '🔍', action: 'find_doctor' },
  { label: 'Book Appointment', icon: '📅', action: 'book' },
  { label: 'Health Tips', icon: '💡', action: 'tips' },
  { label: 'Emergency Help', icon: '🚨', action: 'emergency' },
];

const SESSION_KEY = 'medichotu_session';

export default function MediChotuWidget() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showBubble, setShowBubble] = useState(true);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const eyesRef = useRef(null);

  // Session & context
  const [sessionId, setSessionId] = useState(() => localStorage.getItem(SESSION_KEY) || null);
  const [phase, setPhase] = useState(PHASES.INIT);
  const [patientContext, setPatientContext] = useState({
    name: '', email: '', age: 0, gender: '', conditions: '', symptoms: ''
  });

  // Find-doctor flow state
  const [selectedSpecialty, setSelectedSpecialty] = useState(null);
  const [availableCities, setAvailableCities] = useState([]);
  const [doctorResults, setDoctorResults] = useState([]);

  // Booking overlay
  const [bookingDoctor, setBookingDoctor] = useState(null);

  // Initialize
  useEffect(() => { resetChat(); }, []);

  // Persist sessionId
  useEffect(() => {
    if (sessionId) localStorage.setItem(SESSION_KEY, sessionId);
    else localStorage.removeItem(SESSION_KEY);
  }, [sessionId]);

  const resetChat = () => {
    setPhase(PHASES.INIT);
    setSessionId(null);
    setPatientContext({ name: '', email: '', age: 0, gender: '', conditions: '', symptoms: '' });
    setSelectedSpecialty(null);
    setDoctorResults([]);
    setBookingDoctor(null);
    setMessages([
      { role: 'bot', text: "Hi! I'm **MediChotu**, your health assistant. 🩺\n\nHow can I help you today?" },
      { role: 'bot', type: 'quick_actions' },
    ]);
  };

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && !bookingDoctor) inputRef.current?.focus();
  }, [isOpen, bookingDoctor, messages]);

  // Hide bubble after 4s, then show periodically
  useEffect(() => {
    const timer = setTimeout(() => setShowBubble(false), 4000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      if (!isOpen) {
        setShowBubble(true);
        setTimeout(() => setShowBubble(false), 3000);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [isOpen]);

  // Eye tracking
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (isOpen) return;
      const eyes = eyesRef.current;
      if (!eyes) return;
      const rect = eyes.getBoundingClientRect();
      const anchorX = rect.left + rect.width / 2;
      const anchorY = rect.top + rect.height / 2;
      const angleDeg = (Math.atan2(e.clientY - anchorY, e.clientX - anchorX) * 180) / Math.PI;
      const moveX = Math.cos(angleDeg * Math.PI / 180) * 3;
      const moveY = Math.sin(angleDeg * Math.PI / 180) * 3;
      eyes.style.transform = `translate(${moveX}px, ${moveY}px)`;
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isOpen]);

  // Fetch cities on mount
  useEffect(() => {
    chatApi.getCities().then(r => setAvailableCities(r.data)).catch(() => {});
  }, []);

  // --- QUICK ACTION HANDLER ---
  const handleQuickAction = (action) => {
    switch (action) {
      case 'symptoms':
        setMessages(prev => [
          ...prev,
          { role: 'user', text: 'I want to describe my symptoms' },
          { role: 'bot', text: "Before we begin, is this consultation for you or someone else?", options: ['Myself', 'Someone else'] }
        ]);
        break;
      case 'find_doctor':
      case 'book':
        setMessages(prev => [
          ...prev,
          { role: 'user', text: action === 'find_doctor' ? 'Help me find a doctor' : 'I want to book an appointment' },
          { role: 'bot', text: "What type of specialist are you looking for?", type: 'specialty_select' },
        ]);
        setPhase(PHASES.FIND_DOCTOR);
        return;
      case 'tips':
        setMessages(prev => [
          ...prev,
          { role: 'user', text: 'Give me some health tips' },
        ]);
        setPhase(PHASES.SYMPTOM_CHAT);
        sendToAI('Give me some useful health tips for staying healthy.');
        return;
      case 'emergency':
        setMessages(prev => [
          ...prev,
          { role: 'user', text: 'Emergency help' },
          { role: 'bot', text: "🚨 **If this is a medical emergency, please call 108 or 112 immediately!**\n\nYou can also:\n• Visit your nearest hospital emergency room\n• Call the national helpline: **1800-180-1104**\n\nIf it's not an emergency, I can help you find a doctor. Would you like to describe your symptoms?",
            options: ['Describe symptoms', 'Find a doctor'] }
        ]);
        return;
      default: break;
    }
  };

  // --- OPTION CLICK HANDLER ---
  const handleOptionClick = (option) => {
    setMessages(prev => [...prev, { role: 'user', text: option }]);

    // Handle post-emergency flow options
    if (option === 'Describe symptoms') {
      setMessages(prev => [...prev,
        { role: 'bot', text: "Is this consultation for you or someone else?", options: ['Myself', 'Someone else'] }
      ]);
      return;
    }
    if (option === 'Find a doctor') {
      setMessages(prev => [...prev,
        { role: 'bot', text: "What type of specialist are you looking for?", type: 'specialty_select' }
      ]);
      setPhase(PHASES.FIND_DOCTOR);
      return;
    }

    processRuleEngine(option);
  };

  // --- FORM SUBMIT ---
  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setMessages(prev => [...prev, { role: 'user', text: trimmed }]);
    setInput('');

    if (phase === PHASES.SYMPTOM_CHAT) {
      await sendToAI(trimmed);
    } else {
      processRuleEngine(trimmed);
    }
  };

  // --- RULE ENGINE ---
  const processRuleEngine = async (userInput) => {
    switch (phase) {
      case PHASES.INIT: {
        if (userInput.toLowerCase().includes('myself') || userInput.toLowerCase().includes('self') || userInput.toLowerCase() === 'me') {
          setPhase(PHASES.SELF_LOADING);
          setLoading(true);
          try {
            const res = await api.get('/api/patient/profile');
            const p = res.data;
            const ctx = {
              name: `${p.firstName} ${p.lastName}`,
              email: p.email || '',
              age: p.age || 0,
              gender: p.gender || '',
              conditions: ''
            };
            setPatientContext(ctx);

            const greeting = ctx.age > 0
              ? `Got it, ${p.firstName}! I can see you're ${ctx.age} years old${ctx.gender ? `, ${ctx.gender}` : ''}.`
              : `Got it, ${p.firstName}!`;
            setMessages(prev => [
              ...prev,
              { role: 'bot', text: greeting },
              { role: 'bot', text: "Do you have any existing conditions? (e.g., diabetes, high BP, asthma)\n\nType them or click Skip if none.", options: ['No conditions / Skip'] }
            ]);
            setPhase(PHASES.OTHER_COND);
          } catch {
            setMessages(prev => [...prev, {
              role: 'bot', text: "Couldn't load your profile. Let me collect some details.\n\nWhat's your name?"
            }]);
            setPhase(PHASES.OTHER_NAME);
          } finally {
            setLoading(false);
          }
        } else {
          setMessages(prev => [...prev, {
            role: 'bot', text: "Alright! Let me collect some details about the patient.\n\nWhat's their name?"
          }]);
          setPhase(PHASES.OTHER_NAME);
        }
        break;
      }

      case PHASES.OTHER_NAME: {
        setPatientContext(prev => ({ ...prev, name: userInput }));
        setMessages(prev => [...prev, { role: 'bot', text: `Got it! How old is ${userInput}?` }]);
        setPhase(PHASES.OTHER_AGE);
        break;
      }

      case PHASES.OTHER_AGE: {
        const age = parseInt(userInput);
        if (isNaN(age) || age < 0 || age > 150) {
          setMessages(prev => [...prev, { role: 'bot', text: "Please enter a valid age (number)." }]);
          return;
        }
        setPatientContext(prev => ({ ...prev, age }));
        setMessages(prev => [...prev, { role: 'bot', text: "What's their gender?", options: ['Male', 'Female', 'Other'] }]);
        setPhase(PHASES.OTHER_GENDER);
        break;
      }

      case PHASES.OTHER_GENDER: {
        setPatientContext(prev => ({ ...prev, gender: userInput }));
        setMessages(prev => [...prev, {
          role: 'bot', text: "Any existing medical conditions?\n(e.g. diabetes, high BP, heart issues, asthma)\n\nType them or click Skip.",
          options: ['No conditions / Skip']
        }]);
        setPhase(PHASES.OTHER_COND);
        break;
      }

      case PHASES.OTHER_COND: {
        const conditions = userInput.toLowerCase().includes('skip') || userInput.toLowerCase().includes('no condition') || userInput.toLowerCase() === 'none'
          ? '' : userInput;
        const updated = { ...patientContext, conditions };
        setPatientContext(updated);
        const summary = `✅ **Patient context collected!**\n\n` +
          `👤 Name: ${updated.name}\n` +
          `📅 Age: ${updated.age || 'N/A'}\n` +
          `⚧ Gender: ${updated.gender || 'N/A'}\n` +
          `🏥 Conditions: ${updated.conditions || 'None reported'}\n\n` +
          `Now tell me — what symptoms are you experiencing?`;
        setMessages(prev => [...prev, { role: 'bot', text: summary }]);
        setPhase(PHASES.SYMPTOM_CHAT);
        break;
      }

      default: break;
    }
  };

  // --- AI CHAT (with conversation memory) ---
  const sendToAI = async (message) => {
    setLoading(true);
    try {
      const res = await chatApi.sendMessage(message, sessionId, patientContext);
      const data = res.data;

      // Save sessionId for future messages
      if (data.sessionId) setSessionId(data.sessionId);

      if (data.type === 'EMERGENCY') {
        setMessages(prev => [...prev, { role: 'bot', text: data.message, isEmergency: true }]);
      } else if (data.type === 'DOCTOR_LIST' && Array.isArray(data.data) && data.data.length > 0) {
        // AI found doctors via tool call — render rich doctor cards
        setDoctorResults(data.data);
        setMessages(prev => [
          ...prev,
          { role: 'bot', text: data.message },
          {
            role: 'bot',
            text: `Found **${data.data.length}** doctor${data.data.length > 1 ? 's' : ''}:`,
            type: 'doctor_list',
            doctors: data.data,
          }
        ]);
      } else if (data.type === 'BOOKING_CONFIRMATION' && data.data) {
        // AI booked an appointment via tool call — render booking card
        setMessages(prev => [
          ...prev,
          {
            role: 'bot',
            type: 'booking_confirmation',
            booking: {
              doctorName: data.data.doctorName,
              date: data.data.date,
              time: data.data.time,
              location: data.data.location,
              bookingId: data.data.bookingId,
            }
          },
          { role: 'bot', text: data.message },
          { role: 'bot', text: "Is there anything else I can help you with?", options: ['Describe symptoms', 'Find another doctor', 'No, thanks!'] }
        ]);
      } else {
        setMessages(prev => [...prev, { role: 'bot', text: data.message }]);
      }
    } catch (err) {
      console.error('Chat error:', err);
      setMessages(prev => [...prev, {
        role: 'bot', text: "Sorry, I'm having trouble connecting right now. Please try again in a moment.", isError: true
      }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  // --- FIND DOCTOR FLOW ---
  const handleSpecialtySelect = async (specialty) => {
    setSelectedSpecialty(specialty);
    setMessages(prev => [
      ...prev,
      { role: 'user', text: specialty },
      { role: 'bot', text: `Looking for **${specialty}** near you.\n\nEnter your city or use GPS:`, type: 'location_input' }
    ]);
  };

  const handleLocationSubmit = async (city) => {
    setMessages(prev => [...prev, { role: 'user', text: `📍 ${city}` }]);
    setLoading(true);
    try {
      const res = await chatApi.searchDoctors(selectedSpecialty, city);
      const doctors = res.data;
      setDoctorResults(doctors);
      if (doctors.length === 0) {
        setMessages(prev => [...prev, {
          role: 'bot', text: `No ${selectedSpecialty} found in ${city}. Try a different city or specialty.`,
          options: ['Try another specialty', 'Describe symptoms instead']
        }]);
      } else {
        setMessages(prev => [...prev, {
          role: 'bot',
          text: `Found **${doctors.length}** ${selectedSpecialty}${doctors.length > 1 ? 's' : ''} in ${city}:`,
          type: 'doctor_list',
          doctors: doctors,
        }]);
      }
    } catch {
      setMessages(prev => [...prev, {
        role: 'bot', text: "Couldn't search for doctors right now. Please try again.", isError: true
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleBookDoctor = (doctor) => {
    setBookingDoctor(doctor);
    setPhase(PHASES.BOOKING);
  };

  const handleBookingComplete = (result) => {
    setBookingDoctor(null);
    setPhase(PHASES.SYMPTOM_CHAT);

    // Save new sessionId if returned
    if (result.response?.sessionId) setSessionId(result.response.sessionId);

    setMessages(prev => [
      ...prev,
      {
        role: 'bot',
        type: 'booking_confirmation',
        booking: {
          doctorName: result.doctor.name,
          date: result.date,
          time: result.time,
          location: result.doctor.city,
        }
      },
      { role: 'bot', text: result.response?.message || "Your appointment has been booked! You'll receive a confirmation notification." },
      { role: 'bot', text: "Is there anything else I can help you with?", options: ['Describe symptoms', 'Find another doctor', 'No, thanks!'] }
    ]);
  };

  const handlePostBookOption = (opt) => {
    setMessages(prev => [...prev, { role: 'user', text: opt }]);
    if (opt === 'Find another doctor') {
      setMessages(prev => [...prev, { role: 'bot', text: "What type of specialist are you looking for?", type: 'specialty_select' }]);
      setPhase(PHASES.FIND_DOCTOR);
    } else if (opt === 'Describe symptoms') {
      if (patientContext.name) {
        setPhase(PHASES.SYMPTOM_CHAT);
        setMessages(prev => [...prev, { role: 'bot', text: "Sure! Tell me what symptoms you're experiencing." }]);
      } else {
        setMessages(prev => [...prev, { role: 'bot', text: "Is this consultation for you or someone else?", options: ['Myself', 'Someone else'] }]);
        setPhase(PHASES.INIT);
      }
    } else {
      setMessages(prev => [...prev, { role: 'bot', text: "Take care! Feel free to chat anytime. 😊" }]);
    }
  };

  // Check if text input should be shown
  const isTextInputPhase = [PHASES.OTHER_NAME, PHASES.OTHER_AGE, PHASES.OTHER_COND, PHASES.SYMPTOM_CHAT].includes(phase);
  const showInput = phase !== PHASES.INIT || messages.some(m => m.options);

  // --- RENDER MESSAGE ---
  const renderMessage = (msg, idx) => {
    // Quick actions grid
    if (msg.type === 'quick_actions') {
      return (
        <div key={idx} className="ml-8 grid grid-cols-2 gap-1.5 mt-1">
          {QUICK_ACTIONS.map((qa) => (
            <button
              key={qa.action}
              onClick={() => handleQuickAction(qa.action)}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-2 text-[11px] font-medium rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-orange-50 hover:border-orange-300 hover:text-orange-700 transition-all shadow-sm disabled:opacity-40"
            >
              <span className="text-sm">{qa.icon}</span>
              <span>{qa.label}</span>
            </button>
          ))}
        </div>
      );
    }

    // Specialty selection chips
    if (msg.type === 'specialty_select') {
      return (
        <div key={idx}>
          <div className="flex gap-2 justify-start">
            <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center shrink-0 mt-1">
              <Bot size={12} className="text-orange-600" />
            </div>
            <div className="max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed bg-white text-slate-700 border border-slate-200 shadow-sm rounded-bl-sm">
              <span className="whitespace-pre-wrap">{msg.text}</span>
            </div>
          </div>
          <div className="ml-8 mt-2">
            <SpecialtyChips specialties={SPECIALTIES} onSelect={handleSpecialtySelect} />
          </div>
        </div>
      );
    }

    // Location input
    if (msg.type === 'location_input') {
      return (
        <div key={idx}>
          <div className="flex gap-2 justify-start">
            <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center shrink-0 mt-1">
              <Bot size={12} className="text-orange-600" />
            </div>
            <div className="max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed bg-white text-slate-700 border border-slate-200 shadow-sm rounded-bl-sm">
              <ReactMarkdown components={markdownComponents}>{msg.text}</ReactMarkdown>
            </div>
          </div>
          <div className="ml-8 mt-2">
            <LocationInput onSubmit={handleLocationSubmit} cities={availableCities} />
          </div>
        </div>
      );
    }

    // Doctor list
    if (msg.type === 'doctor_list') {
      return (
        <div key={idx}>
          <div className="flex gap-2 justify-start">
            <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center shrink-0 mt-1">
              <Bot size={12} className="text-orange-600" />
            </div>
            <div className="max-w-[85%] px-3 py-2 rounded-2xl text-xs leading-relaxed bg-white text-slate-700 border border-slate-200 shadow-sm rounded-bl-sm">
              <ReactMarkdown components={markdownComponents}>{msg.text}</ReactMarkdown>
            </div>
          </div>
          <div className="ml-8 mt-2 space-y-2">
            {msg.doctors.map((doc) => (
              <ChatDoctorCard key={doc.id} doctor={doc} onBook={handleBookDoctor} />
            ))}
          </div>
        </div>
      );
    }

    // Booking confirmation
    if (msg.type === 'booking_confirmation') {
      return (
        <div key={idx} className="flex gap-2 justify-start">
          <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center shrink-0 mt-1">
            <Bot size={12} className="text-orange-600" />
          </div>
          <div className="max-w-[85%]">
            <ChatBookingCard booking={msg.booking} />
          </div>
        </div>
      );
    }

    // Standard message bubble
    return (
      <div key={idx}>
        <div className={`flex gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          {msg.role === 'bot' && (
            <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center shrink-0 mt-1">
              <Bot size={12} className="text-orange-600" />
            </div>
          )}
          <div className={`max-w-[78%] px-3 py-2 rounded-2xl text-xs leading-relaxed ${
            msg.role === 'user'
              ? 'bg-blue-600 text-white rounded-br-sm'
              : msg.isError
                ? 'bg-red-50 text-red-700 border border-red-200 rounded-bl-sm'
                : msg.isEmergency
                  ? 'bg-red-50 text-red-800 border-2 border-red-400 rounded-bl-sm font-medium'
                  : 'bg-white text-slate-700 border border-slate-200 shadow-sm rounded-bl-sm'
          }`}>
            {msg.role === 'bot' ? (
              <ReactMarkdown components={markdownComponents}>{msg.text}</ReactMarkdown>
            ) : (
              <span className="whitespace-pre-wrap">{msg.text}</span>
            )}
          </div>
          {msg.role === 'user' && (
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center shrink-0 mt-1">
              <User size={12} className="text-blue-600" />
            </div>
          )}
        </div>

        {/* Option buttons */}
        {msg.role === 'bot' && msg.options && (
          <div className="ml-8 mt-2 flex flex-wrap gap-1.5">
            {msg.options.map((opt, oi) => (
              <button
                key={oi}
                onClick={() => {
                  if (opt === 'Try another specialty' || opt === 'Find another doctor' || opt === 'Find a doctor') {
                    handlePostBookOption('Find another doctor');
                  } else if (opt === 'Describe symptoms instead' || opt === 'Describe symptoms') {
                    handlePostBookOption('Describe symptoms');
                  } else if (opt === "No, thanks!") {
                    handlePostBookOption(opt);
                  } else {
                    handleOptionClick(opt);
                  }
                }}
                disabled={loading}
                className="px-3 py-1.5 text-[11px] font-semibold rounded-full border border-orange-300 text-orange-700 bg-orange-50 hover:bg-orange-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {opt}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Markdown rendering config
  const markdownComponents = {
    p: ({ children }) => <p className="mb-1 last:mb-0">{children}</p>,
    strong: ({ children }) => <strong className="font-bold">{children}</strong>,
    ul: ({ children }) => <ul className="list-disc ml-3 my-1">{children}</ul>,
    ol: ({ children }) => <ol className="list-decimal ml-3 my-1">{children}</ol>,
    li: ({ children }) => <li className="mb-0.5">{children}</li>,
    code: ({ children }) => <code className="bg-slate-100 px-1 rounded text-[10px]">{children}</code>,
    h3: ({ children }) => <h3 className="font-bold text-sm mt-1">{children}</h3>,
  };

  // Input placeholder
  const getPlaceholder = () => {
    if (phase === PHASES.SYMPTOM_CHAT) return "Describe your symptoms...";
    if (phase === PHASES.OTHER_NAME) return "Enter patient name...";
    if (phase === PHASES.OTHER_AGE) return "Enter age...";
    if (phase === PHASES.OTHER_COND) return "e.g. diabetes, high BP...";
    if (phase === PHASES.FIND_DOCTOR) return "Or type a specialty...";
    return "Type a message...";
  };

  // Status text
  const getStatusText = () => {
    if (phase === PHASES.SYMPTOM_CHAT) return '🟢 AI Consultation Active';
    if (phase === PHASES.FIND_DOCTOR || phase === PHASES.BOOKING) return '🔍 Finding Doctor';
    return '📋 Getting Started';
  };

  return (
    <>
      {/* --- FLOATING ROBOT BUTTON --- */}
      {!isOpen && (
        <div className="widget-bot-wrapper" onClick={() => { setIsOpen(true); setShowBubble(false); }}>
          <div className={`widget-speech-bubble ${showBubble ? 'visible' : ''}`}>
            Hello! Need help? 💊
          </div>
          <div className="widget-medichotu">
            <div className="widget-antenna"></div>
            <div className="widget-head">
              <div className="widget-visor">
                <div className="widget-eyes" ref={eyesRef}>
                  <div className="widget-eye"></div>
                  <div className="widget-eye"></div>
                </div>
                <div className="widget-mouth"></div>
              </div>
            </div>
            <div className="widget-neck"></div>
            <div className="widget-body">
              <div className="widget-steth-u"></div>
              <div className="widget-steth-disc"></div>
            </div>
          </div>
        </div>
      )}

      {/* --- CHAT WINDOW --- */}
      {isOpen && (
        <div className="medichotu-chat-window animate-slideUp">
          {/* Header */}
          <div className="bg-gradient-to-r from-orange-500 to-red-500 px-4 py-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              {bookingDoctor && (
                <button onClick={() => { setBookingDoctor(null); setPhase(PHASES.FIND_DOCTOR); }}
                  className="p-1 hover:bg-white/10 rounded-lg transition-colors">
                  <ChevronLeft size={16} className="text-white" />
                </button>
              )}
              <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
                <Bot size={16} className="text-white" />
              </div>
              <div>
                <h3 className="text-white font-bold text-sm">MediChotu</h3>
                <p className="text-white/70 text-[10px]">{getStatusText()}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={resetChat} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors" title="Restart chat">
                <Trash2 size={14} className="text-white/80" />
              </button>
              <button onClick={() => setIsOpen(false)} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors" title="Minimize">
                <X size={16} className="text-white" />
              </button>
            </div>
          </div>

          {/* Messages area (or Slot Panel overlay) */}
          <div className="flex-1 relative overflow-hidden">
            {bookingDoctor ? (
              <ChatSlotPanel
                doctor={bookingDoctor}
                patientContext={{ ...patientContext, sessionId }}
                onBook={handleBookingComplete}
                onClose={() => { setBookingDoctor(null); setPhase(PHASES.FIND_DOCTOR); }}
              />
            ) : (
              <div className="h-full overflow-y-auto px-3 py-4 space-y-3 bg-slate-50">
                {messages.map((msg, idx) => renderMessage(msg, idx))}

                {loading && (
                  <div className="flex gap-2 justify-start">
                    <div className="w-6 h-6 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                      <Bot size={12} className="text-orange-600" />
                    </div>
                    <div className="bg-white border border-slate-200 shadow-sm px-3 py-2 rounded-2xl rounded-bl-sm flex items-center gap-1.5">
                      <Loader2 size={12} className="animate-spin text-orange-500" />
                      <span className="text-[11px] text-slate-500">
                        {phase === PHASES.SELF_LOADING ? 'Loading your profile...' : 'Thinking...'}
                      </span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Input bar */}
          {!bookingDoctor && (
            <div className="border-t border-slate-200 px-3 py-2 bg-white shrink-0">
              {(isTextInputPhase || phase === PHASES.FIND_DOCTOR) ? (
                <form onSubmit={phase === PHASES.FIND_DOCTOR ? (e) => {
                  e.preventDefault();
                  const t = input.trim();
                  if (!t) return;
                  setInput('');
                  // Treat typed text as a specialty search
                  handleSpecialtySelect(t);
                } : handleSend} className="flex gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={getPlaceholder()}
                    disabled={loading}
                    className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={loading || !input.trim()}
                    className="px-3 py-2 bg-orange-600 text-white rounded-xl hover:bg-orange-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Send size={14} />
                  </button>
                </form>
              ) : (
                <p className="text-center text-[11px] text-slate-400 py-2">
                  👆 Select an option above to continue
                </p>
              )}
              <div className="flex items-center justify-center gap-1.5 mt-1">
                <span className="text-[8px] text-slate-400">🔒 Verified hospitals only</span>
                <span className="text-[8px] text-slate-300">•</span>
                <span className="text-[8px] text-slate-400">Not a substitute for medical advice</span>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
