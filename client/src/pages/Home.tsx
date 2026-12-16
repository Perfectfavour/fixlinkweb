import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import {
  Activity, ArrowDownWideNarrow, ArrowLeft, ArrowRight, BadgeCheck, Bell, Bookmark,
  Boxes, Check, CheckCircle2, ChevronDown, ChevronRight, CircleDollarSign, Clock3,
  CreditCard, FileImage, Filter, Gauge, Heart, LayoutDashboard, LockKeyhole, LogOut,
  MapPin, Menu, MessageCircle, Minus, Package, Plus, Search, Send, Settings,
  ShieldCheck, ShoppingBag, ShoppingCart, SlidersHorizontal, Sparkles, Store, Truck,
  UserRound, Wrench, X, Zap,
} from "lucide-react";
import { toast } from "sonner";
import {
  CATEGORIES, DEMO_SELLERS, formatNaira, initialDemoState, loadDemoState, saveDemoState,
  type Condition, type DemoState, type Order, type Product, type Role,
} from "@/lib/demo-marketplace";
import { type MechanicProvider, type ServiceRequest } from "@/lib/mechanics";
import { marketplaceApi } from "@/lib/api";

const HERO_IMAGE = "/images/workshop-hero.jpg";
const LEGACY_PRODUCT_IMAGES: Record<string, string> = {
  "image-1.webp": "/images/workshop-hero.jpg",
  "image-2.webp": "/images/brake-disc.jpg",
  "image-3.webp": "/images/alternator.jpg",
  "image-4.webp": "/images/air-filter.jpg",
  "image-5.webp": "/images/car-battery.jpg",
};
const marketplaceImage = (source?: string) => {
  if (!source) return "/images/auto-part-placeholder.jpg";
  if (source.startsWith("/manus-storage/public/")) {
    const filename = source.split(/[/?#]/).filter(Boolean).at(-1) || "";
    return LEGACY_PRODUCT_IMAGES[filename] || "/images/auto-part-placeholder.jpg";
  }
  return source;
};

const money = (amount: number) => formatNaira(amount);
const readUploadDataUrl = (file: File, allowed: string[]) => new Promise<string>((resolve, reject) => {
  if (!allowed.includes(file.type)) { reject(new Error("Choose a supported file type.")); return; }
  if (file.size > 1024 * 1024) { reject(new Error("File must be 1 MiB or smaller.")); return; }
  const reader = new FileReader(); reader.onerror = () => reject(new Error("File could not be read.")); reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("File could not be read.")); reader.readAsDataURL(file);
});
const shortDate = () => new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric" }).format(new Date());
type LocalAccount = { id: string; email: string; name: string; persona: string; role: Role };
const personaForRole = (role: Role) => role === "buyer" ? "Car owner" : role === "seller" ? "Spare-parts seller" : role === "admin" ? "Administrator" : "Mechanic";

function Logo({ light = false }: { light?: boolean }) {
  return <button className={`brand ${light ? "brand-light" : ""}`} onClick={() => { window.location.href = "/"; }} aria-label="FixLink AutoTech home">
    <span className="brand-mark"><span /><span /></span>
    <span className="brand-type">FixLink<span>AutoTech</span></span>
  </button>;
}

function IconButton({ children, label, onClick, className = "" }: { children: React.ReactNode; label: string; onClick: () => void; className?: string }) {
  return <button className={`icon-button ${className}`} aria-label={label} onClick={onClick}>{children}</button>;
}

function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "green" | "gold" | "blue" }) {
  return <span className={`pill pill-${tone}`}>{children}</span>;
}

function Verified() {
  return <span className="verified"><BadgeCheck size={14} strokeWidth={2.5} /> Verified seller</span>;
}

function ProductCard({ product, onDetails, onAdd, isSaved, onSave }: {
  product: Product; onDetails: () => void; onAdd: () => void; isSaved: boolean; onSave: () => void;
}) {
  return <article className="product-card">
    <div className="product-photo" onClick={onDetails} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && onDetails()}>
      <img src={marketplaceImage(product.image)} alt={product.name} loading="lazy" />
      <span className="photo-condition">{product.condition}</span>
      <button className={`save-product ${isSaved ? "saved" : ""}`} aria-label={isSaved ? "Remove from saved parts" : "Save part"} onClick={(e) => { e.stopPropagation(); onSave(); }}><Heart size={17} fill={isSaved ? "currentColor" : "none"} /></button>
    </div>
    <div className="product-info">
      <span className="product-category">{product.category}</span>
      <button className="product-name" onClick={onDetails}>{product.name}</button>
      <div className="product-fit"><Wrench size={13} /> {product.vehicle}</div>
      <div className="product-seller"><span className="seller-rating"><span>★</span> {product.rating.toFixed(1)}</span><span className="seller-dot" />{product.seller}</div>
      <div className="product-card-bottom"><strong>{money(product.price)}</strong><button className="add-product" onClick={onAdd} aria-label={`Add ${product.name} to cart`}><Plus size={17} /></button></div>
    </div>
  </article>;
}

function EmptyState({ icon: Icon = Package, title, text, action, onAction }: { icon?: typeof Package; title: string; text: string; action?: string; onAction?: () => void }) {
  return <div className="empty-state"><span className="empty-icon"><Icon size={22} /></span><strong>{title}</strong><p>{text}</p>{action && <button className="btn btn-outline btn-small" onClick={onAction}>{action}</button>}</div>;
}

function Modal({ title, eyebrow, onClose, children, className = "" }: { title: string; eyebrow?: string; onClose: () => void; children: React.ReactNode; className?: string }) {
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);
  return <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <section className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal-top"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2></div><IconButton label="Close dialog" onClick={onClose}><X size={19} /></IconButton></div>
      {children}
    </section>
  </div>;
}

