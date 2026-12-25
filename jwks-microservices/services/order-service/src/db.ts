import { randomUUID } from 'node:crypto';
import type { Order, OrderItem, OrderStatus } from '@jwks-ms/shared';

export class OrderDummyDb {
  private readonly orders = new Map<string, Order>();

  listAll(): Order[] {
    return Array.from(this.orders.values());
  }

  listByUser(userId: string): Order[] {
    return Array.from(this.orders.values()).filter((o) => o.userId === userId);
  }

  getById(id: string): Order | undefined {
    return this.orders.get(id);
  }

  create(input: {
    userId: string;
    userEmail: string;
    items: OrderItem[];
    totalAmount: number;
  }): Order {
    const now = new Date().toISOString();
    const order: Order = {
      id: `ord-${randomUUID().slice(0, 8)}`,
      userId: input.userId,
      userEmail: input.userEmail,
      items: input.items,
      totalAmount: input.totalAmount,
      status: 'CONFIRMED',
      createdAt: now,
      updatedAt: now,
    };
    this.orders.set(order.id, order);
    return order;
  }

  updateStatus(id: string, status: OrderStatus): Order | undefined {
    const existing = this.orders.get(id);
    if (!existing) return undefined;
    const updated: Order = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    this.orders.set(id, updated);
    return updated;
  }
}
