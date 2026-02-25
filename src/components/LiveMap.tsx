"use client";

import "leaflet/dist/leaflet.css";

import { useEffect, useMemo, useRef, useState } from "react";

export default function LiveMap({
  center,
  marker,
  label,
}: {
  center: { lat: number; lng: number };
  marker?: { lat: number; lng: number; tick?: number };
  label?: string;
}) {
  const mapElRef = useRef<HTMLDivElement | null>(null);
  const LRef = useRef<(typeof import("leaflet")) | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const pulseLayerRef = useRef<import("leaflet").CircleMarker | null>(null);
  const streetLayerRef = useRef<import("leaflet").TileLayer | null>(null);
  const satLayerRef = useRef<import("leaflet").TileLayer | null>(null);
  const [leafletReady, setLeafletReady] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [flash, setFlash] = useState(false);
  const [mapStyle, setMapStyle] = useState<"street" | "satellite">("street");

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (typeof window === "undefined") return;

      const L = await import("leaflet");
      if (cancelled) return;

      LRef.current = L;
      setLeafletReady(true);

      // Fix default marker icons in bundlers
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const iconRetinaUrl = require("leaflet/dist/images/marker-icon-2x.png");
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const iconUrl = require("leaflet/dist/images/marker-icon.png");
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const shadowUrl = require("leaflet/dist/images/marker-shadow.png");

      delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
      L.Icon.Default.mergeOptions({ iconRetinaUrl, iconUrl, shadowUrl });
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const pos = useMemo(() => marker || center, [marker, center]);
  const markerTick = marker?.tick;

  useEffect(() => {
    if (!mapElRef.current) return;
    if (mapRef.current) return;
    if (!leafletReady) return;
    if (!LRef.current) return;

    const L = LRef.current;

    const map = L.map(mapElRef.current, {
      zoomControl: true,
      attributionControl: true,
    });
    mapRef.current = map;

    map.setView([center.lat, center.lng], 15);

    const street = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    });
    streetLayerRef.current = street;

    const sat = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        attribution:
          "Tiles &copy; Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community",
      }
    );
    satLayerRef.current = sat;

    street.addTo(map);

    const m = L.marker([pos.lat, pos.lng]).addTo(map);
    markerRef.current = m;
    if (label) m.bindPopup(label);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      streetLayerRef.current = null;
      satLayerRef.current = null;
    };
  }, [center.lat, center.lng, leafletReady]);

  useEffect(() => {
    const map = mapRef.current;
    const street = streetLayerRef.current;
    const sat = satLayerRef.current;
    if (!map || !street || !sat) return;

    if (mapStyle === "satellite") {
      if (map.hasLayer(street)) map.removeLayer(street);
      if (!map.hasLayer(sat)) sat.addTo(map);
      return;
    }

    if (map.hasLayer(sat)) map.removeLayer(sat);
    if (!map.hasLayer(street)) street.addTo(map);
  }, [mapStyle]);

  useEffect(() => {
    const map = mapRef.current;
    const m = markerRef.current;
    const L = LRef.current;
    if (!map || !m || !L) return;

    m.setLatLng([pos.lat, pos.lng]);
    map.panTo([pos.lat, pos.lng]);

    if (pulseLayerRef.current) {
      pulseLayerRef.current.remove();
      pulseLayerRef.current = null;
    }

    const pulse = L.circleMarker([pos.lat, pos.lng], {
      radius: 16,
      color: "#a78bfa",
      weight: 2,
      opacity: 0.9,
      fillColor: "#a78bfa",
      fillOpacity: 0.15,
    }).addTo(map);

    pulseLayerRef.current = pulse;
    setToastVisible(true);
    
    // Instead of hiding the map, show a brief overlay flash
    console.log('Setting flash to true');
    setFlash(true);
    setTimeout(() => {
      console.log('Setting flash to false');
      setFlash(false);
    }, 800); // Increased duration to 800ms

    if (label) m.bindPopup(label);

    const t1 = window.setTimeout(() => {
      setToastVisible(false);
    }, 1200);

    const t2 = window.setTimeout(() => {
      if (pulseLayerRef.current === pulse) {
        pulse.remove();
        pulseLayerRef.current = null;
      } else {
        pulse.remove();
      }
    }, 900);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [pos.lat, pos.lng, label, markerTick]);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10">
      <div className="relative">
        <div
          key="map-container"
          ref={mapElRef}
          className="h-[360px] w-full"
        />
        
        {/* Flash overlay with black circle and refresh message */}
        <div 
          className={`pointer-events-none absolute inset-0 flex items-center justify-center z-50 transition-opacity duration-200 ${
            flash ? 'bg-black opacity-100' : 'bg-black opacity-0'
          }`}
        >
          <div className={`flex flex-col items-center space-y-3 transition-opacity duration-200 ${
            flash ? 'opacity-100' : 'opacity-0'
          }`}>
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-gray-600 border-t-white" />
            <div className="text-sm font-bold text-white">Refreshing...</div>
          </div>
        </div>
        
        <div
          className={
            "pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-full border border-white/10 bg-black/70 px-3 py-1 text-[11px] text-zinc-100 backdrop-blur transition-all duration-200 " +
            (toastVisible ? "opacity-100" : "opacity-0")
          }
        >
          Location refreshed
        </div>

        <div className="absolute bottom-3 right-3 z-[500]">
          <button
            type="button"
            onClick={() => setMapStyle((s) => (s === "street" ? "satellite" : "street"))}
            className="rounded-xl border border-white/10 bg-black/60 px-3 py-2 text-[11px] font-medium text-zinc-100 backdrop-blur transition hover:bg-black/70"
          >
            {mapStyle === "street" ? "Satellite" : "Street"}
          </button>
        </div>
      </div>
    </div>
  );
}
