import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { buildMapsUrl } from "@/lib/business";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const campaign = await prisma.campaign.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: "desc" }
    });

    const reference = campaign ?? (await prisma.campaign.findFirst({ orderBy: { createdAt: "desc" } }));
    const campaignEnded = reference ? new Date(reference.endsAt) <= new Date() : false;

    const orders = reference
      ? await prisma.order.findMany({
          where: { campaignId: reference.id, status: { in: ["aceptado", "entregado"] } },
          orderBy: [{ customer: { address: "asc" } }, { createdAt: "asc" }],
          include: { customer: true, campaign: true, items: { include: { product: true } } }
        })
      : [];

    return NextResponse.json({
      campaign: reference,
      campaignEnded,
      orders,
      mapsUrl: buildMapsUrl(orders)
    });
  } catch {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
}
