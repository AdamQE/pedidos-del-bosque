"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Edit3, LogOut, MapPinned, MessageCircle, PackageCheck, Plus, RefreshCw, Save, X } from "lucide-react";
import { BrandLogo } from "./BrandLogo";

type Order = {
  id: string;
  status: string;
  totalUnits: number;
  totalAmount: number;
  freeDelivery: boolean;
  whatsappClickedAt?: string | null;
  createdAt: string;
  customer: { name: string; phone: string; address: string; addressLat?: number | null; addressLng?: number | null; reference?: string | null };
  campaign: { name: string; endsAt: string };
  items: Array<{ quantity: number; product: { name: string } }>;
};

type Campaign = {
  id: string;
  name: string;
  description?: string | null;
  startsAt: string;
  endsAt: string;
  deliveryDate: string;
  maxOrders: number;
  isActive: boolean;
  _count?: { orders: number };
};

type Stat = {
  campaignId: string;
  campaignName: string;
  totalOrders: number;
  accepted: number;
  rejected: number;
  delivered: number;
  totalUnits: number;
  totalAmount: number;
  topProduct: { name: string; quantity: number } | null;
  whatsappClicks: number;
  acceptanceRate: number;
  recurringCustomers: Array<{ name: string; phone: string; count: number }>;
};

type DeliveryPayload = {
  campaign: Campaign | null;
  campaignEnded: boolean;
  orders: Order[];
  mapsUrl: string;
};

type RouteStop = {
  order: Order;
  lat: number | null;
  lng: number | null;
  distanceKm: number | null;
};

const DELIVERY_START = {
  label: "Ubicacion inicial",
  lat: -17.384809,
  lng: -66.061117,
  mapsUrl: "https://maps.app.goo.gl/J3yhQ2KvoU49zMsx6"
};

function localInputValue(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function localDateValue(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function dateOnlyToIso(value: FormDataEntryValue | null) {
  return new Date(`${String(value)}T12:00:00`).toISOString();
}

function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/La_Paz"
  }).format(new Date(value));
}

function formatDateOnly(value?: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("es-BO", {
    dateStyle: "medium",
    timeZone: "America/La_Paz"
  }).format(new Date(value));
}

function productLabel(order: Order) {
  return order.items.map((item) => `${item.product.name} x${item.quantity}`).join(", ");
}

function customerMapUrl(customer: Order["customer"]) {
  if (customer.addressLat !== null && customer.addressLat !== undefined && customer.addressLng !== null && customer.addressLng !== undefined) {
    return `https://www.google.com/maps/search/?api=1&query=${customer.addressLat},${customer.addressLng}`;
  }

  const query = [customer.address, customer.reference, "Cochabamba, Bolivia"].filter(Boolean).join(", ");
  const params = new URLSearchParams({
    api: "1",
    query
  });

  return `https://www.google.com/maps/search/?${params.toString()}`;
}

function routeMapsUrl(stops: RouteStop[]) {
  const addresses = stops.map((stop) => (
    stop.lat !== null && stop.lng !== null
      ? `${stop.lat},${stop.lng}`
      : [stop.order.customer.address, stop.order.customer.reference, "Cochabamba, Bolivia"].filter(Boolean).join(", ")
  ));
  const destination = addresses.at(-1);

  if (!destination) return "https://www.google.com/maps";

  const params = new URLSearchParams({
    api: "1",
    travelmode: "driving",
    origin: `${DELIVERY_START.lat},${DELIVERY_START.lng}`,
    destination
  });

  if (addresses.length > 1) {
    params.set("waypoints", addresses.slice(0, -1).join("|"));
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function distanceKm(from: { lat: number; lng: number }, to: { lat: number; lng: number }) {
  const earthKm = 6371;
  const latDistance = ((to.lat - from.lat) * Math.PI) / 180;
  const lngDistance = ((to.lng - from.lng) * Math.PI) / 180;
  const a =
    Math.sin(latDistance / 2) * Math.sin(latDistance / 2) +
    Math.cos((from.lat * Math.PI) / 180) * Math.cos((to.lat * Math.PI) / 180) * Math.sin(lngDistance / 2) * Math.sin(lngDistance / 2);

  return earthKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseCoordinates(address: string) {
  const match = address.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;

  return { lat: Number(match[1]), lng: Number(match[2]) };
}

async function geocodeOrder(order: Order) {
  if (order.customer.addressLat !== null && order.customer.addressLat !== undefined && order.customer.addressLng !== null && order.customer.addressLng !== undefined) {
    return { lat: order.customer.addressLat, lng: order.customer.addressLng };
  }

  const coordinates = parseCoordinates(order.customer.address);
  if (coordinates) return coordinates;

  const response = await fetch("/api/admin/geocode", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      address: order.customer.address,
      reference: order.customer.reference
    })
  });

  if (!response.ok) return null;

  return (await response.json()) as { lat: number; lng: number };
}

