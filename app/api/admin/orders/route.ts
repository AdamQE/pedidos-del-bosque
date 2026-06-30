import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAdmin();
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        customer: true,
        campaign: true,
        items: { include: { product: true } }
      }
    });
    return NextResponse.json({ orders });
  } catch {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
}
