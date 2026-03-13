import React from 'react';
import { CheckCircle, Calendar, Clock, User, MapPin } from 'lucide-react';

/**
 * Booking confirmation card shown in chat after a successful appointment booking.
 */
export default function ChatBookingCard({ booking }) {
  if (!booking) return null;

  return (
    <div className="bg-green-50 border border-green-200 rounded-xl p-3 shadow-sm">
      <div className="flex items-center gap-1.5 mb-2">
        <CheckCircle size={14} className="text-green-600" />
        <p className="text-xs font-bold text-green-700">Appointment Confirmed!</p>
      </div>
      <div className="space-y-1.5 text-[10px] text-slate-700">
        {booking.doctorName && (
          <div className="flex items-center gap-1.5">
            <User size={10} className="text-slate-400" />
            <span>Dr. {booking.doctorName}</span>
          </div>
        )}
        {booking.date && (
          <div className="flex items-center gap-1.5">
            <Calendar size={10} className="text-slate-400" />
            <span>{booking.date}</span>
          </div>
        )}
        {booking.time && (
          <div className="flex items-center gap-1.5">
            <Clock size={10} className="text-slate-400" />
            <span>{booking.time}</span>
          </div>
        )}
        {booking.location && (
          <div className="flex items-center gap-1.5">
            <MapPin size={10} className="text-slate-400" />
            <span>{booking.location}</span>
          </div>
        )}
        {booking.bookingId && (
          <p className="mt-1 text-[9px] text-slate-500">
            Booking ID: <span className="font-mono font-semibold">{booking.bookingId}</span>
          </p>
        )}
      </div>
    </div>
  );
}
