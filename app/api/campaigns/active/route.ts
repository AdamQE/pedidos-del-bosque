import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isCampaignOpen } from "@/lib/business";

export async function GET() {
  const campaign = await prisma.campaign.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
    include: {
      orders: { select: { id: true } }
    }
  });

  const products = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" }
  });

  if (!campaign) {
    return NextResponse.json({ campaign: null, products });
  }

  const orderCount = campaign.orders.length;
  const { orders, ...campaignData } = campaign;

  return NextResponse.json({
    campaign: campaignData,
    products,
    orderCount,
    isOpen: isCampaignOpen(campaign, orderCount)
  });
}
