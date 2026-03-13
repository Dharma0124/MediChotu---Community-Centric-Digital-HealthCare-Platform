import React, { useMemo } from 'react';

/**
 * Horizontal 7-day date strip for picking a booking / reschedule date.
 *
 * Props:
 *  - selectedDate  : ISO string (yyyy-mm-dd) of the currently selected date
 *  - onSelect(date): called with a Date object when user picks a day
 *  - doctorId      : (unused, kept for forward-compat / availability fetch)
 */
export default function DateStrip({ selectedDate, onSelect }) {
  const dates = useMemo(() => {
    const arr = [];
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      arr.push(d);
    }
    return arr;
  }, []);

  const toISO = (d) => d.toISOString().split('T')[0];

  const label = (d) => {
    const today = new Date();
    if (d.toDateString() === today.toDateString()) return 'Today';
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    return d.toLocaleDateString('en-IN', { weekday: 'short' });
  };

  return (
    <div className="flex gap-2 overflow-x-auto pb-2">
      {dates.map((d) => {
        const iso = toISO(d);
        const isActive = selectedDate === iso;
        return (
          <button
            key={iso}
            onClick={() => onSelect(d)}
            className={`flex-shrink-0 flex flex-col items-center px-4 py-3 rounded-xl border-2 transition-all ${
              isActive
                ? 'border-orange-500 bg-orange-50 text-orange-700'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
            }`}
          >
            <span className="text-xs font-semibold">{label(d)}</span>
            <span className="text-lg font-bold">{d.getDate()}</span>
            <span className="text-[10px]">
              {d.toLocaleDateString('en-IN', { month: 'short' })}
            </span>
          </button>
        );
      })}
    </div>
  );
}
