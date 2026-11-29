import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { Globe, CreditCard, ArrowRight, Search, SlidersHorizontal } from 'lucide-react';
import { PROPERTIES } from '../constants/properties';
import WeatherWidget from './WeatherWidget';
import GooglePropertyMap from './GooglePropertyMap';

interface LocationsTabProps {
  paymentLink: string;
  onSelectProperty?: (property: any) => void;
}

const LocationsTab: React.FC<LocationsTabProps> = ({ paymentLink, onSelectProperty }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [minPrice, setMinPrice] = useState(0);
  const [minBedrooms, setMinBedrooms] = useState(0);

  const filteredProperties = useMemo(() => {
    return PROPERTIES.filter(prop => {
      const price = parseFloat(prop.price.replace('$', ''));
      return (
        prop.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        price >= minPrice &&
        prop.bedrooms >= minBedrooms
      );
    });
  }, [searchQuery, minPrice, minBedrooms]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-4xl flex flex-col gap-8"
    >
      <div className="text-center">
        <h2 className="text-3xl font-extrabold mb-2 text-ink">Service Coverage</h2>
        <p className="text-muted font-medium">Explore our active service areas and property locations.</p>
      </div>
      
      {/* Search and Filters */}
      <div className="glass-card border p-6 rounded-2xl flex flex-col md:flex-row gap-4 items-center">
        <div className="relative w-full">
            <Search className="absolute left-3 top-3.5 text-muted" size={20} />
            <input type="text" placeholder="Search by name..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-3 rounded-xl border border-border bg-bg text-sm" />
        </div>
        <div className="flex gap-2 w-full md:w-auto">
            <input type="number" placeholder="Min Price" value={minPrice || ''} onChange={(e) => setMinPrice(Number(e.target.value))} className="w-24 p-3 rounded-xl border border-border bg-bg text-sm" />
            <input type="number" placeholder="Min Beds" value={minBedrooms || ''} onChange={(e) => setMinBedrooms(Number(e.target.value))} className="w-24 p-3 rounded-xl border border-border bg-bg text-sm" />
        </div>
      </div>
      
      <WeatherWidget />
      
      {/* Google Maps Interactive Property Map */}
      <GooglePropertyMap 
        properties={filteredProperties} 
        onSelectProperty={onSelectProperty} 
      />

      <div id="map-container" className="w-full aspect-video glass-card border rounded-[32px] overflow-hidden relative group">
        <iframe 
          src="https://earth.google.com/web/data=MicKJQojCiExcE5qSVRSVWRDd0F5azlnSkJxMS1XSGRJazBDZ2FzQ1c"
          className="w-full h-full border-0"
          allowFullScreen
          title="Google Earth View"
        />
        <div className="absolute top-6 right-6 flex gap-3">
          <a 
            href="https://earth.google.com/earth/d/1pNjITRUdCwAyk9gJBq1-WHdIk0CgasCW?usp=sharing" 
            target="_blank" 
            rel="noopener noreferrer"
            className="glass-card border px-4 py-2 rounded-full text-xs font-bold flex items-center gap-2 hover:opacity-90 transition-opacity text-ink"
          >
            <Globe size={14} /> Open in Google Earth
          </a>
          <button 
            onClick={() => document.getElementById('map-container')?.requestFullscreen()}
            className="bg-accent text-white px-4 py-2 rounded-full text-xs font-bold shadow-sm flex items-center gap-2 hover:opacity-90 transition-all"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
            Interactive 3D View
          </button>
        </div>
      </div>

      {/* Service Fee Section */}
      <div className="bg-accent/10 border border-accent/20 p-8 rounded-[32px] flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
        <div className="flex items-center gap-5">
          <div className="w-14 h-14 bg-accent rounded-2xl flex items-center justify-center text-white shadow-lg">
            <CreditCard size={28} />
          </div>
          <div>
            <h3 className="text-xl font-bold text-ink">Property Service Fee</h3>
            <p className="text-sm text-muted font-medium">Pay the mandatory service fee to activate property management.</p>
          </div>
        </div>
        <a 
          href={paymentLink || "#"} 
          target="_blank" 
          rel="noopener noreferrer"
          className="w-full md:w-auto bg-accent text-white px-10 py-4 rounded-2xl font-bold text-center shadow-lg hover:opacity-90 transition-all flex items-center justify-center gap-2"
        >
          Pay via TIB <ArrowRight size={18} />
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-card border p-6 rounded-2xl">
          <h4 className="font-bold mb-2 text-ink">Active Regions</h4>
          <ul className="text-sm text-muted space-y-2">
            <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-success rounded-full" /> Southeast Asia (Primary)</li>
            <li className="flex items-center gap-2"><div className="w-1.5 h-1.5 bg-success rounded-full" /> Digital Nomad Hubs</li>
          </ul>
        </div>
        <div className="glass-card border p-6 rounded-2xl">
          <h4 className="font-bold mb-2 text-ink">Property Management</h4>
          <p className="text-sm text-muted leading-relaxed">
            We specialize in managing properties listed on Your.Rentals (app.your.rentals/v2/) and other major channel platforms within these mapped zones.
          </p>
        </div>
      </div>

      {/* Featured Properties */}
      <div className="mt-8 space-y-4">
        <div className="text-center">
           <h3 className="text-2xl font-extrabold text-ink">Featured Properties</h3>
           <p className="text-muted text-sm font-medium">Explore premium accommodations available for booking.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {onSelectProperty && filteredProperties.map(prop => (
            <div key={prop.id} className="glass-card border rounded-2xl overflow-hidden group hover:shadow-lg transition-all cursor-pointer" onClick={() => onSelectProperty(prop)}>
              <img src={prop.image} alt={prop.name} className="w-full h-48 object-cover group-hover:scale-105 transition-transform" />
              <div className="p-4">
                <h4 className="font-bold text-lg text-ink">{prop.name}</h4>
                <p className="text-sm text-accent font-bold mb-2">{prop.price}/night</p>
                <div className="flex gap-2 mb-2">
                     <span className="text-xs text-muted">{prop.bedrooms} bedrooms</span>
                     <span className="text-xs text-muted">•</span>
                     <span className="text-xs text-muted">{prop.amenities.join(', ')}</span>
                </div>
                <p className="text-xs text-muted">{prop.description}</p>
                <button className="mt-4 w-full bg-accent/10 text-accent font-bold py-2 rounded-xl text-xs uppercase tracking-widest hover:bg-accent/20 transition-colors">
                  View Property Details
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default LocationsTab;
