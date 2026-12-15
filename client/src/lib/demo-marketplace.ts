export type Role = "buyer" | "mechanic" | "seller" | "admin";
export type Condition = "Brand New" | "Fairly Used";
export type OrderStatus =
  | "Pending Payment"
  | "Paid · Sandbox"
  | "Processing"
  | "Ready for Pickup"
  | "Shipped"
  | "Completed"
  | "Cancelled";

export type Product = {
  id: string;
  name: string;
  category: string;
  price: number;
  condition: Condition;
  vehicle: string;
  partNumber: string;
  stock: number;
  seller: string;
  location: string;
  image: string;
  verified: boolean;
  delivery: boolean;
  rating: number;
};

export type PartRequest = {
  id: string;
  name: string;
  description: string;
  make: string;
  model: string;
  year: string;
  partNumber: string;
  condition: string;
  location: string;
  createdAt: string;
  status: string;
  imageName?: string;
};

export type Quote = {
  id: string;
  requestName: string;
  seller: string;
  price: number;
  availability: string;
  validUntil: string;
  status: "Awaiting response" | "Accepted" | "Declined";
};

export type Order = {
  id: string;
  itemNames: string[];
  total: number;
  status: OrderStatus;
  placedAt: string;
  seller: string;
  method: "Pickup" | "Seller delivery";
  buyerEmail?: string;
};

export type Message = {
  id: string;
  sender: string;
  body: string;
  sentAt: string;
  mine: boolean;
};

export type SellerApplication = {
  name: string;
  location: string;
  submitted: string;
  documents: string;
};

export type DemoState = {
  products: Product[];
  cart: Record<string, number>;
  requests: PartRequest[];
  quotes: Quote[];
  orders: Order[];
  approvedSellerNames: string[];
  rejectedSellerNames: string[];
  sellerApplications: SellerApplication[];
  commissionPercent: number | null;
  messages: Record<string, Message[]>;
  demoBannerDismissed: boolean;
};

export const CATEGORIES = ["Engine & Filters", "Brakes", "Electrical", "Suspension", "Cooling", "Body & Lighting"];

export const CATEGORY_PLACEHOLDER_IMAGES: Record<string, string> = {
  "Engine & Filters": "/images/air-filter.jpg",
  Brakes: "/images/brake-disc.jpg",
  Electrical: "/images/car-battery.jpg",
  Suspension: "/images/shock-absorbers.jpg",
  Cooling: "/images/engine-cooling.jpg",
  "Body & Lighting": "/images/auto-part-placeholder.jpg",
};

export function getCategoryPlaceholder(category: string) {
  return CATEGORY_PLACEHOLDER_IMAGES[category] ?? "/images/auto-part-placeholder.jpg";
}

export const SEED_PRODUCTS: Product[] = [
  {
    id: "FL-1048",
    name: "Front Brake Disc & Pad Set",
    category: "Brakes",
    price: 68500,
    condition: "Brand New",
    vehicle: "Toyota Corolla · 2009–2013",
    partNumber: "43512-02240",
    stock: 6,
    seller: "Garki Auto Hub",
    location: "Garki II, Abuja",
    image: "/images/brake-disc.jpg",
    verified: true,
    delivery: true,
    rating: 4.9,
  },
  {
    id: "FL-1051",
    name: "Toyota Corolla Alternator",
    category: "Electrical",
    price: 112000,
    condition: "Fairly Used",
    vehicle: "Toyota Corolla · 2007–2012",
    partNumber: "27060-0T020",
    stock: 2,
    seller: "Wuse Motor Spares",
    location: "Wuse Zone 3, Abuja",
    image: "/images/alternator.jpg",
    verified: true,
    delivery: false,
    rating: 4.8,
  },
  {
    id: "FL-1064",
    name: "Engine Air Filter",
    category: "Engine & Filters",
    price: 14500,
    condition: "Brand New",
    vehicle: "Honda Accord · 2013–2017",
    partNumber: "17220-5A2-A00",
    stock: 18,
    seller: "Utako Parts Depot",
    location: "Utako Market, Abuja",
    image: "/images/air-filter.jpg",
    verified: true,
    delivery: true,
    rating: 5.0,
  },
  {
    id: "FL-1070",
    name: "12V Maintenance-Free Battery",
    category: "Electrical",
    price: 89500,
    condition: "Brand New",
    vehicle: "Toyota Camry · 2012–2017",
    partNumber: "55D23L",
    stock: 4,
    seller: "Capital Auto Parts",
    location: "Jabi, Abuja",
    image: "/images/car-battery.jpg",
    verified: true,
    delivery: true,
    rating: 4.7,
  },
  {
    id: "FL-1083",
    name: "Front Shock Absorber Pair",
    category: "Suspension",
    price: 74800,
    condition: "Brand New",
    vehicle: "Honda Civic · 2012–2015",
    partNumber: "51611-TR0-A03",
    stock: 5,
    seller: "Wuse Motor Spares",
    location: "Wuse Zone 3, Abuja",
    image: "/images/shock-absorbers.jpg",
    verified: true,
    delivery: false,
    rating: 4.8,
  },
  {
    id: "FL-1092",
    name: "Radiator Assembly",
    category: "Cooling",
    price: 126000,
    condition: "Brand New",
    vehicle: "Toyota Corolla · 2014–2018",
    partNumber: "16400-0T300",
    stock: 3,
    seller: "Garki Auto Hub",
    location: "Garki II, Abuja",
    image: "/images/engine-cooling.jpg",
    verified: true,
    delivery: true,
    rating: 4.9,
  },
];

