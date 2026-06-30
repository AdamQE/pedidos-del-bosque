import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const campaigns = await prisma.campaign.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        orders: {
          include: {
            customer: true,
            items: { include: { product: true } }
          }
        }
      }
    });

    const stats = campaigns.map((campaign) => {
      const productTotals = new Map<string, number>();
      const customerTotals = new Map<string, { name: string; phone: string; count: number }>();

      for (const order of campaign.orders) {
        const existing = customerTotals.get(order.customer.phone);
        customerTotals.set(order.customer.phone, {
          name: order.customer.name,
          phone: order.customer.phone,
          count: (existing?.count ?? 0) + 1
        });

        for (const item of order.items) {
          productTotals.set(item.product.name, (productTotals.get(item.product.name) ?? 0) + item.quantity);
        }
      }

      const topProduct = [...productTotals.entries()].sort((a, b) => b[1] - a[1])[0];
      const accepted = campaign.orders.filter((order) => order.status === "aceptado").length;
      const generated = campaign.orders.length;

      return {
        campaignId: campaign.id,
        campaignName: campaign.name,
        totalOrders: generated,
        accepted,
        rejected: campaign.orders.filter((order) => order.status === "rechazado").length,
        delivered: campaign.orders.filter((order) => order.status === "entregado").length,
        totalUnits: campaign.orders.reduce((sum, order) => sum + order.totalUnits, 0),
        totalAmount: campaign.orders.reduce((sum, order) => sum + order.totalAmount, 0),
        topProduct: topProduct ? { name: topProduct[0], quantity: topProduct[1] } : null,
        whatsappClicks: campaign.orders.filter((order) => order.whatsappClickedAt).length,
        acceptanceRate: generated ? Math.round((accepted / generated) * 100) : 0,
        recurringCustomers: [...customerTotals.values()].sort((a, b) => b.count - a.count)
      };
    });

    return NextResponse.json({ stats });
  } catch {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
}
