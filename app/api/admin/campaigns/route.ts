import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const campaignSchema = z.object({
  name: z.string().trim().min(3),
  description: z.string().trim().optional(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  deliveryDate: z.string().datetime(),
  maxOrders: z.number().int().min(1),
  isActive: z.boolean().default(false)
});

export async function GET() {
  try {
    await requireAdmin();
    const campaigns = await prisma.campaign.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { orders: true } } }
    });
    return NextResponse.json({ campaigns });
  } catch {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const parsed = campaignSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos de campaña inválidos." }, { status: 400 });
    }

    if (new Date(parsed.data.endsAt) <= new Date(parsed.data.startsAt)) {
      return NextResponse.json({ error: "La fecha límite debe ser posterior al inicio." }, { status: 400 });
    }

    const campaign = await prisma.$transaction(async (tx) => {
      if (parsed.data.isActive) {
        await tx.campaign.updateMany({ where: { isActive: true }, data: { isActive: false } });
      }

      return tx.campaign.create({
        data: {
          name: parsed.data.name,
          description: parsed.data.description || null,
          startsAt: new Date(parsed.data.startsAt),
          endsAt: new Date(parsed.data.endsAt),
          deliveryDate: new Date(parsed.data.deliveryDate),
          maxOrders: parsed.data.maxOrders,
          isActive: parsed.data.isActive
        }
      });
    });

    return NextResponse.json({ campaign });
  } catch {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
}
