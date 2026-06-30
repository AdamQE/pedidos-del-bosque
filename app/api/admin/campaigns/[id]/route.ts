import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const patchSchema = z.object({
  isActive: z.boolean()
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos." }, { status: 400 });
    }

    const { id } = await context.params;
    const campaign = await prisma.$transaction(async (tx) => {
      if (parsed.data.isActive) {
        await tx.campaign.updateMany({ where: { isActive: true, NOT: { id } }, data: { isActive: false } });
      }

      return tx.campaign.update({
        where: { id },
        data: { isActive: parsed.data.isActive }
      });
    });

    return NextResponse.json({ campaign });
  } catch {
    return NextResponse.json({ error: "No autorizado o campaña inexistente." }, { status: 401 });
  }
}
