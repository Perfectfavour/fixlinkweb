export type MechanicProvider = {
  id: string;
  accountEmail: string;
  name: string;
  business: string;
  location: string;
  rating: number;
  reviewCount: number;
  yearsExperience: number;
  categories: string[];
  specialties: string[];
  services: { name: string; category: string; fromPrice: number; duration: string }[];
  availability: string;
  responseTime: string;
};

export type ServiceRequest = {
  id: string;
  mechanicId: string;
  mechanicName: string;
  customerEmail: string;
  customerName: string;
  serviceName: string;
  vehicle: string;
  location: string;
  preferredDate: string;
  notes: string;
  status: "New" | "Accepted" | "Scheduled" | "Completed" | "Declined";
  createdAt: string;
};

export const MECHANICS: MechanicProvider[] = [
  {
    id: "musa-bello",
    accountEmail: "mechanic@fixlink.test",
    name: "Musa Bello",
    business: "Musa Auto Care",
    location: "Garki II, Abuja",
    rating: 4.9,
    reviewCount: 86,
    yearsExperience: 12,
    categories: ["Brakes", "Suspension"],
    specialties: ["Brake inspection & pad replacement", "Disc and rotor service", "Suspension diagnosis"],
    services: [
      { name: "Brake pad replacement", category: "Brakes", fromPrice: 18000, duration: "1–2 hours" },
      { name: "Brake inspection", category: "Brakes", fromPrice: 8000, duration: "45 minutes" },
      { name: "Suspension inspection", category: "Suspension", fromPrice: 10000, duration: "1 hour" },
    ],
    availability: "Available this week",
    responseTime: "Usually replies within 1 hour",
  },
  {
    id: "aisha-sule",
    accountEmail: "aisha@fixlink.test",
    name: "Aisha Sule",
    business: "Sule Auto Diagnostics",
    location: "Wuse Zone 4, Abuja",
    rating: 4.8,
    reviewCount: 64,
    yearsExperience: 9,
    categories: ["Engine & Filters", "Electrical"],
    specialties: ["Engine diagnostics", "Alternator and charging faults", "Routine servicing"],
    services: [
      { name: "Engine diagnostics", category: "Engine & Filters", fromPrice: 15000, duration: "1 hour" },
      { name: "Alternator inspection", category: "Electrical", fromPrice: 12000, duration: "1 hour" },
    ],
    availability: "Taking bookings",
    responseTime: "Usually replies within 2 hours",
  },
  {
    id: "ibrahim-yakubu",
    accountEmail: "ibrahim@fixlink.test",
    name: "Ibrahim Yakubu",
    business: "Capital Cooling & Radiators",
    location: "Kubwa, Abuja",
    rating: 4.7,
    reviewCount: 51,
    yearsExperience: 11,
    categories: ["Cooling", "Engine & Filters"],
    specialties: ["Radiator repairs and replacement", "Cooling-system diagnosis", "Overheating issues"],
    services: [
      { name: "Cooling-system diagnosis", category: "Cooling", fromPrice: 12000, duration: "1 hour" },
      { name: "Radiator replacement", category: "Cooling", fromPrice: 25000, duration: "2–3 hours" },
    ],
    availability: "Available this week",
    responseTime: "Usually replies within 3 hours",
  },
  {
    id: "chioma-okafor",
    accountEmail: "chioma@fixlink.test",
    name: "Chioma Okafor",
    business: "Jabi Auto Electrical & Lighting",
    location: "Jabi, Abuja",
    rating: 4.9,
    reviewCount: 73,
    yearsExperience: 10,
    categories: ["Electrical", "Body & Lighting"],
    specialties: ["Auto electrical diagnosis", "Lighting and wiring", "Battery and starting faults"],
    services: [
      { name: "Electrical diagnostics", category: "Electrical", fromPrice: 14000, duration: "1 hour" },
      { name: "Lighting and wiring repair", category: "Body & Lighting", fromPrice: 10000, duration: "1–2 hours" },
    ],
    availability: "Taking bookings",
    responseTime: "Usually replies within 2 hours",
  },
];

export function mechanicsForCategories(categories: string[]) {
  const requested = new Set(categories.map((category) => category.toLowerCase()));
  return MECHANICS.filter((mechanic) => mechanic.categories.some((category) => requested.has(category.toLowerCase())));
}

export function loadServiceRequests(): ServiceRequest[] {
  if (typeof window === "undefined") return [];
  try {
    const value = window.localStorage.getItem("fixlink-service-requests-v1");
    return value ? JSON.parse(value) as ServiceRequest[] : [];
  } catch {
    return [];
  }
}

export function saveServiceRequests(requests: ServiceRequest[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem("fixlink-service-requests-v1", JSON.stringify(requests));
  } catch {
    // Keep the service directory usable when browser storage is unavailable.
  }
}
