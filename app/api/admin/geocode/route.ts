import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

const geocodeSchema = z.object({
  address: z.string().trim().min(3),
  addressLat: z.number().finite().nullable().optional(),
  addressLng: z.number().finite().nullable().optional(),
  reference: z.string().trim().nullable().optional()
});

function parseCoordinates(address: string) {
  const match = address.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;

  return { lat: Number(match[1]), lng: Number(match[2]) };
}

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function knownLocation(address: string) {
  const normalized = normalize(address);

  if (normalized.includes("la huerta")) {
    return { lat: -17.3890755, lng: -66.1004095 };
  }

  if (normalized.includes("centro deportivo ypfb")) {
    return { lat: -17.3884805, lng: -66.154922 };
  }

  return null;
}

function buildQueries(address: string, reference?: string | null) {
  const parts = address.split(",").map((part) => part.trim()).filter(Boolean);
  const hasCochabamba = /cochabamba/i.test(address);
  const hasBolivia = /bolivia/i.test(address);
  const suffix = [hasCochabamba ? "" : "Cochabamba", hasBolivia ? "" : "Bolivia"].filter(Boolean).join(", ");
  const full = [address, reference, suffix].filter(Boolean).join(", ");
  const compact = parts.length > 3 ? [...parts.slice(0, 4), "Bolivia"].join(", ") : full;
  const local = parts.length > 2 ? [...parts.slice(0, 3), "Cochabamba", "Bolivia"].join(", ") : full;
  const keywords = parts.length > 1 ? `${parts.slice(0, 3).join(" ")} Cochabamba Bolivia` : full;
  const shortKeywords = parts.length > 1 ? `${parts.slice(0, 2).join(" ")} Cochabamba Bolivia` : full;

  return [...new Set([full, address, compact, local, keywords, shortKeywords, normalize(full), normalize(compact), normalize(local), normalize(keywords), normalize(shortKeywords)])];
}

async function searchNominatim(query: string) {
  const params = new URLSearchParams({
    format: "jsonv2",
    limit: "1",
    countrycodes: "bo",
    addressdetails: "1",
    "accept-language": "es",
    q: query
  });

  const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
    headers: {
      "User-Agent": "PedidosDelBosque/1.0"
    }
  });

  if (!response.ok) return null;

  const payload = (await response.json()) as Array<{ lat: string; lon: string }>;
  const first = payload[0];

  return first ? { lat: Number(first.lat), lng: Number(first.lon) } : null;
}

export async function POST(request: Request) {
  try {
    await requireAdmin();
    const parsed = geocodeSchema.safeParse(await request.json());

    if (!parsed.success) {
      return NextResponse.json({ error: "Direccion invalida." }, { status: 400 });
    }

    if (parsed.data.addressLat !== null && parsed.data.addressLat !== undefined && parsed.data.addressLng !== null && parsed.data.addressLng !== undefined) {
      return NextResponse.json({ lat: parsed.data.addressLat, lng: parsed.data.addressLng });
    }

    const coordinates = parseCoordinates(parsed.data.address);
    if (coordinates) {
      return NextResponse.json(coordinates);
    }

    const known = knownLocation(parsed.data.address);
    if (known) {
      return NextResponse.json(known);
    }

    for (const query of buildQueries(parsed.data.address, parsed.data.reference)) {
      const location = await searchNominatim(query);

      if (location) {
        return NextResponse.json(location);
      }
    }

    return NextResponse.json({ error: "No se encontro la direccion." }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "No autorizado." }, { status: 401 });
  }
}
