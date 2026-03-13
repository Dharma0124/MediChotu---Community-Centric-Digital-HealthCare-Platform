import React from 'react';
import { MapPin, Clock, Calendar, CheckCircle2 } from 'lucide-react';

/**
 * Compact doctor card rendered inside the chat widget.
 * Shows doctor name, specialty, city, availability, and a "Book" button.
 */
export default function ChatDoctorCard({ doctor, onBook }) {
  const available = doctor.availableToday && doctor.todaySlotsRemaining > 0;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-800 truncate">
            Dr. {doctor.name}
          </p>
          <p className="text-[10px] text-orange-600 font-medium">{doctor.specialty}</p>
          {doctor.clinicName && (
            <p className="text-[10px] text-slate-500 truncate">{doctor.clinicName}</p>
          )}
        </div>
        {doctor.checkedIn && (
          <span className="flex items-center gap-0.5 text-[9px] text-green-600 bg-green-50 px-1.5 py-0.5 rounded-full font-medium shrink-0">
            <CheckCircle2 size={9} /> In
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-500">
        {doctor.city && (
          <span className="flex items-center gap-0.5">
            <MapPin size={10} className="text-slate-400" /> {doctor.city}
          </span>
        )}
        {available ? (
          <span className="flex items-center gap-0.5 text-green-600">
            <Clock size={10} /> {doctor.todaySlotsRemaining} slots today
          </span>
        ) : doctor.nextAvailableDate ? (
          <span className="flex items-center gap-0.5 text-amber-600">
            <Calendar size={10} /> Next: {doctor.nextAvailableDate}
          </span>
        ) : (
          <span className="text-slate-400">No slots available</span>
        )}
      </div>

      <button
        onClick={() => onBook(doctor)}
        className="mt-2 w-full py-1.5 text-[11px] font-semibold rounded-lg bg-orange-500 text-white hover:bg-orange-600 transition-colors"
      >
        Book Appointment
      </button>
    </div>
  );
}
