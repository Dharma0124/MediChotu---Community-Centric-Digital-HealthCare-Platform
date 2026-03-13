import React from 'react';
import { Loader2, Sun, Moon } from 'lucide-react';

/**
 * Reusable slot grid component for booking/rescheduling modals.
 * Shows morning and evening slots with colour-coded availability.
 */
export default function SlotGrid({ slotData, selected, onSelect, isLoading }) {
  if (isLoading)
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="animate-spin text-orange-500" size={28} />
      </div>
    );

  if (!slotData || slotData.length === 0)
    return (
      <p className="text-sm text-slate-500 text-center py-6">
        No slots available for this date.
      </p>
    );

  const morningSlots = slotData.filter((s) => s.session === 'MORNING');
  const eveningSlots = slotData.filter((s) => s.session === 'EVENING');

  const SlotPill = ({ slot }) => {
    const isSelected = selected === slot.time;
    const isDisabled = !slot.available;
    let bgClass =
      'bg-green-50 border-green-200 text-green-700 hover:bg-green-100 cursor-pointer';
    if (isSelected)
      bgClass = 'bg-orange-500 border-orange-500 text-white ring-2 ring-orange-300';
    else if (slot.isPast)
      bgClass = 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed';
    else if (slot.booked)
      bgClass = 'bg-red-50 border-red-200 text-red-400 cursor-not-allowed line-through';
    else if (slot.onlineFull)
      bgClass = 'bg-yellow-50 border-yellow-200 text-yellow-600 cursor-not-allowed';

    return (
      <button
        disabled={isDisabled}
        onClick={() => !isDisabled && onSelect(slot.time)}
        className={`px-3 py-2 rounded-lg border text-sm font-medium transition-all ${bgClass}`}
        title={
          slot.isPast
            ? 'Past'
            : slot.booked
            ? 'Booked'
            : slot.onlineFull
            ? 'Online slots full (walk-in only)'
            : 'Available'
        }
      >
        {slot.time}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {morningSlots.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2 text-sm font-semibold text-slate-600">
            <Sun size={16} className="text-amber-500" /> Morning
          </div>
          <div className="flex flex-wrap gap-2">
            {morningSlots.map((s) => (
              <SlotPill key={s.time} slot={s} />
            ))}
          </div>
        </div>
      )}
      {eveningSlots.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-2 text-sm font-semibold text-slate-600">
            <Moon size={16} className="text-indigo-500" /> Evening
          </div>
          <div className="flex flex-wrap gap-2">
            {eveningSlots.map((s) => (
              <SlotPill key={s.time} slot={s} />
            ))}
          </div>
        </div>
      )}
      <div className="flex items-center gap-4 text-xs text-slate-400 mt-2">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-green-200 border border-green-300" /> Available
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-red-100 border border-red-200" /> Booked
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-yellow-100 border border-yellow-200" /> Walk-in only
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded bg-gray-100 border border-gray-200" /> Past
        </span>
      </div>
    </div>
  );
}
