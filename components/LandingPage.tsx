"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { MapPin, MessageCircle, Minus, Plus, ShoppingBag, Timer } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { AddressMapPickerInput } from "./AddressMapPickerInput";

type Product = { id: string; name: string; price: number };
type Campaign = {
  id: string;
  name: string;
  description?: string | null;
  startsAt: string;
  endsAt: string;
  deliveryDate: string;
  maxOrders: number;
};

type ActivePayload = {
  campaign: Campaign | null;
  products: Product[];
  orderCount?: number;
  isOpen?: boolean;
};

declare global {
  interface Window {
    google?: any;
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/La_Paz"
  }).format(new Date(value));
}

function formatDateOnly(value: string) {
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeZone: "America/La_Paz"
  }).format(new Date(value));
}

function getRemaining(endsAt?: string) {
  const distance = endsAt ? Math.max(0, new Date(endsAt).getTime() - Date.now()) : 0;
  return {
    days: Math.floor(distance / 86_400_000),
    hours: Math.floor((distance / 3_600_000) % 24),
    minutes: Math.floor((distance / 60_000) % 60),
    seconds: Math.floor((distance / 1_000) % 60),
    done: distance <= 0
  };
}

function getProductImage(productName: string) {
  const normalized = productName.toLowerCase();

  if (normalized.includes("avena")) {
    return "/Galletas de avena.jpg";
  }

  if (normalized.includes("chocolate")) {
    return "/Galletas de chocolate.jpg";
  }

  return "/logoDelBosque.jpg";
}

