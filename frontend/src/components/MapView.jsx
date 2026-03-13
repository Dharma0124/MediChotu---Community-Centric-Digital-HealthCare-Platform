import React, { useMemo, useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Building2, MapPin, Star, Stethoscope, ShieldCheck, Crosshair, Loader2, Navigation, Filter, X } from 'lucide-react';
import api from '../api';

// Fix default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// Custom icons
const hospitalIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

const doctorIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

const liveIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

const userIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-orange.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41], popupAnchor: [1, -34], shadowSize: [41, 41],
});

// Haversine distance in km (client-side for distance badges)
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// FitBounds component
function FitBounds({ positions }) {
  const map = useMap();
  useEffect(() => {
    if (positions.length > 0) {
      const bounds = L.latLngBounds(positions.map(p => [p[0], p[1]]));
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
    }
  }, [positions, map]);
  return null;
}

const RADIUS_OPTIONS = [
  { label: '5 km', value: 5 },
  { label: '10 km', value: 10 },
  { label: '25 km', value: 25 },
  { label: '50 km', value: 50 },
  { label: 'All', value: 0 },
];

/**
 * MapView — Enhanced healthcare map with Near Me, radius filter, city filter, and directions.
 */
export default function MapView({ hospitals = [], doctors = [], liveDoctors = [], doctorRatings = {}, onBookDoctor }) {
  const defaultCenter = [20.5937, 78.9629];
  const defaultZoom = 5;

  // State
  const [userLocation, setUserLocation] = useState(null);
  const [detecting, setDetecting] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [radiusKm, setRadiusKm] = useState(0); // 0 = show all
  const [showHospitals, setShowHospitals] = useState(true);
  const [showClinics, setShowClinics] = useState(true);
  const [showLive, setShowLive] = useState(true);
  const [cityFilter, setCityFilter] = useState('');
  const [cities, setCities] = useState([]);

  // Fetch cities list
  useEffect(() => {
    api.get('/api/public/cities').then(res => setCities(res.data || [])).catch(() => {});
  }, []);

  // GPS detect
  const detectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsError('Geolocation not supported by your browser');
      return;
    }
    setDetecting(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setDetecting(false);
        if (radiusKm === 0) setRadiusKm(25); // Auto-set radius when GPS activated
      },
      (err) => {
        if (err.code === 1) setGpsError('Location permission denied. Use city filter instead.');
        else setGpsError('Could not detect location. Use city filter.');
        setDetecting(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [radiusKm]);

  const liveIds = useMemo(() => new Set(liveDoctors.map(d => d.id)), [liveDoctors]);

  // Filter hospitals
  const filteredHospitals = useMemo(() => {
    let items = hospitals.filter(h => h.latitude && h.longitude);
    if (cityFilter) {
      items = items.filter(h => h.city && h.city.toLowerCase() === cityFilter.toLowerCase());
    }
    if (userLocation && radiusKm > 0) {
      items = items.filter(h => haversineKm(userLocation.lat, userLocation.lng, h.latitude, h.longitude) <= radiusKm);
    }
    return items;
  }, [hospitals, cityFilter, userLocation, radiusKm]);

  // Filter doctors (individual only)
  const filteredDoctors = useMemo(() => {
    let items = doctors.filter(d => d.latitude && d.longitude && d.doctorType === 'INDIVIDUAL');
    if (cityFilter) {
      items = items.filter(d => d.clinicCity && d.clinicCity.toLowerCase() === cityFilter.toLowerCase());
    }
    if (userLocation && radiusKm > 0) {
      items = items.filter(d => haversineKm(userLocation.lat, userLocation.lng, d.latitude, d.longitude) <= radiusKm);
    }
    return items;
  }, [doctors, cityFilter, userLocation, radiusKm]);

  // All positions for FitBounds
  const allPositions = useMemo(() => {
    const pos = [];
    if (showHospitals) filteredHospitals.forEach(h => pos.push([h.latitude, h.longitude]));
    if (showClinics || showLive) filteredDoctors.forEach(d => pos.push([d.latitude, d.longitude]));
    if (userLocation) pos.push([userLocation.lat, userLocation.lng]);
    return pos;
  }, [filteredHospitals, filteredDoctors, userLocation, showHospitals, showClinics, showLive]);

  const center = useMemo(() => {
    if (userLocation) return [userLocation.lat, userLocation.lng];
    if (allPositions.length > 0) {
      const avgLat = allPositions.reduce((s, c) => s + c[0], 0) / allPositions.length;
      const avgLng = allPositions.reduce((s, c) => s + c[1], 0) / allPositions.length;
      return [avgLat, avgLng];
    }
    return defaultCenter;
  }, [userLocation, allPositions]);

  const hasMarkers = filteredHospitals.length > 0 || filteredDoctors.length > 0;

  const getDirectionsUrl = (lat, lng) => {
    if (userLocation) {
      return `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${lat},${lng}`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  };

  const getDistanceBadge = (lat, lng) => {
    if (!userLocation) return null;
    const dist = haversineKm(userLocation.lat, userLocation.lng, lat, lng);
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded-full font-medium mt-1">
        <Navigation size={9} /> {dist < 1 ? `${(dist * 1000).toFixed(0)} m` : `${dist.toFixed(1)} km`}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header + Controls */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <MapPin className="text-orange-500" size={22} /> Nearby Healthcare
          </h2>
          <div className="flex items-center gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-red-500 inline-block" /> Hospitals</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-blue-500 inline-block" /> Clinics</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-green-500 inline-block" /> Live</span>
            {userLocation && <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-orange-500 inline-block" /> You</span>}
          </div>
        </div>

        {/* Controls bar */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Near Me button */}
          <button
            onClick={detectLocation}
            disabled={detecting}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors shadow-sm ${
              userLocation
                ? 'bg-orange-100 text-orange-700 border border-orange-300'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            } disabled:opacity-50`}
          >
            {detecting ? <Loader2 size={14} className="animate-spin" /> : <Crosshair size={14} />}
            {userLocation ? 'Location set' : 'Near Me'}
          </button>

          {/* Clear user location */}
          {userLocation && (
            <button
              onClick={() => { setUserLocation(null); setRadiusKm(0); setCityFilter(''); }}
              className="text-xs text-slate-500 hover:text-red-500 flex items-center gap-0.5"
            >
              <X size={12} /> Clear
            </button>
          )}

          {/* Radius filter */}
          {userLocation && (
            <div className="flex items-center gap-1 bg-slate-100 rounded-lg p-0.5">
              {RADIUS_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  onClick={() => setRadiusKm(opt.value)}
                  className={`px-2.5 py-1.5 text-xs rounded-md font-medium transition-colors ${
                    radiusKm === opt.value 
                      ? 'bg-blue-600 text-white shadow-sm' 
                      : 'text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}

          {/* City dropdown fallback */}
          {!userLocation && cities.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Filter size={14} className="text-slate-400" />
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="text-sm border border-slate-200 rounded-lg px-2 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Cities</option>
                {cities.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          )}

          {/* Separator */}
          <div className="h-6 w-px bg-slate-200 hidden sm:block" />

          {/* Filter chips */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowHospitals(!showHospitals)}
              className={`px-2.5 py-1.5 text-xs rounded-full font-medium border transition-colors ${
                showHospitals ? 'bg-red-50 text-red-700 border-red-300' : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
            >
              Hospitals ({filteredHospitals.length})
            </button>
            <button
              onClick={() => setShowClinics(!showClinics)}
              className={`px-2.5 py-1.5 text-xs rounded-full font-medium border transition-colors ${
                showClinics ? 'bg-blue-50 text-blue-700 border-blue-300' : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
            >
              Clinics ({filteredDoctors.length})
            </button>
            <button
              onClick={() => setShowLive(!showLive)}
              className={`px-2.5 py-1.5 text-xs rounded-full font-medium border transition-colors ${
                showLive ? 'bg-green-50 text-green-700 border-green-300' : 'bg-slate-50 text-slate-400 border-slate-200'
              }`}
            >
              Live
            </button>
          </div>
        </div>

        {/* GPS error */}
        {gpsError && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-sm text-amber-700">
            {gpsError}
          </div>
        )}
      </div>

      {/* Empty state */}
      {!hasMarkers && !userLocation && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 text-center">
          <MapPin className="mx-auto text-amber-400 mb-2" size={32} />
          <p className="text-amber-800 font-medium">No locations available yet</p>
          <p className="text-amber-600 text-sm mt-1">Hospitals and doctors will appear on the map once they add their coordinates.</p>
          <button
            onClick={detectLocation}
            className="mt-3 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Crosshair size={14} className="inline mr-1" /> Try Near Me
          </button>
        </div>
      )}

      {/* Map */}
      <div className="rounded-xl overflow-hidden border border-slate-200 shadow-sm" style={{ height: '500px' }}>
        <MapContainer center={center} zoom={hasMarkers || userLocation ? 12 : defaultZoom} style={{ height: '100%', width: '100%' }} scrollWheelZoom={true}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* FitBounds to all visible markers */}
          {allPositions.length > 0 && <FitBounds positions={allPositions} />}

          {/* User location marker */}
          {userLocation && (
            <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
              <Popup>
                <div className="text-center">
                  <strong className="text-sm text-orange-600">Your Location</strong>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Hospital markers */}
          {showHospitals && filteredHospitals.map(hosp => (
            <Marker key={`hosp-${hosp.id}`} position={[hosp.latitude, hosp.longitude]} icon={hospitalIcon}>
              <Popup>
                <div className="min-w-[220px]">
                  <div className="flex items-center gap-2 mb-1">
                    <Building2 size={16} className="text-red-600 shrink-0" />
                    <strong className="text-sm">{hosp.name}</strong>
                    {hosp.verificationStatus === 'VERIFIED' && <ShieldCheck size={14} className="text-green-600 shrink-0" />}
                  </div>
                  <p className="text-xs text-gray-600">{hosp.address || hosp.city}</p>
                  {hosp.contactNumber && <p className="text-xs text-gray-500 mt-1">Tel: {hosp.contactNumber}</p>}
                  {getDistanceBadge(hosp.latitude, hosp.longitude)}
                  <a
                    href={getDirectionsUrl(hosp.latitude, hosp.longitude)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 w-full block text-center bg-blue-600 text-white text-xs py-1.5 rounded font-medium hover:bg-blue-700"
                  >
                    <Navigation size={11} className="inline mr-1" /> Get Directions
                  </a>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Doctor/Clinic markers */}
          {filteredDoctors.map(doc => {
            const isLive = liveIds.has(doc.id);
            if (isLive && !showLive) return null;
            if (!isLive && !showClinics) return null;
            return (
              <Marker
                key={`doc-${doc.id}`}
                position={[doc.latitude, doc.longitude]}
                icon={isLive ? liveIcon : doctorIcon}
              >
                <Popup>
                  <div className="min-w-[220px]">
                    <div className="flex items-center gap-2 mb-1">
                      <Stethoscope size={16} className="text-blue-600 shrink-0" />
                      <strong className="text-sm">Dr. {doc.firstName} {doc.lastName}</strong>
                      {isLive && (
                        <span className="text-[9px] bg-green-500 text-white px-1.5 py-0.5 rounded-full font-bold">LIVE</span>
                      )}
                    </div>
                    <p className="text-xs text-orange-600 font-medium">{doc.specialty}</p>
                    {doc.clinicName && <p className="text-xs text-gray-600 mt-1">{doc.clinicName}</p>}
                    {doc.clinicAddress && <p className="text-xs text-gray-500">{doc.clinicAddress}</p>}
                    {doctorRatings[doc.id] && (
                      <div className="flex items-center gap-1 mt-1 text-xs">
                        <Star size={12} className="text-yellow-400 fill-yellow-400" />
                        <span>{doctorRatings[doc.id]}</span>
                      </div>
                    )}
                    {getDistanceBadge(doc.latitude, doc.longitude)}
                    <div className="flex gap-1.5 mt-2">
                      {onBookDoctor && (
                        <button
                          onClick={() => onBookDoctor(doc)}
                          className="flex-1 bg-slate-900 text-white text-xs py-1.5 rounded font-medium hover:bg-slate-800"
                        >
                          Book
                        </button>
                      )}
                      <a
                        href={getDirectionsUrl(doc.latitude, doc.longitude)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 text-center bg-blue-600 text-white text-xs py-1.5 rounded font-medium hover:bg-blue-700"
                      >
                        <Navigation size={11} className="inline mr-1" /> Directions
                      </a>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* Summary bar */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span>
          Showing {showHospitals ? filteredHospitals.length : 0} hospitals, {showClinics ? filteredDoctors.length : 0} clinics
          {userLocation && radiusKm > 0 ? ` within ${radiusKm} km` : ''}
          {cityFilter ? ` in ${cityFilter}` : ''}
        </span>
        <span className="text-slate-400">Map data &copy; OpenStreetMap</span>
      </div>
    </div>
  );
}
