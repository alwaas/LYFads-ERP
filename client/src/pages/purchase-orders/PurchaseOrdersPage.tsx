import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Plus,
  Search,
  RefreshCw,
  ChevronLeft,
  LayoutDashboard,
  ShoppingCart,
  FileSpreadsheet,
  DollarSign,
  CheckCircle2,
  Clock,
  Trash2,
  Award,
  Store,
  ShieldCheck,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import PageContainer from "../../components/layout/PageContainer";
import ExportDropdown from "../../components/common/ExportDropdown";
import { purchaseOrderService } from "../../services/purchase-order.service";
import { vendorService } from "../../services/vendor.service";
import { useAuthStore } from "../../stores/auth.store";
import type { PurchaseOrder, PurchaseOrderStatus } from "../../types/purchase-order";
import type { Vendor } from "../../types/vendor";

const statuses: { value: PurchaseOrderStatus | "ALL"; label: string }[] = [
  { value: "ALL", label: "All Status" },
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "PARTIALLY_RECEIVED", label: "Partially Received" },
  { value: "RECEIVED", label: "Received" },
  { value: "CANCELLED", label: "Cancelled" },
];

export function PurchaseOrdersPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [rfqs, setRfqs] = useState<any[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [analytics, setAnalytics] = useState<any>({
    totalSpend: 0,
    totalOrders: 0,
    activeRfqs: 0,
    fulfillmentRate: 100,
    vendorSpendBreakdown: [],
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<PurchaseOrderStatus | "ALL">("ALL");
  const [activeTab, setActiveTab] = useState<"orders" | "rfqs" | "analytics">("orders");

  // Modals
  const [isRfqModalOpen, setIsRfqModalOpen] = useState(false);
  const [isBidModalOpen, setIsBidModalOpen] = useState(false);
  const [selectedRfq, setSelectedRfq] = useState<any>(null);

  // RFQ Form state
  const [rfqForm, setRfqForm] = useState({
    title: "",
    deadlineDate: new Date(Date.now() + 10 * 86400000).toISOString().split("T")[0],
    items: [{ name: "", quantity: 1, targetPrice: 0 }],
  });

  // Bid Form state
  const [bidForm, setBidForm] = useState({
    vendorId: "",
    vendorName: "",
    unitPrice: 100,
    totalPrice: 100,
    deliveryDays: 5,
    paymentTerms: "Net 30 Days",
    warrantyPeriod: "1 Year",
    notes: "Includes standard freight delivery and quality guarantee.",
  });

  const isManagerOrAdmin =
    user?.role === "SUPER_ADMIN" || user?.role === "ADMIN" || user?.role === "MANAGER";

  const loadData = async () => {
    try {
      setLoading(true);
      const [ordersData, rfqData, analyticsData, vendorsData] = await Promise.all([
        purchaseOrderService.getAllPurchaseOrders(),
        purchaseOrderService.getRfqList().catch(() => []),
        purchaseOrderService.getProcurementAnalytics().catch(() => null),
        vendorService.getAllVendors().catch(() => []),
      ]);
      setPurchaseOrders(ordersData || []);
      setRfqs(rfqData || []);
      if (analyticsData) setAnalytics(analyticsData);
      setVendors(vendorsData || []);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load procurement information.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const refresh = async () => {
    try {
      setRefreshing(true);
      await loadData();
      toast.success("Procurement data synchronized.");
    } catch {
      toast.error("Refresh failed.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeleteOrder = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this purchase order?")) return;
    try {
      await purchaseOrderService.deletePurchaseOrder(id);
      setPurchaseOrders((prev) => prev.filter((x) => x.id !== id));
      toast.success("Purchase order deleted successfully.");
    } catch (error: any) {
      toast.error(error?.response?.data?.message ?? "Delete failed.");
    }
  };

  const handleCreateRfq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rfqForm.title || !rfqForm.items[0]?.name) {
      toast.error("Please provide title and at least one item.");
      return;
    }
    try {
      await purchaseOrderService.createRfq(rfqForm);
      toast.success("RFQ published to vendor procurement network.");
      setIsRfqModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to create RFQ.");
    }
  };

  const handleAddBid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRfq || !bidForm.vendorId) {
      toast.error("Please select a vendor.");
      return;
    }
    try {
      await purchaseOrderService.addVendorBid(selectedRfq.id, bidForm);
      toast.success("Vendor quote registered.");
      setIsBidModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to submit bid.");
    }
  };

  const handleAwardBid = async (rfqId: string, vendorId: string, vendorName: string) => {
    if (!window.confirm("Award this RFQ contract to " + vendorName + " and automatically generate a formal Purchase Order?")) return;
    try {
      const res = await purchaseOrderService.awardRfq(rfqId, vendorId);
      toast.success("Awarded! PO " + (res.purchaseOrder?.poNumber || "") + " generated.");
      loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to award RFQ.");
    }
  };

  const filteredOrders = useMemo(() => {
    return purchaseOrders.filter((po) => {
      const keyword = search.toLowerCase();
      const matchesSearch =
        po.poNumber.toLowerCase().includes(keyword) ||
        po.title.toLowerCase().includes(keyword) ||
        po.vendor.name.toLowerCase().includes(keyword);
      const matchesStatus = statusFilter === "ALL" || po.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [purchaseOrders, search, statusFilter]);

  const filteredRfqs = useMemo(() => {
    return rfqs.filter((r) => {
      const q = search.toLowerCase();
      return r.title.toLowerCase().includes(q) || r.rfqNumber.toLowerCase().includes(q);
    });
  }, [rfqs, search]);

  return (
    <DashboardLayout>
      <PageContainer>
        <div className="w-full space-y-6">
          {/* Header Action Bar */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate(-1)}
                className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                title="Go Back"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={() => navigate("/dashboard")}
                className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
                title="Go to Dashboard"
              >
                <LayoutDashboard className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShoppingCart className="w-6 h-6 text-indigo-600" />
                  Procurement & Purchase Orders
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Supplier management, RFQ bidding comparison, purchase order workflows, and procurement spend analytics
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <ExportDropdown
                title="Procurement & Purchase Orders Report"
                filename="procurement-orders-report"
                headers={[
                  "PO Number",
                  "Title",
                  "Vendor",
                  "Total Amount (₹)",
                  "Status",
                  "Order Date",
                ]}
                rows={filteredOrders.map((po) => [
                  po.poNumber,
                  po.title,
                  po.vendor.name,
                  Number(po.totalAmount),
                  po.status,
                  new Date(po.createdAt).toLocaleDateString(),
                ])}
              />

              <button
                onClick={refresh}
                disabled={refreshing}
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                <RefreshCw className={"w-3.5 h-3.5 " + (refreshing ? "animate-spin" : "")} />
                <span>Sync</span>
              </button>

              {isManagerOrAdmin && (
                <>
                  <button
                    onClick={() => setIsRfqModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg border border-slate-300 dark:border-slate-700 transition"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Issue RFQ</span>
                  </button>

                  <button
                    onClick={() => navigate("/purchase-orders/new")}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New PO</span>
                  </button>
                </> 
              )}
            </div>
          </div>

          {/* KPI Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Procurement Spend</p>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    ₹{Number(analytics.totalSpend || 0).toLocaleString("en-IN")}
                  </h3>
                </div>
                <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 rounded-xl">
                  <DollarSign className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">Committed vendor order volume</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Purchase Orders</p>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    {purchaseOrders.length} Orders
                  </h3>
                </div>
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 rounded-xl">
                  <ShoppingCart className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">Active supply contracts</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active Open RFQs</p>
                  <h3 className="text-2xl font-bold text-amber-500 mt-1">
                    {rfqs.filter((r) => r.status === "OPEN").length} Biddings
                  </h3>
                </div>
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-xl">
                  <Clock className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-amber-600 font-medium mt-2">Awaiting supplier quotation submissions</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Supplier Fulfillment</p>
                  <h3 className="text-2xl font-bold text-emerald-600 mt-1">{analytics.fulfillmentRate || 100}%</h3>
                </div>
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-xl">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">On-time receipt compliance</p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
            <button
              onClick={() => setActiveTab("orders")}
              className={"flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition " + (activeTab === "orders" ? "bg-indigo-600 text-white shadow-sm" : "bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800")}
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Purchase Orders ({purchaseOrders.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("rfqs")}
              className={"flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition " + (activeTab === "rfqs" ? "bg-indigo-600 text-white shadow-sm" : "bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800")}
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>RFQs & Vendor Bidding ({rfqs.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("analytics")}
              className={"flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition " + (activeTab === "analytics" ? "bg-indigo-600 text-white shadow-sm" : "bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800")}
            >
              <Store className="w-4 h-4" />
              <span>Spend by Vendor Analytics</span>
            </button>
          </div>

          {/* Search & Filter Toolbar */}
          {activeTab !== "analytics" && (
            <div className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={activeTab === "orders" ? "Search PO number, title, vendor..." : "Search RFQs..."}
                  className="w-full pl-9 pr-4 py-2 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                />
              </div>

              {activeTab === "orders" && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-slate-900 dark:text-white"
                >
                  {statuses.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* TAB 1: Purchase Orders Table */}
          {activeTab === "orders" && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase font-semibold text-xs">
                    <tr>
                      <th className="py-3.5 px-4">PO Number</th>
                      <th className="py-3.5 px-4">Order Title</th>
                      <th className="py-3.5 px-4">Vendor</th>
                      <th className="py-3.5 px-4 text-right">Total Amount</th>
                      <th className="py-3.5 px-4 text-center">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {loading ? (
                      <tr><td colSpan={6} className="py-12 text-center text-slate-400">Loading purchase orders...</td></tr>
                    ) : filteredOrders.length === 0 ? (
                      <tr><td colSpan={6} className="py-12 text-center text-slate-400">No purchase orders found.</td></tr>
                    ) : (
                      filteredOrders.map((po) => (
                        <tr key={po.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-4 font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400">
                            {po.poNumber}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                            {po.title}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5">
                              <Store className="w-3.5 h-3.5 text-slate-400" />
                              <span>{po.vendor.name}</span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-white">
                            ₹{Number(po.totalAmount).toLocaleString("en-IN")}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span className={"px-2.5 py-0.5 rounded-full text-xs font-semibold " + (
                              po.status === "RECEIVED" ? "bg-emerald-100 text-emerald-700" :
                              po.status === "APPROVED" ? "bg-blue-100 text-blue-700" :
                              po.status === "SUBMITTED" ? "bg-amber-100 text-amber-700" :
                              po.status === "REJECTED" ? "bg-rose-100 text-rose-700" :
                              "bg-slate-100 text-slate-700"
                            )}>
                              {po.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => navigate("/purchase-orders/" + po.id)}
                                className="text-xs text-indigo-600 font-semibold hover:underline"
                              >
                                View Details
                              </button>
                              {isManagerOrAdmin && (po.status === "DRAFT" || po.status === "CANCELLED") && (
                                <button
                                  onClick={() => handleDeleteOrder(po.id)}
                                  className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: RFQs & Vendor Bidding Comparison */}
          {activeTab === "rfqs" && (
            <div className="space-y-6">
              {filteredRfqs.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center text-slate-400">
                  No RFQs found. Click "+ Issue RFQ" to broadcast requirements to suppliers.
                </div>
              ) : (
                filteredRfqs.map((rfq) => (
                  <div
                    key={rfq.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                      <div>
                        <span className="font-mono text-xs font-bold text-indigo-600">{rfq.rfqNumber}</span>
                        <h3 className="font-bold text-lg text-slate-900 dark:text-white">{rfq.title}</h3>
                        <p className="text-xs text-slate-400">Deadline: {rfq.deadlineDate}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={"px-3 py-1 rounded-full text-xs font-bold " + (
                          rfq.status === "AWARDED" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                        )}>
                          {rfq.status}
                        </span>
                        {rfq.status === "OPEN" && isManagerOrAdmin && (
                          <button
                            onClick={() => {
                              setSelectedRfq(rfq);
                              setIsBidModalOpen(true);
                            }}
                            className="px-3 py-1.5 text-xs font-semibold bg-indigo-50 text-indigo-600 border border-indigo-200 rounded-lg hover:bg-indigo-100"
                          >
                            + Submit Vendor Quote
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Side-by-Side Bids Comparison */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                        Vendor Quotations & Comparison ({rfq.bids?.length || 0} Quotes Received)
                      </h4>
                      {(!rfq.bids || rfq.bids.length === 0) ? (
                        <p className="text-xs text-slate-400 italic">No supplier bids received yet.</p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {rfq.bids.map((bid: any) => (
                            <div
                              key={bid.id}
                              className={"border rounded-xl p-4 space-y-2 " + (
                                bid.status === "ACCEPTED"
                                  ? "border-emerald-500 bg-emerald-50/30 dark:bg-emerald-950/20"
                                  : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30"
                              )}
                            >
                              <div className="flex justify-between items-start">
                                <p className="font-bold text-slate-900 dark:text-white text-sm">{bid.vendorName}</p>
                                {bid.status === "ACCEPTED" && (
                                  <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                                    <Award className="w-3.5 h-3.5" /> Won
                                  </span>
                                )}
                              </div>

                              <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300">
                                <div className="flex justify-between font-bold text-slate-900 dark:text-white text-base">
                                  <span>Bid Price:</span>
                                  <span className="text-indigo-600">₹{Number(bid.totalPrice).toLocaleString("en-IN")}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Delivery Lead Time:</span>
                                  <span className="font-medium">{bid.deliveryDays} Days</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Payment Terms:</span>
                                  <span className="font-medium">{bid.paymentTerms}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Warranty:</span>
                                  <span className="font-medium">{bid.warrantyPeriod}</span>
                                </div>
                              </div>

                              {rfq.status === "OPEN" && isManagerOrAdmin && (
                                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-end">
                                  <button
                                    onClick={() => handleAwardBid(rfq.id, bid.vendorId, bid.vendorName)}
                                    className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition"
                                  >
                                    <Award className="w-3.5 h-3.5" />
                                    <span>Award Contract</span>
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: Spend by Vendor Analytics */}
          {activeTab === "analytics" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <Store className="w-5 h-5 text-indigo-600" />
                  Top Suppliers & Spend Concentration
                </h3>
                <div className="space-y-3">
                  {analytics.vendorSpendBreakdown?.map((v: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                      <div>
                        <p className="font-semibold text-sm text-slate-900 dark:text-white">{v.name}</p>
                        <p className="text-xs text-slate-400">{v.count} Orders Fulfilled • Rating: {v.rating}★</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-sm text-indigo-600">₹{Number(v.spend).toLocaleString("en-IN")}</p>
                        <p className="text-[10px] text-slate-400">Total Purchase Volume</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4">
                <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  Procurement KPIs & Governance
                </h3>
                <div className="space-y-4 text-sm">
                  <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-900">
                    <p className="font-bold text-emerald-900 dark:text-emerald-200">On-Time Supplier Delivery: {analytics.fulfillmentRate}%</p>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">Meets SLA benchmark across active suppliers.</p>
                  </div>
                  <div className="p-4 bg-indigo-50 dark:bg-indigo-950/30 rounded-xl border border-indigo-100 dark:border-indigo-900">
                    <p className="font-bold text-indigo-900 dark:text-indigo-200">Total Active PO Commitments: {purchaseOrders.length}</p>
                    <p className="text-xs text-indigo-700 dark:text-indigo-400 mt-1">All commitments verified against approved budgets.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Modal: Issue RFQ */}
          {isRfqModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                    Broadcast Request for Quotation (RFQ)
                  </h2>
                  <button onClick={() => setIsRfqModalOpen(false)} className="text-slate-400 font-bold">✕</button>
                </div>

                <form onSubmit={handleCreateRfq} className="space-y-4 mt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">RFQ Title / Purpose *</label>
                    <input
                      type="text"
                      placeholder="e.g. Q4 Raw Material Sourcing Package"
                      value={rfqForm.title}
                      onChange={(e) => setRfqForm({ ...rfqForm, title: e.target.value })}
                      required
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Submission Deadline *</label>
                    <input
                      type="date"
                      value={rfqForm.deadlineDate}
                      onChange={(e) => setRfqForm({ ...rfqForm, deadlineDate: e.target.value })}
                      required
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-indigo-600">Material Requirement Specification</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Item Description"
                        value={rfqForm.items[0]?.name}
                        onChange={(e) => setRfqForm({ ...rfqForm, items: [{ ...rfqForm.items[0], name: e.target.value }] })}
                        required
                        className="text-sm bg-white dark:bg-slate-800 border rounded-lg p-2"
                      />
                      <input
                        type="number"
                        min="1"
                        placeholder="Required Qty"
                        value={rfqForm.items[0]?.quantity}
                        onChange={(e) => setRfqForm({ ...rfqForm, items: [{ ...rfqForm.items[0], quantity: Number(e.target.value) }] })}
                        required
                        className="text-sm bg-white dark:bg-slate-800 border rounded-lg p-2"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onClick={() => setIsRfqModalOpen(false)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
                    <button type="submit" className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold">Publish RFQ</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal: Submit Bid */}
          {isBidModalOpen && selectedRfq && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Award className="w-5 h-5 text-indigo-600" />
                    Log Vendor Quote for {selectedRfq.rfqNumber}
                  </h2>
                  <button onClick={() => setIsBidModalOpen(false)} className="text-slate-400 font-bold">✕</button>
                </div>

                <form onSubmit={handleAddBid} className="space-y-3 mt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Select Supplier *</label>
                    <select
                      value={bidForm.vendorId}
                      onChange={(e) => {
                        const v = vendors.find((x) => x.id === e.target.value);
                        setBidForm({ ...bidForm, vendorId: e.target.value, vendorName: v?.name || "" });
                      }}
                      required
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                    >
                      <option value="">-- Choose Vendor --</option>
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>{v.name}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Total Quote Price (₹) *</label>
                      <input
                        type="number"
                        value={bidForm.totalPrice}
                        onChange={(e) => setBidForm({ ...bidForm, totalPrice: Number(e.target.value), unitPrice: Number(e.target.value) })}
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Lead Time (Days) *</label>
                      <input
                        type="number"
                        value={bidForm.deliveryDays}
                        onChange={(e) => setBidForm({ ...bidForm, deliveryDays: Number(e.target.value) })}
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Payment Terms</label>
                      <input
                        type="text"
                        value={bidForm.paymentTerms}
                        onChange={(e) => setBidForm({ ...bidForm, paymentTerms: e.target.value })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Warranty</label>
                      <input
                        type="text"
                        value={bidForm.warrantyPeriod}
                        onChange={(e) => setBidForm({ ...bidForm, warrantyPeriod: e.target.value })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border rounded-lg p-2"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onClick={() => setIsBidModalOpen(false)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
                    <button type="submit" className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold">Save Quote</button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      </PageContainer>
    </DashboardLayout>
  );
}

export default PurchaseOrdersPage;