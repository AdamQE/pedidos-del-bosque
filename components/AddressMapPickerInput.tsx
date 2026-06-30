"use client";

import { useEffect, useRef, useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";

type LatLng = { lat: number; lng: number };
type LeafletModule = typeof import("leaflet");

const COCHABAMBA_CENTER = { lat: -17.3895, lng: -66.1568 };

declare global {
  interface Window {
    google?: any;
  }
}

export function AddressMapPickerInput() {
  const [value, setValue] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [status, setStatus] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<LatLng | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletRef = useRef<LeafletModule | null>(null);
  const mapInstanceRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const googleMapRef = useRef<any>(null);
  const googleMarkerRef = useRef<any>(null);
  const googleAutocompleteReady = useRef(false);

  const googleMapsApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const useGoogleMaps = Boolean(googleMapsApiKey);

  function loadGoogleMaps() {
    if (window.google?.maps) return Promise.resolve(window.google);

    return new Promise<any>((resolve, reject) => {
      const existingScript = document.getElementById("google-maps-picker");

      if (existingScript) {
        existingScript.addEventListener("load", () => resolve(window.google), { once: true });
        existingScript.addEventListener("error", reject, { once: true });
        return;
      }

      const script = document.createElement("script");
      script.id = "google-maps-picker";
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsApiKey ?? "")}&libraries=places&language=es&region=BO`;
      script.async = true;
      script.defer = true;
      script.addEventListener("load", () => resolve(window.google), { once: true });
      script.addEventListener("error", reject, { once: true });
      document.head.appendChild(script);
    });
  }

  async function reverseGeocode(location: LatLng) {
    setValue(`${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`);

    if (useGoogleMaps) {
      try {
        const google = await loadGoogleMaps();
        const geocoder = new google.maps.Geocoder();
        const response = await geocoder.geocode({ location });
        const formattedAddress = response.results?.[0]?.formatted_address;

        if (formattedAddress) {
          setValue(formattedAddress);
        }

        return;
      } catch {
        setStatus("Ubicacion seleccionada. Si la direccion no aparece, puedes escribir una referencia.");
        return;
      }
    }

    try {
      const params = new URLSearchParams({
        format: "jsonv2",
        lat: String(location.lat),
        lon: String(location.lng),
        zoom: "18",
        addressdetails: "1",
        accept_language: "es"
      });
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`);
      const payload = (await response.json()) as { display_name?: string };

      if (payload.display_name) {
        setValue(payload.display_name);
      }
    } catch {
      setStatus("Ubicacion seleccionada. Si la direccion no aparece, puedes escribir una referencia.");
    }
  }

  function updateLocation(location: LatLng) {
    setSelectedLocation(location);
    void reverseGeocode(location);
    setStatus("Ubicacion seleccionada. Puedes mover el pin o confirmar el pedido.");
  }

  async function ensureGoogleMap(location: LatLng) {
    const google = await loadGoogleMaps();
    if (!mapRef.current) return;

    if (!googleMapRef.current) {
      const map = new google.maps.Map(mapRef.current, {
        center: location,
        zoom: 17,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false
      });
      const marker = new google.maps.Marker({
        map,
        position: location,
        draggable: true
      });

      map.addListener("click", (event: any) => {
        const point = event.latLng;
        updateLocation({ lat: point.lat(), lng: point.lng() });
      });
      marker.addListener("dragend", () => {
        const point = marker.getPosition();
        updateLocation({ lat: point.lat(), lng: point.lng() });
      });

      googleMapRef.current = map;
      googleMarkerRef.current = marker;
    }

    googleMapRef.current.setCenter(location);
    googleMarkerRef.current?.setPosition(location);
  }

  async function ensureMap(location: LatLng) {
    if (useGoogleMaps) {
      await ensureGoogleMap(location);
      return;
    }

    const L = leafletRef.current ?? (await import("leaflet"));
    leafletRef.current = L;

    if (!mapRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapRef.current, {
        center: location,
        zoom: 16,
        zoomControl: true
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      }).addTo(map);

      const marker = L.marker(location, {
        draggable: true,
        icon: L.divIcon({
          className: "",
          html: '<div class="h-8 w-8 -translate-x-1/2 -translate-y-full rounded-full border-4 border-white bg-[#064735] shadow-lg"></div>',
          iconSize: [32, 32],
          iconAnchor: [16, 32]
        })
      }).addTo(map);

      map.on("click", (event) => updateLocation(event.latlng));
      marker.on("dragend", () => {
        const point = marker.getLatLng();
        updateLocation({ lat: point.lat, lng: point.lng });
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;
    }

    mapInstanceRef.current.setView(location, 16);
    markerRef.current?.setLatLng(location);
    window.setTimeout(() => mapInstanceRef.current?.invalidateSize(), 100);
  }

  async function setupGoogleAutocomplete() {
    if (!useGoogleMaps || !inputRef.current || googleAutocompleteReady.current) return;

    try {
      const google = await loadGoogleMaps();
      const autocomplete = new google.maps.places.Autocomplete(inputRef.current, {
        componentRestrictions: { country: "bo" },
        fields: ["formatted_address", "geometry", "name"]
      });

      autocomplete.addListener("place_changed", () => {
        const place = autocomplete.getPlace();
        const location = place.geometry?.location;

        setValue(place.formatted_address || place.name || inputRef.current?.value || "");

        if (location) {
          const point = { lat: location.lat(), lng: location.lng() };
          setSelectedLocation(point);
          setPickerOpen(true);
          setStatus("Ubicacion seleccionada con Google Maps. Ajusta el pin si hace falta.");
          void ensureGoogleMap(point);
        }
      });

      googleAutocompleteReady.current = true;
    } catch {
      setStatus("No se pudo cargar Google Maps. Puedes escribir la direccion manualmente.");
    }
  }

  function detectLocation() {
    setPickerOpen(true);
    setStatus("Activa la ubicacion de tu dispositivo para encontrar tu punto actual.");

    if (!navigator.geolocation) {
      setStatus("Tu navegador no permite detectar ubicacion. Elige el punto en el mapa.");
      updateLocation(COCHABAMBA_CENTER);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        setStatus("Ubicacion detectada. Ajusta el pin si hace falta.");
        updateLocation(location);
      },
      () => {
        setStatus("No se pudo detectar tu ubicacion. Activala en tu dispositivo o elige el punto en el mapa.");
        updateLocation(COCHABAMBA_CENTER);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  useEffect(() => {
    if (!pickerOpen) return;
    void ensureMap(selectedLocation ?? COCHABAMBA_CENTER);
  }, [pickerOpen, selectedLocation]);

  useEffect(() => {
    void setupGoogleAutocomplete();
  }, []);

  return (
    <div className="space-y-2">
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-bosque-800" size={18} />
        <input
          ref={inputRef}
          name="address"
          required
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={useGoogleMaps ? "Buscar direccion en Google Maps *" : "Direccion de entrega *"}
          autoComplete="street-address"
          className="w-full rounded-2xl border border-neutral-300 px-11 py-3 font-bold"
        />
        <input name="addressLat" type="hidden" value={selectedLocation?.lat ?? ""} />
        <input name="addressLng" type="hidden" value={selectedLocation?.lng ?? ""} />
      </div>
      <button
        type="button"
        onClick={detectLocation}
        className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-bosque-100 px-4 py-3 text-sm font-black text-bosque-950"
      >
        <LocateFixed size={17} />
        Elegir ubicacion en el mapa
      </button>
      <p className="rounded-2xl bg-crema px-3 py-2 text-xs font-extrabold text-bosque-950">
        {status || (useGoogleMaps ? "Busca tu direccion con Google Maps o activa la ubicacion para detectar tu punto actual." : "Activa la ubicacion de tu dispositivo para detectar tu punto actual, o elige manualmente en el mapa.")}
      </p>
      {pickerOpen && (
        <div className="rounded-2xl border border-neutral-200 bg-white p-2">
          <div ref={mapRef} className="h-64 w-full overflow-hidden rounded-xl bg-bosque-100" />
          <p className="px-2 pt-2 text-xs font-bold text-neutral-600">
            Toca el mapa o mueve el pin para elegir la direccion de entrega.
          </p>
        </div>
      )}
    </div>
  );
}
