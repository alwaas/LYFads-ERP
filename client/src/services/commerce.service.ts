import api from "./api";

export interface CommerceProduct {
  id: string;
  name: string;
  sku: string;
  category: string;
  description: string | null;
  unit: string;
  sellingPrice: number;
  taxRate: number;
  quantityOnHand: number;
  inStock: boolean;
  isLowStock: boolean;
}

export interface CommerceOrderPayload {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  shippingAddress: string;
  paymentMethod?: string;
  notes?: string;
  items: { productId: string; quantity: number }[];
}

export interface CommerceOrderItem {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  fulfilledQuantity: number;
}

export interface CommerceOrder {
  id: string;
  orderNumber: string;
  orderDate: string;
  status: string;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  clientName: string;
  clientEmail: string;
  notes: string;
  isCommerce: boolean;
  itemCount: number;
  items: CommerceOrderItem[];
}

export interface CommerceAnalytics {
  totalGmv: number;
  totalOrders: number;
  completedOrders: number;
  pendingFulfillment: number;
  averageOrderValue: number;
  fulfillmentRate: number;
  topSellingProducts: {
    name: string;
    sku: string;
    units: number;
    revenue: number;
  }[];
}

export const getCommerceCatalog = async (): Promise<CommerceProduct[]> => {
  const { data } = await api.get("/sales-orders/commerce/catalog");
  return data.data;
};

export const createCommerceOrder = async (payload: CommerceOrderPayload): Promise<any> => {
  const { data } = await api.post("/sales-orders/commerce/order", payload);
  return data.data;
};

export const getCommerceOrders = async (): Promise<CommerceOrder[]> => {
  const { data } = await api.get("/sales-orders/commerce/orders");
  return data.data;
};

export const getCommerceAnalytics = async (): Promise<CommerceAnalytics> => {
  const { data } = await api.get("/sales-orders/commerce/analytics");
  return data.data;
};