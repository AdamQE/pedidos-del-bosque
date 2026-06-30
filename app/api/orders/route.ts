import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { buildWhatsAppMessage, isCampaignOpen } from "@/lib/business";
import { WHATSAPP_NUMBER } from "@/lib/config";

const orderSchema = z.object({
  name: z.string().trim().min(2),
  phone: z.string().trim().min(5),
  address: z.string().trim().min(4),
  addressLat: z.number().finite().optional(),
  addressLng: z.number().finite().optional(),
  reference: z.string().trim().optional(),
  items: z.array(z.object({ productId: z.string(), quantity: z.number().int().min(0).max(99) }))
});

export async function POST(request: Request) {
  const parsed = orderSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Datos incompletos o inválidos." }, { status: 400 });
  }

  const requestedItems = parsed.data.items.filter((item) => item.quantity > 0);
  if (!requestedItems.length) {
    return NextResponse.json({ error: "El pedido debe tener al menos un producto." }, { status: 400 });
  }

  const campaign = await prisma.campaign.findFirst({
    where: { isActive: true },
    include: { orders: { select: { id: true } } }
  });

  if (!campaign || !isCampaignOpen(campaign, campaign.orders.length)) {
    return NextResponse.json({ error: "La campaña de pedidos ha finalizado." }, { status: 409 });
  }

  const products = await prisma.product.findMany({
    where: { id: { in: requestedItems.map((item) => item.productId) }, isActive: true }
  });

  if (products.length !== requestedItems.length) {
    return NextResponse.json({ error: "Uno o más productos no están disponibles." }, { status: 400 });
  }

  const productMap = new Map(products.map((product) => [product.id, product]));
  const items = requestedItems.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) throw new Error("PRODUCT_NOT_FOUND");
    return {
      productId: item.productId,
      name: product.name,
      quantity: item.quantity,
      unitPrice: product.price,
      subtotal: product.price * item.quantity
    };
  });

  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);

  let result: { customer: { name: string; phone: string; address: string; reference: string | null }; order: { id: string } };

  try {
    result = await prisma.$transaction(async (tx) => {
      const freshCount = await tx.order.count({ where: { campaignId: campaign.id } });
      if (!isCampaignOpen(campaign, freshCount)) {
        throw new Error("CAMPAIGN_CLOSED");
      }

      const customer = await tx.customer.create({
        data: {
          name: parsed.data.name,
          phone: parsed.data.phone,
          address: parsed.data.address,
          addressLat: parsed.data.addressLat,
          addressLng: parsed.data.addressLng,
          reference: parsed.data.reference || null
        }
      });

      const order = await tx.order.create({
        data: {
          campaignId: campaign.id,
          customerId: customer.id,
          totalUnits,
          totalAmount,
          freeDelivery: totalUnits >= 4,
          whatsappClickedAt: new Date(),
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              subtotal: item.subtotal
            }))
          }
        },
        include: { customer: true }
      });

      return { customer, order };
    });
  } catch (error) {
    if (error instanceof Error && error.message === "CAMPAIGN_CLOSED") {
      return NextResponse.json({ error: "La campaña de pedidos ha finalizado." }, { status: 409 });
    }

    throw error;
  }

  const message = buildWhatsAppMessage({
    name: result.customer.name,
    phone: result.customer.phone,
    address: result.customer.address,
    reference: result.customer.reference,
    campaignName: campaign.name,
    deliveryDate: campaign.deliveryDate,
    items,
    totalUnits,
    totalAmount
  });

  const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

  return NextResponse.json({ orderId: result.order.id, whatsappUrl });
}
