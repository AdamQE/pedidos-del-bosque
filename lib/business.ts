import type { Campaign, Order, OrderItem, Product, Customer } from "@prisma/client";

export const PRODUCTS = [
  "Galletas de Chocolate con Almendra",
  "Galletas de Avena con chispas de chocolate"
] as const;

export function isCampaignOpen(
  campaign: Pick<Campaign, "isActive" | "startsAt" | "endsAt" | "maxOrders">,
  orderCount: number,
  now = new Date()
) {
  return campaign.isActive && campaign.startsAt <= now && campaign.endsAt > now && orderCount < campaign.maxOrders;
}

export function formatDateTime(date: Date | string) {
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/La_Paz"
  }).format(new Date(date));
}

export function formatDateOnly(date: Date | string) {
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeZone: "America/La_Paz"
  }).format(new Date(date));
}

export function buildWhatsAppMessage(input: {
  name: string;
  phone: string;
  address: string;
  reference?: string | null;
  campaignName: string;
  deliveryDate: Date | string;
  items: Array<{ name: string; quantity: number }>;
  totalUnits: number;
  totalAmount: number;
}) {
  const lines = input.items.map((item) => `- ${item.name}: ${item.quantity} unidad(es)`).join("\n");

  return `Hola Del Bosque, quiero confirmar mi pedido:

Nombre: ${input.name}
Celular: ${input.phone}
Dirección: ${input.address}
Referencia: ${input.reference || "Sin referencia"}

Pedido:
${lines}

Total unidades: ${input.totalUnits}
Total a pagar: Bs ${input.totalAmount}
Delivery: Gratis en Cochabamba si son 4 unidades o más.

Campaña: ${input.campaignName}
Fecha de entrega: ${formatDateOnly(input.deliveryDate)}

Quedo atento/a para realizar el pago por QR.`;
}

export type OrderWithDetails = Order & {
  customer: Customer;
  campaign: Campaign;
  items: Array<OrderItem & { product: Product }>;
};

export function orderProductsLabel(order: Pick<OrderWithDetails, "items">) {
  return order.items.map((item) => `${item.product.name} x${item.quantity}`).join(", ");
}

export function buildMapsUrl(orders: Array<Pick<OrderWithDetails, "customer">>) {
  const sorted = [...orders].sort((a, b) => a.customer.address.localeCompare(b.customer.address, "es"));
  const stops = sorted.map((order) => `${order.customer.address}, Cochabamba, Bolivia`);
  const destination = stops.pop();

  if (!destination) return "https://www.google.com/maps";

  const params = new URLSearchParams({
    api: "1",
    travelmode: "driving",
    destination
  });

  if (stops.length) {
    params.set("waypoints", stops.join("|"));
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
