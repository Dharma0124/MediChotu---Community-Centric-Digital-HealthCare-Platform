import React, { useState } from 'react';
import { MapPin, Loader2, Navigation } from 'lucide-react';

/**
 * Location input bar for chat — lets user type a city or use browser geolocation.
 */
export default function LocationInput({ onSubmit, cities }) {
  const [city, setCity] = useState('');
  const [detecting, setDetecting] = useState(false);
  const [suggestions, setSuggestions] = useState([]);

  const handleType = (val) => {
    setCity(val);
    if (val.length > 0 && cities?.length) {
      const filtered = cities.filter(c =>
        c.toLowerCase().startsWith(val.toLowerCase())
      ).slice(0, 5);
      setSuggestions(filtered);
    } else {
      setSuggestions([]);
    }
  };

  const handleGeolocate = () => {
    if (!navigator.geolocation) return;
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
          );
          const data = await res.json();
          const detected = data.address?.city || data.address?.town || data.address?.state_district || '';
          if (detected) {
            setCity(detected);
            onSubmit(detected);
          }
        } catch {
          // silently fail
        } finally {
          setDetecting(false);
        }
      },
      () => setDetecting(false),
      { timeout: 8000 }
    );
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (city.trim()) {
      setSuggestions([]);
      onSubmit(city.trim());
    }
  };

  const handleSuggestionClick = (s) => {
    setCity(s);
    setSuggestions([]);
    onSubmit(s);
  };

  return (
    <div className="relative">
      <form onSubmit={handleSubmit} className="flex gap-1.5">
        <div className="relative flex-1">
          <MapPin size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={city}
            onChange={(e) => handleType(e.target.value)}
            placeholder="Enter city name..."
            className="w-full pl-7 pr-2 py-1.5 text-[11px] border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-orange-400"
          />
          {suggestions.length > 0 && (
            <div className="absolute top-full left-0 right-0 mt-0.5 bg-white border border-slate-200 rounded-lg shadow-lg z-20 max-h-28 overflow-y-auto">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSuggestionClick(s)}
                  className="block w-full text-left px-3 py-1.5 text-[11px] text-slate-700 hover:bg-orange-50 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={handleGeolocate}
          disabled={detecting}
          className="px-2 py-1.5 text-[10px] bg-slate-100 border border-slate-200 rounded-lg hover:bg-slate-200 transition-colors disabled:opacity-40 flex items-center gap-1"
          title="Detect my location"
        >
          {detecting ? <Loader2 size={10} className="animate-spin" /> : <Navigation size={10} />}
        </button>
        <button
          type="submit"
          disabled={!city.trim()}
          className="px-2.5 py-1.5 text-[10px] font-semibold bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:opacity-40 transition-colors"
        >
          Search
        </button>
      </form>
    </div>
  );
}
