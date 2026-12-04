import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Search, MapPin, Star, BedDouble, ArrowUpRight, Info } from 'lucide-react';
import { PROPERTIES, Property } from '../constants/properties';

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
  setSelectedProperty?: (property: Property) => void;
  isOffline?: boolean;
}

const categories = [
  { id: 'all', label: 'ทั้งหมด (All)' },
  { id: 'food', label: 'สั่งอาหารและไรเดอร์ (Food)' },
  { id: 'property', label: 'ที่พักแนะนำ (Stays)' },
  { id: 'housekeeping', label: 'ดูแลบ้านและซักรีด' },
  { id: 'tours', label: 'รับส่ง เชฟ และบริการพิเศษ' },
];

const Catalog: React.FC<CatalogProps> = ({
  services,
  dynamicPricing,
  marketplaceConfig,
  setSelectedService,
  getPriceForService,
  setSelectedProperty,
  isOffline,
}) => {
  const [selectedBreakdown, setSelectedBreakdown] = useState<Service | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'food' | 'property' | 'housekeeping' | 'tours'>('all');

  const filteredProperties = PROPERTIES.filter(
    (property) =>
      property.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      property.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (property.location?.city || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredServices = services.filter((service) => {
    const matchesSearch =
      service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      service.description.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;

    if (activeCategory === 'all') return true;
    if (activeCategory === 'food') {
      return ['food-01', 'chef-01'].includes(service.id);
    }
    if (activeCategory === 'housekeeping') {
      return ['hsk-01', 'laundry-01', 'pest-01', 'garden-01'].includes(service.id);
    }
    if (activeCategory === 'tours') {
      return ['food-01', 'shuttle-01', 'chef-01', 'concierge-01'].includes(service.id);
    }
    if (activeCategory === 'property') {
      return ['maint-01', 'pool-01', 'tech-01', 'concierge-01'].includes(service.id);
    }
    return true;
  });

  const getBreakdown = (service: Service) => {
    const base = parseFloat(service.packages.basic.price.replace('$', '')) || 0;
    const demand = dynamicPricing?.demandFactor || 1;
    const weekend = dynamicPricing?.weekendSurcharge || 0;
    const fee = dynamicPricing?.serviceFee || 0;
    const total = base * demand + weekend + fee;

    return {
      base: `$${base.toFixed(2)}`,
      demandMultiplier: `${(demand * 100 - 100).toFixed(0)}%`,
      weekendSurcharge: `$${weekend.toFixed(2)}`,
      serviceFee: `$${fee.toFixed(2)}`,
      total: `$${total.toFixed(2)}`,
    };
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full flex flex-col gap-8"
    >
      {/* Price Breakdown Modal */}
      {selectedBreakdown && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 glass-backdrop"
          onClick={() => setSelectedBreakdown(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="glass-modal border p-6 rounded-2xl w-full max-w-sm space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted">รายละเอียดราคา</p>
              <h3 className="text-lg font-bold text-ink">{selectedBreakdown.name}</h3>
            </div>
            <div className="space-y-2.5 text-sm text-muted border-t border-b border-border py-4 tabular-nums">
              <div className="flex justify-between">
                <span>ราคาเริ่มต้น</span>
                <span className="font-semibold text-ink">{getBreakdown(selectedBreakdown).base}</span>
              </div>
              <div className="flex justify-between">
                <span>ปรับตามความต้องการ</span>
                <span className="font-semibold text-ink">{getBreakdown(selectedBreakdown).demandMultiplier}</span>
              </div>
              <div className="flex justify-between">
                <span>ค่าบริการวันหยุด</span>
                <span className="font-semibold text-ink">{getBreakdown(selectedBreakdown).weekendSurcharge}</span>
              </div>
              <div className="flex justify-between">
                <span>ค่าธรรมเนียมระบบ</span>
                <span className="font-semibold text-ink">{getBreakdown(selectedBreakdown).serviceFee}</span>
              </div>
              <div className="border-t border-border pt-2.5 flex justify-between font-bold text-base text-ink">
                <span>ยอดรวมประมาณการ</span>
                <span className="text-accent">{getBreakdown(selectedBreakdown).total}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedBreakdown(null)}
              className="w-full py-2.5 bg-accent text-white text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </motion.div>
        </div>
      )}

      {/* Header + Search */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-muted font-medium">
            <span>TERA Marketplace</span>
            <span aria-hidden="true">·</span>
            <span>{PROPERTIES.length} ที่พักคัดสรร</span>
            <span aria-hidden="true">·</span>
            <span>{services.length} บริการไลฟ์สไตล์</span>
            {isOffline && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-600 font-semibold">โหมดออฟไลน์ (แคช)</span>
              </>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
            ที่พักและบริการระดับพรีเมียม
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
            <input
              type="text"
              placeholder="ค้นหาที่พัก เมือง หรือบริการ..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full glass-card border focus:border-accent pl-9 pr-4 py-2.5 rounded-xl text-sm text-ink placeholder:text-muted outline-none transition-colors"
            />
          </div>
          {dynamicPricing && (
            <div className="text-xs font-medium text-muted glass-card border px-3.5 py-2.5 rounded-xl whitespace-nowrap">
              ความต้องการช่วงนี้:{' '}
              <span className="font-semibold text-ink">{dynamicPricing.demandLabel}</span>
            </div>
          )}
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
        {categories.map((category) => {
          const isActive = activeCategory === category.id;
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => setActiveCategory(category.id as any)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-accent text-white'
                  : 'glass-card border text-muted hover:text-ink'
              }`}
            >
              {category.label}
            </button>
          );
        })}
      </div>

      {/* Featured Stays (Shown on 'all' and 'property') */}
      {(activeCategory === 'all' || activeCategory === 'property') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-ink">ที่พักคัดสรรพร้อมจอง (Signature Residences)</h3>
            <span className="text-xs text-muted tabular-nums">{filteredProperties.length} รายการ</span>
          </div>

          {filteredProperties.length === 0 ? (
            <div className="text-center py-10 text-sm text-muted bg-surface border border-border rounded-2xl">
              ไม่พบที่พักที่ตรงกับ "{searchTerm}"
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredProperties.map((property) => (
                <div
                  key={property.id}
                  onClick={() => setSelectedProperty?.(property)}
                  className="group glass-card border hover:border-accent/60 rounded-2xl overflow-hidden flex flex-col sm:flex-row transition-colors cursor-pointer"
                >
                  <div className="relative h-48 sm:h-auto sm:w-44 shrink-0 bg-bg overflow-hidden">
                    <img
                      src={property.image}
                      alt={property.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="p-5 flex flex-col justify-between flex-1 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-muted">
                        <span className="flex items-center gap-1">
                          <MapPin size={12} />
                          {property.location?.city || 'Thailand'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="flex items-center gap-1 tabular-nums">
                          <BedDouble size={12} />
                          {property.bedrooms} ห้องนอน
                        </span>
                        {property.rating && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="flex items-center gap-1 text-ink font-semibold tabular-nums">
                              <Star size={12} className="fill-amber-400 text-amber-400" />
                              {property.rating}
                            </span>
                          </>
                        )}
                      </div>
                      <h4 className="text-base font-bold text-ink leading-snug">{property.name}</h4>
                      <p className="text-xs text-muted line-clamp-2 leading-relaxed">
                        {property.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-border/70">
                      <div className="tabular-nums">
                        <span className="text-base font-extrabold text-ink">{property.price}</span>
                        <span className="text-xs text-muted"> / คืน</span>
                      </div>
                      <span className="text-xs font-semibold text-accent flex items-center gap-1">
                        <span>ดูรายละเอียด</span>
                        <ArrowUpRight size={14} />
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Services Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-bold text-ink">บริการเสริมและผู้ช่วยดูแล</h3>
          <span className="text-xs text-muted tabular-nums">{filteredServices.length} บริการ</span>
        </div>

        {filteredServices.length === 0 ? (
          <div className="py-12 text-center bg-surface border border-border rounded-2xl text-sm text-muted">
            ไม่พบบริการที่ตรงกับ "{searchTerm}" ในหมวดหมู่นี้
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredServices.map((service) => (
              <div
                key={service.id}
                onClick={() => setSelectedService(service)}
                className="glass-card border hover:border-accent/60 rounded-2xl p-5 flex flex-col justify-between gap-5 transition-colors cursor-pointer"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="text-xs text-muted font-medium">
                      เริ่มต้น {service.packages.basic.duration}
                    </div>
                    <h4 className="text-base font-bold text-ink">{service.name}</h4>
                    <p className="text-xs text-muted leading-relaxed">{service.description}</p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-bg border border-border flex items-center justify-center text-2xl shrink-0">
                    {service.icon}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border/70">
                  <div>
                    <div className="text-base font-extrabold text-ink tabular-nums">
                      {getPriceForService(service.id, service.packages.basic.price)}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedBreakdown(service);
                      }}
                      className="text-[11px] text-muted hover:text-accent flex items-center gap-1 mt-0.5 cursor-pointer"
                    >
                      <Info size={11} />
                      <span>ดูรายละเอียดราคา</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedService(service);
                    }}
                    className="px-3.5 py-2 bg-bg hover:bg-accent hover:text-white border border-border hover:border-accent text-ink text-xs font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    เลือกแพ็กเกจ
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {marketplaceConfig && (
        <div className="glass-card border px-5 py-3.5 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-2">
          <span className="text-muted font-medium">สิทธิพิเศษสำหรับการจองตรงผ่านระบบ</span>
          <span className="font-bold text-accent">
            {marketplaceConfig.pricingRules.directBookingDiscount}
          </span>
        </div>
      )}
    </motion.div>
  );
};

export default Catalog;
