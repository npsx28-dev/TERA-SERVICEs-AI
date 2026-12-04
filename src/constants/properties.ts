import villaPhuketImg from '../assets/images/villa_phuket_ocean_1795972785003.jpg';
import penthouseBkkImg from '../assets/images/penthouse_bangkok_skyline_1795972786364.jpg';
import villaSamuiImg from '../assets/images/villa_samui_cliff_1795972786488.jpg';
import suiteChiangMaiImg from '../assets/images/suite_chiangmai_riverside_1795972786864.jpg';

export interface Property {
  id: string;
  name: string;
  price: string;
  image: string;
  description: string;
  amenities: string[];
  bedrooms: number;
  location?: {
    lat: number;
    lng: number;
    address: string;
    city: string;
  };
  rating?: number;
}

export const PROPERTIES: Property[] = [
  { 
    id: 'prop_01', 
    name: 'Ocean View Villa Phuket', 
    price: '$250', 
    image: villaPhuketImg, 
    description: '3 bed, 2 bath luxury sea-facing villa with private infinity pool', 
    amenities: ['pool', 'wifi', 'ocean view'], 
    bedrooms: 3,
    location: {
      lat: 7.9843,
      lng: 98.2908,
      address: 'Kamala Beach, Kathu, Phuket 83120',
      city: 'Phuket'
    },
    rating: 4.95
  },
  { 
    id: 'prop_02', 
    name: 'City Skyline Penthouse Bangkok', 
    price: '$150', 
    image: penthouseBkkImg, 
    description: 'Modern 2 bed luxury penthouse in downtown Sukhumvit Thonglor', 
    amenities: ['wifi', 'skyline view', 'gym'], 
    bedrooms: 2,
    location: {
      lat: 13.7314,
      lng: 100.5812,
      address: 'Sukhumvit 55, Thonglor, Watthana, Bangkok 10110',
      city: 'Bangkok'
    },
    rating: 4.88
  },
  {
    id: 'prop_03',
    name: 'Tropical Cliff Villa Koh Samui',
    price: '$320',
    image: villaSamuiImg,
    description: 'Exclusive 4 bed panoramic cliffside retreat overlooking the Gulf of Thailand',
    amenities: ['pool', 'butler', 'chef', 'spa'],
    bedrooms: 4,
    location: {
      lat: 9.5312,
      lng: 100.0617,
      address: 'Chaweng Noi, Bo Phut, Koh Samui, Surat Thani 84320',
      city: 'Koh Samui'
    },
    rating: 4.98
  },
  {
    id: 'prop_04',
    name: 'Riverside Heritage Suite Chiang Mai',
    price: '$180',
    image: suiteChiangMaiImg,
    description: 'Serene Lanna-style riverside residence with teak accents and private garden',
    amenities: ['wifi', 'garden view', 'breakfast', 'yoga deck'],
    bedrooms: 2,
    location: {
      lat: 18.7883,
      lng: 99.0035,
      address: 'Charoenrat Rd, Wat Ket, Chiang Mai 50000',
      city: 'Chiang Mai'
    },
    rating: 4.92
  }
];

