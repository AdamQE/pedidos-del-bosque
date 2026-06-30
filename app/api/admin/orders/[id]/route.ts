import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const orderUpdateSchema = z.object({
  status: z.enum(["pendiente_confirmacion", "aceptado", "rechazado", "entregado"]).optional(),
  address: z.string().trim().min(4).optional(),
  addressLat: z.number().finite().nullable().optional(),
  addressLng: z.number().finite().nullable().optional(),
  reference: z.string().trim().nullable().optional()
}).superRefine((data, ctx) => {
  const hasStatus = data.status !== undefined;
  const hasAddressUpdate = data.address !== undefined || data.reference !== undefined || data.addressLat !== undefined || data.addressLng !== undefined;

  if (!hasStatus && !hasAddressUpdate) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Sin cambios para actualizar." });
  }

  if ((data.addressLat === undefined) !== (data.addressLng === undefined)) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Latitud y longitud deben enviarse juntas." });
  }
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
    const parsed = orderUpdateSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Estado inválido." }, { status: 400 });
    }

    const { id } = await context.params;
    const customerData: {
      address?: string;
      addressLat?: number | null;
      addressLng?: number | null;
      reference?: string | null;
    } = {};

    if (parsed.data.address !== undefined) customerData.address = parsed.data.address;
    if (parsed.data.addressLat !== undefined) customerData.addressLat = parsed.data.addressLat;
    if (parsed.data.addressLng !== undefined) customerData.addressLng = parsed.data.addressLng;
    if (parsed.data.reference !== undefined) customerData.reference = parsed.data.reference || null;

    const order = await prisma.order.update({
      where: { id },
      data: {
        ...(parsed.data.status ? { status: parsed.data.status } : {}),
        ...(Object.keys(customerData).length ? { customer: { update: customerData } } : {})
      },
      include: { customer: true, campaign: true, items: { include: { product: true } } }
    });

    return NextResponse.json({ order });
  } catch {
    return NextResponse.json({ error: "No autorizado o pedido inexistente." }, { status: 401 });
  }
}
