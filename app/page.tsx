import { LandingPage } from "@/components/LandingPage";
import { prisma } from "@/lib/prisma";
import { isCampaignOpen } from "@/lib/business";

export const dynamic = "force-dynamic";

export default async function Home() {
  const campaign = await prisma.campaign.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
    include: { orders: { select: { id: true } } }
  });
  const products = await prisma.product.findMany({ where: { isActive: true }, orderBy: { createdAt: "asc" } });

  const orderCount = campaign?.orders.length ?? 0;
  const serializedCampaign = campaign
    ? {
        id: campaign.id,
        name: campaign.name,
        description: campaign.description,
        startsAt: campaign.startsAt.toISOString(),
        endsAt: campaign.endsAt.toISOString(),
        deliveryDate: campaign.deliveryDate.toISOString(),
        maxOrders: campaign.maxOrders
      }
    : null;

  const serializedProducts = products.map((product) => ({
    id: product.id,
    name: product.name,
    price: product.price
  }));

  return (
    <LandingPage
      initialData={{
        campaign: serializedCampaign,
        products: serializedProducts,
        orderCount,
        isOpen: campaign ? isCampaignOpen(campaign, orderCount) : false
      }}
    />
  );
}