export const SERVICES = [
  { 
    id: 'hsk-01', name: 'Housekeeping', icon: '🏠', description: 'Premium cleaning',
    packages: {
      basic: { price: '$45', duration: '2h', staff: '1', addons: 'Standard clean', notes: 'Basic dusting' },
      standard: { price: '$75', duration: '4h', staff: '1', addons: 'Deep clean', notes: 'Thorough cleaning' },
      premium: { price: '$120', duration: '6h', staff: '2', addons: 'Deep clean + Laundry', notes: 'Full service' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'All', notes: 'Tailored to your needs' }
    }
  },
  { 
    id: 'maint-01', name: 'Maintenance', icon: '🛠️', description: 'Expert repairs',
    packages: {
      basic: { price: '$60', duration: '1h', staff: '1', addons: 'Fix minor', notes: 'Quick fix' },
      standard: { price: '$100', duration: '3h', staff: '1', addons: 'Standard repair', notes: 'General maintenance' },
      premium: { price: '$180', duration: '5h', staff: '2', addons: 'Full inspection', notes: 'Comprehensive repair' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'All', notes: 'Tailored' }
    }
  },
  { 
    id: 'pool-01', name: 'Pool Care', icon: '🏊‍♂️', description: 'Chemicals & Cleaning',
    packages: {
      basic: { price: '$35', duration: '1h', staff: '1', addons: 'Skim & Test', notes: 'Basic care' },
      standard: { price: '$65', duration: '2h', staff: '1', addons: 'Chemical balance', notes: 'Standard cleaning' },
      premium: { price: '$110', duration: '3h', staff: '2', addons: 'Deep filter scrub', notes: 'Luxury treatment' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'All', notes: 'Tailored' }
    }
  },
  { 
    id: 'garden-01', name: 'Gardening', icon: '🌿', description: 'Lawn & Pruning',
    packages: {
      basic: { price: '$40', duration: '2h', staff: '1', addons: 'Mowing', notes: 'Basic cut' },
      standard: { price: '$70', duration: '4h', staff: '1', addons: 'Pruning + Clean', notes: 'Full garden care' },
      premium: { price: '$130', duration: '6h', staff: '2', addons: 'Landscaping', notes: 'Complete makeover' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'All', notes: 'Tailored' }
    }
  },
  { 
    id: 'tech-01', name: 'Smart Home / Tech', icon: '💡', description: 'WiFi & Smart Locks',
    packages: {
      basic: { price: '$50', duration: '1h', staff: '1', addons: 'WiFi fix', notes: 'Quick diagnostic' },
      standard: { price: '$90', duration: '2h', staff: '1', addons: 'Lock + Cam setup', notes: 'Device configuration' },
      premium: { price: '$160', duration: '4h', staff: '2', addons: 'Full Automation', notes: 'Complete setup' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'All', notes: 'Tailored' }
    }
  },
  { 
    id: 'shuttle-01', name: 'Airport Transfer', icon: '🚐', description: 'Private Luxury Van',
    packages: {
      basic: { price: '$30', duration: '1h', staff: '1', addons: 'Sedan (1-3 pax)', notes: 'One-way transfer' },
      standard: { price: '$50', duration: '1h', staff: '1', addons: 'SUV / Van (4-6 pax)', notes: 'Comfort transfer' },
      premium: { price: '$90', duration: '2h', staff: '1', addons: 'VIP Luxury Van + Drinks', notes: 'VIP experience' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'Custom route', notes: 'Full day hire' }
    }
  },
  { 
    id: 'chef-01', name: 'Private Chef', icon: '🍳', description: 'In-Villa Gourmet Dining',
    packages: {
      basic: { price: '$80', duration: '2h', staff: '1', addons: 'Breakfast setup', notes: 'Fresh local ingredients' },
      standard: { price: '$150', duration: '3h', staff: '2', addons: '3-course Thai dinner', notes: 'Custom menu' },
      premium: { price: '$280', duration: '5h', staff: '3', addons: 'Seafood BBQ feast', notes: 'Premium dining experience' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'All custom', notes: 'Events & parties' }
    }
  },
  { 
    id: 'pest-01', name: 'Pest Control', icon: '🐜', description: 'Safe & Organic Fumigation',
    packages: {
      basic: { price: '$40', duration: '1h', staff: '1', addons: 'Spot spray', notes: 'Interior perimeter' },
      standard: { price: '$75', duration: '2h', staff: '1', addons: 'Full indoor & outdoor', notes: 'Complete barrier' },
      premium: { price: '$120', duration: '4h', staff: '1', addons: 'Fix + Clean', notes: 'Luxury' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'All', notes: 'Tailored' }
    }
  },
  { 
    id: 'laundry-01', name: 'Laundry', icon: '🧺', description: 'Wash & Fold',
    packages: {
      basic: { price: '$10', duration: '24h', staff: '0', addons: 'Basic', notes: 'Standard' },
      standard: { price: '$20', duration: '12h', staff: '0', addons: 'Fast', notes: 'Enhanced' },
      premium: { price: '$40', duration: '6h', staff: '0', addons: 'Express', notes: 'Luxury' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'All', notes: 'Tailored' }
    }
  },
  { 
    id: 'food-01', name: 'Food Delivery', icon: '🛵', description: 'Order meals & rider dispatch (TERA / Grab)',
    packages: {
      basic: { price: '$15', duration: '25m', staff: '1 Rider', addons: 'TERA Rider / Grab Bridge', notes: 'Local dishes to your stay' },
      standard: { price: '$35', duration: '35m', staff: '1 Rider', addons: 'Multi-restaurant + Priority', notes: 'Hot & fresh express delivery' },
      premium: { price: '$65', duration: '45m', staff: '1 Car Driver', addons: 'Villa Feast & Groceries', notes: 'Full table spread + drinks' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'Custom restaurant request', notes: 'Tailored order & routing' }
    }
  },
  { 
    id: 'concierge-01', name: 'Concierge', icon: '🛎️', description: 'Personal help',
    packages: {
      basic: { price: '$30', duration: '1h', staff: '1', addons: 'Basic assist', notes: 'Standard' },
      standard: { price: '$50', duration: '4h', staff: '1', addons: 'Enhanced aid', notes: 'Enhanced' },
      premium: { price: '$100', duration: '8h', staff: '1', addons: 'Full support', notes: 'Luxury' },
      custom: { price: 'Contact', duration: 'Flexible', staff: 'Flexible', addons: 'All', notes: 'Tailored' }
    }
  },
];
