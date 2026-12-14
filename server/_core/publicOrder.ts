type PublicOrder = {
  id: number;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  createdAt: Date;
  updatedAt: Date;
};

type PublicItem = {
  productName: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
};

type PublicZone = { name: string; estimatedNote: string | null } | null;

export function toPublicOrderView(order: PublicOrder, items: PublicItem[], zone: PublicZone) {
  return {
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      subtotal: order.subtotal,
      deliveryFee: order.deliveryFee,
      total: order.total,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
    items,
    zone,
  };
}
