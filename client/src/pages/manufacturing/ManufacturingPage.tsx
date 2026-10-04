import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Factory,
  Search,
  RefreshCw,
  Plus,
  ChevronLeft,
  LayoutDashboard,
  CheckCircle2,
  Clock,
  Trash2,
  Layers,
  Sparkles,
  Wrench,
  Boxes,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import PageContainer from "../../components/layout/PageContainer";
import ExportDropdown from "../../components/common/ExportDropdown";
import {
  manufacturingService,
  type BillOfMaterials,
  type WorkOrder,
  type ManufacturingStats,
} from "../../services/manufacturing.service";
import { inventoryService } from "../../services/inventory.service";
import { useAuthStore } from "../../stores/auth.store";
import type { Inventory } from "../../types/inventory";

export function ManufacturingPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [boms, setBoms] = useState<BillOfMaterials[]>([]);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [inventory, setInventory] = useState<Inventory[]>([]);
  const [stats, setStats] = useState<ManufacturingStats>({
    totalBoms: 0,
    totalOrders: 0,
    inProgressCount: 0,
    completedCount: 0,
    plannedCount: 0,
    qualityPassRate: 100,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<"orders" | "boms">("orders");

  // Modals
  const [isBomModalOpen, setIsBomModalOpen] = useState(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [isQualityModalOpen, setIsQualityModalOpen] = useState(false);
  const [isCompleteModalOpen, setIsCompleteModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<WorkOrder | null>(null);

  // BOM Form state
  const [bomForm, setBomForm] = useState({
    name: "",
    finishedProductId: "",
    outputQuantity: 1,
    routingLaborCost: 250,
    overheadCost: 100,
    items: [{ productId: "", quantity: 1 }],
  });

  // Work Order Form state
  const [orderForm, setOrderForm] = useState({
    bomId: "",
    plannedQuantity: 10,
    startDate: new Date().toISOString().split("T")[0],
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
    priority: "MEDIUM" as "LOW" | "MEDIUM" | "HIGH" | "URGENT",
  });

  // Quality Form state
  const [qualityForm, setQualityForm] = useState({
    status: "PASSED" as "PASSED" | "FAILED" | "REWORK",
    defectCount: 0,
    toleranceScore: 99.5,
    notes: "Batch passed dimensional tolerance and stress testing.",
  });

  // Complete Order Form state
  const [completeForm, setCompleteForm] = useState({
    completedQuantity: 10,
    scrapQuantity: 0,
  });

  const isManagerOrAdmin =
    user?.role === "SUPER_ADMIN" || user?.role === "ADMIN" || user?.role === "MANAGER";

  const loadData = async () => {
    try {
      setLoading(true);
      const [bomsData, ordersData, statsData, invData] = await Promise.all([
        manufacturingService.getBoms(),
        manufacturingService.getWorkOrders(),
        manufacturingService.getStats(),
        inventoryService.getInventory(),
      ]);
      setBoms(bomsData || []);
      setWorkOrders(ordersData || []);
      setStats(statsData || {
        totalBoms: 0,
        totalOrders: 0,
        inProgressCount: 0,
        completedCount: 0,
        plannedCount: 0,
        qualityPassRate: 100,
      });
      setInventory(invData || []);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load manufacturing operations.");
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
      toast.success("Manufacturing floor data updated.");
    } catch {
      toast.error("Sync failed.");
    } finally {
      setRefreshing(false);
    }
  };

  // Filtered orders and boms
  const filteredOrders = useMemo(() => {
    return workOrders.filter((wo) => {
      const q = search.toLowerCase();
      return (
        wo.orderNumber.toLowerCase().includes(q) ||
        wo.finishedProductName.toLowerCase().includes(q) ||
        wo.bomName.toLowerCase().includes(q)
      );
    });
  }, [workOrders, search]);

  const filteredBoms = useMemo(() => {
    return boms.filter((b) => {
      const q = search.toLowerCase();
      return (
        b.name.toLowerCase().includes(q) ||
        b.bomCode.toLowerCase().includes(q) ||
        b.finishedProductName.toLowerCase().includes(q)
      );
    });
  }, [boms, search]);

  const handleCreateBom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bomForm.finishedProductId || !bomForm.name) {
      toast.error("Please fill all required fields.");
      return;
    }
    try {
      await manufacturingService.createBom(bomForm);
      toast.success("Bill of Materials created successfully.");
      setIsBomModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to create BOM.");
    }
  };

  const handleDeleteBom = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this Bill of Materials?")) return;
    try {
      await manufacturingService.deleteBom(id);
      toast.success("BOM removed.");
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to delete BOM.");
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderForm.bomId) {
      toast.error("Please select a BOM.");
      return;
    }
    try {
      await manufacturingService.createWorkOrder(orderForm);
      toast.success("Work Order issued successfully.");
      setIsOrderModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to issue work order.");
    }
  };

  const handleStartOrder = async (id: string) => {
    try {
      await manufacturingService.startWorkOrder(id);
      toast.success("Production started for this Work Order.");
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to start order.");
    }
  };

  const handleQualitySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    try {
      await manufacturingService.updateQualityCheck(selectedOrder.id, qualityForm);
      toast.success("Quality inspection results recorded.");
      setIsQualityModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to record quality check.");
    }
  };

  const handleCompleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    try {
      await manufacturingService.completeWorkOrder(selectedOrder.id, completeForm);
      toast.success("Work Order completed & finished goods added to stock!");
      setIsCompleteModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to complete work order.");
    }
  };

  return (
    <DashboardLayout>
      <PageContainer>
        <div className="w-full space-y-6">
          {/* Top Header */}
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
                  <Factory className="w-6 h-6 text-indigo-600" />
                  Manufacturing & Production Planning
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bill of Materials (BOM), work order routing, shop-floor execution, and quality control management
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <ExportDropdown
                title="Manufacturing Work Orders Report"
                filename="manufacturing-orders-report"
                headers={[
                  "Order No",
                  "Finished Product",
                  "BOM Formulation",
                  "Planned Qty",
                  "Completed Qty",
                  "Priority",
                  "Status",
                  "Quality Status",
                  "Total Cost (₹)",
                ]}
                rows={filteredOrders.map((wo) => [
                  wo.orderNumber,
                  wo.finishedProductName,
                  wo.bomName,
                  wo.plannedQuantity,
                  wo.completedQuantity,
                  wo.priority,
                  wo.status,
                  wo.qualityCheck?.status || "PENDING",
                  wo.totalCost,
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
                    onClick={() => setIsBomModalOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-lg border border-slate-300 dark:border-slate-700 transition"
                  >
                    <Layers className="w-3.5 h-3.5 text-indigo-600" />
                    <span>+ New BOM</span>
                  </button>

                  <button
                    onClick={() => setIsOrderModalOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg shadow-sm transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Issue Work Order</span>
                  </button>
                </> 
              )}
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Active BOMs</p>
                  <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                    {stats.totalBoms} Formulations
                  </h3>
                </div>
                <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 rounded-xl">
                  <Layers className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">Bill of Materials master assemblies</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">In Production</p>
                  <h3 className="text-2xl font-bold text-amber-500 mt-1">
                    {stats.inProgressCount} Active Orders
                  </h3>
                </div>
                <div className="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-xl">
                  <Clock className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-amber-600 font-medium mt-2">Live on factory shop-floor</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Completed Output</p>
                  <h3 className="text-2xl font-bold text-emerald-600 mt-1">
                    {stats.completedCount} Work Orders
                  </h3>
                </div>
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-xl">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-emerald-600 font-medium mt-2">Finished goods credited to stock</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Quality Pass Rate</p>
                  <h3 className="text-2xl font-bold text-indigo-600 mt-1">{stats.qualityPassRate}%</h3>
                </div>
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 rounded-xl">
                  <Sparkles className="w-6 h-6" />
                </div>
              </div>
              <p className="text-xs text-slate-400 mt-2">Tolerance & inspection compliance</p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
            <button
              onClick={() => setActiveTab("orders")}
              className={"flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition " + (activeTab === "orders" ? "bg-indigo-600 text-white shadow-sm" : "bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800")}
            >
              <Wrench className="w-4 h-4" />
              <span>Production Work Orders ({workOrders.length})</span>
            </button>

            <button
              onClick={() => setActiveTab("boms")}
              className={"flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition " + (activeTab === "boms" ? "bg-indigo-600 text-white shadow-sm" : "bg-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800")}
            >
              <Layers className="w-4 h-4" />
              <span>Bill of Materials Formulations ({boms.length})</span>
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={activeTab === "orders" ? "Search work orders..." : "Search Bill of Materials..."}
              className="w-full pl-9 pr-4 py-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
            />
          </div>

          {/* TAB 1: Work Orders Table */}
          {activeTab === "orders" && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase font-semibold text-xs">
                    <tr>
                      <th className="py-3.5 px-4">Order No</th>
                      <th className="py-3.5 px-4">Finished Product</th>
                      <th className="py-3.5 px-4">BOM Formulation</th>
                      <th className="py-3.5 px-4 text-right">Planned Qty</th>
                      <th className="py-3.5 px-4 text-right">Produced Qty</th>
                      <th className="py-3.5 px-4 text-center">Priority</th>
                      <th className="py-3.5 px-4 text-center">Status</th>
                      <th className="py-3.5 px-4 text-center">Quality Check</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {loading ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-slate-400">
                          Loading work orders...
                        </td>
                      </tr>
                    ) : filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-slate-400">
                          No work orders found. Create a BOM and issue a work order to begin.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 px-4 font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400">
                            {order.orderNumber}
                          </td>
                          <td className="py-3.5 px-4">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {order.finishedProductName}
                            </p>
                            <p className="text-xs text-slate-400">{order.finishedProductSku}</p>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                            {order.bomName}
                          </td>
                          <td className="py-3.5 px-4 text-right font-medium">
                            {order.plannedQuantity} Units
                          </td>
                          <td className="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-white">
                            {order.completedQuantity} Units
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={"px-2 py-0.5 rounded text-[11px] font-bold " + (
                                order.priority === "URGENT"
                                  ? "bg-rose-100 text-rose-700"
                                  : order.priority === "HIGH"
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-slate-100 text-slate-700"
                              )}
                            >
                              {order.priority}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={"px-2.5 py-0.5 rounded-full text-xs font-semibold " + (
                                order.status === "COMPLETED"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : order.status === "IN_PROGRESS"
                                  ? "bg-amber-100 text-amber-700"
                                  : "bg-blue-100 text-blue-700"
                              )}
                            >
                              {order.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={"px-2 py-0.5 rounded text-xs font-semibold " + (
                                order.qualityCheck?.status === "PASSED"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : order.qualityCheck?.status === "FAILED"
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-slate-100 text-slate-600"
                              )}
                            >
                              {order.qualityCheck?.status || "PENDING"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {order.status === "PLANNED" && isManagerOrAdmin && (
                                <button
                                  onClick={() => handleStartOrder(order.id)}
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded transition"
                                >
                                  Start
                                </button>
                              )}

                              {order.status === "IN_PROGRESS" && isManagerOrAdmin && (
                                <>
                                  <button
                                    onClick={() => {
                                      setSelectedOrder(order);
                                      setIsQualityModalOpen(true);
                                    }}
                                    className="px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded border border-indigo-200"
                                  >
                                    QC Inspect
                                  </button>
                                  <button
                                    onClick={() => {
                                      setSelectedOrder(order);
                                      setCompleteForm({
                                        completedQuantity: order.plannedQuantity,
                                        scrapQuantity: 0,
                                      });
                                      setIsCompleteModalOpen(true);
                                    }}
                                    className="px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-100 hover:bg-emerald-200 rounded"
                                  >
                                    Complete & Stock
                                  </button>
                                </>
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

          {/* TAB 2: BOMs Table */}
          {activeTab === "boms" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredBoms.map((bom) => (
                  <div
                    key={bom.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm space-y-4"
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {bom.bomCode}
                        </span>
                        <h3 className="font-bold text-slate-900 dark:text-white text-base mt-0.5">
                          {bom.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Produces: <span className="font-semibold text-slate-700 dark:text-slate-300">{bom.finishedProductName}</span> ({bom.finishedProductSku})
                        </p>
                      </div>
                      {isManagerOrAdmin && (
                        <button
                          onClick={() => handleDeleteBom(bom.id)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition"
                          title="Delete BOM"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Component Items List */}
                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden text-xs">
                      <div className="bg-slate-50 dark:bg-slate-800/60 px-3 py-2 font-semibold text-slate-600 dark:text-slate-300 flex justify-between">
                        <span>Component Bill of Materials</span>
                        <span>Qty / Subtotal</span>
                      </div>
                      <div className="divide-y divide-slate-100 dark:divide-slate-800 p-2 space-y-1.5">
                        {bom.items.map((item: any) => (
                          <div key={item.id} className="flex justify-between items-center py-1">
                            <div>
                              <p className="font-medium text-slate-900 dark:text-white">{item.productName}</p>
                              <p className="text-[10px] text-slate-400 font-mono">{item.productSku}</p>
                            </div>
                            <div className="text-right">
                              <span className="font-semibold">{item.quantity} Units</span>
                              <p className="text-[10px] text-slate-500">₹{item.totalCost.toLocaleString("en-IN")}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Cost Breakdown */}
                    <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-lg text-xs space-y-1">
                      <div className="flex justify-between text-slate-500">
                        <span>Routing Labor Cost:</span>
                        <span>₹{bom.routingLaborCost}</span>
                      </div>
                      <div className="flex justify-between text-slate-500">
                        <span>Overhead Cost:</span>
                        <span>₹{bom.overheadCost}</span>
                      </div>
                      <div className="border-t border-slate-200 dark:border-slate-700 pt-1 flex justify-between font-bold text-slate-900 dark:text-white">
                        <span>Estimated Unit Cost:</span>
                        <span className="text-indigo-600 dark:text-indigo-400">
                          ₹{bom.totalUnitCost.toLocaleString("en-IN")} / Unit
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={() => {
                          setOrderForm((prev) => ({ ...prev, bomId: bom.id }));
                          setIsOrderModalOpen(true);
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition"
                      >
                        <Wrench className="w-3.5 h-3.5" />
                        <span>Issue Work Order</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Modal: Create BOM */}
          {isBomModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-5 h-5 text-indigo-600" />
                    Create Bill of Materials (BOM)
                  </h2>
                  <button onClick={() => setIsBomModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
                </div>

                <form onSubmit={handleCreateBom} className="space-y-4 mt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Formulation Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Standard Model A Assembly V1"
                      value={bomForm.name}
                      onChange={(e) => setBomForm({ ...bomForm, name: e.target.value })}
                      required
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Finished Product *</label>
                      <select
                        value={bomForm.finishedProductId}
                        onChange={(e) => setBomForm({ ...bomForm, finishedProductId: e.target.value })}
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      >
                        <option value="">-- Select Product --</option>
                        {inventory.map((inv) => (
                          <option key={inv.productId} value={inv.productId}>
                            {inv.product.name} ({inv.product.sku})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Batch Yield Output</label>
                      <input
                        type="number"
                        min="1"
                        value={bomForm.outputQuantity}
                        onChange={(e) => setBomForm({ ...bomForm, outputQuantity: Number(e.target.value) })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Components */}
                  <div className="bg-slate-50 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex justify-between items-center">
                      <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">Raw Material Components</p>
                      <button
                        type="button"
                        onClick={() => setBomForm({ ...bomForm, items: [...bomForm.items, { productId: "", quantity: 1 }] })}
                        className="text-xs text-indigo-600 font-semibold hover:underline"
                      >
                        + Add Component
                      </button>
                    </div>

                    {bomForm.items.map((item, idx) => (
                      <div key={idx} className="flex gap-2 items-center">
                        <select
                          value={item.productId}
                          onChange={(e) => {
                            const updated = [...bomForm.items];
                            updated[idx].productId = e.target.value;
                            setBomForm({ ...bomForm, items: updated });
                          }}
                          required
                          className="flex-1 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                        >
                          <option value="">-- Choose Component --</option>
                          {inventory.map((inv) => (
                            <option key={inv.productId} value={inv.productId}>
                              {inv.product.name} ({inv.product.sku})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min="1"
                          placeholder="Qty"
                          value={item.quantity}
                          onChange={(e) => {
                            const updated = [...bomForm.items];
                            updated[idx].quantity = Number(e.target.value);
                            setBomForm({ ...bomForm, items: updated });
                          }}
                          className="w-20 text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                        />
                        {bomForm.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = bomForm.items.filter((_, i) => i !== idx);
                              setBomForm({ ...bomForm, items: updated });
                            }}
                            className="text-rose-500 font-bold px-2"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Routing Labor Cost (₹)</label>
                      <input
                        type="number"
                        value={bomForm.routingLaborCost}
                        onChange={(e) => setBomForm({ ...bomForm, routingLaborCost: Number(e.target.value) })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Factory Overhead Cost (₹)</label>
                      <input
                        type="number"
                        value={bomForm.overheadCost}
                        onChange={(e) => setBomForm({ ...bomForm, overheadCost: Number(e.target.value) })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onClick={() => setIsBomModalOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-sm">Cancel</button>
                    <button type="submit" className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold">Save Formulation</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal: Issue Work Order */}
          {isOrderModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Wrench className="w-5 h-5 text-indigo-600" />
                    Issue Manufacturing Work Order
                  </h2>
                  <button onClick={() => setIsOrderModalOpen(false)} className="text-slate-400 hover:text-slate-600 font-bold">✕</button>
                </div>

                <form onSubmit={handleCreateOrder} className="space-y-4 mt-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Select BOM Formulation *</label>
                    <select
                      value={orderForm.bomId}
                      onChange={(e) => setOrderForm({ ...orderForm, bomId: e.target.value })}
                      required
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                    >
                      <option value="">-- Choose BOM --</option>
                      {boms.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.bomCode}) - {b.finishedProductName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Planned Production Qty *</label>
                      <input
                        type="number"
                        min="1"
                        value={orderForm.plannedQuantity}
                        onChange={(e) => setOrderForm({ ...orderForm, plannedQuantity: Number(e.target.value) })}
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Priority</label>
                      <select
                        value={orderForm.priority}
                        onChange={(e) => setOrderForm({ ...orderForm, priority: e.target.value as any })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                      >
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High</option>
                        <option value="URGENT">Urgent</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Scheduled Start Date</label>
                      <input
                        type="date"
                        value={orderForm.startDate}
                        onChange={(e) => setOrderForm({ ...orderForm, startDate: e.target.value })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Delivery Due Date</label>
                      <input
                        type="date"
                        value={orderForm.dueDate}
                        onChange={(e) => setOrderForm({ ...orderForm, dueDate: e.target.value })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onClick={() => setIsOrderModalOpen(false)} className="px-4 py-2 border border-slate-200 rounded-lg text-sm">Cancel</button>
                    <button type="submit" className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold">Issue Order</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal: Quality Inspection */}
          {isQualityModalOpen && selectedOrder && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-600" />
                    QC Inspection: {selectedOrder.orderNumber}
                  </h2>
                  <button onClick={() => setIsQualityModalOpen(false)} className="text-slate-400 font-bold">✕</button>
                </div>

                <form onSubmit={handleQualitySubmit} className="space-y-4 mt-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Inspection Verdict</label>
                      <select
                        value={qualityForm.status}
                        onChange={(e) => setQualityForm({ ...qualityForm, status: e.target.value as any })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-white"
                      >
                        <option value="PASSED">Passed</option>
                        <option value="REWORK">Requires Rework</option>
                        <option value="FAILED">Failed / Rejected</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Tolerance Compliance %</label>
                      <input
                        type="number"
                        step="0.1"
                        value={qualityForm.toleranceScore}
                        onChange={(e) => setQualityForm({ ...qualityForm, toleranceScore: Number(e.target.value) })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Defects Count</label>
                    <input
                      type="number"
                      min="0"
                      value={qualityForm.defectCount}
                      onChange={(e) => setQualityForm({ ...qualityForm, defectCount: Number(e.target.value) })}
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Quality Inspector Notes</label>
                    <textarea
                      rows={2}
                      value={qualityForm.notes}
                      onChange={(e) => setQualityForm({ ...qualityForm, notes: e.target.value })}
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onClick={() => setIsQualityModalOpen(false)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
                    <button type="submit" className="px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold">Record QC</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal: Complete Work Order */}
          {isCompleteModalOpen && selectedOrder && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
              <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Boxes className="w-5 h-5 text-emerald-600" />
                    Complete Order & Inbound Goods
                  </h2>
                  <button onClick={() => setIsCompleteModalOpen(false)} className="text-slate-400 font-bold">✕</button>
                </div>

                <form onSubmit={handleCompleteSubmit} className="space-y-4 mt-4">
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl text-xs text-emerald-800 dark:text-emerald-300">
                    Completing this work order will automatically deduct raw material components from inventory and credit finished products to your active warehouse stock.
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Completed Yield *</label>
                      <input
                        type="number"
                        min="1"
                        value={completeForm.completedQuantity}
                        onChange={(e) => setCompleteForm({ ...completeForm, completedQuantity: Number(e.target.value) })}
                        required
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Scrap / Waste Qty</label>
                      <input
                        type="number"
                        min="0"
                        value={completeForm.scrapQuantity}
                        onChange={(e) => setCompleteForm({ ...completeForm, scrapQuantity: Number(e.target.value) })}
                        className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                    <button type="button" onClick={() => setIsCompleteModalOpen(false)} className="px-4 py-2 border rounded-lg text-sm">Cancel</button>
                    <button type="submit" className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold">Confirm & Post to Stock</button>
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

export default ManufacturingPage;