import React from 'react';

/**
 * Horizontal scrollable specialty chips for quick category selection in chat.
 * Uses emoji icons mapped to specialties.
 */
const SPEC_ICONS = {
  'Cardiologist': '❤️',
  'Dermatologist': '🧴',
  'ENT Specialist': '👂',
  'Gastroenterologist': '🫁',
  'General Physician': '🩺',
  'Gynecologist': '👩‍⚕️',
  'Neurologist': '🧠',
  'Ophthalmologist': '👁️',
  'Orthopedic': '🦴',
  'Pediatrician': '👶',
  'Psychiatrist': '🧘',
  'Pulmonologist': '🫁',
  'Urologist': '🏥',
};

export default function SpecialtyChips({ specialties, onSelect }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {specialties.map((spec) => (
        <button
          key={spec}
          onClick={() => onSelect(spec)}
          className="flex items-center gap-1 px-2.5 py-1.5 text-[10px] font-medium rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-orange-50 hover:border-orange-300 hover:text-orange-700 transition-colors shadow-sm"
        >
          <span>{SPEC_ICONS[spec] || '🏥'}</span>
          <span>{spec}</span>
        </button>
      ))}
    </div>
  );
}
