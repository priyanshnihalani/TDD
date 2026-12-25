import { randomUUID } from 'node:crypto';
import { HttpError, type Product } from '@jwks-ms/shared';

export interface ReserveItemRequest {
  productId: string;
  quantity: number;
}

export interface ReservedItemResult {
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export class CatalogueDummyDb {
  private readonly products = new Map<string, Product>();

  constructor() {
    this.seed();
  }

  private seed(): void {
    const now = new Date().toISOString();
    const initial: Product[] = [
      {
        id: 'prod-1',
        name: 'Mechanical Keyboard',
        description: 'Compact 75% hot-swappable mechanical keyboard',
        price: 129.99,
        stock: 25,
        category: 'peripherals',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-2',
        name: 'USB-C Multiport Hub',
        description: '7-in-1 USB-C hub with 4K HDMI and 100W PD',
        price: 49.5,
        stock: 40,
        category: 'accessories',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-3',
        name: 'Ergonomic Wireless Mouse',
        description: 'Low-latency wireless mouse with silent switches',
        price: 79.0,
        stock: 15,
        category: 'peripherals',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'prod-4',
        name: '27-inch 4K IPS Monitor',
        description: 'Factory-calibrated 4K display for developers',
        price: 399.0,
        stock: 8,
        category: 'displays',
        createdAt: now,
        updatedAt: now,
      },
    ];

    for (const p of initial) {
      this.products.set(p.id, p);
    }
  }

  list(category?: string): Product[] {
    const all = Array.from(this.products.values());
    if (!category) return all;
    const normalized = category.toLowerCase();
    return all.filter((p) => p.category.toLowerCase() === normalized);
  }

  getById(id: string): Product | undefined {
    return this.products.get(id);
  }

  create(input: {
    name: string;
    description: string;
    price: number;
    stock: number;
    category: string;
  }): Product {
    const now = new Date().toISOString();
    const product: Product = {
      id: `prod-${randomUUID().slice(0, 8)}`,
      name: input.name.trim(),
      description: input.description.trim(),
      price: input.price,
      stock: input.stock,
      category: input.category.trim().toLowerCase(),
      createdAt: now,
      updatedAt: now,
    };
    this.products.set(product.id, product);
    return product;
  }

  update(
    id: string,
    patch: Partial<Pick<Product, 'name' | 'description' | 'price' | 'stock' | 'category'>>
  ): Product | undefined {
    const existing = this.products.get(id);
    if (!existing) return undefined;

    const updated: Product = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    this.products.set(id, updated);
    return updated;
  }

  delete(id: string): boolean {
    return this.products.delete(id);
  }

  reserveStock(items: ReserveItemRequest[]): ReservedItemResult[] {
    if (!Array.isArray(items) || items.length === 0) {
      throw new HttpError(400, 'items array must not be empty');
    }

    // Aggregate quantities per productId in case duplicates are passed
    const aggregated = new Map<string, number>();
    for (const item of items) {
      if (!item.productId || !Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new HttpError(400, 'Each item must have a valid productId and positive integer quantity');
      }
      aggregated.set(item.productId, (aggregated.get(item.productId) ?? 0) + item.quantity);
    }

    // Validate all products & stock before mutating
    const resolved: { product: Product; quantity: number }[] = [];
    for (const [productId, quantity] of aggregated.entries()) {
      const product = this.products.get(productId);
      if (!product) {
        throw new HttpError(404, `Product not found: ${productId}`);
      }
      if (product.stock < quantity) {
        throw new HttpError(
          409,
          `Insufficient stock for ${product.name} (requested ${quantity}, available ${product.stock})`
        );
      }
      resolved.push({ product, quantity });
    }

    // Commit stock deduction
    const now = new Date().toISOString();
    const results: ReservedItemResult[] = [];
    for (const { product, quantity } of resolved) {
      product.stock -= quantity;
      product.updatedAt = now;
      results.push({
        productId: product.id,
        productName: product.name,
        quantity,
        unitPrice: product.price,
      });
    }

    return results;
  }
}
