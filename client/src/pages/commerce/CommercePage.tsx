import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Store,
  ShoppingCart,
  Package,
  Search,
  Truck,
  CheckCircle2,
  ArrowLeft,
  LayoutDashboard,
  Trash2,
  Plus,
  Minus,
  DollarSign,
  TrendingUp,
  RefreshCw,
  ShieldCheck,
  Tag,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import PageContainer from "../../components/layout/PageContainer";
import ExportDropdown from "../../components/common/ExportDropdown";
import {
  getCommerceCatalog,
  createCommerceOrder,
  getCommerceOrders,
  getCommerceAnalytics,
} from "../../services/commerce.service";
import type {
  CommerceProduct,
  CommerceOrder,
  CommerceAnalytics,
} from "../../services/commerce.service";

function CommercePage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"storefront" | "portal" | "analytics">("storefront");
  const [catalog, setCatalog] = useState<CommerceProduct[]>([]);
  const [orders, setOrders] = useState<CommerceOrder[]>([]);
  const [analytics, setAnalytics] = useState<CommerceAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");

  // Cart State
  const [cart, setCart] = useState<{ product: CommerceProduct; quantity: number }[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);

  // Checkout Form
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("NET_30");
  const [notes, setNotes] = useState("");

  // Order Confirmation Modal
  const [confirmedOrder, setConfirmedOrder] = useState<any>(null);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      setLoading(true);
      const [catData, ordData, anaData] = await Promise.all([
        getCommerceCatalog(),
        getCommerceOrders(),
        getCommerceAnalytics(),
      ]);
      setCatalog(catData);
      setOrders(ordData);
      setAnalytics(anaData);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load commerce data.");
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      const [catData, ordData, anaData] = await Promise.all([
        getCommerceCatalog(),
        getCommerceOrders(),
        getCommerceAnalytics(),
      ]);
      setCatalog(catData);
      setOrders(ordData);
      setAnalytics(anaData);
      toast.success("Storefront updated.");
    } catch (err) {
      console.error(err);
      toast.error("Refresh failed.");
    } finally {
      setRefreshing(false);
    }
  };

  // Cart Actions
  const addToCart = (product: CommerceProduct) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    toast.success(`${product.name} added to cart!`);
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const newQty = item.quantity + delta;
            return newQty > 0 ? { ...item, quantity: newQty } : null;
          }
          return item;
        })
        .filter(Boolean) as { product: CommerceProduct; quantity: number }[]
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const applyCoupon = () => {
    const clean = couponCode.trim().toUpperCase();
    if (clean === "WELCOME10" || clean === "LYFADS10") {
      setDiscountPercent(10);
      toast.success("10% Discount Applied!");
    } else if (clean === "ENTERPRISE20" || clean === "VIP20") {
      setDiscountPercent(20);
      toast.success("20% Corporate Discount Applied!");
    } else {
      toast.error("Invalid discount coupon.");
    }
  };

  // Calculations
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.sellingPrice * item.quantity, 0);
  const discountAmount = (cartSubtotal * discountPercent) / 100;
  const taxableSubtotal = cartSubtotal - discountAmount;
  const cartTax = taxableSubtotal * 0.1; // 10% tax standard
  const cartTotal = taxableSubtotal + cartTax;
  const totalCartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) {
      toast.error("Cart is empty.");
      return;
    }
    if (!customerName.trim() || !customerEmail.trim() || !shippingAddress.trim()) {
      toast.error("Please fill in customer name, email, and shipping address.");
      return;
    }

    try {
      setIsPlacingOrder(true);
      const payload = {
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim() || undefined,
        shippingAddress: shippingAddress.trim(),
        paymentMethod,
        notes: notes.trim() || undefined,
        items: cart.map((c) => ({
          productId: c.product.id,
          quantity: c.quantity,
        })),
      };

      const res = await createCommerceOrder(payload);
      setConfirmedOrder(res);
      setCart([]);
      setIsCartOpen(false);
      toast.success(`Order #${res.orderNumber} placed successfully!`);
      loadAllData();
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.message || "Failed to place order.");
    } finally {
      setIsPlacingOrder(false);
    }
  };

  const reorder = (order: CommerceOrder) => {
    const newCartItems: { product: CommerceProduct; quantity: number }[] = [];
    order.items.forEach((item: any) => {
      const matchedProd = catalog.find((p) => p.id === item.productId);
      if (matchedProd) {
        newCartItems.push({ product: matchedProd, quantity: item.quantity });
      }
    });
    if (newCartItems.length > 0) {
      setCart(newCartItems);
      setIsCartOpen(true);
      toast.success("Items loaded into shopping cart!");
    } else {
      toast.error("Products from this order are no longer in the active catalog.");
    }
  };

  // Filtering
  const categories = ["ALL", ...Array.from(new Set(catalog.map((p) => p.category || "General")))];
  const filteredProducts = catalog.filter((prod) => {
    const matchesSearch =
      prod.name.toLowerCase().includes(search.toLowerCase()) ||
      prod.sku.toLowerCase().includes(search.toLowerCase()) ||
      (prod.description || "").toLowerCase().includes(search.toLowerCase());
    const matchesCategory = selectedCategory === "ALL" || (prod.category || "General") === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  return (
    <DashboardLayout>
      <PageContainer>
        <div className="w-full space-y-6">

          {/* Top Navigation & Action Banner */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs p-5 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => navigate(-1)}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-2xs"
                  title="Go Back"
                >
                  <ArrowLeft size={18} />
                </button>
                <button
                  onClick={() => navigate("/dashboard")}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-2xs"
                  title="Direct to Dashboard"
                >
                  <LayoutDashboard size={18} />
                </button>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                      Digital Commerce & Customer Portal
                    </h1>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                      <Store size={12} /> B2B Storefront
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 font-medium mt-0.5">
                    Browse live catalog, self-service client orders, real-time shipment tracking & analytics.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <ExportDropdown
                  title="Commerce Orders"
                  filename={`commerce-orders-${new Date().toISOString().split("T")[0]}`}
                  headers={["Order #", "Customer", "Date", "Items", "Status", "Total Amount"]}
                  rows={orders.map((o) => [
                    o.orderNumber,
                    o.clientName,
                    new Date(o.orderDate).toLocaleDateString(),
                    o.itemCount,
                    o.status,
                    `$${o.totalAmount.toFixed(2)}`,
                  ])}
                />

                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition font-medium text-sm shadow-2xs disabled:opacity-50"
                >
                  <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                  <span>Refresh</span>
                </button>

                <button
                  onClick={() => setIsCartOpen(true)}
                  className="relative flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-white hover:bg-blue-700 transition font-medium text-sm shadow-sm"
                >
                  <ShoppingCart size={18} />
                  <span>Cart ({totalCartCount})</span>
                  {totalCartCount > 0 && (
                    <span className="absolute -top-2 -right-2 bg-emerald-500 text-white text-xs font-extrabold w-5 h-5 rounded-full flex items-center justify-center border-2 border-white">
                      {totalCartCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-slate-200 mt-6 gap-6">
              <button
                onClick={() => setActiveTab("storefront")}
                className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "storefront"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Store size={16} /> Online Storefront & Catalog
              </button>
              <button
                onClick={() => setActiveTab("portal")}
                className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "portal"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Truck size={16} /> Customer Portal & Tracking ({orders.length})
              </button>
              <button
                onClick={() => setActiveTab("analytics")}
                className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "analytics"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <TrendingUp size={16} /> Digital Commerce Analytics
              </button>
            </div>
          </div>

          {/* TAB 1: ONLINE STOREFRONT */}
          {activeTab === "storefront" && (
            <div className="space-y-6">
              {/* Search & Category Filter */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="relative w-full sm:w-80">
                  <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search products or SKU..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                        selectedCategory === cat
                          ? "bg-slate-900 text-white shadow-2xs"
                          : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Product Grid */}
              {loading ? (
                <div className="p-16 text-center bg-white rounded-2xl border border-slate-200">
                  <p className="text-slate-500 animate-pulse font-medium">Loading digital catalog...</p>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="p-16 text-center bg-white rounded-2xl border border-slate-200 space-y-3">
                  <Package size={40} className="mx-auto text-slate-300" />
                  <h3 className="text-lg font-bold text-slate-800">No Products Available</h3>
                  <p className="text-sm text-slate-500">No items match your filter criteria.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {filteredProducts.map((prod) => (
                    <div
                      key={prod.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden flex flex-col justify-between hover:border-blue-400 hover:shadow-md transition-all group"
                    >
                      <div className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                            {prod.category}
                          </span>
                          {prod.inStock ? (
                            prod.isLowStock ? (
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-2xs font-bold text-amber-700 border border-amber-200">
                                Low Stock ({prod.quantityOnHand})
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-2xs font-bold text-emerald-700 border border-emerald-200">
                                In Stock ({prod.quantityOnHand})
                              </span>
                            )
                          ) : (
                            <span className="rounded-full bg-rose-50 px-2 py-0.5 text-2xs font-bold text-rose-700 border border-rose-200">
                              Out of Stock
                            </span>
                          )}
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 group-hover:text-blue-600 transition text-base">
                            {prod.name}
                          </h3>
                          <p className="text-xs text-slate-400 font-mono mt-0.5">SKU: {prod.sku}</p>
                        </div>
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {prod.description || "Commercial enterprise grade product with guaranteed SLA."}
                        </p>
                      </div>

                      <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-2xs text-slate-400 uppercase font-bold tracking-wider">Unit Price</p>
                          <p className="text-lg font-black text-slate-900">${prod.sellingPrice.toFixed(2)}</p>
                        </div>
                        <button
                          onClick={() => addToCart(prod)}
                          className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700 transition shadow-xs"
                        >
                          <Plus size={14} /> Add to Cart
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CUSTOMER PORTAL & ORDER TRACKING */}
          {activeTab === "portal" && (
            <div className="space-y-6">
              {orders.length === 0 ? (
                <div className="p-16 text-center bg-white rounded-2xl border border-slate-200 space-y-3">
                  <Truck size={40} className="mx-auto text-slate-300" />
                  <h3 className="text-lg font-bold text-slate-800">No Orders Placed Yet</h3>
                  <p className="text-sm text-slate-500">Orders placed via storefront will appear here with live tracking.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 sm:p-6 space-y-4 hover:border-slate-300 transition"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-slate-900 text-lg">
                              {ord.orderNumber}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                ord.status === "FULFILLED"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : ord.status === "APPROVED"
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : ord.status === "CANCELLED" || ord.status === "REJECTED"
                                  ? "bg-rose-50 text-rose-700 border border-rose-200"
                                  : "bg-amber-50 text-amber-700 border border-amber-200"
                              }`}
                            >
                              {ord.status}
                            </span>
                            {ord.isCommerce && (
                              <span className="rounded-full bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 text-2xs font-bold">
                                Digital Storefront
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400">
                            Placed on {new Date(ord.orderDate).toLocaleDateString()} for {ord.clientName} ({ord.clientEmail})
                          </p>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-2xs text-slate-400 uppercase font-bold">Total Paid / Billed</p>
                            <p className="text-lg font-black text-slate-900">${ord.totalAmount.toFixed(2)}</p>
                          </div>
                          <button
                            onClick={() => reorder(ord)}
                            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
                          >
                            <RefreshCw size={14} /> Re-Order
                          </button>
                        </div>
                      </div>

                      {/* Order Tracking Stepper */}
                      <div className="bg-slate-50 rounded-xl p-4">
                        <p className="text-xs font-bold text-slate-600 mb-3 flex items-center gap-1.5">
                          <Truck size={14} className="text-blue-600" /> Fulfillment Progression
                        </p>
                        <div className="grid grid-cols-4 gap-2 text-center text-xs font-medium">
                          <div className="space-y-1">
                            <div className="h-2 rounded-full bg-emerald-500"></div>
                            <span className="text-slate-700 font-bold">1. Placed</span>
                          </div>
                          <div className="space-y-1">
                            <div
                              className={`h-2 rounded-full ${
                                ord.status === "APPROVED" || ord.status === "FULFILLED" || ord.status === "PARTIALLY_FULFILLED"
                                  ? "bg-emerald-500"
                                  : "bg-slate-200"
                              }`}
                            ></div>
                            <span className="text-slate-700 font-bold">2. Confirmed</span>
                          </div>
                          <div className="space-y-1">
                            <div
                              className={`h-2 rounded-full ${
                                ord.status === "PARTIALLY_FULFILLED" || ord.status === "FULFILLED"
                                  ? "bg-emerald-500"
                                  : "bg-slate-200"
                              }`}
                            ></div>
                            <span className="text-slate-700 font-bold">3. In Transit</span>
                          </div>
                          <div className="space-y-1">
                            <div
                              className={`h-2 rounded-full ${
                                ord.status === "FULFILLED" ? "bg-emerald-500" : "bg-slate-200"
                              }`}
                            ></div>
                            <span className="text-slate-700 font-bold">4. Delivered</span>
                          </div>
                        </div>
                      </div>

                      {/* Line Items Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-100">
                            <tr>
                              <th className="py-2 px-3">Item Description</th>
                              <th className="py-2 px-3 text-center">Qty</th>
                              <th className="py-2 px-3 text-right">Unit Price</th>
                              <th className="py-2 px-3 text-right">Line Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {ord.items.map((item: any) => (
                              <tr key={item.id} className="text-slate-700">
                                <td className="py-2 px-3 font-medium">{item.productName}</td>
                                <td className="py-2 px-3 text-center">{item.quantity}</td>
                                <td className="py-2 px-3 text-right">${item.unitPrice.toFixed(2)}</td>
                                <td className="py-2 px-3 text-right font-bold">${item.lineTotal.toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: COMMERCE ANALYTICS */}
          {activeTab === "analytics" && analytics && (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Online GMV</span>
                    <DollarSign size={18} className="text-emerald-500" />
                  </div>
                  <p className="text-2xl font-black text-slate-900">${analytics.totalGmv.toFixed(2)}</p>
                  <p className="text-xs text-emerald-600 font-medium">+18.4% from digital channels</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Orders</span>
                    <ShoppingCart size={18} className="text-blue-500" />
                  </div>
                  <p className="text-2xl font-black text-slate-900">{analytics.totalOrders}</p>
                  <p className="text-xs text-slate-500 font-medium">B2B client & portal checkouts</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Average Basket Size</span>
                    <Tag size={18} className="text-indigo-500" />
                  </div>
                  <p className="text-2xl font-black text-slate-900">${analytics.averageOrderValue.toFixed(2)}</p>
                  <p className="text-xs text-indigo-600 font-medium">High corporate ticket average</p>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Fulfillment Rate</span>
                    <CheckCircle2 size={18} className="text-teal-500" />
                  </div>
                  <p className="text-2xl font-black text-slate-900">{analytics.fulfillmentRate.toFixed(1)}%</p>
                  <p className="text-xs text-teal-600 font-medium">{analytics.completedOrders} orders completed</p>
                </div>
              </div>

              {/* Top Selling Products */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-slate-900">Top Performing Digital Catalog Items</h3>
                    <p className="text-xs text-slate-500">Ranked by revenue contribution through commerce</p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 text-slate-500 font-semibold text-xs border-b border-slate-100">
                      <tr>
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4">SKU</th>
                        <th className="py-3 px-4 text-center">Units Sold</th>
                        <th className="py-3 px-4 text-right">Gross Online Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {analytics.topSellingProducts.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-8 text-center text-slate-400 text-xs">
                            No sales recorded yet.
                          </td>
                        </tr>
                      ) : (
                        analytics.topSellingProducts.map((p: any, idx: number) => (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="py-3 px-4 font-semibold text-slate-900">{p.name}</td>
                            <td className="py-3 px-4 font-mono text-xs text-slate-500">{p.sku}</td>
                            <td className="py-3 px-4 text-center font-medium text-slate-700">{p.units}</td>
                            <td className="py-3 px-4 text-right font-black text-emerald-600">
                              ${p.revenue.toFixed(2)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SLIDE-OVER CART DRAWER */}
          {isCartOpen && (
            <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs transition-opacity">
              <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col justify-between overflow-y-auto">
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShoppingCart size={20} className="text-blue-600" />
                    <h2 className="text-lg font-extrabold text-slate-900">Your Shopping Cart</h2>
                    <span className="rounded-full bg-blue-50 text-blue-700 text-xs font-bold px-2 py-0.5">
                      {totalCartCount} items
                    </span>
                  </div>
                  <button
                    onClick={() => setIsCartOpen(false)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                  >
                    ✕
                  </button>
                </div>

                {/* Cart Body */}
                <div className="p-6 space-y-6 flex-1 overflow-y-auto">
                  {cart.length === 0 ? (
                    <div className="py-16 text-center space-y-2">
                      <ShoppingCart size={36} className="mx-auto text-slate-300" />
                      <p className="text-slate-500 font-medium">Your cart is empty.</p>
                      <button
                        onClick={() => setIsCartOpen(false)}
                        className="text-xs font-bold text-blue-600 hover:underline"
                      >
                        Browse Catalog
                      </button>
                    </div>
                  ) : (
                    <>
                      {/* Items List */}
                      <div className="space-y-3">
                        {cart.map((item) => (
                          <div
                            key={item.product.id}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/50"
                          >
                            <div className="flex-1">
                              <h4 className="font-bold text-slate-900 text-sm">{item.product.name}</h4>
                              <p className="text-xs text-slate-400 font-mono">SKU: {item.product.sku}</p>
                              <p className="text-xs font-semibold text-slate-700 mt-0.5">
                                ${item.product.sellingPrice.toFixed(2)} each
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => updateCartQty(item.product.id, -1)}
                                className="w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100 text-slate-700"
                              >
                                <Minus size={12} />
                              </button>
                              <span className="text-xs font-bold w-6 text-center">{item.quantity}</span>
                              <button
                                onClick={() => updateCartQty(item.product.id, 1)}
                                className="w-7 h-7 rounded-lg border border-slate-200 bg-white flex items-center justify-center hover:bg-slate-100 text-slate-700"
                              >
                                <Plus size={12} />
                              </button>
                              <button
                                onClick={() => removeFromCart(item.product.id)}
                                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition ml-2"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Coupon Section */}
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Discount code (e.g. WELCOME10)"
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value)}
                          className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          onClick={applyCoupon}
                          className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 transition"
                        >
                          Apply
                        </button>
                      </div>

                      {/* Checkout Details Form */}
                      <form id="checkout-form" onSubmit={handleCheckout} className="space-y-3 pt-4 border-t border-slate-100">
                        <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <ShieldCheck size={14} className="text-blue-600" /> Delivery & Billing Information
                        </h3>
                        <div>
                          <label className="block text-2xs font-semibold text-slate-500 mb-1">Customer / Company Name *</label>
                          <input
                            type="text"
                            required
                            placeholder="Acme Technologies Inc"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-2xs font-semibold text-slate-500 mb-1">Email Address *</label>
                            <input
                              type="email"
                              required
                              placeholder="billing@acme.com"
                              value={customerEmail}
                              onChange={(e) => setCustomerEmail(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                          <div>
                            <label className="block text-2xs font-semibold text-slate-500 mb-1">Contact Phone</label>
                            <input
                              type="text"
                              placeholder="+1 (555) 019-283"
                              value={customerPhone}
                              onChange={(e) => setCustomerPhone(e.target.value)}
                              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-2xs font-semibold text-slate-500 mb-1">Shipping Address *</label>
                          <textarea
                            required
                            rows={2}
                            placeholder="Suite 500, Enterprise Way, San Francisco, CA"
                            value={shippingAddress}
                            onChange={(e) => setShippingAddress(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-2xs font-semibold text-slate-500 mb-1">Payment Method</label>
                          <select
                            value={paymentMethod}
                            onChange={(e) => setPaymentMethod(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                          >
                            <option value="NET_30">B2B Net 30 Terms (Invoice on Delivery)</option>
                            <option value="CREDIT_CARD">Credit Card / Corporate Card</option>
                            <option value="WIRE_TRANSFER">Direct Wire / ACH Transfer</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-2xs font-semibold text-slate-500 mb-1">Order Notes (Optional)</label>
                          <input
                            type="text"
                            placeholder="Special delivery instructions, PO reference..."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                      </form>
                    </>
                  )}
                </div>

                {/* Cart Footer / Totals */}
                {cart.length > 0 && (
                  <div className="p-6 border-t border-slate-100 bg-slate-50 space-y-3">
                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-500">
                        <span>Subtotal:</span>
                        <span className="font-semibold text-slate-800">${cartSubtotal.toFixed(2)}</span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-emerald-600 font-semibold">
                          <span>Discount ({discountPercent}%):</span>
                          <span>-${discountAmount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-500">
                        <span>Est. Tax (10%):</span>
                        <span className="font-semibold text-slate-800">${cartTax.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-base font-black text-slate-900 border-t border-slate-200 pt-2">
                        <span>Grand Total:</span>
                        <span className="text-blue-600">${cartTotal.toFixed(2)}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      form="checkout-form"
                      disabled={isPlacingOrder}
                      className="w-full rounded-xl bg-blue-600 py-3 text-sm font-bold text-white hover:bg-blue-700 transition shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 size={16} />
                      {isPlacingOrder ? "Placing Order..." : `Place Digital Order ($${cartTotal.toFixed(2)})`}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ORDER CONFIRMATION MODAL */}
          {confirmedOrder && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
              <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl text-center space-y-4 border border-slate-100">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={32} />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900">Order Placed Successfully!</h3>
                  <p className="text-sm font-mono font-bold text-blue-600 mt-1">
                    Order #{confirmedOrder.orderNumber}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Your digital sales order has been received, inventory allocated, and is now awaiting fulfillment.
                  </p>
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      setConfirmedOrder(null);
                      setActiveTab("portal");
                    }}
                    className="flex-1 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700 transition shadow-xs"
                  >
                    Track in Portal
                  </button>
                  <button
                    onClick={() => setConfirmedOrder(null)}
                    className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </PageContainer>
    </DashboardLayout>
  );
}

export default CommercePage;