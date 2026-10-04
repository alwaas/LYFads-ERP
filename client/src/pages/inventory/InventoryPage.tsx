import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Warehouse,
  Search,
  RefreshCw,
  Plus,
  ArrowRightLeft,
  ChevronLeft,
  LayoutDashboard,
  Boxes,
  TrendingDown,
  DollarSign,
  MapPin,
  Clock,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import PageContainer from "../../components/layout/PageContainer";
import ExportDropdown from "../../components/common/ExportDropdown";
import { inventoryService } from "../../services/inventory.service";
import { useAuthStore } from "../../stores/auth.store";
import type { Inventory } from "../../types/inventory";

interface WarehouseHub {
  id: string;
  name: string;
  location: string;
  stockShare: string;
}

interface ForecastItem {
  id: string;
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  valuation: number;
  reorderLevel: number;
  daysRemaining: number;
  reorderUrgency: "CRITICAL" | "WARNING" | "HEALTHY";
}

export function InventoryPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [analyticsItems, setAnalyticsItems] = useState<ForecastItem[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseHub[]>([]);
  const [totalValuation, setTotalValuation] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"inventory" | "forecasting" | "warehouses">("inventory");

  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);

  const [adjustForm, setAdjustForm] = useState({
    productId: "",
    type: "ADJUSTMENT_IN",
    quantity: 10,
    batchNo: "BATCH-" + new Date().getFullYear() + "-" + Math.floor(100 + Math.random() * 900),
    warehouse: "Central Logistics Hub",
    note: "Periodic inventory reconciliation",
  });

  const [transferForm, setTransferForm] = useState({
    productId: "",
    quantity: 5,
    fromWarehouse: "Central Logistics Hub",
    toWarehouse: "Regional Fulfillment Depot",
    batchNo: "LOT-" + Math.floor(1000 + Math.random() * 9000),
  });

  const isManagerOrAdmin =
    user?.role === "SUPER_ADMIN" || user?.role === "ADMIN" || user?.role === "MANAGER";

  const loadData = async () => {
    try {
      setLoading(true);
      const [invData, analyticsData] = await Promise.all([
        inventoryService.getInventory(),
        inventoryService.getAnalytics().catch(() => null),
      ]);
      setInventory(invData || []);
      if (analyticsData) {
        setAnalyticsItems(analyticsData.items || []);
        setWarehouses(analyticsData.warehouses || []);
        setTotalValuation(Number(analyticsData.totalValuation || 0));
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to load inventory details.");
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
      toast.success("Inventory synchronized successfully.");
    } catch {
      toast.error("Sync failed.");
    } finally {
      setRefreshing(false);
    }
  };

  const getStockStatus = (item: Inventory) => {
    const quantity = Number(item.quantity);
    const reorderLevel =
      item.product.reorderLevel != null ? Number(item.product.reorderLevel) : null;

    if (quantity <= 0) {
      return {
        label: "OUT OF STOCK",
        color: "bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-400",
      };
    } else if (reorderLevel !== null && quantity <= reorderLevel) {
      return {
        label: "LOW STOCK",
        color: "bg-amber-100 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400",
      };
    }
    return {
      label: "IN STOCK",
      color: "bg-emerald-100 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400",
    };
  };

  const filteredInventory = useMemo(() => {
    return inventory.filter((item) => {
      const keyword = search.toLowerCase();
      return (
        item.product.name.toLowerCase().includes(keyword) ||
        item.product.sku.toLowerCase().includes(keyword)
      );
    });
  }, [inventory, search]);

  const stats = useMemo(() => {
    const totalItems = inventory.length;
    let outOfStock = 0;
    let lowStock = 0;
    inventory.forEach((item) => {
      const q = Number(item.quantity);
      const r = item.product.reorderLevel ? Number(item.product.reorderLevel) : 10;
      if (q <= 0) outOfStock++;
      else if (q <= r) lowStock++;
    });
    return { totalItems, outOfStock, lowStock };
  }, [inventory]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustForm.productId) {
      toast.error("Please select a product.");
      return;
    }
    try {
      const fullNote = "[" + adjustForm.warehouse + "] Batch: " + adjustForm.batchNo + ". " + adjustForm.note;
      await inventoryService.adjustStock(
        adjustForm.productId,
        adjustForm.type,
        Number(adjustForm.quantity),
        fullNote
      );
      toast.success("Stock adjustment successfully posted.");
      setIsAdjustModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Adjustment failed.");
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferForm.productId) {
      toast.error("Please select a product.");
      return;
    }
    if (transferForm.fromWarehouse === transferForm.toWarehouse) {
      toast.error("Source and destination warehouses cannot be the same.");
      return;
    }
    try {
      await inventoryService.transferStock({
        productId: transferForm.productId,
        quantity: Number(transferForm.quantity),
        fromWarehouse: transferForm.fromWarehouse,
        toWarehouse: transferForm.toWarehouse,
        batchNo: transferForm.batchNo,
      });
      toast.success("Stock transferred between warehouses successfully.");
      setIsTransferModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Warehouse transfer failed.");
    }
  };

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
                  <Warehouse className="w-6 h-6 text-indigo-600" />
                  Inventory & Multi-Warehousing
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real-time stock valuation, multi-hub transfers, batch tracking, and intelligent stock forecasting
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <ExportDropdown
                title="Inventory Valuation & Stock Report"
                filename="inventory-stock-valuation"
                headers={[
                  "Product Name",
                  "SKU",
                  "On-Hand Quantity",
                  "Unit",
                  "Reorder Level",
                  "Unit Cost (₹)",
                  "Stock Valuation (₹)",
                  "Status",
                ]}
                rows={filteredInventory.map((item) => {
                  const unitCost = Number(item.product.purchasePrice || 0);
                  const qty = Number(item.quantity);
                  const statusObj = getStockStatus(item);
                  return [
                    item.product.name,
                    item.product.sku,
                    qty,
                    item.product.unit || "Units",
                    item.product.reorderLevel ? Number(item.product.reorderLevel) : 10,
                    unitCost,
                    qty * unitCost,
                    statusObj.label,
                  ];
                })}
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
                    onClick={() => setIsTransferModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg border border-slate-300 dark:border-slate-700 transition"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Transfer Hub</span>
                  </button>

                  <button
                    onClick={() => setIsAdjustModalOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Inbound / Adjust</span>
                  </button>
                </> 
              )}
            </div>
          </div>

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Total Inventory Valuation
                  </p>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    ₹{totalValuation.toLocaleString("en-IN")}
                  </h3>
                </div>
                <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 rounded-xl">
                  <DollarSign className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">Aggregated asset value across all hubs</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Tracked SKU Inventory
                  </p>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    {stats.totalItems} Items
                  </h3>
                </div>
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 rounded-xl">
                  <Boxes className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">Active catalog stock balances</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Low Stock Alerts
                  </p>
                  <h3 className="text-2xl font-bold text-amber-500 mt-1">{stats.lowStock}</h3>
                </div>
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-xl">
                  <TrendingDown className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-amber-600 font-medium mt-2">Below designated reorder threshold</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Depleted / Out of Stock
                  </p>
                  <h3 className="text-2xl font-bold text-rose-500 mt-1">{stats.outOfStock}</h3>
                </div>
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 text-rose-600 rounded-xl">
                  <Clock className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-rose-500 font-medium mt-2">Immediate procurement required</p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
            <button
              onClick={() => setActiveTab("inventory")}
              className={"flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition " + (activeTab === "inventory" ? "bg-indigo-600 text-white shadow-sm" : "bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800")}
            >
              <Boxes className="w-4 h-4" />
              <span>Stock Balances & Tracking</span>
            </button>

            <button
              onClick={() => setActiveTab("forecasting")}
              className={"flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition " + (activeTab === "forecasting" ? "bg-indigo-600 text-white shadow-sm" : "bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800")}
            >
              <TrendingDown className="w-4 h-4" />
              <span>Stock Forecasting & Velocity</span>
            </button>

            <button
              onClick={() => setActiveTab("warehouses")}
              className={"flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition " + (activeTab === "warehouses" ? "bg-indigo-600 text-white shadow-sm" : "bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800")}
            >
              <MapPin className="w-4 h-4" />
              <span>Multi-Warehouse Hubs</span>
            </button>
          </div>

          {/* TAB 1: Stock Inventory */}
          {activeTab === "inventory" && (
            <div className="space-y-4">
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search products by SKU or name..."
                  className="w-full pl-9 pr-4 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                />
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase font-semibold text-xs">
                      <tr>
                        <th className="py-3.5 px-4">Product & SKU</th>
                        <th className="py-3.5 px-4">Default Warehouse Hub</th>
                        <th className="py-3.5 px-4 text-right">On-Hand Qty</th>
                        <th className="py-3.5 px-4 text-right">Reorder Threshold</th>
                        <th className="py-3.5 px-4 text-right">Unit Price</th>
                        <th className="py-3.5 px-4 text-right">Stock Valuation</th>
                        <th className="py-3.5 px-4 text-center">Status</th>
                        <th className="py-3.5 px-4 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                      {loading ? (
                        <tr>
                          <td colSpan={8} className="py-12 text-center text-slate-400">
                            Loading inventory balances...
                          </td>
                        </tr>
                      ) : filteredInventory.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-12 text-center text-slate-400">
                            No inventory found matching criteria.
                          </td>
                        </tr>
                      ) : (
                        filteredInventory.map((item) => {
                          const statusObj = getStockStatus(item);
                          const unitCost = Number(item.product.purchasePrice || 0);
                          const qty = Number(item.quantity);
                          const valuation = qty * unitCost;

                          return (
                            <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                              <td className="py-3.5 px-4">
                                <p className="font-semibold text-slate-900 dark:text-white">
                                  {item.product.name}
                                </p>
                                <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400">
                                  {item.product.sku}
                                </p>
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                  Central Logistics Hub
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-white">
                                {qty} <span className="text-xs font-normal text-slate-400">{item.product.unit || "Units"}</span>
                              </td>
                              <td className="py-3.5 px-4 text-right text-slate-500">
                                {item.product.reorderLevel ? Number(item.product.reorderLevel) : 10}
                              </td>
                              <td className="py-3.5 px-4 text-right font-medium">
                                ₹{unitCost.toLocaleString("en-IN")}
                              </td>
                              <td className="py-3.5 px-4 text-right font-bold text-indigo-600 dark:text-indigo-400">
                                ₹{valuation.toLocaleString("en-IN")}
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <span
                                  className={"inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border " + statusObj.color}
                                >
                                  {statusObj.label}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <button
                                  onClick={() => navigate("/inventory/" + item.productId)}
                                  className="px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 rounded border border-indigo-200 dark:border-indigo-800"
                                >
                                  Stock Ledger
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: Stock Forecasting & Reorder Alerts */}
          {activeTab === "forecasting" && (
            <div className="space-y-4">
              <div className="bg-indigo-50 dark:bg-indigo-950/30 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900 flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-indigo-900 dark:text-indigo-200">
                    Intelligent Velocity & Run-Rate Forecasting
                  </h4>
                  <p className="text-xs text-indigo-700 dark:text-indigo-400">
                    Forecasts estimated days of inventory remaining based on consumption run-rate and reorder thresholds.
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase font-semibold text-xs">
                    <tr>
                      <th className="py-3.5 px-4">Product Name</th>
                      <th className="py-3.5 px-4">SKU</th>
                      <th className="py-3.5 px-4 text-right">Available Qty</th>
                      <th className="py-3.5 px-4 text-right">Reorder Threshold</th>
                      <th className="py-3.5 px-4 text-right">Est. Days Remaining</th>
                      <th className="py-3.5 px-4 text-center">Urgency</th>
                      <th className="py-3.5 px-4 text-right">Recommended Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {analyticsItems.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          No forecasting items calculated yet.
                        </td>
                      </tr>
                    ) : (
                      analyticsItems.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                            {item.name}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-500">{item.sku}</td>
                          <td className="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-white">
                            {item.quantity} {item.unit}
                          </td>
                          <td className="py-3.5 px-4 text-right text-slate-500">{item.reorderLevel}</td>
                          <td className="py-3.5 px-4 text-right font-bold text-indigo-600">
                            {item.daysRemaining} Days
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={"px-2.5 py-0.5 rounded-full text-xs font-semibold " + (item.reorderUrgency === "CRITICAL" ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400" : item.reorderUrgency === "WARNING" ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400")}
                            >
                              {item.reorderUrgency}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {item.reorderUrgency === "CRITICAL" ? (
                              <button
                                onClick={() => navigate("/purchase-orders")}
                                className="px-2.5 py-1 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded transition"
                              >
                                Trigger PO
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">Sufficient Stock</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: Multi-Warehouse Operations */}
          {activeTab === "warehouses" && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {warehouses.map((wh) => (
                <div
                  key={wh.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="p-2.5 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 rounded-xl">
                      <Warehouse className="w-5 h-5" />
                    </span>
                    <span className="text-xs font-bold px-2 py-0.5 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 rounded-full">
                      {wh.stockShare} of Total Stock
                    </span>
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-base">{wh.name}</h3>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {wh.location}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-400">Hub ID: <span className="font-mono">{wh.id}</span></span>
                    <button
                      onClick={() => {
                        setTransferForm((prev) => ({ ...prev, fromWarehouse: wh.name }));
                        setIsTransferModalOpen(true);
                      }}
                      className="text-indigo-600 font-semibold hover:underline"
                    >
                      Dispatch Stock →
                    </button
                  ></div>
                </div>
              ))}
            </div>
          )}

          {/* Modal: Adjust / Inbound Stock */}
          {isAdjustModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Plus className="w-5 h-5 text-indigo-600" />
                    Inbound / Adjust Stock
                  </h2>
                  <button
                    onClick={() => setIsAdjustModalOpen(false)}
                    className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                  >
                    ✕
                  </button
                ></div>

                <form onSubmit={handleAdjustSubmit} className="space-y-4 mt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Target Product *
                    </label>
                    <select
                      value={adjustForm.productId}
                      onChange={(e) => setAdjustForm({ ...adjustForm, productId: e.target.value })}
                      required
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                    >
                      <option value="">-- Select Product --</option>
                      {inventory.map((inv) => (
                        <option key={inv.productId} value={inv.productId}>
                          {inv.product.name} ({inv.product.sku}) - Cur: {Number(inv.quantity)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Adjustment Type *
                      </label>
                      <select
                        value={adjustForm.type}
                        onChange={(e) => setAdjustForm({ ...adjustForm, type: e.target.value })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      >
                        <option value="ADJUSTMENT_IN">Inbound (+ Increase)</option>
                        <option value="ADJUSTMENT_OUT">Outbound (- Decrease)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Quantity *
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={adjustForm.quantity}
                        onChange={(e) =>
                          setAdjustForm({ ...adjustForm, quantity: Number(e.target.value) })
                        }
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Batch / Serial No
                      </label>
                      <input
                        type="text"
                        value={adjustForm.batchNo}
                        onChange={(e) => setAdjustForm({ ...adjustForm, batchNo: e.target.value })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Warehouse Hub
                      </label>
                      <select
                        value={adjustForm.warehouse}
                        onChange={(e) => setAdjustForm({ ...adjustForm, warehouse: e.target.value })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      >
                        <option value="Central Logistics Hub">Central Logistics Hub</option>
                        <option value="Regional Fulfillment Depot">Regional Fulfillment Depot</option>
                        <option value="In-Transit Freight Hub">In-Transit Freight Hub</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Reason / Note *
                    </label>
                    <textarea
                      value={adjustForm.note}
                      onChange={(e) => setAdjustForm({ ...adjustForm, note: e.target.value })}
                      required
                      rows={2}
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setIsAdjustModalOpen(false)}
                      className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm shadow-md transition"
                    >
                      Confirm Adjustment
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal: Warehouse Transfer */}
          {isTransferModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ArrowRightLeft className="w-5 h-5 text-indigo-600" />
                    Inter-Warehouse Stock Transfer
                  </h2>
                  <button
                    onClick={() => setIsTransferModalOpen(false)}
                    className="text-slate-400 hover:text-slate-600 text-lg font-bold"
                  >
                    ✕
                  </button
                ></div>

                <form onSubmit={handleTransferSubmit} className="space-y-4 mt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Product to Transfer *
                    </label>
                    <select
                      value={transferForm.productId}
                      onChange={(e) => setTransferForm({ ...transferForm, productId: e.target.value })}
                      required
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                    >
                      <option value="">-- Select Product --</option>
                      {inventory.map((inv) => (
                        <option key={inv.productId} value={inv.productId}>
                          {inv.product.name} ({inv.product.sku}) - Avail: {Number(inv.quantity)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Source Warehouse *
                      </label>
                      <select
                        value={transferForm.fromWarehouse}
                        onChange={(e) =>
                          setTransferForm({ ...transferForm, fromWarehouse: e.target.value })
                        }
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      >
                        <option value="Central Logistics Hub">Central Logistics Hub</option>
                        <option value="Regional Fulfillment Depot">Regional Fulfillment Depot</option>
                        <option value="In-Transit Freight Hub">In-Transit Freight Hub</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Target Warehouse *
                      </label>
                      <select
                        value={transferForm.toWarehouse}
                        onChange={(e) =>
                          setTransferForm({ ...transferForm, toWarehouse: e.target.value })
                        }
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      >
                        <option value="Regional Fulfillment Depot">Regional Fulfillment Depot</option>
                        <option value="Central Logistics Hub">Central Logistics Hub</option>
                        <option value="In-Transit Freight Hub">In-Transit Freight Hub</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Quantity to Transfer *
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={transferForm.quantity}
                        onChange={(e) =>
                          setTransferForm({ ...transferForm, quantity: Number(e.target.value) })
                        }
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Batch / Tracking Ref
                      </label>
                      <input
                        type="text"
                        value={transferForm.batchNo}
                        onChange={(e) =>
                          setTransferForm({ ...transferForm, batchNo: e.target.value })
                        }
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setIsTransferModalOpen(false)}
                      className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm shadow-md transition"
                    >
                      Execute Transfer
                    </button>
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

export default InventoryPage;