export const DEMO_SELLERS = [
  { name: "Maitama Motor Works", location: "Maitama, Abuja", submitted: "Today", documents: "Business registration · ID" },
  { name: "Kubwa Genuine Spares", location: "Kubwa, Abuja", submitted: "Yesterday", documents: "Business registration · ID" },
  { name: "City Gate Auto Supply", location: "Garki, Abuja", submitted: "2 days ago", documents: "Business registration · ID" },
];

const STORE_KEY = "fixlink-demo-marketplace-v1";

export const initialDemoState: DemoState = {
  products: SEED_PRODUCTS,
  cart: {},
  requests: [],
  quotes: [
    { id: "QT-308", requestName: "Toyota Camry side mirror (left)", seller: "Garki Auto Hub", price: 42000, availability: "In stock · Brand New", validUntil: "Valid for 48 hours", status: "Awaiting response" },
    { id: "QT-311", requestName: "Honda Accord 2015 alternator", seller: "Utako Parts Depot", price: 98000, availability: "Ready for pickup", validUntil: "Valid until 18 Dec", status: "Awaiting response" },
  ],
  orders: [
    { id: "FL-ORD-2107", itemNames: ["Front Brake Disc & Pad Set"], total: 68500, status: "Processing", placedAt: "12 Dec 2026", seller: "Garki Auto Hub", method: "Pickup" },
  ],
  approvedSellerNames: ["Garki Auto Hub", "Wuse Motor Spares", "Utako Parts Depot", "Capital Auto Parts"],
  rejectedSellerNames: [],
  sellerApplications: [],
  commissionPercent: null,
  messages: {
    "Garki Auto Hub": [{ id: "m1", sender: "Garki Auto Hub", body: "The brake set is in stock. We can have it ready for pickup this afternoon.", sentAt: "10:42 AM", mine: false }],
  },
  demoBannerDismissed: false,
};

export function loadDemoState(): DemoState {
  if (typeof window === "undefined") return initialDemoState;
  try {
    const saved = window.localStorage.getItem(STORE_KEY);
    if (!saved) return initialDemoState;
    const parsed = JSON.parse(saved) as Partial<DemoState>;
    return {
      ...initialDemoState,
      ...parsed,
      products: Array.isArray(parsed.products)
        ? parsed.products.map((product) =>
            typeof product.image !== "string" || !product.image.startsWith("/images/")
              ? { ...product, image: getCategoryPlaceholder(product.category) }
              : product,
          )
        : initialDemoState.products,
      cart: parsed.cart && typeof parsed.cart === "object" ? parsed.cart : {},
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      quotes: Array.isArray(parsed.quotes) ? parsed.quotes : initialDemoState.quotes,
      orders: Array.isArray(parsed.orders) ? parsed.orders : initialDemoState.orders,
      approvedSellerNames: Array.isArray(parsed.approvedSellerNames) ? parsed.approvedSellerNames : initialDemoState.approvedSellerNames,
      rejectedSellerNames: Array.isArray(parsed.rejectedSellerNames) ? parsed.rejectedSellerNames : [],
      sellerApplications: Array.isArray(parsed.sellerApplications) ? parsed.sellerApplications : [],
      messages: parsed.messages && typeof parsed.messages === "object" ? parsed.messages : initialDemoState.messages,
    };
  } catch {
    return initialDemoState;
  }
}

export function saveDemoState(state: DemoState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // Private browsing or exhausted storage should not break browsing.
  }
}

export function formatNaira(value: number) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);
}