type MarketplaceReview = { id: string; authorName: string; rating: number; text: string; createdAt: string };
function ReviewPanel({ targetType, targetId, eligibilityId }: { targetType: "mechanic" | "product"; targetId: string; eligibilityId?: string }) {
  const [reviews, setReviews] = useState<MarketplaceReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    marketplaceApi.get<{ reviews: MarketplaceReview[] }>(`/api/marketplace/reviews?targetId=${encodeURIComponent(targetId)}`)
      .then(({ reviews: rows }) => { if (live) setReviews(Array.isArray(rows) ? rows : []); })
      .catch((reason) => { if (live) setError(reason instanceof Error ? reason.message : "Reviews could not be loaded."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [targetId]);
  const submit = async (form: HTMLFormElement) => {
    if (!eligibilityId) return;
    const data = new FormData(form);
    setSubmitting(true); setError("");
    try {
      const { review } = await marketplaceApi.post<{ review: MarketplaceReview }>("/api/marketplace/reviews", { targetType, targetId, eligibilityId, rating: Number(data.get("rating")), text: String(data.get("text") || "").trim() });
      setReviews((current) => [review, ...current]); form.reset();
      toast.success("Review submitted", { description: "The server confirmed your review." });
    } catch (reason) { const message = reason instanceof Error ? reason.message : "Review could not be submitted."; setError(message); toast.error(message); }
    finally { setSubmitting(false); }
  };
  return <section className="panel-card" aria-label="Reviews"><div className="panel-heading"><div><h3>Reviews</h3><p>{loading ? "Loading reviews…" : `${reviews.length} published review${reviews.length === 1 ? "" : "s"}`}</p></div></div>
    {error && <p role="alert">{error}</p>}{reviews.map((review) => <article key={review.id}><strong>{review.authorName} · {"★".repeat(review.rating)}</strong><p>{review.text}</p></article>)}
    {eligibilityId && <form className="stacked-form" onSubmit={(event) => { event.preventDefault(); void submit(event.currentTarget); }}><label>Rating<select name="rating" defaultValue="5"><option value="5">5 — Excellent</option><option value="4">4 — Good</option><option value="3">3 — Okay</option><option value="2">2 — Poor</option><option value="1">1 — Very poor</option></select></label><label>Your review<textarea name="text" required minLength={3} maxLength={2000} rows={3} placeholder="Share your experience" /></label><button className="btn btn-primary" disabled={submitting}>{submitting ? "Submitting…" : "Submit review"}</button></form>}
  </section>;
}

export default function Home() {
  const [location, setLocation] = useLocation();
  const [demo, setDemo] = useState<DemoState>(loadDemoState);
  const [activeAccount, setActiveAccount] = useState<LocalAccount | null>(null);
  const [role, setRole] = useState<Role>("buyer");
  const [authLoading, setAuthLoading] = useState(true);
  const [checkingOut, setCheckingOut] = useState(false);
  const [activeTab, setActiveTab] = useState("Overview");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [registerPersona, setRegisterPersona] = useState("Car owner");
  const [authTarget, setAuthTarget] = useState<"account" | "checkout" | "service" | "messages">("account");
  const [selectedMechanic, setSelectedMechanic] = useState<MechanicProvider | null>(null);
  const [showServiceForm, setShowServiceForm] = useState(false);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);
  const [mechanicRecommendations, setMechanicRecommendations] = useState<MechanicProvider[]>([]);
  const [myListings, setMyListings] = useState<Product[]>([]);
  const [directoryMechanics, setDirectoryMechanics] = useState<MechanicProvider[]>([]);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [showSellerApplication, setShowSellerApplication] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const [checkoutComplete, setCheckoutComplete] = useState(false);
  const [contactSeller, setContactSeller] = useState("Garki Auto Hub");
  const [messageDraft, setMessageDraft] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All parts");
  const [conditionFilter, setConditionFilter] = useState("Any condition");
  const [locationFilter, setLocationFilter] = useState("All Abuja");
  const [maxPrice, setMaxPrice] = useState(0);
  const [sortOrder, setSortOrder] = useState("Recommended");
  const [method, setMethod] = useState<"Pickup" | "Seller delivery">("Pickup");
  const [notificationOpen, setNotificationOpen] = useState(false);

  useEffect(() => { saveDemoState(demo); }, [demo]);
  useEffect(() => { if (location === "/parts") setActiveTab("Overview"); }, [location]);
  useEffect(() => {
    if (!selectedProduct) { setRelatedProducts([]); return; }
    let live = true;
    setRelatedLoading(true);
    const query = new URLSearchParams({ category: selectedProduct.category, vehicle: selectedProduct.vehicle });
    marketplaceApi.get<{ products: Product[] }>(`/api/marketplace/recommendations/products?${query.toString()}`)
      .then(({ products }) => { if (live) setRelatedProducts(Array.isArray(products) ? products.filter((product) => product.id !== selectedProduct.id) : []); })
      .catch((error) => { if (live) { setRelatedProducts([]); toast.error(error instanceof Error ? error.message : "Related products could not be loaded."); } })
      .finally(() => { if (live) setRelatedLoading(false); });
    return () => { live = false; };
  }, [selectedProduct]);
  useEffect(() => { let live = true; marketplaceApi.get<{ mechanics: MechanicProvider[] }>("/api/marketplace/mechanics").then(({ mechanics }) => { if (live) setDirectoryMechanics(mechanics || []); }).catch(() => { if (live) toast.error("Mechanic directory could not be loaded."); }); return () => { live = false; }; }, []);
  useEffect(() => {
    let live = true;
    marketplaceApi.get<{ account: { _id: string; name: string; email: string; role: Role } | null }>("/api/marketplace/auth/me")
      .then(({ account }) => { if (live && account) { const next = { id: account._id, name: account.name, email: account.email, role: account.role, persona: personaForRole(account.role) }; setActiveAccount(next); setRole(next.role); } })
      .catch(() => undefined)
      .finally(() => { if (live) setAuthLoading(false); });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let live = true;
    marketplaceApi.get<{ products: Product[] }>("/api/marketplace/products")
      .then(({ products }) => { if (live && Array.isArray(products)) setDemo((current) => ({ ...current, products })); })
      .catch(() => { if (live) { setDemo((current) => ({ ...current, products: [] })); toast.error("Marketplace listings could not be loaded."); } });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    let live = true;
    if (!activeAccount) {
      setDemo((current) => ({ ...current, orders: [] }));
      setServiceRequests([]);
      return () => { live = false; };
    }
    marketplaceApi.get<{ orders: Array<{ id: string; _id?:string; itemNames: string[]; total: number; status: string; placedAt: string; method: "Pickup" | "Seller delivery"; items?: Array<{ itemId:string; seller: string; productId: string; name:string; quantity:number; unitPrice:number; status:string; grossNaira?:number; commissionNaira?:number; sellerNetNaira?:number }>; reference?: string; paymentReference?: string }> }>("/api/marketplace/orders")
      .then(({ orders }) => { if (live) setDemo((current) => ({ ...current, orders: orders.map((order) => ({ id: order.id, _id: order._id, itemNames: order.itemNames, total: order.total, status: order.status as Order["status"], placedAt: new Date(order.placedAt).toLocaleDateString("en-NG"), seller: [...new Set((order.items || []).map((item) => item.seller))].join(", "), method: order.method, productIds: (order.items || []).map((item) => item.productId), items: order.items || [], reference: order.reference, paymentReference: order.paymentReference })) })); })
      .catch(() => { if (live) toast.error("Order history could not be loaded."); });
    marketplaceApi.get<{ requests: ServiceRequest[] }>("/api/marketplace/bookings")
      .then(({ requests }) => { if (live) setServiceRequests(requests); })
      .catch(() => { if (live) toast.error("Service bookings could not be loaded."); });
    marketplaceApi.get<{ requests: DemoState["requests"] }>("/api/marketplace/part-requests")
      .then(({ requests }) => { if (live) setDemo((current) => ({ ...current, requests: requests || [] })); })
      .catch(() => { if (live) toast.error("Part requests could not be loaded."); });
    marketplaceApi.get<{ quotes: DemoState["quotes"] }>("/api/marketplace/quotes")
      .then(({ quotes }) => { if (live) setDemo((current) => ({ ...current, quotes: (quotes || []).map((q: any) => ({ ...q, id: q.id || q._id, seller: q.sellerName || q.seller })) })); })
      .catch(() => { if (live) toast.error("Quotes could not be loaded."); });
    if (activeAccount.role === "seller" || activeAccount.role === "admin") {
      marketplaceApi.get<{ products: Product[] }>("/api/marketplace/products/mine")
        .then(({ products }) => { if (live) setMyListings(products || []); })
        .catch(() => { if (live) toast.error("Your inventory could not be loaded."); });
    } else setMyListings([]);
    return () => { live = false; };
  }, [activeAccount?.id, checkoutComplete]);
  useEffect(() => {
    const reference = new URLSearchParams(window.location.search).get("reference");
    if (!reference || !activeAccount) return;
    let live = true;
    marketplaceApi.get<{ paid: boolean; orderId: string }>(`/api/marketplace/payments/verify/${encodeURIComponent(reference)}`)
      .then(({ paid }) => {
        if (!live || !paid) return;
        const categories = [...new Set(cartItems.map(({ product }) => product.category))];
        void marketplaceApi.get<{ mechanics: MechanicProvider[] }>(`/api/marketplace/recommendations/mechanics?categories=${encodeURIComponent(categories.join(","))}`).then(({ mechanics }) => setMechanicRecommendations(mechanics || [])).catch(() => { setMechanicRecommendations([]); toast.error("Mechanic recommendations could not be loaded."); });
        updateDemo((state) => ({ ...state, cart: {} }));
        setCheckoutComplete(true); setShowCheckout(true); window.history.replaceState({}, "", window.location.pathname);
        toast.success("Payment confirmed", { description: "Your order has been paid." });
      })
      .catch((error) => { if (live) toast.error(error instanceof Error ? error.message : "Payment could not be verified."); });
    return () => { live = false; };
  }, [activeAccount]);
  const updateDemo = (updater: (state: DemoState) => DemoState) => setDemo((current) => updater(current));
  const openAuth = (target: "account" | "checkout" | "service" | "messages" = "account") => { setAuthMode("login"); setAuthTarget(target); setShowAuth(true); };
  const path = location.split("?")[0];
  const signedIn = Boolean(activeAccount);
  const isDashboard = ["/dashboard", "/seller", "/admin", "/requests", "/messages"].includes(path);
  const isCatalog = path === "/parts";
  const isMechanics = path === "/mechanics";
  useEffect(() => { if (isDashboard && !authLoading && !signedIn) openAuth(path === "/messages" ? "messages" : "account"); }, [isDashboard, signedIn, authLoading]);
  const cartItems = Object.entries(demo.cart).map(([id, quantity]) => ({ product: demo.products.find((p) => p.id === id), quantity })).filter((item): item is { product: Product; quantity: number } => Boolean(item.product));
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const unreadCount = Object.values(demo.messages).reduce((total, messages) => total + messages.filter((message) => !message.mine).length, 0);
  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    let list = demo.products.filter((p) => {
      const matchesSearch = !q || [p.name, p.category, p.partNumber, p.vehicle, p.seller].some((field) => field.toLowerCase().includes(q));
      const matchesCategory = categoryFilter === "All parts" || p.category === categoryFilter;
      const matchesCondition = conditionFilter === "Any condition" || p.condition === conditionFilter;
      const matchesLocation = locationFilter === "All Abuja" || p.location.toLowerCase().includes(locationFilter.toLowerCase());
      const matchesPrice = maxPrice === 0 || p.price <= maxPrice;
      return matchesSearch && matchesCategory && matchesCondition && matchesLocation && matchesPrice && p.stock > 0;
    });
    if (sortOrder === "Price: low to high") list = [...list].sort((a, b) => a.price - b.price);
    if (sortOrder === "Price: high to low") list = [...list].sort((a, b) => b.price - a.price);
    if (sortOrder === "Recently added") list = [...list].reverse();
    return list;
  }, [demo.products, searchTerm, categoryFilter, conditionFilter, locationFilter, maxPrice, sortOrder]);

  const addToCart = (product: Product) => {
    updateDemo((state) => ({ ...state, cart: { ...state.cart, [product.id]: (state.cart[product.id] || 0) + 1 } }));
    toast.success("Added to your cart", { description: product.name });
  };
  const setQuantity = (id: string, quantity: number) => updateDemo((state) => {
    const cart = { ...state.cart };
    if (quantity < 1) delete cart[id]; else cart[id] = quantity;
    return { ...state, cart };
  });
  const activeMechanic = directoryMechanics.find((mechanic) => mechanic.accountEmail?.toLowerCase() === (activeAccount?.email || "").toLowerCase()) || null;
  const openDashboard = (nextRole: Role) => {
    if (!signedIn) { openAuth("account"); return; }
    setRole(activeAccount?.role || nextRole); setActiveTab("Overview"); setLocation("/dashboard"); setShowAuth(false); setMobileMenu(false);
  };
  const signOut = () => { setActiveAccount(null); setRole("buyer"); setActiveTab("Overview"); setLocation("/"); setShowAuth(false); void marketplaceApi.post("/api/marketplace/auth/logout", {}).catch(() => undefined); toast.success("You have been signed out"); };
  const sellerEvidence = async (data: FormData) => {
    const file = data.get("evidenceFile"); const evidence: Array<{label:string;dataUrl?:string;url?:string}> = [];
    if (file instanceof File && file.size) evidence.push({ label: String(data.get("evidenceLabel") || file.name).trim(), dataUrl: await readUploadDataUrl(file, ["application/pdf","image/jpeg","image/png","image/webp"]) });
    const url = String(data.get("evidenceUrl") || "").trim(); if (url) evidence.push({label:String(data.get("evidenceLabel") || "Business evidence").trim(),url}); return evidence;
  };
  const authenticate = async (form: HTMLFormElement) => {
    const data = new FormData(form); const email = String(data.get("email") || "").trim().toLowerCase(); const password = String(data.get("password") || "");
    try {
      const registering = authMode === "register";
      const persona = String(data.get("persona") || "Car owner");
      const accountType = persona === "Spare-parts seller" ? "seller" : persona === "Mechanic" ? "mechanic" : "buyer";
      const result = await marketplaceApi.post<{ account: { _id: string; name: string; email: string; role: Role }; requiresReview?: boolean }>(`/api/marketplace/auth/${registering ? "register" : "login"}`, registering ? { name: String(data.get("name") || "").trim(), email, password, role: accountType, ...(accountType === "seller" ? { businessName: String(data.get("businessName") || "").trim(), registrationNumber: String(data.get("registrationNumber") || "").trim(), evidence: await sellerEvidence(data) } : {}) } : { email, password });
      if (result.requiresReview) { setShowAuth(false); toast.success("Application submitted", { description: "Your seller account is awaiting review." }); return; }
      const account: LocalAccount = { id: result.account._id, name: result.account.name, email: result.account.email, role: result.account.role, persona: personaForRole(result.account.role) };
      setActiveAccount(account); setRole(account.role); setActiveTab(authTarget === "messages" ? "Messages" : "Overview"); setShowAuth(false); window.dispatchEvent(new Event("fixlink-authenticated"));
      if (authTarget === "checkout") { setLocation("/cart"); setShowCheckout(true); } else if (authTarget === "service") { setLocation("/mechanics"); setShowServiceForm(true); } else if (authTarget === "messages") { setActiveTab("Messages"); } else { setLocation("/dashboard"); }
      toast.success(registering ? "Account created" : `Welcome back, ${account.name}`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not sign in. Please try again."); }
  };
  const requestService = (mechanic: MechanicProvider) => {
    if (checkoutComplete) { setShowCheckout(false); setCheckoutComplete(false); }
    setSelectedMechanic(mechanic);
    if (!signedIn) { openAuth("service"); return; }
    setShowServiceForm(true);
  };
  const submitServiceRequest = async (form: HTMLFormElement) => {
    if (!selectedMechanic || !activeAccount) return;
    const data = new FormData(form);
    try {
      const result = await marketplaceApi.post<{ request: ServiceRequest }>("/api/marketplace/bookings", {
        mechanicId: selectedMechanic.id,
        serviceName: String(data.get("serviceName") || selectedMechanic.services[0]?.name || "Repair service"),
        vehicle: String(data.get("vehicle") || "").trim(),
        location: String(data.get("serviceLocation") || "Abuja"),
        preferredDate: String(data.get("preferredDate") || ""),
        notes: String(data.get("serviceNotes") || "").trim(),
      });
      setServiceRequests((current) => [result.request, ...current]);
      setShowServiceForm(false);
      toast.success("Service request sent", { description: `${selectedMechanic.name} can now review your request.` });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Service request could not be sent."); }
  };
  const updateServiceRequest = async (id: string, status: ServiceRequest["status"]) => {
    try {
      await marketplaceApi.patch(`/api/marketplace/bookings/${encodeURIComponent(id)}/status`, { status });
      setServiceRequests((current) => current.map((request) => request.id === id ? { ...request, status } : request));
      toast.success("Booking status updated");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Booking status could not be updated."); }
  };

  const submitSearch = (value = searchInput) => {
    setSearchTerm(value); setSearchInput(value); setLocation("/parts"); setMobileMenu(false);
  };
  const openMessages = (seller = "Garki Auto Hub", context?: { type: string; id: string }) => {
    setContactSeller(seller); setActiveTab("Messages");
    setLocation(context ? `/messages?contextType=${encodeURIComponent(context.type)}&contextId=${encodeURIComponent(context.id)}` : "/messages");
  };
  const sendMessage = () => {
    const body = messageDraft.trim();
    if (!body) return;
    updateDemo((state) => ({ ...state, messages: {
      ...state.messages,
      [contactSeller]: [...(state.messages[contactSeller] || []), { id: `m-${Date.now()}`, sender: "You", body, sentAt: new Date().toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit" }), mine: true }],
    } }));
    setMessageDraft(""); toast.success("Message sent");
  };
  const startCheckout = async () => {
    if (!signedIn) { openAuth("checkout"); return; }
    if (!cartItems.length || checkingOut) return;
    setCheckingOut(true);
    try {
      const created = await marketplaceApi.post<{ order: { _id: string; reference: string; totalNaira: number } }>("/api/marketplace/orders", {
        items: cartItems.map(({ product, quantity }) => ({ productId: product.id, quantity })), method,
      });
      const checkout = await marketplaceApi.post<{ authorizationUrl: string }>("/api/marketplace/payments/initialize", { orderId: created.order._id });
      window.location.assign(checkout.authorizationUrl);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Checkout could not be started. Please try again.");
    } finally { setCheckingOut(false); }
  };
  const saveRequest = async (form: HTMLFormElement) => {
    const data = new FormData(form); const refFile = data.get("referenceImage"); let referenceImageDataUrl: string | undefined;
    try { if (refFile instanceof File && refFile.size) referenceImageDataUrl = await readUploadDataUrl(refFile,["image/jpeg","image/png","image/webp"]); } catch(error) { toast.error(error instanceof Error ? error.message : "Reference image is invalid."); return; }
    try {
      const { request } = await marketplaceApi.post<{ request: DemoState["requests"][number] }>("/api/marketplace/part-requests", {
        name: String(data.get("partName") || "").trim(),
        description: String(data.get("description") || ""),
        make: String(data.get("make") || "").trim(),
        model: String(data.get("model") || "").trim(),
        year: String(data.get("year") || "").trim(),
        partNumber: String(data.get("partNumber") || "").trim(),
        condition: String(data.get("condition") || "Any condition"),
        location: String(data.get("requestLocation") || "Abuja"),
        ...(referenceImageDataUrl ? { referenceImageDataUrl } : {}),
      });
      updateDemo((state) => ({ ...state, requests: [request, ...state.requests] }));
      setShowRequestForm(false); setActiveTab("Requests"); toast.success("Part request submitted", { description: "Relevant Abuja sellers can now review it." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Part request could not be submitted."); }
  };
  const addProduct = async (form: HTMLFormElement) => {
    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const price = Number(data.get("price"));
    if (!name || price < 1) return;
    try {
      const { product } = await marketplaceApi.post<{ product: Product }>("/api/marketplace/products", {
        name, category: String(data.get("category")), price,
        condition: String(data.get("condition")),
        vehicle: String(data.get("vehicle") || "Vehicle fitment to confirm"),
        partNumber: String(data.get("partNumber") || "Not provided"),
        stock: Math.max(0, Number(data.get("stock") || 1)),
        location: "Abuja, Nigeria", delivery: false,
      });
      updateDemo((state) => ({ ...state, products: [product, ...state.products] }));
      setMyListings((current) => [product, ...current.filter((item) => item.id !== product.id)]);
      setShowAddProduct(false); toast.success("Listing added", { description: "It is now available in the parts catalogue." });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Listing could not be saved."); }
  };
  const submitQuote = async (form: HTMLFormElement, requestId: string, requestName: string) => {
    const data = new FormData(form); const price = Number(data.get("quotePrice"));
    if (!price || price < 1) return;
    try { const { quote } = await marketplaceApi.post<{ quote: DemoState["quotes"][number] }>(`/api/marketplace/part-requests/${encodeURIComponent(requestId)}/quotes`, { price, availability: String(data.get("availability") || "Available · Pickup in Abuja"), validUntil: String(data.get("validity") || "Valid for 48 hours") }); updateDemo((state) => ({ ...state, quotes: [quote, ...state.quotes] })); toast.success("Quotation sent to buyer"); } catch (error) { toast.error(error instanceof Error ? error.message : "Quotation could not be sent."); }
  };

  const renderNav = () => <>
    <a className={isCatalog ? "nav-link nav-active" : "nav-link"} href="/parts" onClick={(e) => { e.preventDefault(); setLocation("/parts"); }}>Find parts</a>
    <a className={isMechanics ? "nav-link nav-active" : "nav-link"} href="/mechanics" onClick={(e) => { e.preventDefault(); setLocation("/mechanics"); }}>Find mechanics</a>
    <a className="nav-link" href="#how-it-works" onClick={(e) => { e.preventDefault(); setLocation("/"); document.getElementById("how-it-works")?.scrollIntoView({ behavior: "smooth" }); }}>How it works</a>
    <button className="nav-link" onClick={() => signedIn ? openDashboard(activeAccount?.role || "buyer") : openAuth("account")}>My account</button>
    <button className="nav-link" onClick={() => setShowSellerApplication(true)}>Become a seller</button>
  </>;

  return <div className="site-shell">
    <div className="top-ribbon"><div className="container ribbon-inner"><span><MapPin size={13} /> Abuja, Nigeria</span><span className="ribbon-dot" /><span>Better parts. Fewer market runs.</span><button onClick={() => signedIn ? openDashboard(activeAccount?.role || "buyer") : openAuth("account")}>{signedIn ? "My account" : "Sign in"} <ArrowRight size={13} /></button></div></div>
    <header className="site-header">
      <div className="container header-inner">
        <Logo />
        <nav className={`main-nav ${mobileMenu ? "main-nav-open" : ""}`}>{renderNav()}</nav>
        <div className="header-actions">
          <button className="cart-button" onClick={() => setLocation("/cart")} aria-label={`Open cart with ${cartCount} items`}><ShoppingCart size={19} /><span className="cart-count">{cartCount}</span></button>
          <button className="btn btn-dark btn-nav" onClick={() => signedIn ? openDashboard(activeAccount?.role || "buyer") : openAuth("account")}>{authLoading ? "Checking…" : signedIn ? <><UserRound size={16} /> My account</> : "Sign in"}</button>
        </div>
        <button className="mobile-menu-button" onClick={() => setMobileMenu(!mobileMenu)} aria-label={mobileMenu ? "Close navigation" : "Open navigation"}>{mobileMenu ? <X /> : <Menu />}</button>
      </div>
    </header>

    {isDashboard && !signedIn ? <main className="cart-page container"><div className="cart-empty"><EmptyState icon={LockKeyhole} title="Sign in to continue" text="Sign in to access your FixLink account." action="Sign in" onAction={() => openAuth("account")} /></div></main> : isDashboard ? <DashboardShell role={role} setRole={openDashboard} activeTab={activeTab} setActiveTab={setActiveTab} demo={demo} updateDemo={updateDemo} onRequest={() => setShowRequestForm(true)} onAddProduct={() => setShowAddProduct(true)} onMessages={openMessages} onCheckout={() => setLocation("/cart")} onQuote={submitQuote} onLogout={signOut} accountName={activeAccount?.name || "FixLink account"} accountPersona={activeAccount?.persona || (role === "seller" ? "Spare-parts seller" : role === "admin" ? "Administrator" : role === "mechanic" ? "Mechanic" : "Car owner")} serviceRequests={serviceRequests} onNotifications={() => setNotificationOpen((v) => !v)} customerEmail={(activeAccount?.email || "").toLowerCase()} activeMechanic={activeMechanic} onUpdateServiceRequest={updateServiceRequest} myListings={myListings} setMyListings={setMyListings} />
      : isMechanics ? <MechanicsDirectory onBook={requestService} />
      : path === "/cart" ? <CartPage items={cartItems} subtotal={subtotal} setQuantity={setQuantity} method={method} setMethod={setMethod} onBack={() => setLocation("/parts")} onCheckout={() => { setCheckoutComplete(false); if (!signedIn) { openAuth("checkout"); } else setShowCheckout(true); }} onBrowse={() => setLocation("/parts")} signedIn={signedIn} />
      : <>
        {path === "/" && <>
          <main>
            <section className="hero-section"><div className="container hero-grid">
              <div className="hero-copy"><div className="hero-kicker"><span className="kicker-line" /> ABUJA'S LOCAL PARTS MARKETPLACE</div>
                <h1>Find the Right Auto Parts <span>Without the Stress.</span></h1>
                <p>Skip the market run. Search genuine parts from trusted Abuja sellers and get back to the work that matters.</p>
                <form className="hero-search" onSubmit={(e) => { e.preventDefault(); submitSearch(); }}><Search size={19} /><input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Part name, part number or vehicle" aria-label="Search automotive parts" /><button type="submit">Find parts <ArrowRight size={16} /></button></form>
                <div className="hero-search-hint"><span>Popular:</span>{["Toyota brake pads", "Corolla alternator", "Air filter"].map((term) => <button key={term} onClick={() => { setSearchInput(term); submitSearch(term); }}>{term}</button>)}</div>
              </div>
              <div className="hero-visual"><img src={HERO_IMAGE} alt="Automotive spare parts arranged in a tidy Abuja workshop" /><div className="hero-image-shade" />
                <div className="hero-photo-caption"><span className="caption-dot" /><span>PARTS THAT KEEP YOU MOVING</span></div>
                <div className="hero-floating-card"><span className="floating-icon"><ShieldCheck size={20} /></span><div><strong>Abuja-local sellers</strong><small>Shop with more confidence</small></div><ChevronRight size={17} /></div>
                <div className="hero-photo-number">01 <span>/</span> ABUJA</div>
              </div>
              <div className="hero-support">
                <button className="hero-mechanics-link" onClick={() => setLocation("/mechanics")}><Wrench size={16} /> Need a repair too? Find an Abuja mechanic <ArrowRight size={15} /></button>
                <div className="hero-trust"><div className="avatar-stack"><span>GA</span><span>WU</span><span>UT</span><span>+</span></div><div><strong>Local sellers, real options</strong><small>Parts you can find around Abuja</small></div></div>
              </div>
            </div></section>
            <div className="trust-strip"><div className="container trust-strip-inner"><span><ShieldCheck size={16} /> Seller review process</span><i /><span><MapPin size={16} /> Abuja-first listings</span><i /><span><MessageCircle size={16} /> Talk directly to sellers</span><i /><span><LockKeyhole size={16} /> Secure checkout</span></div></div>
            <section className="section category-section"><div className="container"><div className="section-heading"><div><span className="eyebrow">THE RIGHT PART, FASTER</span><h2>What are you fixing today?</h2></div><button className="text-link" onClick={() => { setCategoryFilter("All parts"); setLocation("/parts"); }}>Browse all parts <ArrowRight size={16} /></button></div>
              <div className="category-grid">{CATEGORIES.map((category, index) => <button className="category-card" key={category} onClick={() => { setCategoryFilter(category); setSearchTerm(""); setLocation("/parts"); }}><span className={`category-symbol category-symbol-${index}`}><CategoryIcon index={index} /></span><span><strong>{category}</strong><small>{["Engine care", "Pads & discs", "Power & starting", "Ride & handling", "Radiators", "Lights & panels"][index]}</small></span><ChevronRight className="category-arrow" size={17} /></button>)}</div>
            </div></section>
            <section className="section featured-section"><div className="container"><div className="section-heading"><div><span className="eyebrow">HAND-PICKED FOR YOUR NEXT REPAIR</span><h2>Popular around Abuja</h2><p>Compare parts from local sellers before you make the trip.</p></div><button className="btn btn-outline" onClick={() => { setCategoryFilter("All parts"); setLocation("/parts"); }}>Explore marketplace <ArrowRight size={16} /></button></div>
              <div className="products-grid">{demo.products.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} onDetails={() => setSelectedProduct(product)} onAdd={() => addToCart(product)} isSaved={false} onSave={() => toast.success("Saved for later")} />)}</div>
            </div></section>
            <section className="section process-section" id="how-it-works"><div className="container"><div className="process-intro"><span className="eyebrow">A BETTER WAY TO SOURCE PARTS</span><h2>From breakdown to back on the road.</h2><p>FixLink brings local discovery, trusted sellers and clear choices into one place.</p></div><div className="process-grid">
              {[{ number: "01", icon: Search, title: "Search with confidence", text: "Find parts by name, vehicle or part number. Compare Abuja sellers side by side." }, { number: "02", icon: MessageCircle, title: "Talk to the people who stock it", text: "Check availability, ask a question or request a part that is not listed." }, { number: "03", icon: Package, title: "Choose pickup or delivery", text: "Agree the details with your seller and keep your order in view." }].map(({ number, icon: Icon, title, text }) => <div className="process-card" key={number}><span className="process-number">{number}</span><span className="process-icon"><Icon size={22} /></span><h3>{title}</h3><p>{text}</p><span className="process-rule" /></div>)}
            </div></div></section>
            <section className="seller-cta-section"><div className="container seller-cta"><div className="seller-cta-copy"><span className="eyebrow eyebrow-light">FOR ABUJA PARTS SELLERS</span><h2>Put your stock in front of the right people.</h2><p>Meet mechanics and drivers looking for the parts you already have.</p><button className="btn btn-lime" onClick={() => setShowSellerApplication(true)}>Apply to sell on FixLink <ArrowRight size={16} /></button></div><div className="seller-cta-art"><div className="cta-ring cta-ring-1" /><div className="cta-ring cta-ring-2" /><div className="cta-art-icon"><Store size={58} strokeWidth={1.2} /></div><span className="cta-art-label">ABUJA <span>·</span> LOCAL <span>·</span> TRUSTED</span><div className="cta-product-tag"><Package size={16} /> Your parts, found.</div></div></div></section>
          </main>
          <footer className="site-footer"><div className="container footer-main"><div className="footer-about"><Logo light /><p>Making it easier to find the right spare part, from a seller around the corner.</p><div className="footer-location"><MapPin size={15} /> Abuja, Nigeria</div></div><div className="footer-col"><strong>Explore</strong><button onClick={() => setLocation("/parts")}>Find parts</button><button onClick={() => setShowRequestForm(true)}>Request a part</button><button onClick={() => { setAuthMode("login"); setAuthTarget("account"); setShowAuth(true); }}>How it works</button></div><div className="footer-col"><strong>Your workspace</strong><button onClick={() => openDashboard("buyer")}>Car owner account</button><button onClick={() => openDashboard("mechanic")}>Mechanic account</button><button onClick={() => openDashboard("seller")}>Seller account</button><button onClick={() => openDashboard("admin")}>Administrator account</button></div><div className="footer-contact"><strong>Need a hand?</strong><p>We're building a better way to source auto parts in Abuja.</p><span><MessageCircle size={15} /> Seller-first support</span></div></div><div className="container footer-bottom"><span>© 2026 FixLink AutoTech · Abuja, Nigeria</span><span>Parts and services for Abuja drivers</span><button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Back to top ↑</button></div></footer>
        </>}
        {isCatalog && <CatalogPage products={filteredProducts} total={demo.products.length} searchInput={searchInput} setSearchInput={setSearchInput} onSearch={submitSearch} category={categoryFilter} setCategory={setCategoryFilter} condition={conditionFilter} setCondition={setConditionFilter} place={locationFilter} setPlace={setLocationFilter} maxPrice={maxPrice} setMaxPrice={setMaxPrice} sort={sortOrder} setSort={setSortOrder} onDetails={setSelectedProduct} onAdd={addToCart} />}
      </>}





    {selectedProduct && <Modal title={selectedProduct.name} eyebrow={selectedProduct.category} onClose={() => setSelectedProduct(null)} className="product-modal"><div className="product-modal-grid"><div className="product-modal-photo"><img src={marketplaceImage(selectedProduct.image)} alt={selectedProduct.name} /></div><div className="product-modal-detail"><div className="modal-seller-row"><Verified /><span><span className="seller-rating"><span>★</span> {selectedProduct.rating.toFixed(1)}</span> · {selectedProduct.seller}</span></div><div className="detail-price">{money(selectedProduct.price)}</div><div className="detail-condition"><Pill tone={selectedProduct.condition === "Brand New" ? "green" : "gold"}>{selectedProduct.condition}</Pill><Pill tone="neutral">{selectedProduct.stock} in stock</Pill></div><div className="detail-grid"><div><span>Fits</span><strong>{selectedProduct.vehicle}</strong></div><div><span>Part number</span><strong>{selectedProduct.partNumber}</strong></div><div><span>Location</span><strong>{selectedProduct.location}</strong></div><div><span>Fulfilment</span><strong>{selectedProduct.delivery ? "Seller delivery or pickup" : "Customer pickup"}</strong></div></div><p className="detail-description">Check compatibility and availability with the seller before you set off. Fitment should be confirmed with the seller.</p><div className="detail-actions"><button className="btn btn-primary" onClick={() => { addToCart(selectedProduct); setSelectedProduct(null); }}>Add to cart <ShoppingCart size={16} /></button><button className="btn btn-outline" onClick={() => { openMessages(selectedProduct.seller, { type: "product", id: selectedProduct.id }); setSelectedProduct(null); }}>Contact seller <MessageCircle size={16} /></button></div><div className="demo-inline"><LockKeyhole size={13} /> Confirm fitment with the seller before purchase</div><ReportForm targetId={selectedProduct.id} /></div></div><ReviewPanel targetType="product" targetId={selectedProduct.id} /><section className="panel-card"><div className="panel-heading"><div><h3>Related products</h3><p>Suggested for this category and vehicle.</p></div></div>{relatedLoading ? <p role="status">Loading suggestions…</p> : relatedProducts.length ? <div className="products-grid">{relatedProducts.map((product) => <ProductCard key={product.id} product={product} onDetails={() => setSelectedProduct(product)} onAdd={() => addToCart(product)} isSaved={false} onSave={() => toast.info("Save this item from the catalogue.")} />)}</div> : <p>No related products are available right now.</p>}</section></Modal>}

    {showAuth && <Modal title={authMode === "login" ? "Welcome back" : "Create your account"} eyebrow="FIXLINK ACCOUNT" onClose={() => setShowAuth(false)}><p className="modal-lead">{authTarget === "checkout" ? "Sign in or create an account to continue to checkout. Your cart will be kept." : authTarget === "service" ? "Sign in or create an account to send a service request." : "Sign in to your FixLink account, or create a new account."}</p><div className="auth-tabs"><button type="button" className={authMode === "login" ? "auth-tab active" : "auth-tab"} onClick={() => setAuthMode("login")}>Sign in</button><button type="button" className={authMode === "register" ? "auth-tab active" : "auth-tab"} onClick={() => setAuthMode("register")}>Create account</button></div><form className="stacked-form" onSubmit={(e) => { e.preventDefault(); authenticate(e.currentTarget); }}>{authMode === "register" && <><label>Full name<input required name="name" placeholder="Your name" /></label><label>Account type<select name="persona" value={registerPersona} onChange={(e) => setRegisterPersona(e.target.value)}><option>Car owner</option><option>Mechanic</option><option>Spare-parts seller</option></select></label>{registerPersona === "Spare-parts seller" && <><label>Business name<input required name="businessName" placeholder="Registered business or store name" /></label><label>Registration number<input name="registrationNumber" /></label><label>Evidence label<input name="evidenceLabel" placeholder="e.g. Business registration" /></label><label>Evidence file (PDF, JPEG, PNG or WebP; max 1 MiB)<input name="evidenceFile" type="file" accept="application/pdf,image/jpeg,image/png,image/webp" /></label><label>Or evidence HTTPS URL<input name="evidenceUrl" type="url" placeholder="https://…" /></label><small>Evidence is sent with registration because seller applications await review.</small></>}</>}<label>Email address<input required type="email" name="email" placeholder="you@example.com" /></label><label>Password<input required type="password" name="password" placeholder="Enter your password" /></label><button className="btn btn-primary btn-full" type="submit">{authMode === "login" ? "Sign in" : "Create account"} <ArrowRight size={16} /></button></form></Modal>}

    {showSellerApplication && <Modal title="Apply to sell on FixLink" eyebrow="SELLER ONBOARDING" onClose={() => setShowSellerApplication(false)}><p className="modal-lead">Provide your business details. Evidence is submitted as HTTPS URLs and metadata only; this form does not upload files.</p><form className="stacked-form" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); const evidenceUrl = String(data.get("evidenceUrl") || "").trim(); void marketplaceApi.post("/api/marketplace/seller-applications", { businessName: String(data.get("businessName") || "").trim(), registrationNumber: String(data.get("registrationNumber") || "").trim(), evidence: evidenceUrl ? [{ label: String(data.get("evidenceLabel") || "Business evidence"), url: evidenceUrl }] : [] }).then(() => { setShowSellerApplication(false); toast.success("Seller application submitted", { description: "The server confirmed receipt for review." }); }).catch((error) => toast.error(error instanceof Error ? error.message : "Seller application could not be submitted.")); }}><label>Business name <span>*</span><input name="businessName" required placeholder="Registered business or store name" /></label><label>Registration number<input name="registrationNumber" /></label><label>Evidence label<input name="evidenceLabel" placeholder="e.g. Business registration" /></label><label>Evidence HTTPS URL<input name="evidenceUrl" type="url" placeholder="https://…" /></label><div className="admin-disclaimer"><ShieldCheck size={16} /><span>Only HTTPS evidence links are accepted. No files are uploaded or retained here.</span></div><div className="form-actions"><button type="button" className="btn btn-outline" onClick={() => setShowSellerApplication(false)}>Cancel</button><button type="submit" className="btn btn-primary">Submit for review <ArrowRight size={16} /></button></div></form></Modal>}
    {showRequestForm && <Modal title="Request a part" eyebrow="CAN'T FIND IT?" onClose={() => setShowRequestForm(false)}><p className="modal-lead">Tell Abuja sellers what you need. Authorized sellers and administrators can view your request.</p><form className="stacked-form" onSubmit={(e) => { e.preventDefault(); void saveRequest(e.currentTarget); }}><label>Part name <span>*</span><input name="partName" required placeholder="e.g. Left side mirror" /></label><label>Description<textarea name="description" rows={3} placeholder="Any details that can help a seller identify it" /></label><div className="form-row"><label>Vehicle make <span>*</span><input name="make" required placeholder="Toyota" /></label><label>Model <span>*</span><input name="model" required placeholder="Camry" /></label></div><div className="form-row"><label>Year <span>*</span><input name="year" required placeholder="2015" inputMode="numeric" /></label><label>Part number<input name="partNumber" placeholder="If known" /></label></div><div className="form-row"><label>Preferred condition<select name="condition"><option>Any condition</option><option>Brand New</option><option>Fairly Used</option></select></label><label>Location<select name="requestLocation"><option>Abuja</option><option>Wuse</option><option>Garki</option><option>Utako</option><option>Jabi</option><option>Kubwa</option></select></label></div><label className="upload-box"><FileImage size={20} /><span><strong>Reference image (optional)</strong><small>JPEG, PNG or WebP · max 1 MiB</small></span><input type="file" name="referenceImage" accept="image/*" /></label><div className="form-actions"><button type="button" className="btn btn-outline" onClick={() => setShowRequestForm(false)}>Cancel</button><button type="submit" className="btn btn-primary">Send request <ArrowRight size={16} /></button></div></form></Modal>}

    {showAddProduct && <Modal title="Add a listing" eyebrow="SELLER WORKSPACE" onClose={() => setShowAddProduct(false)}><p className="modal-lead">Create a new listing for your store. New inventory appears in the parts catalogue.</p><form className="stacked-form" onSubmit={(e) => { e.preventDefault(); void addProduct(e.currentTarget); }}><label>Part name <span>*</span><input name="name" required placeholder="e.g. Rear brake pad set" /></label><div className="form-row"><label>Category<select name="category">{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label><label>Price (₦) <span>*</span><input name="price" required min="1" type="number" placeholder="25000" /></label></div><label>Vehicle compatibility<input name="vehicle" placeholder="Make · model · years" /></label><div className="form-row"><label>Part number<input name="partNumber" placeholder="If available" /></label><label>Available stock<input name="stock" type="number" min="1" defaultValue="1" /></label></div><label>Condition<select name="condition"><option>Brand New</option><option>Fairly Used</option></select></label><div className="form-actions"><button type="button" className="btn btn-outline" onClick={() => setShowAddProduct(false)}>Cancel</button><button type="submit" className="btn btn-primary">Publish listing <Plus size={16} /></button></div></form></Modal>}

    {showServiceForm && selectedMechanic && <Modal title={`Request ${selectedMechanic.name}`} eyebrow="MECHANIC SERVICE REQUEST" onClose={() => setShowServiceForm(false)}><p className="modal-lead">Tell the mechanic what needs attention. You can agree the final scope and price directly.</p><form className="stacked-form" onSubmit={(e) => { e.preventDefault(); submitServiceRequest(e.currentTarget); }}><label>Service needed<select name="serviceName">{selectedMechanic.services.map((service) => <option key={service.name}>{service.name}</option>)}</select></label><label>Vehicle details <span>*</span><input name="vehicle" required placeholder="Make, model and year" /></label><div className="form-row"><label>Preferred date <span>*</span><input name="preferredDate" required type="date" /></label><label>Preferred area<select name="serviceLocation"><option>{selectedMechanic.location}</option><option>Garki</option><option>Wuse</option><option>Jabi</option><option>Kubwa</option><option>Utako</option><option>Other Abuja area</option></select></label></div><label>What is happening?<textarea name="serviceNotes" rows={3} placeholder="Describe symptoms or the work required" /></label><div className="form-actions"><button type="button" className="btn btn-outline" onClick={() => setShowServiceForm(false)}>Cancel</button><button type="submit" className="btn btn-primary">Send request <ArrowRight size={16} /></button></div></form></Modal>}

    {showCheckout && <Modal title={checkoutComplete ? "Order placed" : "Review your order"} eyebrow="CHECKOUT" onClose={() => { setShowCheckout(false); setCheckoutComplete(false); }} className="checkout-modal">{checkoutComplete ? <div className="checkout-success checkout-success-recommendations"><span><CheckCircle2 size={38} /></span><h3>Your order has been placed.</h3><p>Your payment has been verified and your order is confirmed.</p>{mechanicRecommendations.length > 0 ? <section className="order-mechanics"><div className="panel-heading"><div><h4>Need help fitting your parts?</h4><p>Mechanics matched to the parts in this order.</p></div><button className="text-link" onClick={() => { setShowCheckout(false); setCheckoutComplete(false); setLocation("/mechanics"); }}>See all <ArrowRight size={14} /></button></div><div className="order-mechanic-list">{mechanicRecommendations.slice(0, 2).map((mechanic) => <MechanicCard key={mechanic.id} mechanic={mechanic} onBook={() => requestService(mechanic)} compact />)}</div></section> : <button className="btn btn-outline" onClick={() => { setShowCheckout(false); setCheckoutComplete(false); setLocation("/mechanics"); }}>Find an Abuja mechanic <Wrench size={16} /></button>}<button className="btn btn-primary" onClick={() => { setShowCheckout(false); setCheckoutComplete(false); setLocation("/dashboard"); setRole(activeAccount?.role || "buyer"); setActiveTab(activeAccount?.role === "mechanic" ? "Parts orders" : "Orders"); }}>View order <ArrowRight size={16} /></button></div> : <><div className="sandbox-warning"><LockKeyhole size={17} /><span><strong>Payment status</strong><small>Checkout uses a secure payment provider. Your order is confirmed only after payment verification.</small></span></div><div className="checkout-lines">{cartItems.map(({ product, quantity }) => <div className="checkout-line" key={product.id}><span>{quantity} × {product.name}<small>{product.seller}</small></span><strong>{money(product.price * quantity)}</strong></div>)}</div><div className="checkout-method"><strong>Fulfilment</strong><div className="method-options">{(["Pickup", "Seller delivery"] as const).map((option) => <button type="button" className={method === option ? "method-option method-selected" : "method-option"} key={option} onClick={() => setMethod(option)}><span className="radio-mark" />{option === "Pickup" ? <Package size={17} /> : <Truck size={17} />}{option}</button>)}</div><small>Delivery details and pricing must be confirmed with the seller.</small></div><div className="checkout-total"><span>Items subtotal</span><strong>{money(subtotal)}</strong><span>Platform / delivery fees</span><strong>Confirm with seller</strong><div><b>Estimated total</b><b>{money(subtotal)}</b></div></div><button className="btn btn-primary btn-full" onClick={startCheckout} disabled={checkingOut}>{checkingOut ? "Connecting to payment…" : "Continue to secure payment"} <ArrowRight size={16} /></button><p className="checkout-disclaimer"><LockKeyhole size={13} /> Payment must be confirmed by the provider before the order is marked paid.</p></>}</Modal>}

    {notificationOpen && <NotificationsPopover onClose={() => setNotificationOpen(false)} />}

    {path !== "/" && path !== "/parts" && path !== "/cart" && !isDashboard && <div />}
  </div>;
}

function CategoryIcon({ index }: { index: number }) {
  const icons = [Wrench, Gauge, Zap, Activity, Sparkles, Package]; const Icon = icons[index] || Package; return <Icon size={21} strokeWidth={1.8} />;
}

function MechanicsDirectory({ onBook }: { onBook: (mechanic: MechanicProvider) => void }) {
  const [query, setQuery] = useState("");
  const [mechanics, setMechanics] = useState<MechanicProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => { let live = true; marketplaceApi.get<{ mechanics: MechanicProvider[] }>("/api/marketplace/mechanics").then(({ mechanics: rows }) => { if (live) setMechanics(rows || []); }).catch((reason) => { if (live) setError(reason instanceof Error ? reason.message : "Mechanics could not be loaded."); }).finally(() => { if (live) setLoading(false); }); return () => { live = false; }; }, []);
  const [category, setCategory] = useState("All specialties");
  const categories = Array.from(new Set(mechanics.flatMap((mechanic) => mechanic.categories))).sort();
  const filtered = mechanics.filter((mechanic) => {
    const text = [mechanic.name, mechanic.business, mechanic.location, ...mechanic.specialties, ...mechanic.categories].join(" ").toLowerCase();
    return (!query.trim() || text.includes(query.trim().toLowerCase())) && (category === "All specialties" || mechanic.categories.includes(category));
  });
  return <main className="mechanics-page"><div className="container"><div className="breadcrumbs"><a href="/" onClick={(e) => { e.preventDefault(); window.location.href = "/"; }}>Home</a><ChevronRight size={14} /><span>Find mechanics</span></div>
    <section className="mechanics-intro"><div><span className="eyebrow">ABUJA REPAIR NETWORK</span><h1>Find a mechanic for <span>the work ahead.</span></h1><p>Compare local repair specialties, services and starting prices. Send a request to discuss your vehicle and preferred time.</p></div><div className="mechanics-intro-mark"><Wrench size={32} /><span>LOCAL<br />EXPERTISE</span></div></section>
    <div className="mechanic-filters"><label className="mechanic-search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a service, specialty or area" /></label><label className="mechanic-category-filter"><span>Specialty</span><select value={category} onChange={(e) => setCategory(e.target.value)}><option>All specialties</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></label><span className="mechanic-result-count">{filtered.length} {filtered.length === 1 ? "mechanic" : "mechanics"} found</span></div>
    {loading ? <p role="status">Loading mechanics…</p> : error ? <div role="alert" className="panel-card">{error}</div> : filtered.length ? <div className="mechanics-grid">{filtered.map((mechanic) => <MechanicCard key={mechanic.id} mechanic={mechanic} onBook={() => onBook(mechanic)} />)}</div> : <EmptyState icon={Wrench} title="No mechanics match that search" text="Try another service or Abuja area." action="Clear search" onAction={() => { setQuery(""); setCategory("All specialties"); }} />}
    <div className="mechanic-directory-note"><ShieldCheck size={16} /><span>Profiles and pricing are provided for discovery; confirm availability and the final scope directly with the mechanic.</span></div>
  </div></main>;
}

function MechanicCard({ mechanic, onBook, compact = false }: { mechanic: MechanicProvider; onBook: () => void; compact?: boolean }) {
  const initials = mechanic.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const fromPrice = Math.min(...mechanic.services.map((service) => service.fromPrice));
  return <article className={`mechanic-card${compact ? " mechanic-card-compact" : ""}`}><div className="mechanic-card-head"><span className="mechanic-avatar">{initials}</span><div className="mechanic-name"><h2>{mechanic.name}</h2><span>{mechanic.business}</span></div><span className="mechanic-rating"><strong>★ {mechanic.rating.toFixed(1)}</strong><small>({mechanic.reviewCount})</small></span></div><div className="mechanic-location"><MapPin size={14} /> {mechanic.location}<span>·</span><span>{mechanic.yearsExperience} years' experience</span></div><div className="mechanic-specialties">{mechanic.specialties.map((item) => <span key={item}>{item}</span>)}</div><div className="mechanic-service-list">{mechanic.services.slice(0, compact ? 1 : 3).map((service) => <div key={service.name}><span><strong>{service.name}</strong><small>{service.duration}</small></span><b>From {money(service.fromPrice)}</b></div>)}</div><div className="mechanic-card-foot"><span><strong>{mechanic.availability}</strong><small>{mechanic.responseTime}</small></span><button className="btn btn-primary btn-small" onClick={onBook}>{compact ? "Request" : "Request service"} <ArrowRight size={14} /></button></div></article>;
}

function ServiceRequestList({ requests, audience, onStatus }: { requests: ServiceRequest[]; audience: "customer" | "provider"; onStatus?: (id: string, status: ServiceRequest["status"]) => void }) {
  if (!requests.length) return <div className="panel-card"><EmptyState icon={Wrench} title={audience === "provider" ? "No service requests yet" : "No service bookings yet"} text={audience === "provider" ? "New requests from car owners will appear here." : "When you request a mechanic, appointment details and updates will appear here."} action={audience === "customer" ? "Find a mechanic" : undefined} onAction={() => { window.location.href = "/mechanics"; }} /></div>;
  return <div className="panel-card"><div className="panel-heading"><div><h2>{audience === "provider" ? "Incoming service requests" : "Your mechanic bookings"}</h2><p>{audience === "provider" ? "Review vehicle needs and respond to appointment requests." : "Track the service requests you have sent."}</p></div><Pill tone="blue">{requests.length} requests</Pill></div><div className="service-request-list">{requests.map((request) => <article className="service-request-row" key={request.id}><span className="request-icon"><Wrench size={18} /></span><div className="service-request-copy"><strong>{request.serviceName}</strong><span>{audience === "provider" ? `${request.customerName} · ${request.customerEmail}` : request.mechanicName}</span><small>{request.vehicle} · {request.location} · Preferred: {request.preferredDate}</small>{request.notes && <p>{request.notes}</p>}<small>{request.id} · {request.createdAt}</small>{audience === "customer" && request.status === "Completed" && <ReviewPanel targetType="mechanic" targetId={request.mechanicId} eligibilityId={request.id} />}</div><div className="service-request-status"><Pill tone={request.status === "Accepted" || request.status === "Scheduled" ? "green" : request.status === "Completed" ? "neutral" : "blue"}>{request.status}</Pill>{audience === "provider" && onStatus && <select aria-label={`Update service request ${request.id}`} value={request.status} onChange={(e) => onStatus(request.id, e.target.value as ServiceRequest["status"])}>{["New", "Accepted", "Scheduled", "Completed", "Declined"].map((status) => <option key={status}>{status}</option>)}</select>}</div></article>)}</div></div>;
}

function MechanicDashboard({ activeTab, setActiveTab, demo, provider, serviceRequests, onUpdateServiceRequest, onMessages, updateDemo }: { activeTab: string; setActiveTab: (tab: string) => void; demo: DemoState; provider: MechanicProvider | null; serviceRequests: ServiceRequest[]; onUpdateServiceRequest: (id: string, status: ServiceRequest["status"]) => void; onMessages: (seller?: string) => void; updateDemo: (updater: (state: DemoState) => DemoState) => void }) {
  if (activeTab === "Messages") return <MessagesPanel demo={demo} onMessages={onMessages} updateDemo={updateDemo} />;
  if (activeTab === "Service requests") return <ServiceRequestList requests={serviceRequests} audience="provider" onStatus={onUpdateServiceRequest} />;
  if (activeTab === "Parts orders") return <OrdersTable role="mechanic" orders={demo.orders} onStatus={() => {}} />;
  if (activeTab === "My services") return <MyServiceProfilePanel fallback={provider} />;
  if (activeTab === "Profile settings") return <ProfileSettingsPanel />;
  const openRequests = serviceRequests.filter((request) => request.status === "New" || request.status === "Accepted").length;
  return <><div className="metrics-grid"><MetricCard label="Incoming service requests" value={String(serviceRequests.length)} note={`${openRequests} need attention`} icon={Wrench} tone="blue" /><MetricCard label="Services listed" value={String(provider?.services.length || 0)} note="Discoverable by car owners" icon={Settings} /><MetricCard label="Parts orders" value={String(demo.orders.length)} note="Parts for your workshop" icon={Package} tone="gold" /><MetricCard label="Customer rating" value={provider ? provider.rating.toFixed(1) : "—"} note={provider ? `${provider.reviewCount} customer reviews` : "Complete your profile"} icon={BadgeCheck} tone="charcoal" /></div><div className="dashboard-columns"><div className="panel-card"><div className="panel-heading"><div><h2>Service requests</h2><p>Appointments from car owners interested in your work.</p></div><button className="text-link" onClick={() => setActiveTab("Service requests")}>All requests <ArrowRight size={14} /></button></div>{serviceRequests.slice(0, 3).length ? <div className="service-request-list">{serviceRequests.slice(0, 3).map((request) => <div className="service-request-row" key={request.id}><span className="request-icon"><Wrench size={17} /></span><div className="service-request-copy"><strong>{request.serviceName}</strong><span>{request.customerName} · {request.vehicle}</span><small>{request.location} · {request.preferredDate}</small></div><Pill tone={request.status === "Accepted" ? "green" : "blue"}>{request.status}</Pill></div>)}</div> : <EmptyState icon={Wrench} title="No incoming requests" text="Your service requests will appear here." />}</div><div className="panel-card quick-actions-card"><div className="panel-heading"><div><h2>Workshop essentials</h2><p>Service work and parts sourcing, in one place.</p></div></div><button className="quick-action" onClick={() => { window.location.href = "/parts"; }}><span className="quick-action-icon"><ShoppingBag size={17} /></span><span><strong>Shop spare parts</strong><small>Browse local seller inventory</small></span><ChevronRight size={16} /></button><button className="quick-action" onClick={() => setActiveTab("My services")}><span className="quick-action-icon quick-action-blue"><Wrench size={17} /></span><span><strong>Manage your services</strong><small>Review specialties and pricing</small></span><ChevronRight size={16} /></button><button className="quick-action" onClick={() => setActiveTab("Parts orders")}><span className="quick-action-icon quick-action-gold"><Package size={17} /></span><span><strong>View parts orders</strong><small>Track purchases for your work</small></span><ChevronRight size={16} /></button></div></div></>;
}

function MyServiceProfilePanel({fallback}:{fallback:MechanicProvider|null}) {
 type Profile=MechanicProvider&{status?:string}; const [profile,setProfile]=useState<Profile|null>(null); const [loading,setLoading]=useState(true); const [saving,setSaving]=useState(false); const [error,setError]=useState("");
 useEffect(()=>{let live=true;marketplaceApi.get<{mechanic:Profile}>("/api/marketplace/service-listings/mine").then(x=>{if(live)setProfile(x.mechanic)}).catch(e=>{if(live&&!(e instanceof Error&&"status" in e&&(e as any).status===404))setError(e instanceof Error?e.message:"Service profile could not be loaded.")}).finally(()=>{if(live)setLoading(false)});return()=>{live=false}},[]);
 const save=async(form:HTMLFormElement)=>{const d=new FormData(form);const categories=String(d.get("categories")||"").split(",").map(x=>x.trim()).filter(Boolean);const services=String(d.get("serviceName")||"").trim()? [{name:String(d.get("serviceName")),category:String(d.get("serviceCategory")||categories[0]||"General"),fromPrice:Number(d.get("fromPrice")||0),duration:String(d.get("duration")||"To be agreed")}]:[];const body={name:String(d.get("name")),business:String(d.get("business")),location:String(d.get("location")),yearsExperience:Number(d.get("yearsExperience")),categories,specialties:String(d.get("specialties")||"").split(",").map(x=>x.trim()).filter(Boolean),services,availability:String(d.get("availability")),status:String(d.get("status")||"active")};setSaving(true);setError("");try{const result=profile?await marketplaceApi.patch<{mechanic:Profile}>(`/api/marketplace/service-listings/${encodeURIComponent(profile.id)}`,body):await marketplaceApi.post<{mechanic:Profile}>("/api/marketplace/service-listings",body);setProfile(result.mechanic);toast.success(profile?"Service profile updated":"Service profile created")}catch(e){setError(e instanceof Error?e.message:"Service profile could not be saved.");toast.error(e instanceof Error?e.message:"Service profile could not be saved.")}finally{setSaving(false)}};
 const value=profile||(fallback as (MechanicProvider&{status?:string})|null); return <div className="panel-card"><div className="panel-heading"><div><h2>{value?"Edit your service profile":"Set up your mechanic profile"}</h2><p>Manage the public details and service availability shown to car owners.</p></div></div>{loading?<p role="status">Loading service profile…</p>:<><form className="stacked-form" onSubmit={e=>{e.preventDefault();void save(e.currentTarget)}}><label>Name<input name="name" required minLength={2} maxLength={120} defaultValue={value?.name||""}/></label><label>Business<input name="business" required defaultValue={value?.business||""}/></label><label>Location<input name="location" required defaultValue={value?.location||"Abuja"}/></label><label>Years of experience<input name="yearsExperience" type="number" min="0" max="60" defaultValue={value?.yearsExperience||0}/></label><label>Categories (comma separated)<input name="categories" required defaultValue={value?.categories.join(", ")||""} placeholder="Engine, Electrical"/></label><label>Specialties (comma separated)<input name="specialties" defaultValue={value?.specialties.join(", ")||""}/></label><div className="form-row"><label>Service name<input name="serviceName" required defaultValue={value?.services[0]?.name||""}/></label><label>Service category<input name="serviceCategory" required defaultValue={value?.services[0]?.category||""}/></label></div><div className="form-row"><label>From price (₦)<input name="fromPrice" type="number" min="0" defaultValue={value?.services[0]?.fromPrice||0}/></label><label>Duration<input name="duration" maxLength={80} defaultValue={value?.services[0]?.duration||"To be agreed"}/></label></div><label>Availability<select name="availability" defaultValue={value?.availability||"Taking bookings"}><option>Taking bookings</option><option>Available this week</option><option>Unavailable</option></select></label><label>Profile status<select name="status" defaultValue={value?.status||"active"}><option value="active">Active</option><option value="archived">Archived</option></select></label>{error&&<p role="alert">{error}</p>}<button className="btn btn-primary" disabled={saving}>{saving?"Saving…":value?"Save profile":"Create service profile"}</button></form></>}</div>;
}

function CatalogPage({ products, total, searchInput, setSearchInput, onSearch, category, setCategory, condition, setCondition, place, setPlace, maxPrice, setMaxPrice, sort, setSort, onDetails, onAdd }: {
  products: Product[]; total: number; searchInput: string; setSearchInput: (value: string) => void; onSearch: (value: string) => void;
  category: string; setCategory: (value: string) => void; condition: string; setCondition: (value: string) => void; place: string; setPlace: (value: string) => void; maxPrice: number; setMaxPrice: (value: number) => void; sort: string; setSort: (value: string) => void;
  onDetails: (product: Product) => void; onAdd: (product: Product) => void;
}) {
  const [saved, setSaved] = useState<string[]>([]);
  const [saving, setSaving] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  useEffect(() => { let live = true; marketplaceApi.get<{ savedParts: Array<{ productId: string }> }>("/api/marketplace/saved-parts").then(({ savedParts: rows }) => { if (live) setSaved((rows || []).map((row) => row.productId)); }).catch(() => undefined); return () => { live = false; }; }, []);
  const toggleSaved = async (id: string) => { if (saving) return; setSaving(id); try { if (saved.includes(id)) { await marketplaceApi.delete(`/api/marketplace/saved-parts/${encodeURIComponent(id)}`); setSaved((rows) => rows.filter((item) => item !== id)); } else { await marketplaceApi.post("/api/marketplace/saved-parts", { productId: id }); setSaved((rows) => [...rows, id]); } } catch (error) { toast.error(error instanceof Error ? error.message : "Saved parts could not be updated."); } finally { setSaving(null); } };
  return <main className="catalog-page"><div className="container"><div className="breadcrumbs"><a href="/" onClick={(e) => { e.preventDefault(); window.location.href = "/"; }}>Home</a><ChevronRight size={14} /><span>Find parts</span></div><div className="catalog-heading"><div><span className="eyebrow">ABUJA PARTS MARKETPLACE</span><h1>Find the part. <span>Keep moving.</span></h1><p>Search local listings and compare options from Abuja sellers.</p></div><button className="btn btn-outline request-catalog" onClick={() => toast.info("Sign in to create a part request.")}>Can't find a part? <ArrowRight size={15} /></button></div><form className="catalog-search" onSubmit={(e) => { e.preventDefault(); onSearch(searchInput); }}><Search size={19} /><input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by part name, part number or vehicle" /><button className="btn btn-primary" type="submit">Search parts</button></form>
    <div className="catalog-controls"><div className="result-count"><strong>{products.length}</strong> parts found <span>from {total} listings</span></div><button className="filter-mobile" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={16} /> Filters</button><div className="catalog-sort"><ArrowDownWideNarrow size={16} /><span>Sort:</span><select value={sort} onChange={(e) => setSort(e.target.value)}><option>Recommended</option><option>Price: low to high</option><option>Price: high to low</option><option>Recently added</option></select></div></div>
    <div className="catalog-layout"><aside className={`filter-panel ${filtersOpen ? "filter-panel-open" : ""}`}><div className="filter-title"><strong><Filter size={16} /> Filters</strong><button onClick={() => { setCategory("All parts"); setCondition("Any condition"); setPlace("All Abuja"); setMaxPrice(0); }}>Reset</button></div><div className="filter-group"><label htmlFor="category-filter">Category</label><select id="category-filter" value={category} onChange={(e) => setCategory(e.target.value)}><option>All parts</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></div><div className="filter-group"><label htmlFor="condition-filter">Condition</label><select id="condition-filter" value={condition} onChange={(e) => setCondition(e.target.value)}><option>Any condition</option><option>Brand New</option><option>Fairly Used</option></select></div><div className="filter-group"><label htmlFor="location-filter">Location</label><select id="location-filter" value={place} onChange={(e) => setPlace(e.target.value)}><option>All Abuja</option><option>Garki</option><option>Wuse</option><option>Utako</option><option>Jabi</option><option>Kubwa</option></select></div><div className="filter-group"><label htmlFor="price-filter">Maximum price</label><select id="price-filter" value={maxPrice} onChange={(e) => setMaxPrice(Number(e.target.value))}><option value={0}>Any price</option><option value={25000}>Under ₦25,000</option><option value={75000}>Under ₦75,000</option><option value={150000}>Under ₦150,000</option></select></div><div className="filter-divider" /><div className="filter-note"><ShieldCheck size={16} /><span>Verified sellers are marked on their listing details.</span></div></aside><div className="catalog-results">{products.length ? <div className="products-grid">{products.map((product) => <ProductCard key={product.id} product={product} onDetails={() => onDetails(product)} onAdd={() => onAdd(product)} isSaved={saved.includes(product.id)} onSave={() => { void toggleSaved(product.id); }} />)}</div> : <EmptyState icon={Search} title="No matching parts yet" text="Try a different part name, category or location—or ask a local seller to source it." action="Clear filters" onAction={() => { setCategory("All parts"); setCondition("Any condition"); setPlace("All Abuja"); setMaxPrice(0); onSearch(""); }} />}</div></div>
    <div className="catalog-help"><span className="help-badge"><MessageCircle size={18} /></span><span><strong>Still looking for something?</strong><small>Send a part request and let local sellers come to you.</small></span><button className="text-link" onClick={() => toast.info("Sign in to send a part request.")}>Request a part <ArrowRight size={15} /></button></div></div></main>;
}

function CartPage({ items, subtotal, setQuantity, method, setMethod, onBack, onCheckout, onBrowse, signedIn }: {
  items: { product: Product; quantity: number }[]; subtotal: number; setQuantity: (id: string, qty: number) => void; method: "Pickup" | "Seller delivery"; setMethod: (value: "Pickup" | "Seller delivery") => void; onBack: () => void; onCheckout: () => void; onBrowse: () => void; signedIn: boolean;
}) {
  if (!items.length) return <main className="cart-page container"><div className="breadcrumbs"><button onClick={onBack}><ArrowLeft size={14} /> Keep browsing</button><ChevronRight size={14} /><span>Your cart</span></div><div className="cart-empty"><EmptyState icon={ShoppingCart} title="Your cart is waiting" text="The right part might be one search away." action="Explore parts" onAction={onBrowse} /></div></main>;
  return <main className="cart-page container"><div className="breadcrumbs"><button onClick={onBack}><ArrowLeft size={14} /> Keep browsing</button><ChevronRight size={14} /><span>Your cart</span></div><div className="cart-heading"><div><span className="eyebrow">A GOOD PLACE TO START</span><h1>Your cart <span>({items.reduce((s, i) => s + i.quantity, 0)})</span></h1></div><Pill tone="gold">Order estimate</Pill></div><div className="cart-layout"><div className="cart-items">{items.map(({ product, quantity }) => <article className="cart-item" key={product.id}><div className="cart-item-photo"><img src={marketplaceImage(product.image)} alt={product.name} /></div><div className="cart-item-info"><Pill tone="green">{product.condition}</Pill><h3>{product.name}</h3><p>{product.vehicle}</p><div className="cart-seller"><Store size={14} /> {product.seller} · {product.location}</div><button className="remove-item" onClick={() => setQuantity(product.id, 0)}>Remove</button></div><div className="cart-item-controls"><div className="quantity-control"><button onClick={() => setQuantity(product.id, quantity - 1)} aria-label="Decrease quantity"><Minus size={14} /></button><span>{quantity}</span><button onClick={() => setQuantity(product.id, quantity + 1)} aria-label="Increase quantity"><Plus size={14} /></button></div><strong>{money(product.price * quantity)}</strong></div></article>)}</div><aside className="order-summary"><h2>Order summary</h2><div className="summary-sellers"><span className="summary-avatar"><Store size={16} /></span><span><strong>{[...new Set(items.map((item) => item.product.seller))].length} local seller(s)</strong><small>Arrange the final details directly</small></span></div><div className="summary-fulfilment"><strong>How would you like to receive it?</strong>{(["Pickup", "Seller delivery"] as const).map((option) => <button key={option} className={`summary-method ${method === option ? "summary-method-active" : ""}`} onClick={() => setMethod(option)}><span className="radio-mark" />{option === "Pickup" ? <Package size={16} /> : <Truck size={16} />}{option}</button>)}<small>Availability and delivery fees should be confirmed with each seller.</small></div><div className="summary-total"><span>Items subtotal</span><strong>{money(subtotal)}</strong><span>Delivery & fees</span><strong>Confirm with seller</strong><div><b>Estimate</b><b>{money(subtotal)}</b></div></div><button className="btn btn-primary btn-full" onClick={onCheckout}>Continue to checkout <ArrowRight size={16} /></button><p className="summary-safe"><LockKeyhole size={13} /> {signedIn ? "Continue securely to checkout." : "Sign in required before checkout."}</p><div className="summary-commission-note">Final price and fulfilment are confirmed with your seller.</div></aside></div></main>;
}

function DashboardShell({ role, setRole, activeTab, setActiveTab, demo, updateDemo, onRequest, onAddProduct, onMessages, onCheckout, onQuote, onLogout, accountName, accountPersona, serviceRequests, onNotifications, customerEmail, activeMechanic, onUpdateServiceRequest, myListings, setMyListings }: {
  role: Role; setRole: (role: Role) => void; activeTab: string; setActiveTab: (tab: string) => void; demo: DemoState; updateDemo: (updater: (state: DemoState) => DemoState) => void; onRequest: () => void; onAddProduct: () => void; onMessages: (seller?: string) => void; onCheckout: () => void; onQuote: (form: HTMLFormElement, requestId: string, requestName: string) => void; onLogout?: () => void; accountName: string; accountPersona: string; serviceRequests: ServiceRequest[]; onNotifications: () => void; customerEmail: string; activeMechanic: MechanicProvider | null; onUpdateServiceRequest: (id: string, status: ServiceRequest["status"]) => void; myListings: Product[]; setMyListings: React.Dispatch<React.SetStateAction<Product[]>>;
}) {
  const [quoteRequest, setQuoteRequest] = useState<string | null>(null);
  const [commissionInput, setCommissionInput] = useState(demo.commissionPercent?.toString() || "");
  const [appFilter, setAppFilter] = useState("Pending review");
  const [mobileDashNav, setMobileDashNav] = useState(false);
  const dashboardConfig = {
    buyer: { title: "Car owner account", subtitle: "Parts, service bookings, requests and orders in one place.", nav: ["Overview", "Orders", "Service bookings", "Part requests", "Quotations", "Messages", "Saved parts", "Profile settings"], firstIcon: LayoutDashboard },
    mechanic: { title: "Mechanic account", subtitle: "Manage your services and customer requests while sourcing parts for your work.", nav: ["Overview", "Service requests", "My services", "Parts orders", "Messages", "Profile settings"], firstIcon: LayoutDashboard },
    seller: { title: "Seller account", subtitle: "Keep stock visible and buyer conversations moving.", nav: ["Overview", "Inventory", "Buyer requests", "Orders", "Messages", "Store profile"], firstIcon: LayoutDashboard },
    admin: { title: "Admin console", subtitle: "Review applications and keep the marketplace dependable.", nav: ["Overview", "Seller applications", "Listings", "Orders & transactions", "Commission settings", "Reported issues"], firstIcon: LayoutDashboard },
  }[role];
  const title = activeTab === "Part requests" ? "My part requests" : activeTab === "Buyer requests" ? "Buyer requests" : activeTab === "Service bookings" ? "My service bookings" : activeTab;
  const activeMessages = demo.messages;
  const allMessages = Object.entries(activeMessages);
  const sellerListings = myListings;
  const orders = demo.orders;

  const setOrderStatus = async (id: string, status: Order["status"]) => {
    updateDemo((state) => ({ ...state, orders: state.orders.map((order) => order.id === id ? { ...order, status } : order) }));
  };

  return <main className="dashboard-page"><div className="container dash-container"><div className="dash-demo-banner"><div><Sparkles size={15} /><span><strong>Account</strong> — FixLink AutoTech</span></div><button onClick={onLogout}><LogOut size={15} /> Sign out</button></div><div className="dash-layout"><aside className={`dash-sidebar ${mobileDashNav ? "dash-sidebar-open" : ""}`}><div className="dash-profile"><span className={`dash-avatar dash-avatar-${role}`}>{role === "buyer" ? "CO" : role === "mechanic" ? "MB" : role === "seller" ? "GA" : "AD"}</span><div><strong>{accountName}</strong><small>{accountPersona}{role === "seller" ? " · Seller account" : role === "admin" ? " · Operations account" : role === "mechanic" ? " · Service provider · Abuja" : " · Abuja"}</small></div><ChevronDown size={15} /></div><div className="dash-nav-title">ACCOUNT</div><nav className="dash-nav">{dashboardConfig.nav.map((navItem, index) => <button key={navItem} className={activeTab === navItem ? "dash-nav-item dash-nav-active" : "dash-nav-item"} onClick={() => { setActiveTab(navItem); setMobileDashNav(false); }}><span className="dash-nav-icon"><DashIcon name={navItem} index={index} role={role} /></span>{navItem}{(navItem === "Messages" && unreadCountOf(demo) > 0) ? <span className="nav-unread">{unreadCountOf(demo)}</span> : null}{(navItem === "Orders" || navItem === "Parts orders") && orders.length > 0 ? <span className="nav-unread">{orders.length}</span> : null}</button>)}</nav><div className="dash-sidebar-bottom"><button onClick={() => window.location.href = "/parts"}><ShoppingBag size={16} /> Browse parts</button><div className="sidebar-help"><span><CircleHelpIcon /></span><strong>Questions?</strong><small>Contact a local seller about a part.</small><button onClick={() => onMessages("Garki Auto Hub")}>Open messages <ArrowRight size={12} /></button></div><button className="dash-logout" onClick={onLogout}><LogOut size={15} /> Sign out</button></div></aside><section className="dash-main"><div className="dash-topbar"><button className="dash-mobile-toggle" onClick={() => setMobileDashNav(!mobileDashNav)}><Menu size={18} /></button><div className="dash-breadcrumb"><span>Account</span><ChevronRight size={14} /><strong>{dashboardConfig.title}</strong></div><div className="dash-top-actions"><span className="dashboard-date"><Clock3 size={14} /> {shortDate()}</span><button className="dash-notice-button" title="Notifications" onClick={onNotifications}><Bell size={17} /><i /></button><span className="dash-top-avatar">{role === "buyer" ? "CO" : role === "mechanic" ? "MB" : role === "seller" ? "GA" : "AD"}</span></div></div><div className="dash-content"><div className="dash-heading"><div><span className="eyebrow">{role === "admin" ? "MARKETPLACE OPERATIONS" : role === "seller" ? "YOUR STORE" : role === "mechanic" ? "YOUR MECHANIC ACCOUNT" : "YOUR FIXLINK ACCOUNT"}</span><h1>{title}</h1><p>{dashboardConfig.subtitle}</p></div>{role === "buyer" && activeTab === "Overview" ? <button className="btn btn-primary" onClick={onRequest}><Plus size={16} /> Request a part</button> : null}{role === "mechanic" && activeTab === "Overview" ? <button className="btn btn-primary" onClick={() => { window.location.href = "/parts"; }}><ShoppingBag size={16} /> Buy parts</button> : null}{role === "seller" && activeTab === "Overview" ? <button className="btn btn-primary" onClick={onAddProduct}><Plus size={16} /> Add a product</button> : null}{role === "seller" && activeTab === "Inventory" ? <button className="btn btn-primary" onClick={onAddProduct}><Plus size={16} /> Add listing</button> : null}{role === "admin" && activeTab === "Overview" ? <Pill tone="green">Marketplace active</Pill> : null}</div>

      {role === "buyer" && <BuyerDashboard activeTab={activeTab} demo={demo} setActiveTab={setActiveTab} onRequest={onRequest} onMessages={onMessages} onCheckout={onCheckout} updateDemo={updateDemo} serviceRequests={serviceRequests.filter((request) => request.customerEmail === customerEmail)} />}
      {role === "mechanic" && <MechanicDashboard activeTab={activeTab} setActiveTab={setActiveTab} demo={demo} provider={activeMechanic} serviceRequests={serviceRequests.filter((request) => request.mechanicId === activeMechanic?.id)} onUpdateServiceRequest={onUpdateServiceRequest} onMessages={onMessages} updateDemo={updateDemo} />}
      {role === "seller" && <SellerDashboard activeTab={activeTab} demo={demo} listings={sellerListings} setListings={setMyListings} onAddProduct={onAddProduct} onMessages={onMessages} onQuote={(form, id, name) => onQuote(form, id, name)} onQuoteStart={setQuoteRequest} quoteRequest={quoteRequest} updateDemo={updateDemo} setOrderStatus={setOrderStatus} />}
      {role === "admin" && <AdminDashboard activeTab={activeTab} setActiveTab={setActiveTab} demo={demo} updateDemo={updateDemo} setListings={setMyListings} listings={myListings} commissionInput={commissionInput} setCommissionInput={setCommissionInput} appFilter={appFilter} setAppFilter={setAppFilter} setOrderStatus={setOrderStatus} />}
      </div></section></div></div></main>;
}

async function patchListing(product: Product, patch: { stock?: number; status?: string }, setListings: React.Dispatch<React.SetStateAction<Product[]>>) {
  try { await marketplaceApi.patch(`/api/marketplace/products/${encodeURIComponent(product.id)}`, patch); setListings((rows) => rows.flatMap((row) => row.id !== product.id ? [row] : patch.status === "archived" ? [] : [{ ...row, ...patch }])); toast.success("Listing updated"); } catch (error) { toast.error(error instanceof Error ? error.message : "Listing could not be updated."); }
}

function unreadCountOf(demo: DemoState) { return Object.values(demo.messages).reduce((sum, messages) => sum + messages.filter((m) => !m.mine).length, 0); }
function CircleHelpIcon() { return <span className="help-question">?</span>; }
function DashIcon({ name, index, role }: { name: string; index: number; role: Role }) {
  const map: Record<string, typeof LayoutDashboard> = { Overview: LayoutDashboard, Orders: Package, "Part requests": Search, "Buyer requests": Search, Quotations: FileImage, Messages: MessageCircle, "Saved parts": Bookmark, "Profile settings": Settings, Inventory: Boxes, "Store profile": Store, "Seller applications": ShieldCheck, Listings: Package, "Orders & transactions": CircleDollarSign, "Commission settings": Settings, "Reported issues": Bell };
  const Icon = map[name] || (index === 0 ? LayoutDashboard : role === "seller" ? Store : Package); return <Icon size={17} />;
}

function MetricCard({ label, value, note, icon: Icon, tone = "green" }: { label: string; value: string; note: string; icon: typeof Package; tone?: string }) {
  return <div className="metric-card"><span className={`metric-icon metric-${tone}`}><Icon size={18} /></span><span className="metric-label">{label}</span><strong className="metric-value">{value}</strong><span className="metric-note">{note}</span></div>;
}

function BuyerDashboard({ activeTab, demo, setActiveTab, onRequest, onMessages, onCheckout, updateDemo, serviceRequests }: {
  activeTab: string; demo: DemoState; setActiveTab: (tab: string) => void; onRequest: () => void; onMessages: (seller?: string) => void; onCheckout: () => void; updateDemo: (updater: (state: DemoState) => DemoState) => void; serviceRequests: ServiceRequest[];
}) {
  if (activeTab === "Messages") return <MessagesPanel demo={demo} onMessages={onMessages} updateDemo={updateDemo} />;
  if (activeTab === "Part requests") return <div className="panel-card"><div className="panel-heading"><div><h2>Requests sent to sellers</h2><p>Updates and quotations will appear here.</p></div><button className="btn btn-primary btn-small" onClick={onRequest}><Plus size={15} /> New request</button></div>{demo.requests.length ? <div className="request-list">{demo.requests.map((request) => <div className="request-item" key={request.id}><span className="request-icon"><Search size={18} /></span><div className="request-copy"><strong>{request.name}</strong><span>{request.make} {request.model} {request.year} · {request.location}</span><small>{request.id} · {request.createdAt}</small>{request.imageName && <small><FileImage size={12} /> {request.imageName}</small>}{((request as any).hasReferenceImage || (request as any).referenceImage) && <button className="text-link" onClick={async()=>{try{const href=await marketplaceApi.download(`/api/marketplace/part-requests/${encodeURIComponent(request.id)}/reference-image`);window.open(href,"_blank","noopener,noreferrer")}catch(e){toast.error(e instanceof Error?e.message:"Reference image could not be opened.")}}}><FileImage size={13}/> View attached reference image</button>}</div><Pill tone="blue">{request.status}</Pill><button className="row-arrow" onClick={() => setActiveTab("Quotations")}><ChevronRight size={17} /></button></div>)}</div> : <EmptyState icon={Search} title="No requests yet" text="Tell local sellers which part you need and they can send you a quote." action="Request a part" onAction={onRequest} />}</div>;
  if (activeTab === "Quotations") return <div className="panel-card"><div className="panel-heading"><div><h2>Quotes from local sellers</h2><p>Review price, availability and validity before deciding.</p></div></div>{demo.quotes.length ? <div className="quote-list">{demo.quotes.map((quote) => <div className="quote-card" key={quote.id}><div className="quote-top"><span className="quote-part-icon"><Package size={19} /></span><div><strong>{quote.requestName}</strong><span><Verified /> · {quote.seller}</span></div><Pill tone={quote.status === "Accepted" ? "green" : "gold"}>{quote.status}</Pill></div><div className="quote-detail-row"><span>Seller's price</span><strong>{money(quote.price)}</strong><span>Availability</span><strong>{quote.availability}</strong><span>Validity</span><strong>{quote.validUntil}</strong></div>{quote.status === "Awaiting response" && <div className="quote-actions"><button className="btn btn-outline btn-small" onClick={() => { void marketplaceApi.patch(`/api/marketplace/quotes/${encodeURIComponent(quote.id)}/status`, { status: "Declined" }).then(() => { updateDemo((state) => ({ ...state, quotes: state.quotes.map((item) => item.id === quote.id ? { ...item, status: "Declined" } : item) })); toast("Quote declined"); }).catch((error) => toast.error(error instanceof Error ? error.message : "Quote could not be updated.")); }}>Decline</button><button className="btn btn-primary btn-small" onClick={() => { void marketplaceApi.patch(`/api/marketplace/quotes/${encodeURIComponent(quote.id)}/status`, { status: "Accepted" }).then(() => { updateDemo((state) => ({ ...state, quotes: state.quotes.map((item) => item.id === quote.id ? { ...item, status: "Accepted" } : item) })); toast.success("Quote accepted", { description: "Contact the seller to confirm fulfilment details." }); }).catch((error) => toast.error(error instanceof Error ? error.message : "Quote could not be updated.")); }}><Check size={15} /> Accept quote</button></div>}</div>)}</div> : <EmptyState icon={FileImage} title="No quotes received" text="When sellers respond to your part request, their quotations will appear here." action="Request a part" onAction={onRequest} />}</div>;
  if (activeTab === "Orders") return <OrdersTable role="buyer" orders={demo.orders} onStatus={() => {}} />;
  if (activeTab === "Service bookings") return <ServiceRequestList requests={serviceRequests} audience="customer" />;
  if (activeTab === "Saved parts") return <SavedPartsPanel />;
  if (activeTab === "Profile settings") return <ProfileSettingsPanel />;
  return <><div className="metrics-grid"><MetricCard label="Orders in progress" value={String(demo.orders.filter((o) => !["Completed", "Cancelled"].includes(o.status)).length)} note="Across your recent purchases" icon={Package} /><MetricCard label="Open part requests" value={String(demo.requests.length)} note="Waiting for seller replies" icon={Search} tone="blue" /><MetricCard label="Quotes to review" value={String(demo.quotes.filter((q) => q.status === "Awaiting response").length)} note="Compare before you decide" icon={FileImage} tone="gold" /><MetricCard label="Unread messages" value={String(unreadCountOf(demo))} note="From sellers around Abuja" icon={MessageCircle} tone="charcoal" /></div><div className="dashboard-columns"><div className="panel-card"><div className="panel-heading"><div><h2>Recent orders</h2><p>Keep an eye on what's moving.</p></div><button className="text-link" onClick={() => setActiveTab("Orders")}>All orders <ArrowRight size={14} /></button></div>{demo.orders.length ? <div className="mini-order-list">{demo.orders.slice(0, 3).map((order) => <div className="mini-order" key={order.id}><span className="mini-order-icon"><Package size={16} /></span><div><strong>{order.itemNames[0]}</strong><small>{order.id} · {order.placedAt}</small></div><div className="mini-order-end"><Pill tone={order.status === "Completed" || order.status === "Paid" ? "green" : order.status === "Cancelled" ? "neutral" : "blue"}>{order.status}</Pill><strong>{money(order.total)}</strong></div></div>)}</div> : <EmptyState icon={Package} title="No orders yet" text="Your placed orders will appear here." action="Find parts" onAction={() => window.location.href = "/parts"} />}</div><div className="panel-card quick-actions-card"><div className="panel-heading"><div><h2>Need something else?</h2><p>Pick up where you left off.</p></div></div><button className="quick-action" onClick={onRequest}><span className="quick-action-icon"><Search size={17} /></span><span><strong>Request a hard-to-find part</strong><small>Send vehicle and part details</small></span><ChevronRight size={16} /></button><button className="quick-action" onClick={() => setActiveTab("Quotations")}><span className="quick-action-icon quick-action-blue"><FileImage size={17} /></span><span><strong>Review seller quotations</strong><small>Compare price and availability</small></span><ChevronRight size={16} /></button><button className="quick-action" onClick={() => onMessages()}><span className="quick-action-icon quick-action-gold"><MessageCircle size={17} /></span><span><strong>Message a local seller</strong><small>Ask about fitment or stock</small></span><ChevronRight size={16} /></button><button className="quick-action" onClick={() => { window.location.href = "/mechanics"; }}><span className="quick-action-icon"><Wrench size={17} /></span><span><strong>Find a mechanic</strong><small>Compare local repair services</small></span><ChevronRight size={16} /></button></div></div></>;
}

function SellerDashboard({ activeTab, demo, listings, setListings, onAddProduct, onMessages, onQuote, onQuoteStart, quoteRequest, updateDemo, setOrderStatus }: {
  activeTab: string; demo: DemoState; listings: Product[]; setListings: React.Dispatch<React.SetStateAction<Product[]>>; onAddProduct: () => void; onMessages: (seller?: string) => void; onQuote: (form: HTMLFormElement, requestId: string, name: string) => void; onQuoteStart: (name: string | null) => void; quoteRequest: string | null; updateDemo: (updater: (state: DemoState) => DemoState) => void; setOrderStatus: (id: string, status: Order["status"]) => void;
}) {
  if (activeTab === "Messages") return <MessagesPanel demo={demo} onMessages={onMessages} updateDemo={updateDemo} />;
  if (activeTab === "Store profile") return <ProfileSettingsPanel />;
  if (activeTab === "Inventory") return <div className="panel-card"><div className="panel-heading"><div><h2>{activeTab === "Inventory" ? "Your inventory" : "Store profile"}</h2><p>{activeTab === "Inventory" ? "Your listings are visible to customers in the parts catalogue." : "Manage your seller profile and service area."}</p></div>{activeTab === "Inventory" && <button className="btn btn-primary btn-small" onClick={onAddProduct}><Plus size={15} /> Add listing</button>}</div>{listings.length ? <div className="inventory-table"><div className="table-header"><span>Part listing</span><span>Price</span><span>Stock</span><span>Status</span><span>Actions</span></div>{listings.map((product) => <div className="inventory-row" key={product.id}><span className="inventory-product"><img src={marketplaceImage(product.image)} alt="" /><span><strong>{product.name}</strong><small>{product.id} · {product.vehicle}</small></span></span><strong>{money(product.price)}</strong><div className="stock-stepper"><button onClick={() => void patchListing(product, { stock: Math.max(0, product.stock - 1) }, setListings)}><Minus size={12} /></button><span>{product.stock}</span><button onClick={() => void patchListing(product, { stock: product.stock + 1 }, setListings)}><Plus size={12} /></button></div><Pill tone={product.stock ? "green" : "gold"}>{product.stock ? "Active" : "Out of stock"}</Pill><button className="row-remove" title="Remove listing" onClick={() => { void patchListing(product, { status: "archived" }, setListings); }}>Remove</button></div>)}</div> : <EmptyState icon={Boxes} title="No active listings" text="Add your first spare-part listing." action="Add listing" onAction={onAddProduct} />}</div>;
  if (activeTab === "Buyer requests") return <div className="panel-card"><div className="panel-heading"><div><h2>Requests from buyers</h2><p>Respond with price and availability.</p></div></div>{demo.requests.length ? <div className="seller-request-list">{demo.requests.map((request) => <div className="seller-request-card" key={request.id}><div className="seller-request-top"><div><span className="eyebrow">{request.id} · {request.createdAt}</span><h3>{request.name}</h3><p>{request.make} {request.model} {request.year} · {request.location}</p></div><Pill tone="blue">Open request</Pill></div><div className="seller-request-description">{request.description || "No additional description provided."}{request.partNumber && <span>Part number: {request.partNumber}</span>}{(request as any).hasReferenceImage && <button className="text-link" onClick={async()=>{try{const u=await marketplaceApi.download(`/api/marketplace/part-requests/${encodeURIComponent(request.id)}/reference-image`);window.open(u,"_blank","noopener,noreferrer")}catch(e){toast.error(e instanceof Error?e.message:"Reference image could not be opened.")}}}>View reference image</button>}</div>{quoteRequest === request.name ? <form className="quote-form" onSubmit={(e) => { e.preventDefault(); onQuote(e.currentTarget, request.id, request.name); onQuoteStart(null); }}><label>Quotation price (₦)<input type="number" name="quotePrice" required min="1" placeholder="e.g. 45000" /></label><label>Availability<input name="availability" defaultValue="Available · Pickup in Abuja" /></label><label>Validity<select name="validity"><option>Valid for 48 hours</option><option>Valid for 24 hours</option><option>Valid until tomorrow</option></select></label><button className="btn btn-primary btn-small" type="submit">Send quote <Send size={14} /></button><button className="btn btn-text btn-small" type="button" onClick={() => onQuoteStart(null)}>Cancel</button></form> : <div className="seller-request-actions"><button className="btn btn-primary btn-small" onClick={() => onQuoteStart(request.name)}><FileImage size={15} /> Send quotation</button><button className="btn btn-outline btn-small" onClick={() => onMessages("Garki Auto Hub")}><MessageCircle size={15} /> Ask buyer</button></div>}</div>)}</div> : <EmptyState icon={Search} title="No new requests" text="Buyer requests that match your stock will appear here." />}</div>;
  if (activeTab === "Orders") return <><OrdersTable role="seller" orders={demo.orders} onStatus={setOrderStatus}/><SettlementsPanel/></>;
  return <><div className="metrics-grid"><MetricCard label="Active listings" value={String(listings.length)} note={`${listings.filter((item) => item.stock > 0).length} with stock available`} icon={Boxes} /><MetricCard label="New buyer requests" value={String(demo.requests.length)} note="Ready for a response" icon={Search} tone="blue" /><MetricCard label="Pending quotations" value={String(demo.quotes.filter((q) => q.status === "Awaiting response").length)} note="Awaiting buyer review" icon={FileImage} tone="gold" /><MetricCard label="Active orders" value={String(demo.orders.filter((o) => !["Completed", "Cancelled"].includes(o.status)).length)} note="In your fulfilment queue" icon={Package} tone="charcoal" /></div><div className="dashboard-columns"><div className="panel-card"><div className="panel-heading"><div><h2>Inventory snapshot</h2><p>Your latest listings.</p></div><button className="text-link" onClick={onAddProduct}>Add a part <Plus size={14} /></button></div>{listings.slice(0, 3).map((product) => <div className="seller-mini-listing" key={product.id}><img src={marketplaceImage(product.image)} alt="" /><span><strong>{product.name}</strong><small>{product.stock} available · {product.category}</small></span><b>{money(product.price)}</b></div>)}</div><SettlementsPanel /></div></>;
}

function AdminDashboard({ activeTab, setActiveTab, demo, updateDemo, setListings, listings, commissionInput, setCommissionInput, appFilter, setAppFilter, setOrderStatus }: {
  activeTab: string; setActiveTab: (tab: string) => void; demo: DemoState; updateDemo: (updater: (state: DemoState) => DemoState) => void; setListings: React.Dispatch<React.SetStateAction<Product[]>>; listings: Product[]; commissionInput: string; setCommissionInput: (value: string) => void; appFilter: string; setAppFilter: (value: string) => void; setOrderStatus: (id: string, status: Order["status"]) => void;
}) {
  const [listingsFilter, setListingsFilter] = useState("All listings");
  const [commissionValue,setCommissionValue]=useState<number|null>(null);
  const [adminMetrics,setAdminMetrics]=useState<{registeredUsers:number;pendingSellerApplications:number;activeListings:number;openOrders:number}|null>(null);
  useEffect(()=>{marketplaceApi.get<typeof adminMetrics>("/api/marketplace/admin/metrics").then((x)=>{if(x)setAdminMetrics(x)}).catch((e)=>toast.error(e instanceof Error?e.message:"Admin metrics could not be loaded."))},[]);
  useEffect(()=>{marketplaceApi.get<{commissionPercent:number}>("/api/marketplace/admin/commission").then(x=>{setCommissionValue(x.commissionPercent);setCommissionInput(String(x.commissionPercent))}).catch(e=>toast.error(e instanceof Error?e.message:"Commission setting could not be loaded."))},[setCommissionInput]);
  const applications: any[] = [];
  const pendingApplications = applications;
  if (activeTab === "Seller applications") return <SellerApplicationsPanel appFilter={appFilter} setAppFilter={setAppFilter} />;
  if (activeTab === "Listings") return <div className="panel-card"><div className="panel-heading"><div><h2>Product listings</h2><p>Seller availability and inventory may change; confirm details before purchase.</p></div><select className="compact-select" value={listingsFilter} onChange={(e) => setListingsFilter(e.target.value)}><option>All listings</option><option>Brand New</option><option>Fairly Used</option><option>Out of stock</option></select></div><div className="inventory-table"><div className="table-header"><span>Part listing</span><span>Price</span><span>Stock</span><span>Seller</span><span>Actions</span></div>{listings.filter((product) => listingsFilter === "All listings" || product.condition === listingsFilter || listingsFilter === "Out of stock" && product.stock === 0).map((product) => <div className="inventory-row" key={product.id}><span className="inventory-product"><img src={marketplaceImage(product.image)} alt="" /><span><strong>{product.name}</strong><small>{product.vehicle} · {product.id}</small></span></span><strong>{money(product.price)}</strong><span>{product.stock}</span><span>{product.seller}</span><button className="row-remove" onClick={() => { void patchListing(product, { status: "archived" }, setListings); }}>Remove</button></div>)}</div></div>;
  if (activeTab === "Orders & transactions") return <><SettlementsPanel/><div className="metrics-grid"><MetricCard label="Orders tracked" value={String(demo.orders.length)} note="Orders recorded in this account" icon={Package} /><MetricCard label="Payment confirmations" value={String(demo.orders.filter((o) => o.status === "Paid").length)} note="Server-verified Paystack payments" icon={CreditCard} tone="gold" /><MetricCard label="Platform commission" value={demo.commissionPercent === null ? "Not set" : `${demo.commissionPercent}%`} note="Administrator-configured only" icon={CircleDollarSign} tone="blue" /><MetricCard label="Refunds / cancellations" value={String(demo.orders.filter((o) => o.status === "Cancelled").length)} note="Tracked separately" icon={Activity} tone="charcoal" /></div><OrdersTable role="admin" orders={demo.orders} onStatus={setOrderStatus} /></>;
  if (activeTab === "Commission settings") return <div className="panel-card commission-panel"><span className="commission-emblem"><CircleDollarSign size={24} /></span><span className="eyebrow">MARKETPLACE REVENUE</span><h2>Configure commission</h2><p>No commission rate is assumed. Set a rate to calculate order allocations.</p><form onSubmit={(e) => { e.preventDefault(); const value = commissionInput.trim() ? Number(commissionInput) : NaN; if (!Number.isFinite(value) || value < 0 || value > 100) { toast.error("Enter a commission between 0 and 100 percent."); return; } void marketplaceApi.patch<{commissionPercent:number}>("/api/marketplace/admin/commission",{commissionPercent:value}).then(({commissionPercent})=>{setCommissionValue(commissionPercent);updateDemo((state)=>({...state,commissionPercent}));toast.success("Commission setting saved by server")}).catch(error=>toast.error(error instanceof Error?error.message:"Commission could not be saved.")); }}><label>Platform commission <div className="commission-input-wrap"><input type="number" min="0" max="100" step="0.1" value={commissionInput} onChange={(e) => setCommissionInput(e.target.value)} placeholder="Enter a rate" /><span>%</span></div></label><button className="btn btn-primary" type="submit">Save setting <Check size={15} /></button></form>{demo.commissionPercent !== null && <div className="commission-preview"><strong>Example allocation on ₦100,000</strong><div><span>Order value</span><b>{money(100000)}</b></div><div><span>Platform commission ({demo.commissionPercent}%)</span><b>{money(100000 * demo.commissionPercent / 100)}</b></div><div><span>Payment fee</span><b>Not configured</b></div><div><span>Seller payout before fees</span><b>{money(100000 * (1 - demo.commissionPercent / 100))}</b></div><small>Illustrative arithmetic only. No payout schedule or gateway fees are configured.</small></div>}</div>;
  if (activeTab === "Reported issues") return <ReportsPanel />;
  return <><div className="admin-welcome-card"><div><span className="eyebrow eyebrow-light">A CLEAR VIEW OF THE MARKETPLACE</span><h2>Trust starts with the details.</h2><p>Review seller applications, listings and order records in one place.</p><button className="btn btn-lime" onClick={() => window.dispatchEvent(new CustomEvent("fixlink-admin-review"))}>Review applications <ArrowRight size={15} /></button></div><span className="admin-welcome-icon"><ShieldCheck size={46} strokeWidth={1.3} /></span><span className="admin-orbit admin-orbit-1" /><span className="admin-orbit admin-orbit-2" /></div><div className="metrics-grid admin-metrics"><MetricCard label="Registered users" value={adminMetrics ? String(adminMetrics.registeredUsers) : "—"} note="Current account count" icon={UserRound} /><MetricCard label="Seller applications" value={adminMetrics ? String(adminMetrics.pendingSellerApplications) : "—"} note="Awaiting review" icon={Store} tone="blue" /><MetricCard label="Active listings" value={adminMetrics ? String(adminMetrics.activeListings) : "—"} note="Active MongoDB listings" icon={Package} tone="gold" /><MetricCard label="Orders to monitor" value={adminMetrics ? String(adminMetrics.openOrders) : "—"} note="Open transactions" icon={Activity} tone="charcoal" /></div><div className="dashboard-columns"><div className="panel-card"><div className="panel-heading"><div><h2>Seller applications</h2><p>Check business details before approving.</p></div><button className="text-link" onClick={() => window.dispatchEvent(new CustomEvent("fixlink-admin-apps"))}>Review queue <ArrowRight size={14} /></button></div>{adminMetrics ? <SellerQueuePreview /> : <p role="status">Loading seller applications…</p>}</div><div className="panel-card admin-settings-summary"><div className="panel-heading"><div><h2>Commission record</h2><p>Rate requires admin configuration.</p></div><Settings size={18} /></div><strong>{demo.commissionPercent === null ? "No rate set" : `${demo.commissionPercent}%`}</strong><span>Total value · commission · fees · seller payout are separate records.</span><button className="btn btn-outline btn-small" onClick={() => window.dispatchEvent(new CustomEvent("fixlink-admin-commission"))}>Configure commission</button></div></div><AdminTabEventBridge setActiveTab={setActiveTab} /></>;
}

function SellerApplicationsPanel({ appFilter, setAppFilter }: { appFilter: string; setAppFilter: (value: string) => void }) {
  type Application = { id: string; businessName: string; registrationNumber?: string; status: string; submittedAt?: string; evidence?: Array<{id?:string;label:string;url?:string;mimeType?:string}> };
  const [applications,setApplications]=useState<Application[]>([]); const [loading,setLoading]=useState(true);
  const load=()=>marketplaceApi.get<{applications:Application[] }>("/api/marketplace/seller-applications/mine").then(({applications:rows})=>setApplications(rows||[])).catch(e=>toast.error(e instanceof Error?e.message:"Applications could not be loaded.")).finally(()=>setLoading(false));
  useEffect(()=>{void load()},[]);
  const decide=async(id:string,decision:"approved"|"rejected")=>{try{await marketplaceApi.patch(`/api/marketplace/admin/seller-applications/${encodeURIComponent(id)}`,{decision});setApplications(rows=>rows.map(a=>a.id===id?{...a,status:decision}:a));toast.success(`Application ${decision}`)}catch(e){toast.error(e instanceof Error?e.message:"Decision could not be saved.")}};
  const visible=applications.filter(a=>appFilter==="All applications"||appFilter==="Pending review"&&a.status==="pending"||appFilter==="Approved"&&a.status==="approved"||appFilter==="Rejected"&&a.status==="rejected");
  return <div className="panel-card"><div className="panel-heading"><div><h2>Seller applications</h2><p>Review submitted business information before enabling listings.</p></div><select className="compact-select" value={appFilter} onChange={e=>setAppFilter(e.target.value)}><option>Pending review</option><option>Approved</option><option>Rejected</option><option>All applications</option></select></div>{loading?<p role="status">Loading applications…</p>:<div className="admin-app-list">{visible.length?visible.map((a,i)=><div className="admin-app-card" key={a.id}><span className="admin-app-monogram">{a.businessName.slice(0,2).toUpperCase()}</span><div className="admin-app-info"><strong>{a.businessName}</strong><span>Registration: {a.registrationNumber||"Not provided"} · Submitted {a.submittedAt?new Date(a.submittedAt).toLocaleDateString():"date unavailable"}</span>{a.evidence?.map((ev,j)=><small key={j}>{ev.url ? <a href={ev.url} target="_blank" rel="noreferrer">{ev.label} (HTTPS link)</a> : <button className="text-link" onClick={async()=>{try{const href=await marketplaceApi.download(`/api/marketplace/admin/seller-applications/${encodeURIComponent(a.id)}/evidence/${encodeURIComponent(ev.id || String(j))}`);window.open(href,"_blank","noopener,noreferrer");}catch(e){toast.error(e instanceof Error?e.message:"Evidence could not be opened.")}}}>{ev.label} · Open authenticated file</button>}</small>)}</div><Pill tone={a.status==="approved"?"green":a.status==="rejected"?"gold":"blue"}>{a.status}</Pill><div className="admin-app-actions">{a.status!=="approved"&&<button className="btn btn-primary btn-small" onClick={()=>void decide(a.id,"approved")}>Approve</button>}{a.status!=="rejected"&&<button className="btn btn-outline btn-small" onClick={()=>void decide(a.id,"rejected")}>Reject</button>}</div><span className="admin-app-index">0{i+1}</span></div>):<EmptyState icon={Store} title="No applications in this view" text="No server-submitted applications match this filter." />}</div>}<div className="admin-disclaimer"><ShieldCheck size={16}/><span>Evidence links and files are available only to authorized reviewers.</span></div></div>;
}
function AdminTabEventBridge({ setActiveTab }: { setActiveTab: (tab: string) => void }) {
  useEffect(() => {
    const apps = () => setActiveTab("Seller applications"); const commission = () => setActiveTab("Commission settings");
    window.addEventListener("fixlink-admin-apps", apps); window.addEventListener("fixlink-admin-review", apps); window.addEventListener("fixlink-admin-commission", commission);
    return () => { window.removeEventListener("fixlink-admin-apps", apps); window.removeEventListener("fixlink-admin-review", apps); window.removeEventListener("fixlink-admin-commission", commission); };
  }, [setActiveTab]);
  return null;
}

function SettlementsPanel() {
 const [rows,setRows]=useState<any[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 useEffect(()=>{marketplaceApi.get<{settlements:any[]}>('/api/marketplace/seller-settlements').then(x=>setRows(x.settlements||[])).catch(e=>setError(e instanceof Error?e.message:"Settlement records could not be loaded.")).finally(()=>setLoading(false))},[]);
 return <div className="panel-card"><div className="panel-heading"><div><h2>Seller settlement ledger</h2><p>Accounting only; no transfer executed; gateway fees excluded.</p></div></div>{loading?<p role="status">Loading settlement records…</p>:error?<p role="alert">{error}</p>:rows.length?<div>{rows.map((r,i)=><div className="orders-table-row" key={r.id||i}><span>{r.orderReference||r.orderId} · {r.sellerName||"Seller"}</span><span>Gross {money(r.grossNaira||0)} · Commission {money(r.commissionNaira||0)} · Net due {money(r.sellerNetNaira||0)}</span><Pill tone="gold">{r.status||"payout_due_accounting_only"}</Pill></div>)}</div>:<EmptyState icon={CircleDollarSign} title="No settlement records" text="Eligible order allocations will appear here after payment confirmation."/>}<small>Accounting only; no transfer executed; gateway fees excluded.</small></div>
}

function SellerQueuePreview() {
  const [rows,setRows]=useState<Array<{id:string;businessName:string;status:string;submittedAt?:string}>>([]);
  useEffect(()=>{marketplaceApi.get<{applications:Array<{id:string;businessName:string;status:string;submittedAt?:string}>}>("/api/marketplace/seller-applications/mine").then(x=>setRows(x.applications||[])).catch(e=>toast.error(e instanceof Error?e.message:"Seller applications could not be loaded."))},[]);
  return rows.filter(x=>x.status==="pending").slice(0,3).map(x=><div className="admin-mini-app" key={x.id}><span className="admin-app-monogram">{x.businessName.slice(0,2).toUpperCase()}</span><span><strong>{x.businessName}</strong><small>{x.submittedAt?new Date(x.submittedAt).toLocaleDateString():"Submitted"}</small></span><Pill tone="blue">Review</Pill></div>);
}

function OrdersTable({ role, orders, onStatus }: { role: Role; orders: Order[]; onStatus: (id: string, status: Order["status"]) => void }) {
  const [checkingPayment, setCheckingPayment] = useState<string | null>(null);
  const recheckPayment = async (order: Order) => { if (!order.paymentReference || checkingPayment) return; setCheckingPayment(order.id); try { const result = await marketplaceApi.get<{paid:boolean}>(`/api/marketplace/payments/verify/${encodeURIComponent(order.paymentReference)}`); if (result.paid) { setOrderRows(rows => rows.map(row => row.id === order.id ? {...row,status:"Paid"} : row)); toast.success("Payment confirmed", { description: "Your order status has been updated." }); } } catch (e) { const status = (e as {status?:number})?.status; if (status === 409) toast.info("Payment is still pending", {description:"Check again after completing payment."}); else toast.error(e instanceof Error ? e.message : "Payment could not be checked."); } finally { setCheckingPayment(null); } };
  const editable = role === "seller" || role === "admin";
  const [orderRows, setOrderRows] = useState(orders);
  useEffect(() => setOrderRows(orders), [orders]);
  const updateLine = async (order: Order, item: NonNullable<Order["items"]>[number], status: string) => {
    try { await marketplaceApi.patch(`/api/marketplace/orders/${encodeURIComponent((order as any)._id || order.id)}/items/${encodeURIComponent(item.itemId)}/fulfillment`, {status});
      setOrderRows(rows=>rows.map(row=>row.id===order.id?{...row,items:(row.items||[]).map(x=>x.itemId===item.itemId?{...x,status}:x)}:row)); toast.success("Item fulfillment updated");
    } catch(error) { toast.error(error instanceof Error?error.message:"Item status could not be updated."); }
  };
  return <div className="panel-card"><div className="panel-heading"><div><h2>{role === "seller" ? "Orders to fulfil" : role === "admin" ? "Order & transaction records" : "Your order history"}</h2><p>{editable?"Update each order item independently.":"Follow order progress and seller fulfilment."}</p></div><Pill tone="blue">{orderRows.length} orders</Pill></div>{orderRows.length ? <div className="orders-table">{orderRows.map(order=><article className="orders-table-row" key={order.id}><div><strong>{order.id}</strong><small>{order.seller} · {order.method} · {order.placedAt}</small></div><div>{(order.items||[]).map(item=><div key={item.itemId} className="order-line-item"><span>{item.quantity} × {item.name} · {money(item.unitPrice)}</span><Pill tone={item.status==="Completed"?"green":"blue"}>{item.status}</Pill>{editable&&<select aria-label={`Update ${item.name} fulfillment`} value={item.status} onChange={e=>void updateLine(order,item,e.target.value)}>{["Processing","Completed","Cancelled"].map(x=><option key={x}>{x}</option>)}</select>}{(role==="buyer"||role==="mechanic")&&item.status==="Completed"&&<ReviewPanel targetType="product" targetId={item.productId} eligibilityId={order.reference}/>}</div>)}</div><strong>{money(order.total)}</strong>{(role === "buyer" || role === "mechanic") && order.status === "Pending Payment" && order.paymentReference && <button className="btn btn-outline btn-small" disabled={checkingPayment === order.id} onClick={() => void recheckPayment(order)}>{checkingPayment === order.id ? "Checking…" : "Recheck payment"}</button>}</article>)}</div> : <EmptyState icon={Package} title="No orders to show" text="New order records appear here as buyers complete checkout." />}{role === "admin" && <div className="admin-disclaimer"><CreditCard size={15} /> Only provider-verified successful payments are marked paid.</div>}</div>;
}

function MessagesPanel({ demo: _demo, onMessages: _onMessages, updateDemo: _updateDemo }: { demo: DemoState; onMessages: (seller?: string) => void; updateDemo: (updater: (state: DemoState) => DemoState) => void }) {
  type Conversation = { id: string; participants: { email: string; name: string }[]; participantEmails: string[]; lastMessage?: string; updatedAt?: string };
  type ServerMessage = { id: string; senderEmail: string; senderName: string; body: string; createdAt: string };
  const [conversations, setConversations] = useState<Conversation[]>([]); const [selected, setSelected] = useState(""); const [messages, setMessages] = useState<ServerMessage[]>([]); const [draft, setDraft] = useState(""); const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [sending, setSending] = useState(false);
  const [myEmail, setMyEmail] = useState("");
  const loadConversations = () => marketplaceApi.get<{ conversations: Conversation[] }>("/api/marketplace/conversations").then(({ conversations: rows }) => { setConversations(rows || []); setSelected((current) => current || rows?.[0]?.id || ""); }).catch((e) => setError(e instanceof Error ? e.message : "Conversations could not be loaded.")).finally(() => setLoading(false));
  useEffect(() => { void loadConversations(); marketplaceApi.get<{ account: { email: string } | null }>("/api/marketplace/auth/me").then(({ account }) => setMyEmail(account?.email.toLowerCase() || "")).catch(() => undefined); }, []);
  useEffect(() => { if (!selected) { setMessages([]); return; } let live = true; setLoading(true); marketplaceApi.get<{ messages: ServerMessage[] }>(`/api/marketplace/conversations/${encodeURIComponent(selected)}/messages`).then(({ messages: rows }) => { if (live) setMessages(rows || []); }).catch((e) => { if (live) setError(e instanceof Error ? e.message : "Messages could not be loaded."); }).finally(() => { if (live) setLoading(false); }); return () => { live = false; }; }, [selected]);
  const active = conversations.find((item) => item.id === selected); const peer = active?.participants.find((p) => p.email.toLowerCase() !== myEmail); const peerName = peer?.name || peer?.email || "Conversation";
  const startFromContext = async (contextType: string, contextId: string) => { try { const { conversation } = await marketplaceApi.post<{ conversation: Conversation }>("/api/marketplace/conversations", { contextType, contextId }); await loadConversations(); setSelected(conversation.id); } catch (e) { toast.error(e instanceof Error ? e.message : "Conversation could not be started."); } };
  useEffect(() => {
    const params = new URLSearchParams(window.location.search); const type = params.get("contextType"); const id = params.get("contextId");
    if (!type || !id) return;
    let started = false;
    const startWhenAuthenticated = () => {
      if (started) return;
      void marketplaceApi.get<{account:{email:string}|null}>("/api/marketplace/auth/me").then(({account}) => {
        if (!account || started) return;
        started = true; setMyEmail(account.email.toLowerCase()); void startFromContext(type, id);
        window.history.replaceState({}, "", window.location.pathname);
      }).catch(() => undefined);
    };
    window.addEventListener("fixlink-authenticated", startWhenAuthenticated);
    startWhenAuthenticated();
    return () => window.removeEventListener("fixlink-authenticated", startWhenAuthenticated);
  }, []);
  const send = async (event: React.FormEvent) => { event.preventDefault(); const body = draft.trim(); if (!body || !selected || sending) return; setSending(true); try { const { message } = await marketplaceApi.post<{ message: ServerMessage }>(`/api/marketplace/conversations/${encodeURIComponent(selected)}/messages`, { body }); setMessages((rows) => [...rows, message]); setDraft(""); } catch (e) { toast.error(e instanceof Error ? e.message : "Message could not be sent."); } finally { setSending(false); } };
  return <div className="messages-panel"><aside className="conversation-list"><div className="conversation-heading"><div><h2>Conversations</h2><p>{conversations.length} conversations</p></div></div><p className="conversation-context-hint">Start a chat from a part listing, booking, quote or order.</p>{conversations.map((item) => { const p = item.participants.find((v) => v.email.toLowerCase() !== myEmail); const name = p?.name || p?.email || "Participant"; return <button className={selected === item.id ? "conversation-item conversation-active" : "conversation-item"} key={item.id} onClick={() => setSelected(item.id)}><span className="conversation-avatar">{name.slice(0, 2).toUpperCase()}</span><span><strong>{name}</strong><small>{item.lastMessage || "Start a conversation"}</small></span></button>; })}{!loading && !conversations.length && <p>No conversations yet. Open a marketplace record and choose its contact action to start one.</p>}</aside><section className="chat-pane"><div className="chat-header"><span className="conversation-avatar">{peerName.slice(0, 2).toUpperCase()}</span><div><strong>{peerName}</strong><small>FixLink marketplace participant</small></div></div><div className="chat-messages" aria-live="polite">{loading ? <p role="status">Loading conversation…</p> : error ? <p role="alert">{error}</p> : messages.length ? messages.map((message) => { const mine = message.senderEmail?.toLowerCase() === myEmail; return <div className={`chat-message ${mine ? "chat-mine" : ""}`} key={message.id}><p>{message.body}</p><small>{mine ? "You" : message.senderName} · {new Date(message.createdAt).toLocaleString()}</small></div>; }) : <div className="chat-empty"><MessageCircle size={23} /><strong>Start a conversation</strong><span>Messages are saved to your FixLink account.</span></div>}</div><form className="chat-composer" onSubmit={send}><input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Write a message…" disabled={!selected || sending} /><button className="btn btn-primary" type="submit" aria-label="Send message" disabled={!selected || sending || !draft.trim()}><Send size={16} /></button></form></section></div>;
}


function SavedPartsPanel() {
  const [items, setItems] = useState<Product[]>([]); const [loading, setLoading] = useState(true);
  useEffect(() => { let live = true; marketplaceApi.get<{ savedParts: Array<{ productId: string }> }>("/api/marketplace/saved-parts").then(async ({ savedParts }) => { const { products } = await marketplaceApi.get<{ products: Product[] }>("/api/marketplace/products"); if (live) { const ids = new Set((savedParts || []).map((x) => x.productId)); setItems((products || []).filter((p) => ids.has(p.id))); } }).catch((e) => toast.error(e instanceof Error ? e.message : "Saved parts could not be loaded.")).finally(() => setLoading(false)); return () => { live = false; }; }, []);
  return <div className="panel-card"><div className="panel-heading"><div><h2>Saved parts</h2><p>Your saved items, loaded from your FixLink account.</p></div></div>{loading ? <p role="status">Loading saved parts…</p> : items.length ? <div className="products-grid">{items.map((p) => <ProductCard key={p.id} product={p} onDetails={() => {}} onAdd={() => {}} isSaved onSave={() => { void marketplaceApi.delete(`/api/marketplace/saved-parts/${encodeURIComponent(p.id)}`).then(() => setItems((rows) => rows.filter((x) => x.id !== p.id))).catch((e) => toast.error(e instanceof Error ? e.message : "Could not remove saved part.")); }} />)}</div> : <EmptyState icon={Heart} title="No saved parts yet" text="Use the save icon on a listing to keep parts in one place." action="Browse parts" onAction={() => window.location.href = "/parts"} />}</div>;
}
function ProfileSettingsPanel() {
  const [profile, setProfile] = useState({ name: "", phone: "", location: "" }); const [loading, setLoading] = useState(true);
  useEffect(() => { let live = true; marketplaceApi.get<{ profile: { name?: string; phone?: string; location?: string } }>("/api/marketplace/profile").then(({ profile: p }) => { if (live) setProfile({ name: p.name || "", phone: p.phone || "", location: p.location || "" }); }).catch((e) => toast.error(e instanceof Error ? e.message : "Profile could not be loaded.")).finally(() => setLoading(false)); return () => { live = false; }; }, []);
  return <div className="panel-card profile-demo-card"><div className="panel-heading"><div><h2>Profile settings</h2><p>Update account details.</p></div><Pill tone="blue">Account</Pill></div>{loading ? <p role="status">Loading profile…</p> : <form className="profile-fields" onSubmit={(e) => { e.preventDefault(); void marketplaceApi.patch("/api/marketplace/profile", profile).then(() => toast.success("Profile updated by server")).catch((err) => toast.error(err instanceof Error ? err.message : "Profile update failed.")); }}><label>Name<input required minLength={2} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label><label>Phone<input value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} /></label><label>Location<input value={profile.location} onChange={(e) => setProfile({ ...profile, location: e.target.value })} /></label><button className="btn btn-primary" type="submit">Save profile</button></form>}</div>;
}
function NotificationsPopover({ onClose }: { onClose: () => void }) {
  type Notice = { id: string; title: string; message: string; read: boolean }; const [rows, setRows] = useState<Notice[]>([]);
  useEffect(() => { marketplaceApi.get<{ notifications: Notice[] }>("/api/marketplace/notifications").then(({ notifications }) => setRows(notifications || [])).catch((e) => toast.error(e instanceof Error ? e.message : "Notifications could not be loaded.")); }, []);
  return <div className="notification-popover"><div className="notification-head"><strong>Notifications</strong><button onClick={onClose}><X size={15} /></button></div>{rows.length ? rows.map((n) => <button className="notification-item" key={n.id} onClick={() => void marketplaceApi.patch(`/api/marketplace/notifications/${encodeURIComponent(n.id)}/read`, {}).then(() => setRows((xs) => xs.map((x) => x.id === n.id ? { ...x, read: true } : x))).catch((e) => toast.error(e instanceof Error ? e.message : "Could not mark notification read."))}><span className="notification-icon"><Bell size={16} /></span><span><strong>{n.title}{n.read ? "" : " · New"}</strong><small>{n.message}</small></span></button>) : <p className="notification-item">No notifications yet.</p>}</div>;
}

function ReportForm({targetId}:{targetId:string}){return <details className="panel-card"><summary>Report this listing</summary><form className="stacked-form" onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);void marketplaceApi.post("/api/marketplace/reports",{category:String(d.get("category")),description:String(d.get("description")),targetId}).then(()=>{toast.success("Report submitted to FixLink");e.currentTarget.reset()}).catch(err=>toast.error(err instanceof Error?err.message:"Report could not be submitted."))}}><label>Category<select name="category"><option>Incorrect listing</option><option>Suspected counterfeit</option><option>Seller conduct</option><option>Other</option></select></label><label>Description<textarea name="description" required maxLength={2000}/></label><button className="btn btn-outline" type="submit">Submit report</button></form></details>}
function ReportsPanel(){type R={reporterRole:string;category:string;description:string;targetId:string;status:string;createdAt:string};const [rows,setRows]=useState<R[]>([]);const [loading,setLoading]=useState(true);useEffect(()=>{marketplaceApi.get<{reports:R[]}>("/api/marketplace/reports").then(({reports})=>setRows(reports||[])).catch(e=>toast.error(e instanceof Error?e.message:"Reports could not be loaded.")).finally(()=>setLoading(false))},[]);return <div className="panel-card"><div className="panel-heading"><div><h2>Reported issues</h2><p>Reports submitted to marketplace operations.</p></div></div>{loading?<p role="status">Loading reports…</p>:rows.length?rows.map((r,i)=><article className="admin-app-card" key={`${r.targetId}-${i}`}><div className="admin-app-info"><strong>{r.category} · {r.status}</strong><span>Target: {r.targetId||"General"} · {r.reporterRole} · {new Date(r.createdAt).toLocaleString()}</span><p>{r.description}</p></div></article>):<EmptyState icon={Bell} title="No reports yet" text="Submitted marketplace reports will appear here." />}</div>}
