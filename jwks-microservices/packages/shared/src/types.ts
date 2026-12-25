export type UserRole = 'user' | 'admin';

export interface JwtUserPayload {
  sub: string;
  email: string;
  role: UserRole;
  iss?: string;
  aud?: string | string[];
  iat?: number;
  exp?: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'SHIPPED' | 'CANCELLED';

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  userId: string;
  userEmail: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export const JWT_CONFIG = {
  ISSUER: 'jwks-auth-service',
  AUDIENCE: 'jwks-microservices',
  ALGORITHM: 'RS256',
} as const;
