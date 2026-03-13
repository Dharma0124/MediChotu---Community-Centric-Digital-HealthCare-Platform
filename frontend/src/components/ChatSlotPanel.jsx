import React, { useState, useEffect } from 'react';
import { X, Loader2, Calendar } from 'lucide-react';
import DateStrip from './DateStrip';
import SlotGrid from './SlotGrid';
import { chatApi } from '../api';

/**
 * Overlay mini-panel within the chat widget for selecting a slot after
 * the user clicks "Book" on a DoctorCard.
 */
export default function ChatSlotPanel({ doctor, patientContext, onBook, onClose }) {
  const today = new Date().toISOString().split('T')[0];
  const [selectedDate, setSelectedDate] = useState(today);
  const [slots, setSlots] = useState([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState(null);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!doctor?.id) return;
    setLoadingSlots(true);
    setSelectedTime(null);
    setError(null);
    chatApi.getSlots(doctor.id, selectedDate)
      .then(res => setSlots(res.data))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [doctor?.id, selectedDate]);

  const handleDateSelect = (dateObj) => {
    setSelectedDate(dateObj.toISOString().split('T')[0]);
  };

  const handleConfirmBooking = async () => {
    if (!selectedTime) return;
    setBooking(true);
    setError(null);
    try {
      // Use the AI chat to book via tool-calling (keeps all logic in the backend)
      const symptoms = patientContext?.symptoms || 'General consultation';
      const msg = `Please book an appointment with Dr. ${doctor.name} (ID: ${doctor.id}) on ${selectedDate} at ${selectedTime}. Patient symptoms: ${symptoms}`;
      const res = await chatApi.sendMessage(msg, patientContext?.sessionId, patientContext);
      onBook({
        doctor,
        date: selectedDate,
        time: selectedTime,
        response: res.data,
      });
    } catch (err) {
      setError('Booking failed. Please try again.');
    } finally {
      setBooking(false);
    }
  };

  return (
    <div className="absolute inset-0 z-10 bg-white flex flex-col rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-orange-500 to-red-500 px-3 py-2.5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Calendar size={14} className="text-white shrink-0" />
          <div className="min-w-0">
            <p className="text-white text-xs font-bold truncate">Book with Dr. {doctor.name}</p>
            <p className="text-white/70 text-[10px]">{doctor.specialty} • {doctor.city}</p>
          </div>
        </div>
        <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg transition-colors">
          <X size={14} className="text-white" />
        </button>
      </div>

      {/* Date strip */}
      <div className="px-3 pt-3 pb-2 shrink-0">
        <p className="text-[10px] font-semibold text-slate-500 mb-1.5">SELECT DATE</p>
        <div className="overflow-x-auto">
          <DateStrip selectedDate={selectedDate} onSelect={handleDateSelect} />
        </div>
      </div>

      {/* Slots */}
      <div className="flex-1 overflow-y-auto px-3 pb-3">
        <p className="text-[10px] font-semibold text-slate-500 mb-1.5">SELECT TIME SLOT</p>
        <SlotGrid
          slotData={slots}
          selected={selectedTime}
          onSelect={setSelectedTime}
          isLoading={loadingSlots}
        />
      </div>

      {/* Footer / Confirm */}
      <div className="border-t border-slate-200 px-3 py-2 shrink-0 bg-white">
        {error && <p className="text-[10px] text-red-500 mb-1">{error}</p>}
        <button
          onClick={handleConfirmBooking}
          disabled={!selectedTime || booking}
          className="w-full py-2 text-xs font-bold rounded-xl bg-orange-500 text-white hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1.5"
        >
          {booking ? (
            <><Loader2 size={12} className="animate-spin" /> Booking...</>
          ) : selectedTime ? (
            `Confirm ${selectedTime} on ${selectedDate}`
          ) : (
            'Select a time slot'
          )}
        </button>
      </div>
    </div>
  );
}
