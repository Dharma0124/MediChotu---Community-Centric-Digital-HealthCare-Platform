import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, HelpCircle, Mail, MessageCircle } from 'lucide-react';

export default function HelpPage() {
  const navigate = useNavigate();
  const role = localStorage.getItem('role') || 'PATIENT';

  const getDashboardRoute = () => {
    if (role === 'DOCTOR') return '/doctor-dashboard';
    if (role === 'RECEPTIONIST') return '/receptionist-dashboard';
    return '/dashboard';
  };

  const faqs = [
    { q: "How do I book an appointment?", a: "Go to the Dashboard, browse doctors, and click 'Book Appointment'. Select a date and time, then confirm." },
    { q: "Can I cancel a booking?", a: "Yes! Go to your Dashboard, find the appointment, and click 'Cancel Appointment'. You can cancel any PENDING or CONFIRMED appointment." },
    { q: "How do I review a doctor?", a: "After your appointment is marked as COMPLETED, a 'Write Review' button will appear on the appointment card. Click it to rate and review your doctor." },
    { q: "Will I get appointment reminders?", a: "Yes, MediChotu sends email reminders the evening before your appointment so you never miss one." },
    { q: "Is my data safe?", a: "Yes, MediChotu uses industry-standard encryption and JWT-based authentication to protect your data." }
  ];

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-2xl mx-auto bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        
        <button onClick={() => navigate(getDashboardRoute())} className="flex items-center text-gray-500 hover:text-blue-600 mb-6">
          <ArrowLeft size={20} className="mr-2"/> Back to Dashboard
        </button>

        <h2 className="text-3xl font-bold text-gray-900 mb-2 flex items-center gap-2">
          <HelpCircle className="text-orange-500" /> Help Center
        </h2>
        <p className="text-gray-500 mb-8">We are here to assist you.</p>

        <div className="space-y-6">
          <h3 className="text-xl font-bold text-gray-800">Frequently Asked Questions</h3>
          <div className="space-y-4">
            {faqs.map((item, idx) => (
              <div key={idx} className="bg-blue-50 p-4 rounded-lg">
                <h4 className="font-bold text-blue-900 mb-1">{item.q}</h4>
                <p className="text-blue-700/80 text-sm">{item.a}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 border-t pt-8">
          <h3 className="text-xl font-bold text-gray-800 mb-4">Contact Support</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 border rounded-xl flex items-center gap-4 hover:border-orange-500 cursor-pointer transition-colors">
              <div className="bg-orange-100 p-3 rounded-full text-orange-600"><Mail size={24} /></div>
              <div>
                <p className="font-bold text-gray-900">Email Us</p>
                <p className="text-sm text-gray-500">support@medichotu.com</p>
              </div>
            </div>
            <div className="p-4 border rounded-xl flex items-center gap-4 hover:border-blue-500 cursor-pointer transition-colors">
              <div className="bg-blue-100 p-3 rounded-full text-blue-600"><MessageCircle size={24} /></div>
              <div>
                <p className="font-bold text-gray-900">Live Chat</p>
                <p className="text-sm text-gray-500">Available 9am - 5pm</p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}