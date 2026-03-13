import React, { useState, useRef, useEffect } from 'react';
import { MapPin, ChevronDown, Navigation, X, Search, Check } from 'lucide-react';

/**
 * LocationSelector — Header button that shows the current city 
 * and lets the user pick a different one from a searchable dropdown.
 *
 * Props:
 *   currentCity   — currently selected city string (or null/"All")
 *   cities        — full list of available city strings
 *   onCityChange  — callback(city) when user picks a new city (null = "All locations")
 *   profileCity   — city from the patient's profile (used as default)
 */
export default function LocationSelector({ currentCity, cities, onCityChange, profileCity }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [geoLoading, setGeoLoading] = useState(false);
  const ref = useRef(null);
  const inputRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Focus search when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
      setSearch('');
    }
  }, [open]);

  const filtered = cities.filter(c =>
    c.toLowerCase().includes(search.toLowerCase())
  );

  const handleGeolocate = () => {
    if (!navigator.geolocation) return;
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          // Reverse geocode via Nominatim (free, no API key)
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${pos.coords.latitude}&lon=${pos.coords.longitude}&format=json&zoom=10`
          );
          const data = await res.json();
          const detected = data.address?.city || data.address?.town || data.address?.county || '';
          if (detected) {
            // Try to match against available cities (case insensitive)
            const match = cities.find(c => c.toLowerCase() === detected.toLowerCase());
            if (match) {
              onCityChange(match);
            } else {
              // Partial match — find closest
              const partial = cities.find(c => c.toLowerCase().includes(detected.toLowerCase()) || detected.toLowerCase().includes(c.toLowerCase()));
              onCityChange(partial || null);
            }
          }
        } catch {
          // silently fail
        } finally {
          setGeoLoading(false);
          setOpen(false);
        }
      },
      () => setGeoLoading(false),
      { timeout: 8000 }
    );
  };

  const displayCity = currentCity || 'All India';

  return (
    <div ref={ref} className="relative">
      {/* Trigger button */}
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-2 hover:bg-gray-100 rounded-xl transition-colors text-sm"
      >
        <MapPin size={16} className="text-orange-500" />
        <span className="font-semibold text-gray-700 max-w-[120px] truncate">{displayCity}</span>
        <ChevronDown size={14} className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute right-0 top-12 w-72 bg-white rounded-xl shadow-2xl border border-gray-200 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2">
          {/* Header */}
          <div className="px-4 py-3 border-b bg-gray-50">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Select Location</p>
          </div>

          {/* GPS detect */}
          <button
            onClick={handleGeolocate}
            disabled={geoLoading}
            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-blue-600 hover:bg-blue-50 transition-colors border-b disabled:opacity-50"
          >
            <Navigation size={14} className={geoLoading ? 'animate-pulse' : ''} />
            {geoLoading ? 'Detecting location...' : 'Use current location'}
          </button>

          {/* Profile city shortcut */}
          {profileCity && (
            <button
              onClick={() => { onCityChange(profileCity); setOpen(false); }}
              className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-orange-50 transition-colors border-b"
            >
              <MapPin size={14} className="text-orange-400" />
              <span>Profile: <span className="font-semibold">{profileCity}</span></span>
              {currentCity === profileCity && <Check size={14} className="ml-auto text-green-500" />}
            </button>
          )}

          {/* All locations */}
          <button
            onClick={() => { onCityChange(null); setOpen(false); }}
            className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 transition-colors border-b"
          >
            <MapPin size={14} className="text-gray-400" />
            <span>All Locations</span>
            {!currentCity && <Check size={14} className="ml-auto text-green-500" />}
          </button>

          {/* Search */}
          <div className="px-3 py-2 border-b">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-2.5 text-gray-400" />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search city..."
                className="w-full pl-8 pr-3 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
          </div>

          {/* City list */}
          <div className="max-h-48 overflow-y-auto">
            {filtered.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">No cities found</p>
            ) : (
              filtered.map(city => (
                <button
                  key={city}
                  onClick={() => { onCityChange(city); setOpen(false); }}
                  className={`w-full flex items-center gap-2 px-4 py-2 text-sm transition-colors ${
                    currentCity === city
                      ? 'bg-orange-50 text-orange-700 font-semibold'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <MapPin size={12} className={currentCity === city ? 'text-orange-500' : 'text-gray-300'} />
                  {city}
                  {currentCity === city && <Check size={14} className="ml-auto text-orange-500" />}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
