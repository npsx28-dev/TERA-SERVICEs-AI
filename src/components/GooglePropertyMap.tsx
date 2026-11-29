import React, { useState, useEffect } from 'react';
import { APIProvider, Map, AdvancedMarker, Pin, InfoWindow, useAdvancedMarkerRef, useMap } from '@vis.gl/react-google-maps';
import { Property } from '../constants/properties';
import { MapPin, Navigation, Star, Bed, AlertTriangle } from 'lucide-react';

interface GooglePropertyMapProps {
  properties: Property[];
  onSelectProperty?: (property: Property) => void;
}

// Marker item with InfoWindow component
const PropertyMarkerItem: React.FC<{
  property: Property;
  onSelect?: (property: Property) => void;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}> = ({ property, onSelect, isOpen, onToggle, onClose }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();

  if (!property.location) return null;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: property.location.lat, lng: property.location.lng }}
        title={property.name}
        onClick={onToggle}
      >
        <Pin
          background="#ec4899"
          borderColor="#be185d"
          glyphColor="#ffffff"
          scale={1.25}
        >
          <span className="text-[10px] font-black">฿</span>
        </Pin>
      </AdvancedMarker>

      {isOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={300}
          onCloseClick={onClose}
        >
          <div className="p-1 max-w-[260px] text-slate-900 font-sans">
            <div className="relative rounded-xl overflow-hidden mb-2 h-28 w-full bg-slate-100">
              <img
                src={property.image}
                alt={property.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-2 right-2 bg-slate-950/80 backdrop-blur-sm text-pink-300 text-xs font-black px-2 py-0.5 rounded-full">
                {property.price}/night
              </div>
            </div>

            <h4 className="font-bold text-sm text-slate-900 leading-tight mb-1">
              {property.name}
            </h4>
            
            <p className="text-[11px] text-slate-500 flex items-center gap-1 mb-1.5">
              <MapPin size={12} className="text-pink-500 shrink-0" />
              <span className="truncate">{property.location.address}</span>
            </p>

            <div className="flex items-center gap-2 text-[11px] text-slate-600 mb-2">
              <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                <Star size={11} className="fill-amber-500 text-amber-500" />
                {property.rating || '4.9'}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1">
                <Bed size={12} />
                {property.bedrooms} Beds
              </span>
            </div>

            <div className="flex gap-1.5 mt-2">
              {onSelect && (
                <button
                  type="button"
                  onClick={() => onSelect(property)}
                  className="flex-1 bg-pink-500 hover:bg-pink-600 text-white font-bold text-xs py-1.5 px-3 rounded-lg shadow-sm transition-colors text-center cursor-pointer"
                >
                  View Villa
                </button>
              )}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${property.location.lat},${property.location.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg flex items-center justify-center transition-colors"
                title="Directions in Google Maps"
              >
                <Navigation size={14} />
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

const MapCameraController: React.FC<{ center: { lat: number; lng: number }; zoom: number }> = ({
  center,
  zoom,
}) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center, zoom]);
  return null;
};

