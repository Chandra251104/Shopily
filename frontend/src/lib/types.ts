export interface StoreSummary {
  id: number;
  owner_id?: number;
  name: string;
  slug: string;
  subdomain?: string | null;
  custom_domain?: string | null;
  description?: string | null;
  logo_path?: string | null;
  banner_path?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  currency: string;
  plan?: 'starter' | 'growth';
  status: 'active' | 'suspended' | 'deactivated';
  settings?: {
    flat_shipping_fee?: number;
    low_stock_threshold?: number;
    [key: string]: unknown;
  };
  products_count?: number;
  orders_count?: number;
  owner?: {
    id: number;
    name: string;
    email: string;
    status: string;
  };
  created_at?: string;
}

export interface StoreMembership {
  id: number;
  store_id: number;
  user_id?: number;
  role: 'owner' | 'staff';
  permissions: string[];
  status: 'active' | 'invited' | 'disabled';
  store: StoreSummary;
  user?: {
    id: number;
    name: string;
    email: string;
    status: string;
  };
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  is_platform_admin: boolean;
  status: 'active' | 'suspended' | 'deactivated';
  store_memberships?: StoreMembership[];
  owned_stores_count?: number;
  created_at?: string;
}

export interface Category {
  id: number;
  store_id: number;
  parent_id?: number | null;
  name: string;
  slug: string;
  description?: string | null;
  is_active: boolean;
  products_count?: number;
}

export interface ProductImage {
  id: number;
  product_id: number;
  path: string;
  url: string;
  alt_text?: string | null;
  sort_order: number;
  is_primary: boolean;
}

export interface ProductVariant {
  id: number;
  store_id: number;
  product_id: number;
  name: string;
  sku: string;
  options?: Record<string, string> | null;
  price: string | number;
  compare_at_price?: string | number | null;
  stock: number;
  low_stock_threshold: number;
  is_active: boolean;
  product?: {
    id: number;
    name: string;
    slug: string;
    status?: string;
    images?: ProductImage[];
    discount_type?: 'none' | 'percentage' | 'fixed';
    discount_value?: string | number;
  };
}

export interface Product {
  id: number;
  store_id: number;
  category_id?: number | null;
  name: string;
  slug: string;
  description?: string | null;
  status: 'draft' | 'active' | 'archived';
  base_price: string | number;
  discount_type: 'none' | 'percentage' | 'fixed';
  discount_value: string | number;
  has_variants: boolean;
  category?: Category | null;
  variants: ProductVariant[];
  images: ProductImage[];
  created_at?: string;
}

export interface InventoryMovement {
  id: number;
  product_variant_id: number;
  type: string;
  quantity_change: number;
  stock_before: number;
  stock_after: number;
  notes?: string | null;
  created_at: string;
  variant?: ProductVariant;
  user?: { id: number; name: string; email: string } | null;
}

export interface Customer {
  id: number;
  store_id: number;
  user_id?: number | null;
  name: string;
  email: string;
  phone?: string | null;
  default_address?: Record<string, string> | null;
  total_orders: number;
  total_spent: string | number;
  last_order_at?: string | null;
  orders_count?: number;
  orders?: Order[];
}

export interface OrderItem {
  id: number;
  product_id: number;
  product_variant_id: number;
  product_name: string;
  variant_name: string;
  sku: string;
  unit_price: string | number;
  discount_amount: string | number;
  quantity: number;
  line_total: string | number;
}

export interface Payment {
  id: number;
  store_id: number;
  order_id: number;
  gateway: string;
  midtrans_order_id: string;
  snap_token?: string | null;
  snap_redirect_url?: string | null;
  payment_type?: string | null;
  transaction_id?: string | null;
  transaction_status: string;
  gross_amount: string | number;
  paid_at?: string | null;
  created_at?: string;
  store?: { id: number; name: string; slug: string };
  order?: {
    id: number;
    order_number: string;
    status: string;
    payment_status: string;
    customer?: { id: number; name: string; email: string };
  };
}

export interface Order {
  id: number;
  store_id: number;
  customer_id: number;
  order_number: string;
  status: string;
  payment_status: string;
  subtotal: string | number;
  discount_total: string | number;
  shipping_fee: string | number;
  grand_total: string | number;
  shipping_address: {
    recipient: string;
    phone: string;
    address: string;
    city: string;
    postal_code: string;
    notes?: string;
  };
  notes?: string | null;
  paid_at?: string | null;
  cancelled_at?: string | null;
  created_at: string;
  customer?: Customer;
  items?: OrderItem[];
  latest_payment?: Payment | null;
  payments?: Payment[];
}

export interface CartItem {
  id: number;
  product_variant_id: number;
  quantity: number;
  unit_price: number;
  line_total: number;
  variant?: ProductVariant;
  product?: Product;
}

export interface Cart {
  id?: number;
  session_token: string;
  items: CartItem[];
  subtotal: number;
}

export interface Paginated<T> {
  current_page: number;
  data: T[];
  last_page: number;
  per_page: number;
  total: number;
}
