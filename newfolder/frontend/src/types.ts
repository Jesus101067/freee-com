export interface Product {
  id: string;
  title: string;
  description: string;
  category: string;
  brand: string;
  priceCents: number;
  originalPriceCents?: number;
  rating: number;
  reviewCount: number;
  inStock: boolean;
  fastDelivery: boolean;
  badge?: string;
  accentColor: string;
  iconType: string;
  specs: string[];
}

export interface Review {
  id: string;
  productId: string;
  ownerId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  createdAt: string;
}

export interface CartItem {
  id: string;
  ownerId: string;
  productId: string;
  quantity: number;
  updatedAt: string;
}

export interface WishlistItem {
  id: string;
  ownerId: string;
  productId: string;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  title: string;
  priceCents: number;
  quantity: number;
  iconType: string;
  accentColor: string;
}

export interface Order {
  id: string;
  ownerId: string;
  items: OrderItem[];
  totalCents: number;
  shippingName: string;
  shippingAddress: string;
  shippingCity: string;
  paymentLabel: string;
  status: string;
  createdAt: string;
}