export const GooglePropertyMap: React.FC<GooglePropertyMapProps> = ({
  properties,
  onSelectProperty,
}) => {
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState<string>('all');

  // Thailand Center Point (covering Bangkok, Phuket, Samui, Chiang Mai)
  const defaultCenter = { lat: 13.0, lng: 100.5 };
  const defaultZoom = 6;

  // Read exact identifiers so Vite `define` substitutes process.env.GOOGLE_MAPS_* at compile time
  let definedProcessKey = '';
  try {
    definedProcessKey = process.env.GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_PLATFORM_KEY || '';
  } catch {
    definedProcessKey = '';
  }
  const viteKey = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '';
  const rawKey = viteKey || definedProcessKey;
  const mapsApiKey = rawKey && rawKey !== 'dummy' ? rawKey : '';

  const propertiesWithCoords = properties.filter((p) => p.location && p.location.lat && p.location.lng);

  const displayedProperties = propertiesWithCoords.filter((p) => {
    if (selectedCity === 'all') return true;
    return p.location?.city.toLowerCase() === selectedCity.toLowerCase();
  });

  const cityCenterLookup: Record<string, { lat: number; lng: number; zoom: number }> = {
    all: { lat: 13.0, lng: 100.5, zoom: 6 },
    phuket: { lat: 7.9843, lng: 98.2908, zoom: 11 },
    bangkok: { lat: 13.7314, lng: 100.5812, zoom: 12 },
    'koh samui': { lat: 9.5312, lng: 100.0617, zoom: 11 },
    'chiang mai': { lat: 18.7883, lng: 99.0035, zoom: 12 },
  };

  const currentView = cityCenterLookup[selectedCity] || { ...defaultCenter, zoom: defaultZoom };

  return (
    <div className="w-full glass-card border rounded-[32px] overflow-hidden flex flex-col">
      {/* Map Header Toolbar */}
      <div className="px-6 py-4 border-b border-border/70 flex flex-wrap items-center justify-between gap-3 bg-white/30 dark:bg-white/5 backdrop-blur-[12px]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-pink-500/10 border border-pink-500/20 text-pink-500 flex items-center justify-center">
            <MapPin size={18} />
          </div>
          <div>
            <h3 className="font-black text-sm text-ink leading-tight flex items-center gap-1.5">
              <span>Interactive Property & Service Map</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-pink-500/10 text-pink-500 border border-pink-500/20">
                Google Maps
              </span>
            </h3>
            <p className="text-[11px] text-muted">
              Explore luxury villas, penthouses, and concierge zones in Thailand
            </p>
          </div>
        </div>

        {/* City Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {[
            { id: 'all', label: 'All Thailand' },
            { id: 'bangkok', label: 'Bangkok' },
            { id: 'phuket', label: 'Phuket' },
            { id: 'koh samui', label: 'Koh Samui' },
            { id: 'chiang mai', label: 'Chiang Mai' },
          ].map((city) => (
            <button
              key={city.id}
              type="button"
              onClick={() => {
                setSelectedCity(city.id);
                setSelectedPropertyId(null);
              }}
              className={`text-xs px-3 py-1.5 rounded-full font-bold transition-all cursor-pointer ${
                selectedCity === city.id
                  ? 'bg-pink-500 text-white shadow-sm'
                  : 'bg-bg hover:bg-border text-muted hover:text-ink'
              }`}
            >
              {city.label}
            </button>
          ))}
        </div>
      </div>

      {/* Google Map Container with explicit CSS height (CF2) */}
      <div className="w-full h-[420px] sm:h-[480px] relative bg-slate-900">
        {mapsApiKey ? (
          <APIProvider apiKey={mapsApiKey} libraries={['marker']}>
            <Map
              mapId="DEMO_MAP_ID"
              defaultCenter={defaultCenter}
              defaultZoom={defaultZoom}
              gestureHandling="greedy"
              disableDefaultUI={false}
              clickableIcons={true}
              className="w-full h-full"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            >
              <MapCameraController
                center={{ lat: currentView.lat, lng: currentView.lng }}
                zoom={currentView.zoom || defaultZoom}
              />
              {displayedProperties.map((property) => (
                <PropertyMarkerItem
                  key={property.id}
                  property={property}
                  isOpen={selectedPropertyId === property.id}
                  onToggle={() =>
                    setSelectedPropertyId((prev) => (prev === property.id ? null : property.id))
                  }
                  onClose={() => setSelectedPropertyId(null)}
                  onSelect={onSelectProperty}
                />
              ))}
            </Map>
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 text-white overflow-y-auto">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/30 text-amber-400 flex items-center justify-center mb-3">
              <AlertTriangle size={22} />
            </div>
            <h4 className="text-base font-extrabold mb-1">Google Maps API Key Required</h4>
            <p className="text-xs text-slate-400 max-w-md mb-4">
              Interactive map tiles require a valid <code className="text-pink-300">GOOGLE_MAPS_API_KEY</code> or <code className="text-pink-300">VITE_GOOGLE_MAPS_API_KEY</code> environment variable. You can still open any property location directly in Google Maps below:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-xl text-left">
              {displayedProperties.map((property) => (
                <a
                  key={property.id}
                  href={`https://www.google.com/maps/search/?api=1&query=${property.location!.lat},${property.location!.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-2xl bg-slate-800/70 hover:bg-slate-800 border border-slate-700/70 flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{property.name}</div>
                    <div className="text-[11px] text-slate-400 truncate">{property.location!.city} • {property.price}/night</div>
                  </div>
                  <Navigation size={14} className="text-pink-400 shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Map Quick Stats Overlay */}
        <div className="absolute bottom-4 left-4 bg-surface/90 backdrop-blur-md border border-border px-3.5 py-2 rounded-2xl shadow-md text-xs flex items-center gap-3 pointer-events-auto">
          <div className="flex items-center gap-1.5 font-bold text-ink">
            <span className="w-2.5 h-2.5 rounded-full bg-pink-500 animate-pulse" />
            <span>{displayedProperties.length} Properties Active</span>
          </div>
          <span className="text-muted">•</span>
          <span className="text-muted text-[11px]">Click pins for rates & details</span>
        </div>
      </div>
    </div>
  );
};

export default GooglePropertyMap;