function orderByNearestNeighbor(stops: RouteStop[]) {
  const pending = [...stops];
  const ordered: RouteStop[] = [];
  let current = { lat: DELIVERY_START.lat, lng: DELIVERY_START.lng };

  while (pending.length) {
    const nextIndex = pending.reduce((bestIndex, stop, index) => {
      if (stop.lat === null || stop.lng === null) return bestIndex;
      const best = pending[bestIndex];
      if (!best || best.lat === null || best.lng === null) return index;
      const stopLocation = { lat: stop.lat, lng: stop.lng };
      const bestLocation = { lat: best.lat, lng: best.lng };
      return distanceKm(current, stopLocation) < distanceKm(current, bestLocation) ? index : bestIndex;
    }, 0);
    const [next] = pending.splice(nextIndex, 1);

    if (next.lat !== null && next.lng !== null) {
      next.distanceKm = distanceKm(current, { lat: next.lat, lng: next.lng });
      current = { lat: next.lat, lng: next.lng };
    }

    ordered.push(next);
  }

  return ordered;
}

export function AdminDashboard() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<Order[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [stats, setStats] = useState<Stat[]>([]);
  const [delivery, setDelivery] = useState<DeliveryPayload | null>(null);
  const [message, setMessage] = useState("");
  const [routePlan, setRoutePlan] = useState<RouteStop[]>([]);
  const [routeMessage, setRouteMessage] = useState("");
  const [planningRoute, setPlanningRoute] = useState(false);
  const [editingAddressOrder, setEditingAddressOrder] = useState<Order | null>(null);
  const [addressMessage, setAddressMessage] = useState("");
  const [savingAddress, setSavingAddress] = useState(false);

  async function loadAll() {
    setLoading(true);
    const campaignRes = await fetch("/api/admin/campaigns");

    if (campaignRes.status === 401) {
      setLoggedIn(false);
      setLoading(false);
      return;
    }

    const ordersRes = await fetch("/api/admin/orders");
    const statsRes = await fetch("/api/admin/stats");
    const deliveryRes = await fetch("/api/admin/delivery");

    setLoggedIn(true);
    setCampaigns((await campaignRes.json()).campaigns);
    setOrders((await ordersRes.json()).orders);
    setStats((await statsRes.json()).stats);
    setDelivery(await deliveryRes.json());
    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") })
    });
    if (!res.ok) {
      setMessage("Credenciales incorrectas.");
      return;
    }
    setMessage("");
    await loadAll();
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    setLoggedIn(false);
  }

  async function createCampaign(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const res = await fetch("/api/admin/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.get("name"),
        description: form.get("description"),
        startsAt: new Date(String(form.get("startsAt"))).toISOString(),
        endsAt: new Date(String(form.get("endsAt"))).toISOString(),
        deliveryDate: dateOnlyToIso(form.get("deliveryDate")),
        maxOrders: Number(form.get("maxOrders")),
        isActive: form.get("isActive") === "on"
      })
    });
    const payload = await res.json();
    setMessage(res.ok ? "Campaña creada correctamente." : payload.error);
    if (res.ok) {
      event.currentTarget.reset();
      await loadAll();
    }
  }

  async function updateStatus(id: string, status: string) {
    await fetch(`/api/admin/orders/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    await loadAll();
  }

  async function saveAddress(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingAddressOrder) return;

    const form = new FormData(event.currentTarget);
    const addressLatValue = String(form.get("addressLat") ?? "").trim();
    const addressLngValue = String(form.get("addressLng") ?? "").trim();
    const hasCoordinates = addressLatValue !== "" || addressLngValue !== "";

    if (hasCoordinates && (addressLatValue === "" || addressLngValue === "")) {
      setAddressMessage("Completa latitud y longitud, o deja ambas vacias.");
      return;
    }

    const addressLat = hasCoordinates ? Number(addressLatValue) : null;
    const addressLng = hasCoordinates ? Number(addressLngValue) : null;

    if (hasCoordinates && (!Number.isFinite(addressLat) || !Number.isFinite(addressLng))) {
      setAddressMessage("Las coordenadas deben ser numeros validos.");
      return;
    }

    setSavingAddress(true);
    const res = await fetch(`/api/admin/orders/${editingAddressOrder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        address: form.get("address"),
        reference: form.get("reference"),
        addressLat,
        addressLng
      })
    });
    const payload = await res.json();

    if (!res.ok) {
      setAddressMessage(payload.error ?? "No se pudo actualizar la direccion.");
      setSavingAddress(false);
      return;
    }

    setAddressMessage("");
    setEditingAddressOrder(null);
    setRoutePlan([]);
    await loadAll();
    setSavingAddress(false);
  }

  async function toggleCampaign(id: string, isActive: boolean) {
    await fetch(`/api/admin/campaigns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive })
    });
    await loadAll();
  }

  async function planDeliveryRoute() {
    const deliveryOrders = (delivery?.orders ?? []).filter((order) => order.status === "aceptado");

    if (!deliveryOrders.length) {
      setRoutePlan([]);
      setRouteMessage("No hay pedidos aceptados pendientes para planear ruta.");
      return;
    }

    setPlanningRoute(true);
    setRouteMessage("Calculando cercania de direcciones...");

    const stops = await Promise.all(
      deliveryOrders.map(async (order) => {
        try {
          const location = await geocodeOrder(order);
          return { order, lat: location?.lat ?? null, lng: location?.lng ?? null, distanceKm: null };
        } catch {
          return { order, lat: null, lng: null, distanceKm: null };
        }
      })
    );
    const ordered = orderByNearestNeighbor(stops);
    const missing = ordered.filter((stop) => stop.lat === null || stop.lng === null).length;

    setRoutePlan(ordered);
    setRouteMessage(missing ? `Ruta estimada. ${missing} direccion(es) no se pudieron ubicar automaticamente.` : "Ruta planeada por cercania estimada.");
    setPlanningRoute(false);
  }

  const activeCampaign = campaigns.find((campaign) => campaign.isActive);
  const latestStats = useMemo(() => stats[0], [stats]);
  const deliveryOrdersCount = (delivery?.orders ?? []).filter((order) => order.status === "aceptado").length;

  if (!loggedIn && !loading) {
    return (
      <main className="min-h-screen bg-bosque-900 p-4 text-white">
        <section className="mx-auto grid min-h-screen max-w-md place-items-center">
          <form onSubmit={login} className="w-full rounded-[2rem] bg-white p-6 text-tinta shadow-suave">
            <BrandLogo compact className="mb-6 rounded-3xl bg-bosque-900 p-3" />
            <h1 className="text-2xl font-black">Administrador</h1>
            <div className="mt-4 grid gap-3">
              <input name="email" type="email" required placeholder="Correo" className="rounded-2xl border border-neutral-300 px-4 py-3 font-bold" />
              <input name="password" type="password" required placeholder="Contraseña" className="rounded-2xl border border-neutral-300 px-4 py-3 font-bold" />
              <button className="rounded-full bg-bosque-900 px-4 py-3 font-black text-white">Iniciar sesión</button>
            </div>
            {message && <p className="mt-3 text-sm font-black text-red-700">{message}</p>}
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f6f2e8] text-tinta">
      <header className="sticky top-0 z-20 border-b border-bosque-900/10 bg-bosque-900 px-4 py-3 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <BrandLogo compact />
          <div className="flex gap-2">
            <button onClick={loadAll} className="rounded-full bg-white/10 p-3" aria-label="Actualizar"><RefreshCw size={18} /></button>
            <button onClick={logout} className="rounded-full bg-white/10 p-3" aria-label="Cerrar sesión"><LogOut size={18} /></button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 lg:grid-cols-[360px_1fr]">
        <aside className="space-y-5">
          <section className="rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="text-xl font-black">Nueva campaña</h2>
            <form onSubmit={createCampaign} className="mt-4 grid gap-3">
              <input name="name" required placeholder="Nombre de la campaña" className="rounded-2xl border px-3 py-2 font-bold" />
              <textarea name="description" placeholder="Descripción" className="min-h-20 rounded-2xl border px-3 py-2 font-bold" />
              <label className="text-sm font-black">Inicio<input name="startsAt" type="datetime-local" defaultValue={localInputValue()} className="mt-1 w-full rounded-2xl border px-3 py-2 font-bold" /></label>
              <label className="text-sm font-black">Límite<input name="endsAt" type="datetime-local" defaultValue={localInputValue(new Date(Date.now() + 86_400_000))} className="mt-1 w-full rounded-2xl border px-3 py-2 font-bold" /></label>
              <label className="text-sm font-black">Entrega<input name="deliveryDate" type="date" defaultValue={localDateValue(new Date(Date.now() + 172_800_000))} className="mt-1 w-full rounded-2xl border px-3 py-2 font-bold" /></label>
              <input name="maxOrders" type="number" min="1" defaultValue="200" className="rounded-2xl border px-3 py-2 font-bold" />
              <label className="flex items-center gap-2 text-sm font-black"><input name="isActive" type="checkbox" defaultChecked /> Activar campaña</label>
              <button className="inline-flex items-center justify-center gap-2 rounded-full bg-bosque-900 px-4 py-3 font-black text-white"><Plus size={18} /> Crear</button>
            </form>
            {message && <p className="mt-3 rounded-2xl bg-dorado/30 p-3 text-sm font-black">{message}</p>}
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="text-xl font-black">Campañas</h2>
            <div className="mt-3 space-y-2">
              {campaigns.map((campaign) => (
                <div key={campaign.id} className="rounded-2xl border p-3">
                  <p className="font-black">{campaign.name}</p>
                  <p className="text-sm font-bold text-neutral-600">{campaign._count?.orders ?? 0} pedidos · {campaign.isActive ? "Activa" : "Inactiva"}</p>
                  <button
                    onClick={() => toggleCampaign(campaign.id, !campaign.isActive)}
                    className="mt-2 rounded-full bg-bosque-900 px-3 py-2 text-xs font-black text-white"
                  >
                    {campaign.isActive ? "Desactivar" : "Activar"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </aside>

        <section className="space-y-5">
          <div className="grid gap-3 md:grid-cols-4">
            {[
              ["Campaña", activeCampaign?.name ?? "Sin activa"],
              ["Pedidos", String(latestStats?.totalOrders ?? 0)],
              ["Aceptados", String(latestStats?.accepted ?? 0)],
              ["Total Bs", String(latestStats?.totalAmount ?? 0)]
            ].map(([label, value]) => (
              <div key={label} className="rounded-3xl bg-white p-4 shadow-sm">
                <p className="text-xs font-black uppercase text-bosque-800">{label}</p>
                <p className="mt-1 text-2xl font-black">{value}</p>
              </div>
            ))}
          </div>

          <section className="rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="text-xl font-black">Pedidos</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="bg-bosque-100 text-bosque-950">
                  <tr>
                    {["ID", "Fecha", "Cliente", "Celular", "Dirección", "Productos", "Unid.", "Total", "Delivery", "Campaña", "Estado", "WhatsApp", "Acciones"].map((head) => <th key={head} className="p-3 font-black">{head}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id} className="border-b align-top">
                      <td className="p-3 font-mono text-xs">{order.id.slice(-6)}</td>
                      <td className="p-3">{formatDate(order.createdAt)}</td>
                      <td className="p-3 font-bold">{order.customer.name}</td>
                      <td className="p-3">{order.customer.phone}</td>
                      <td className="p-3">
                        <a
                          href={customerMapUrl(order.customer)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex max-w-44 items-start gap-2 font-bold text-bosque-900 underline decoration-bosque-900/30 underline-offset-4 hover:text-bosque-700"
                          aria-label={`Abrir direccion de ${order.customer.name} en Google Maps`}
                        >
                          <MapPinned className="mt-0.5 shrink-0" size={16} />
                          <span>
                            {order.customer.address}
                            {order.customer.reference && <span className="block font-normal text-neutral-500">{order.customer.reference}</span>}
                          </span>
                        </a>
                      </td>
                      <td className="p-3">{productLabel(order)}</td>
                      <td className="p-3">{order.totalUnits}</td>
                      <td className="p-3">Bs {order.totalAmount}</td>
                      <td className="p-3">{order.freeDelivery ? "Gratis" : "Coordinar"}</td>
                      <td className="p-3">{order.campaign.name}</td>
                      <td className="p-3 font-black">{order.status}</td>
                      <td className="p-3">{formatDate(order.whatsappClickedAt)}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-2">
                          <a className="rounded-full bg-[#25D366] p-2 text-white" aria-label="Abrir WhatsApp" href={`https://wa.me/591${order.customer.phone.replace(/\D/g, "").replace(/^591/, "")}`} target="_blank"><MessageCircle size={16} /></a>
                          <button onClick={() => updateStatus(order.id, "aceptado")} className="rounded-full bg-bosque-900 p-2 text-white" aria-label="Aceptar"><Check size={16} /></button>
                          <button onClick={() => updateStatus(order.id, "rechazado")} className="rounded-full bg-red-700 p-2 text-white" aria-label="Rechazar"><X size={16} /></button>
                          <button onClick={() => updateStatus(order.id, "entregado")} className="rounded-full bg-dorado p-2 text-tinta" aria-label="Entregado"><PackageCheck size={16} /></button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAddressOrder(order);
                              setAddressMessage("");
                            }}
                            className="rounded-full bg-bosque-100 p-2 text-bosque-950"
                            aria-label="Editar direccion"
                          >
                            <Edit3 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-3xl bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black">Ruta de entregas</h2>
                <p className="text-sm font-bold text-neutral-600">{deliveryOrdersCount} pedido(s) aceptado(s) para entregar.</p>
                <a
                  href={DELIVERY_START.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-flex items-center gap-1 text-sm font-black text-bosque-900 underline decoration-bosque-900/30 underline-offset-4"
                >
                  <MapPinned size={15} />
                  Salida: {DELIVERY_START.label}
                </a>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={planDeliveryRoute}
                  disabled={planningRoute || deliveryOrdersCount === 0}
                  className="inline-flex items-center gap-2 rounded-full bg-bosque-900 px-4 py-3 font-black text-white"
                >
                  <MapPinned size={18} />
                  {planningRoute ? "Planeando..." : "Planear ruta"}
                </button>
                {routePlan.length > 0 && (
                  <a href={routeMapsUrl(routePlan)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-dorado px-4 py-3 font-black text-tinta">
                    <MapPinned size={18} /> Abrir en Google Maps
                  </a>
                )}
              </div>
            </div>
            {routeMessage && <p className="mt-3 rounded-2xl bg-bosque-100 p-3 text-sm font-black text-bosque-950">{routeMessage}</p>}
            {routePlan.length > 0 && (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-bosque-100 text-bosque-950">
                    <tr>
                      {["Orden", "Cliente", "Celular", "Direccion", "Productos", "Distancia"].map((head) => <th key={head} className="p-3 font-black">{head}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {routePlan.map((stop, index) => (
                      <tr key={stop.order.id} className="border-b align-top">
                        <td className="p-3 font-black">{index + 1}</td>
                        <td className="p-3 font-bold">{stop.order.customer.name}</td>
                        <td className="p-3">{stop.order.customer.phone}</td>
                        <td className="p-3">
                          <a href={customerMapUrl(stop.order.customer)} target="_blank" rel="noreferrer" className="text-bosque-900 underline decoration-bosque-900/30 underline-offset-4">
                            {stop.order.customer.address}
                          </a>
                          {stop.order.customer.reference && <span className="block text-neutral-500">{stop.order.customer.reference}</span>}
                        </td>
                        <td className="p-3">{productLabel(stop.order)}</td>
                        <td className="p-3">{stop.distanceKm === null ? "-" : `${stop.distanceKm.toFixed(1)} km`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <div className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="text-xl font-black">Estadísticas por campaña</h2>
              <div className="mt-3 space-y-3">
                {stats.map((stat) => (
                  <div key={stat.campaignId} className="rounded-2xl border p-3 text-sm font-bold">
                    <p className="text-base font-black">{stat.campaignName}</p>
                    <p>Generados: {stat.totalOrders} · Aceptados: {stat.accepted} · Rechazados: {stat.rejected} · Entregados: {stat.delivered}</p>
                    <p>Unidades: {stat.totalUnits} · Estimado: Bs {stat.totalAmount} · Clicks WhatsApp: {stat.whatsappClicks}</p>
                    <p>Tasa de aceptación: {stat.acceptanceRate}% · Más vendido: {stat.topProduct ? `${stat.topProduct.name} (${stat.topProduct.quantity})` : "-"}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="text-xl font-black">Clientes recurrentes</h2>
              <div className="mt-3 space-y-2">
                {(latestStats?.recurringCustomers ?? []).map((customer) => (
                  <div key={customer.phone} className="flex justify-between rounded-2xl border p-3 text-sm font-bold">
                    <span>{customer.name}<br /><span className="text-neutral-500">{customer.phone}</span></span>
                    <span>{customer.count} pedido(s)</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {delivery?.campaignEnded && (
            <section className="rounded-3xl bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-black">Delivery</h2>
                  <p className="text-sm font-bold text-neutral-600">Pedidos aceptados ordenados por dirección.</p>
                </div>
                <a href={delivery.mapsUrl} target="_blank" className="inline-flex items-center gap-2 rounded-full bg-bosque-900 px-4 py-3 font-black text-white"><MapPinned size={18} /> Abrir ruta en Google Maps</a>
              </div>
              <div className="mt-4 grid gap-3">
                {delivery.orders.map((order) => (
                  <div key={order.id} className="rounded-2xl border p-3 text-sm font-bold">
                    <p className="font-black">{order.customer.name} · {order.customer.phone}</p>
                    <p>
                      <a
                        href={customerMapUrl(order.customer)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-bosque-900 underline decoration-bosque-900/30 underline-offset-4 hover:text-bosque-700"
                      >
                        <MapPinned size={15} />
                        {order.customer.address}
                      </a>
                      {order.customer.reference && <> · {order.customer.reference}</>}
                    </p>
                    <p>{productLabel(order)} · {order.status}</p>
                    <button onClick={() => updateStatus(order.id, "entregado")} className="mt-2 rounded-full bg-dorado px-4 py-2 font-black text-tinta">Marcar como entregado</button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </section>
      </div>

      {editingAddressOrder && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-black/50 p-4">
          <form onSubmit={saveAddress} className="w-full max-w-xl rounded-3xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black">Editar direccion</h2>
                <p className="text-sm font-bold text-neutral-600">{editingAddressOrder.customer.name} · {editingAddressOrder.customer.phone}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAddressOrder(null)}
                className="rounded-full bg-bosque-100 p-2 text-bosque-950"
                aria-label="Cerrar editor"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 grid gap-3">
              <label className="text-sm font-black">
                Direccion
                <textarea
                  name="address"
                  required
                  defaultValue={editingAddressOrder.customer.address}
                  className="mt-1 min-h-24 w-full rounded-2xl border px-3 py-2 font-bold"
                />
              </label>
              <label className="text-sm font-black">
                Referencia
                <input
                  name="reference"
                  defaultValue={editingAddressOrder.customer.reference ?? ""}
                  className="mt-1 w-full rounded-2xl border px-3 py-2 font-bold"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-black">
                  Latitud
                  <input
                    name="addressLat"
                    inputMode="decimal"
                    defaultValue={editingAddressOrder.customer.addressLat ?? ""}
                    placeholder="-17.384809"
                    className="mt-1 w-full rounded-2xl border px-3 py-2 font-bold"
                  />
                </label>
                <label className="text-sm font-black">
                  Longitud
                  <input
                    name="addressLng"
                    inputMode="decimal"
                    defaultValue={editingAddressOrder.customer.addressLng ?? ""}
                    placeholder="-66.061117"
                    className="mt-1 w-full rounded-2xl border px-3 py-2 font-bold"
                  />
                </label>
              </div>
            </div>

            {addressMessage && <p className="mt-3 rounded-2xl bg-red-50 p-3 text-sm font-black text-red-700">{addressMessage}</p>}

            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <a
                href={customerMapUrl(editingAddressOrder.customer)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full bg-bosque-100 px-4 py-3 font-black text-bosque-950"
              >
                <MapPinned size={18} />
                Abrir mapa
              </a>
              <button
                type="submit"
                disabled={savingAddress}
                className="inline-flex items-center gap-2 rounded-full bg-bosque-900 px-4 py-3 font-black text-white"
              >
                <Save size={18} />
                {savingAddress ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
