import React, { useState } from 'react';
import { motion } from 'motion/react';

interface Service {
  id: string;
  name: string;
  packages: any;
  description: string;
  icon: string;
}

interface CatalogProps {
  services: Service[];
  dynamicPricing: any;
  marketplaceConfig: any;
  setSelectedService: (service: Service) => void;
  getPriceForService: (serviceId: string, defaultPrice: string) => string;
  setSelectedProperty?: (property: any) => void;
  isOffline?: boolean;
}

const PROPERTIES = [
  { id: 'prop_01', name: 'Ocean View Villa', price: '$250', image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=400&q=80', description: '3 bed, 2 bath luxury villa with pool', amenities: ['pool', 'wifi', 'ocean view'], bedrooms: 3 },
  { id: 'prop_02', name: 'City Skyline Penthouse', price: '$150', image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80', description: 'Modern 2 bed penthouse in downtown', amenities: ['wifi', 'skyline view'], bedrooms: 2 }
];

const categories = [
  { id: 'all', label: 'All Services', icon: '✨' },
  { id: 'property', label: 'Property Types', icon: '🏢' },
  { id: 'housekeeping', label: 'Housekeeping', icon: '🧹' },
  { id: 'tours', label: 'Local Tours', icon: '🗺️' }
];

const Catalog: React.FC<CatalogProps> = ({ 
  services, 
  dynamicPricing, 
  marketplaceConfig, 
  setSelectedService, 
  getPriceForService,
  setSelectedProperty,
  isOffline
}) => {
  const [selectedBreakdown, setSelectedBreakdown] = useState<Service | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'property' | 'housekeeping' | 'tours'>('all');

  const filteredProperties = PROPERTIES.filter(property =>
    property.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    property.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredServices = services.filter(service => {
    const matchesSearch = service.name.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;

    if (activeCategory === 'all') return true;
    
    if (activeCategory === 'housekeeping') {
      return ['hsk-01', 'laundry-01', 'pet-01'].includes(service.id);
    }
    
    if (activeCategory === 'tours') {
      return ['tour-01', 'beach-01', 'trans-01', 'food-01'].includes(service.id);
    }
    
    if (activeCategory === 'property') {
      return ['maint-01', 'pool-01', 'concierge-01', 'photo-01', 'beauty-01'].includes(service.id);
    }

    return true;
  });

  const getBreakdown = (service: Service) => {
    const base = parseFloat(service.packages.basic.price.replace('$', ''));
    const demand = dynamicPricing?.demandFactor || 1;
    const weekend = dynamicPricing?.weekendSurcharge || 0;
    const fee = dynamicPricing?.serviceFee || 0;
    const total = base * demand + weekend + fee;
    
    return {
      base: `$${base.toFixed(2)}`,
      demandMultiplier: `${(demand * 100 - 100).toFixed(0)}%`,
      weekendSurcharge: `$${weekend.toFixed(2)}`,
      serviceFee: `$${fee.toFixed(2)}`,
      total: `$${total.toFixed(2)}`
    };
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="w-full flex flex-col gap-8"
    >
      {/* Breakdown Modal */}
      {selectedBreakdown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
             onClick={() => setSelectedBreakdown(null)}>
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white p-8 rounded-3xl w-full max-w-sm shadow-2xl space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-xl font-black uppercase tracking-tighter text-black">Price Breakdown: {selectedBreakdown.name}</h3>
            <div className="space-y-2 text-sm text-black/80">
              <div className="flex justify-between"><span>Base Price:</span> <span className="font-bold">{getBreakdown(selectedBreakdown).base}</span></div>
              <div className="flex justify-between"><span>Demand Multiplier:</span> <span className="font-bold">{getBreakdown(selectedBreakdown).demandMultiplier}</span></div>
              <div className="flex justify-between"><span>Weekend Surcharge:</span> <span className="font-bold">{getBreakdown(selectedBreakdown).weekendSurcharge}</span></div>
              <div className="flex justify-between"><span>Service Fee:</span> <span className="font-bold">{getBreakdown(selectedBreakdown).serviceFee}</span></div>
              <div className="border-t pt-2 mt-2 flex justify-between font-black text-lg text-black"><span>Total:</span> <span>{getBreakdown(selectedBreakdown).total}</span></div>
            </div>
            <button 
              onClick={() => setSelectedBreakdown(null)}
              className="w-full py-3 bg-deep-pastel-pink text-white font-black rounded-xl hover:bg-opacity-90 mt-4 cursor-pointer"
            >
              Close
            </button>
          </motion.div>
        </div>
      )}

      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-3xl font-extrabold">Service Marketplace</h2>
            {isOffline && (
              <span className="bg-amber-500/10 border border-amber-500/20 text-amber-600 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm">
                Offline Mode (Cached)
              </span>
            )}
          </div>
          <p className="text-muted font-medium">Select premium services for your stay.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
          <input 
            type="text" 
            placeholder="Search services/properties..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-bg border border-border px-4 py-2 rounded-xl text-sm outline-none w-full md:w-64"
          />
          {dynamicPricing && (
            <div className={`px-4 py-2 rounded-xl text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 border shrink-0 ${
              dynamicPricing.demandFactor > 1.1 ? 'bg-amber-500/10 border-amber-500/20 text-amber-600' : 'bg-success/10 border-success/20 text-success'
            }`}>
              <div className={`w-1.5 h-1.5 rounded-full ${dynamicPricing.demandFactor > 1.1 ? 'bg-amber-500 animate-pulse' : 'bg-success'}`} />
              Demand: {dynamicPricing.demandLabel}
            </div>
          )}
        </div>
      </div>

      {/* Category Toggle Tabs */}
      <div className="flex flex-wrap gap-2 md:gap-3 pb-2 border-b border-border">
        {categories.map((category) => {
          const isActive = activeCategory === category.id;
          return (
            <button
              key={category.id}
              onClick={() => {
                setActiveCategory(category.id as any);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer ${
                isActive
                  ? 'bg-accent text-white shadow-md shadow-accent/25'
                  : 'bg-surface border border-border text-ink hover:bg-ink/5'
              }`}
            >
              <span>{category.icon}</span>
              <span>{category.label}</span>
            </button>
          );
        })}
      </div>

      {/* Property Types Section inside the active tab */}
      {activeCategory === 'property' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xl font-bold mb-1 text-ink">Exclusive Property Types</h3>
              <p className="text-xs text-muted">Explore our signature luxury stays available on demand.</p>
            </div>
          </div>
          
          {filteredProperties.length === 0 ? (
            <div className="text-center py-8 text-muted bg-surface border border-border rounded-3xl">
              No properties found matching "{searchTerm}".
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredProperties.map((property) => (
                <motion.div
                  key={property.id}
                  whileHover={{ y: -6, scale: 1.01 }}
                  className="bg-surface border border-border rounded-3xl overflow-hidden shadow-lg flex flex-col sm:flex-row transition-all duration-300"
                >
                  <div className="relative h-48 sm:h-auto sm:w-2/5 shrink-0">
                    <img src={property.image} alt={property.name} className="w-full h-full object-cover" />
                    <div className="absolute top-4 left-4 bg-accent text-white px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shadow-md">
                      {property.price}/night
                    </div>
                  </div>
                  <div className="p-6 flex flex-col justify-between flex-1">
                    <div className="space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <h4 className="text-base font-black uppercase tracking-tight text-ink leading-tight">{property.name}</h4>
                        <span className="text-[10px] bg-muted text-ink/70 px-2 py-0.5 rounded-md font-bold shrink-0">
                          {property.bedrooms} Bedrooms
                        </span>
                      </div>
                      <p className="text-xs text-muted leading-relaxed font-medium line-clamp-2">{property.description}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {property.amenities.map((amenity) => (
                          <span key={amenity} className="text-[9px] font-bold uppercase tracking-wider text-accent bg-accent/10 px-2 py-0.5 rounded-md">
                            {amenity}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => setSelectedProperty && setSelectedProperty(property)}
                      className="mt-4 w-full bg-ink text-white hover:bg-ink/90 text-[10px] font-black uppercase tracking-widest py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                    >
                      View Property Details
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
          
          <div className="border-t border-border pt-8 mt-6">
            <h3 className="text-xl font-bold mb-1 text-ink">Property-Specific Support Services</h3>
            <p className="text-xs text-muted mb-4">Request bespoke professional maintenance and services for your property.</p>
          </div>
        </div>
      )}

      {/* Services Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-6 md:gap-8 bg-pastel-pink p-8 md:p-16 rounded-[48px] shadow-inner">
        {filteredServices.length === 0 ? (
          <div className="col-span-full py-16 text-center text-white/80 font-bold text-sm tracking-wide">
            No premium services found matching "{searchTerm}" in this category.
          </div>
        ) : (
          filteredServices.map((service) => (
            <motion.div 
              key={service.id} 
              whileHover={{ y: -12, scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="flex flex-col items-center text-center gap-4 group relative"
            >
              <div 
                onClick={() => setSelectedService(service)}
                className="w-24 h-24 md:w-32 md:h-32 bg-white/20 backdrop-blur-sm rounded-[32px] flex items-center justify-center shadow-lg group-hover:bg-white/40 transition-all duration-500 border border-white/30 cursor-pointer"
              >
                <div className="text-5xl md:text-7xl drop-shadow-2xl transform group-hover:rotate-6 transition-transform duration-500">
                  {service.icon}
                </div>
              </div>
              
              <div className="space-y-1">
                <h3 className="font-black text-xs md:text-sm uppercase tracking-tighter text-white drop-shadow-sm">{service.name}</h3>
                <div className="flex items-center justify-center gap-2">
                  <p className="text-white font-black text-xs bg-deep-pastel-pink px-2 py-0.5 rounded-full shadow-sm">
                    {getPriceForService(service.id, service.packages.basic.price)}
                  </p>
                </div>
                <button 
                  onClick={(e) => { e.stopPropagation(); setSelectedBreakdown(service); }}
                  className="text-[9px] text-white/70 hover:text-white font-bold uppercase underline cursor-pointer"
                >
                  See Price Breakdown
                </button>
              </div>

              <button 
                onClick={() => setSelectedService(service)}
                className="mt-1 bg-white/10 hover:bg-white/20 text-white text-[10px] font-black uppercase tracking-widest px-4 py-2 rounded-full backdrop-blur-sm transition-all border border-white/20 cursor-pointer"
              >
                View Details
              </button>

              {dynamicPricing && dynamicPricing.demandFactor > 1.1 && (
                <div className="absolute -top-2 -right-2">
                  <span className="bg-amber-400 text-white text-[8px] font-black px-2 py-1 rounded-full uppercase tracking-tighter shadow-md animate-bounce">Surge</span>
                </div>
              )}
            </motion.div>
          ))
        )}
      </div>

      {marketplaceConfig && (
        <div className="flex justify-center">
          <div className="bg-surface border border-border px-6 py-3 rounded-2xl text-xs font-bold uppercase tracking-widest shadow-sm flex items-center gap-4">
            <span className="text-muted">Direct Booking Benefit:</span> 
            <span className="text-deep-pastel-pink bg-deep-pastel-pink/10 px-3 py-1 rounded-lg">{marketplaceConfig.pricingRules.directBookingDiscount}</span>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default Catalog;
