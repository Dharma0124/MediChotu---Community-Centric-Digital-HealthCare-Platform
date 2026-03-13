import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Crosshair, Search, Loader2 } from 'lucide-react';

// Fix default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const pinIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

// Draggable marker component
function DraggableMarker({ position, onDragEnd }) {
  const markerRef = useRef(null);
  const eventHandlers = {
    dragend() {
      const marker = markerRef.current;
      if (marker) {
        const { lat, lng } = marker.getLatLng();
        onDragEnd({ lat, lng });
      }
    },
  };
  return position ? (
    <Marker draggable position={[position.lat, position.lng]} ref={markerRef} eventHandlers={eventHandlers} icon={pinIcon} />
  ) : null;
}

// Click handler component
function MapClickHandler({ onClick }) {
  useMapEvents({ click: (e) => onClick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

// Fly-to component
function FlyTo({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) {
      map.flyTo([position.lat, position.lng], 15, { duration: 1 });
    }
  }, [position, map]);
  return null;
}

/**
 * LocationPicker — reusable location input with mini map.
 * Props:
 *   value: { lat: number, lng: number } | null
 *   onChange: ({ lat, lng }) => void
 *   label: string (optional)
 *   height: string (default '250px')
 *   darkMode: boolean (for dark-themed forms like RegisterPage)
 */
export default function LocationPicker({ value, onChange, label, height = '250px', darkMode = false }) {
  const [position, setPosition] = useState(value || null);
  const [addressQuery, setAddressQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [displayAddress, setDisplayAddress] = useState('');
  const debounceRef = useRef(null);

  // Sync internal state with external value
  useEffect(() => {
    if (value && (value.lat !== position?.lat || value.lng !== position?.lng)) {
      setPosition(value);
    }
  }, [value]);

  const updatePosition = useCallback((pos) => {
    setPosition(pos);
    onChange(pos);
    // Reverse geocode to show address
    reverseGeocode(pos.lat, pos.lng);
  }, [onChange]);

  // Reverse geocode using Nominatim
  const reverseGeocode = async (lat, lng) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`);
      const data = await res.json();
      if (data.display_name) {
        setDisplayAddress(data.display_name);
      }
    } catch { /* silent */ }
  };

  // Forward geocode address search
  const searchAddress = async () => {
    if (!addressQuery.trim()) return;
    setSearching(true);
    try {
      const encoded = encodeURIComponent(addressQuery.trim());
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encoded}`);
      const data = await res.json();
      if (data.length > 0) {
        const pos = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
        updatePosition(pos);
        setDisplayAddress(data[0].display_name || '');
      }
    } catch { /* silent */ } finally {
      setSearching(false);
    }
  };

  // Debounced search on Enter
  const handleSearchKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      searchAddress();
    }
  };

  // GPS detect
  const detectLocation = () => {
    if (!navigator.geolocation) return;
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        updatePosition(loc);
        setDetecting(false);
      },
      (err) => {
        console.warn('GPS error:', err.message);
        setDetecting(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const defaultCenter = [20.5937, 78.9629]; // India center
  const mapCenter = position ? [position.lat, position.lng] : defaultCenter;
  const mapZoom = position ? 15 : 5;

  const inputBase = darkMode
    ? 'bg-black/20 border-white/10 text-white placeholder-gray-400 focus:ring-blue-500'
    : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:ring-blue-500';

  const btnBase = darkMode
    ? 'bg-blue-600/80 text-white hover:bg-blue-600'
    : 'bg-blue-600 text-white hover:bg-blue-700';

  return (
    <div className="space-y-2">
      {label && (
        <label className={`block text-sm font-medium ${darkMode ? 'text-gray-300' : 'text-slate-700'}`}>
          <MapPin size={14} className="inline mr-1" /> {label}
        </label>
      )}

      {/* Search + GPS buttons */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={16} className={`absolute left-2.5 top-2.5 ${darkMode ? 'text-gray-400' : 'text-slate-400'}`} />
          <input
            type="text"
            value={addressQuery}
            onChange={(e) => setAddressQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search address..."
            className={`w-full pl-8 pr-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${inputBase}`}
          />
        </div>
        <button
          type="button"
          onClick={searchAddress}
          disabled={searching}
          className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${btnBase} disabled:opacity-50`}
        >
          {searching ? <Loader2 size={14} className="animate-spin" /> : 'Search'}
        </button>
        <button
          type="button"
          onClick={detectLocation}
          disabled={detecting}
          className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 ${
            darkMode ? 'bg-green-600/80 text-white hover:bg-green-600' : 'bg-green-600 text-white hover:bg-green-700'
          } disabled:opacity-50`}
          title="Detect my location (GPS)"
        >
          {detecting ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
          <span className="hidden sm:inline">GPS</span>
        </button>
      </div>

      {/* Mini map */}
      <div className="rounded-lg overflow-hidden border border-slate-200 shadow-sm" style={{ height }}>
        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          style={{ height: '100%', width: '100%' }}
          scrollWheelZoom={true}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onClick={updatePosition} />
          <DraggableMarker position={position} onDragEnd={updatePosition} />
          {position && <FlyTo position={position} />}
        </MapContainer>
      </div>

      {/* Coordinate display */}
      {position && (
        <div className={`text-xs ${darkMode ? 'text-gray-400' : 'text-slate-500'} space-y-0.5`}>
          <p>
            <span className="font-medium">Coordinates:</span> {position.lat.toFixed(6)}, {position.lng.toFixed(6)}
          </p>
          {displayAddress && (
            <p className="truncate" title={displayAddress}>
              <span className="font-medium">Address:</span> {displayAddress}
            </p>
          )}
        </div>
      )}

      {!position && (
        <p className={`text-xs ${darkMode ? 'text-gray-500' : 'text-slate-400'}`}>
          Click on the map, search an address, or use GPS to set your location.
        </p>
      )}
    </div>
  );
}