function AddressAutocompleteInput() {
  const [value, setValue] = useState("");
  const inputRef = useState<HTMLInputElement | null>(null);
  const setInput = inputRef[1];
  const input = inputRef[0];

  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey || !input) return;

    const setupAutocomplete = () => {
      if (!window.google?.maps?.places?.Autocomplete || input.dataset.googleAutocomplete === "true") return;

      input.dataset.googleAutocomplete = "true";
      const autocomplete = new window.google.maps.places.Autocomplete(input, {
        componentRestrictions: { country: "bo" },
        fields: ["formatted_address", "name"]
      });

      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        setValue(place.formatted_address || place.name || input.value);
      });
    };

    if (window.google?.maps?.places?.Autocomplete) {
      setupAutocomplete();
      return;
    }

    const existingScript = document.getElementById("google-maps-places");
    if (existingScript) {
      existingScript.addEventListener("load", setupAutocomplete, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.id = "google-maps-places";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&libraries=places&language=es&region=BO`;
    script.async = true;
    script.defer = true;
    script.addEventListener("load", setupAutocomplete, { once: true });
    document.head.appendChild(script);
  }, [input]);

  return (
    <div className="relative">
      <MapPin className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-bosque-800" size={18} />
      <input
        ref={setInput}
        name="address"
        required
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ? "Buscar dirección en Google Maps *" : "Dirección de entrega *"}
        autoComplete="street-address"
        className="w-full rounded-2xl border border-neutral-300 px-11 py-3 font-bold"
      />
    </div>
  );
}

export function LandingPage({ initialData }: { initialData: ActivePayload }) {
  const [data, setData] = useState(initialData);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [remaining, setRemaining] = useState(getRemaining(initialData.campaign?.endsAt));
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setRemaining(getRemaining(data.campaign?.endsAt)), 1000);
    return () => window.clearInterval(timer);
  }, [data.campaign?.endsAt]);

  const totalUnits = Object.values(quantities).reduce((sum, value) => sum + value, 0);
  const totalAmount = data.products.reduce((sum, product) => sum + (quantities[product.id] ?? 0) * product.price, 0);
  const hasStarted = data.campaign ? new Date(data.campaign.startsAt).getTime() <= Date.now() : false;
  const soldOut = Boolean(data.campaign && (data.orderCount ?? 0) >= data.campaign.maxOrders);
  const isOpen = Boolean(data.campaign && data.isOpen && hasStarted && !remaining.done && !soldOut);
  const campaignStatusLabel = !data.campaign
    ? ""
    : !hasStarted
      ? "La campaña de pedidos aún no inicia"
      : remaining.done || soldOut
        ? "La campaña de pedidos ha finalizado"
        : "Reserva tus galletas";

  const selectedItems = useMemo(
    () => data.products.map((product) => ({ ...product, quantity: quantities[product.id] ?? 0 })).filter((item) => item.quantity > 0),
    [data.products, quantities]
  );

  function setQty(productId: string, next: number) {
    setQuantities((current) => ({ ...current, [productId]: Math.max(0, next) }));
  }

  async function submitOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    const form = new FormData(event.currentTarget);

    const response = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        phone: form.get("phone"),
        address: form.get("address"),
        addressLat: Number(form.get("addressLat")) || undefined,
        addressLng: Number(form.get("addressLng")) || undefined,
        reference: form.get("reference"),
        items: data.products.map((product) => ({ productId: product.id, quantity: quantities[product.id] ?? 0 }))
      })
    });

    const payload = await response.json();
    setSubmitting(false);

    if (!response.ok) {
      setError(payload.error ?? "No se pudo guardar el pedido.");
      const fresh = await fetch("/api/campaigns/active").then((res) => res.json());
      setData(fresh);
      return;
    }

    window.location.href = payload.whatsappUrl;
  }

  return (
    <main className="min-h-screen bg-bosque-900 text-white">
      <section className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-5 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between">
          <BrandLogo compact />
          <span className="rounded-full bg-dorado px-3 py-1 text-xs font-black uppercase tracking-wide text-tinta">Pedidos por campaña</span>
        </header>

        <div className="grid flex-1 items-center gap-8 py-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <p className="mb-3 text-sm font-black uppercase tracking-[0.28em] text-dorado">Hechas con cariño en Cochabamba</p>
            <h1 className="max-w-2xl text-5xl font-black leading-[0.98] text-white sm:text-7xl">Pedidos abiertos por tiempo limitado</h1>
            <p className="mt-5 max-w-xl text-lg font-semibold text-bosque-100">
              Producción limitada de dulces artesanales Del Bosque. Reserva ahora y confirma tu pedido por WhatsApp.
            </p>
          </div>

          <div className="rounded-[2rem] border border-white/15 bg-white p-4 text-tinta shadow-suave sm:p-6">
            {!data.campaign ? (
              <div className="py-12 text-center">
                <ShoppingBag className="mx-auto mb-4 text-bosque-800" size={42} />
                <h2 className="text-2xl font-black">No hay campaña activa en este momento</h2>
                <p className="mt-2 text-sm font-bold text-neutral-600">Vuelve pronto para la siguiente producción limitada.</p>
              </div>
            ) : (
              <>
                <div className="rounded-3xl bg-crema p-4">
                  <p className="text-sm font-black uppercase tracking-wide text-bosque-800">{data.campaign.name}</p>
                  <h2 className="mt-1 text-2xl font-black text-tinta">{campaignStatusLabel}</h2>
                  <p className="mt-2 text-sm font-bold text-neutral-700">{data.campaign.description || "Producción artesanal por cupos limitados."}</p>
                </div>

                <div className="mt-4 grid grid-cols-4 gap-2">
                  {[
                    ["Días", remaining.days],
                    ["Horas", remaining.hours],
                    ["Min", remaining.minutes],
                    ["Seg", remaining.seconds]
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-2xl bg-bosque-950 px-2 py-3 text-center text-white">
                      <p className="text-2xl font-black">{String(value).padStart(2, "0")}</p>
                      <p className="text-[11px] font-extrabold uppercase text-dorado">{label}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 grid gap-2 text-sm font-bold text-neutral-700 sm:grid-cols-2">
                  <p>Inicio: {formatDate(data.campaign.startsAt)}</p>
                  <p className="flex items-center gap-2"><Timer size={16} /> Cierre: {formatDate(data.campaign.endsAt)}</p>
                  <p>Entrega: {formatDateOnly(data.campaign.deliveryDate)}</p>
                  <p className="sm:col-span-2">Pedidos disponibles: {data.orderCount ?? 0} / {data.campaign.maxOrders}</p>
                </div>

                <div className="mt-5 space-y-3">
                  {data.products.map((product) => (
                    <article key={product.id} className="grid grid-cols-[64px_1fr_auto] items-center gap-3 rounded-3xl border border-neutral-200 p-3">
                      <Image
                        src={getProductImage(product.name)}
                        alt={product.name}
                        width={64}
                        height={64}
                        className="h-16 w-16 rounded-2xl object-cover"
                      />
                      <div>
                        <h3 className="font-black leading-tight">{product.name}</h3>
                        <p className="text-sm font-extrabold text-bosque-800">Bs {product.price}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" aria-label="Restar" className="rounded-full bg-bosque-100 p-2 text-bosque-900" onClick={() => setQty(product.id, (quantities[product.id] ?? 0) - 1)} disabled={!isOpen}>
                          <Minus size={16} />
                        </button>
                        <span className="w-7 text-center text-lg font-black">{quantities[product.id] ?? 0}</span>
                        <button type="button" aria-label="Sumar" className="rounded-full bg-bosque-900 p-2 text-white" onClick={() => setQty(product.id, (quantities[product.id] ?? 0) + 1)} disabled={!isOpen}>
                          <Plus size={16} />
                        </button>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="mt-5 rounded-3xl bg-bosque-100 p-4 text-sm font-bold text-bosque-950">
                  <p className="font-black">Delivery gratuito en Cochabamba desde 4 unidades</p>
                  <p>{totalUnits >= 4 ? "Tu pedido califica para delivery gratis." : "Con menos de 4 unidades, el delivery puede tener costo o coordinarse por WhatsApp."}</p>
                </div>

                <div className="mt-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-neutral-600">Total</p>
                    <p className="text-2xl font-black">Bs {totalAmount}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalOpen(true)}
                    disabled={!isOpen || totalUnits === 0}
                    className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-5 py-3 font-black text-white shadow-lg"
                  >
                    <MessageCircle size={20} /> Hacer pedido por WhatsApp
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <form onSubmit={submitOrder} className="max-h-[92vh] w-full max-w-lg overflow-auto rounded-[2rem] bg-white p-5 text-tinta shadow-suave">
            <h2 className="text-2xl font-black">Datos para tu pedido</h2>
            <p className="mt-1 text-sm font-bold text-neutral-600">Guardamos el pedido antes de abrir WhatsApp para que Del Bosque pueda confirmarlo.</p>
            <div className="mt-4 grid gap-3">
              <input name="name" required placeholder="Nombre completo *" className="rounded-2xl border border-neutral-300 px-4 py-3 font-bold" />
              <input name="phone" required placeholder="Celular *" className="rounded-2xl border border-neutral-300 px-4 py-3 font-bold" />
              <AddressMapPickerInput />
              <input name="reference" placeholder="Referencia opcional" className="rounded-2xl border border-neutral-300 px-4 py-3 font-bold" />
            </div>
            <div className="mt-4 rounded-2xl bg-crema p-4 text-sm font-bold">
              {selectedItems.map((item) => <p key={item.id}>{item.name}: {item.quantity} unidad(es)</p>)}
              <p className="mt-2 font-black">Total: Bs {totalAmount}</p>
            </div>
            {error && <p className="mt-3 rounded-2xl bg-red-50 p-3 text-sm font-black text-red-700">{error}</p>}
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => setModalOpen(false)} className="flex-1 rounded-full border border-neutral-300 px-4 py-3 font-black">Cancelar</button>
              <button type="submit" disabled={submitting} className="flex-1 rounded-full bg-bosque-900 px-4 py-3 font-black text-white">
                {submitting ? "Guardando..." : "Abrir WhatsApp"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
