import { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

type PositionPayload = {
  mission_id: string;
  latitude: number;
  longitude: number;
  accuracy_m: number;
  heading_deg: number | null;
  speed_mps: number | null;
  recorded_at: string;
  updated_at: string;
};

type LiveState =
  | { kind: "loading"; message: string }
  | { kind: "active"; message: string; position: PositionPayload }
  | { kind: "delayed"; message: string; position: PositionPayload }
  | { kind: "unavailable"; message: string };

export function CustomerLivePosition({ orderId }: { orderId: string }) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<{ setView: (point: [number, number], zoom: number) => unknown; remove: () => void } | null>(null);
  const markerRef = useRef<{ setLatLng: (point: [number, number]) => unknown } | null>(null);
  const [state, setState] = useState<LiveState>({
    kind: "loading",
    message: "Recherche de la position de livraison...",
  });

  useEffect(() => {
    let stopped = false;

    const loadPosition = async () => {
      try {
        const response = await fetch(`/api/delivery-position/${encodeURIComponent(orderId)}`, {
          credentials: "same-origin",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        if (response.status === 401) {
          if (!stopped) setState({ kind: "unavailable", message: "Reconnectez-vous pour suivre votre livraison." });
          return;
        }
        if (response.status === 404) {
          if (!stopped) setState({
            kind: "unavailable",
            message: "Position indisponible pour le moment.",
          });
          return;
        }
        if (!response.ok) throw new Error("position unavailable");
        const position = (await response.json()) as PositionPayload;
        const recorded = new Date(position.recorded_at);
        const ageSeconds = (Date.now() - recorded.getTime()) / 1000;
        const timeLabel = Number.isNaN(recorded.getTime())
          ? "heure indisponible"
          : new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(recorded);
        if (!stopped) {
          setState({
            kind: ageSeconds <= 60 ? "active" : "delayed",
            position,
            message:
              ageSeconds <= 60
                ? `Position reçue à ${timeLabel}`
                : `Dernière position reçue à ${timeLabel} — mise à jour retardée`,
          });
        }
      } catch {
        if (!stopped) setState({
          kind: "unavailable",
          message: "Le suivi est momentanément indisponible.",
        });
      }
    };

    loadPosition();
    const interval = window.setInterval(loadPosition, 10000);
    return () => {
      stopped = true;
      window.clearInterval(interval);
    };
  }, [orderId]);

  useEffect(() => {
    if (state.kind === "loading" || state.kind === "unavailable") {
      mapInstanceRef.current?.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
      return;
    }
    if ((state.kind !== "active" && state.kind !== "delayed") || !mapRef.current) return;
    let cancelled = false;

    void import("leaflet").then((leaflet) => {
      if (cancelled || !mapRef.current) return;
      const point: [number, number] = [state.position.latitude, state.position.longitude];
      if (!mapInstanceRef.current) {
        const map = leaflet.map(mapRef.current, {
          attributionControl: true,
          zoomControl: true,
        }).setView(point, 15);
        leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap",
          maxZoom: 19,
        }).addTo(map);
        const marker = leaflet.circleMarker(point, {
          radius: 8,
          color: "#176b50",
          fillColor: "#176b50",
          fillOpacity: 0.9,
          weight: 3,
        }).addTo(map);
        mapInstanceRef.current = {
          setView: (nextPoint, zoom) => map.setView(nextPoint, zoom),
          remove: () => map.remove(),
        };
        markerRef.current = {
          setLatLng: (nextPoint) => marker.setLatLng(nextPoint),
        };
      } else {
        mapInstanceRef.current.setView(point, 15);
        markerRef.current?.setLatLng(point);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [state]);

  useEffect(() => () => {
    mapInstanceRef.current?.remove();
    mapInstanceRef.current = null;
    markerRef.current = null;
  }, []);

  return (
    <section className="customer-live-tracking" aria-label="Suivi GPS de la livraison">
      <div className="customer-live-tracking-head">
        <div>
          <p className="eyebrow">Suivi en direct</p>
          <h2>{state.kind === "active" ? "Votre livreur est en route" : "Position de livraison"}</h2>
        </div>
        <span className={`delivery-freshness delivery-freshness-${state.kind}`}>
          {state.kind === "active" ? "Position récente" : state.kind === "delayed" ? "Position retardée" : "Indisponible"}
        </span>
      </div>
      {(state.kind === "active" || state.kind === "delayed") ? (
        <div className="customer-live-map" ref={mapRef} aria-label="Carte de la dernière position du livreur" />
      ) : null}
      <p className="customer-live-message" role="status">{state.message}</p>
      {(state.kind === "active" || state.kind === "delayed") && state.position.accuracy_m != null ? (
        <p className="customer-live-accuracy">
          Précision estimée : {Math.round(Number(state.position.accuracy_m))} m
        </p>
      ) : null}
    </section>
  );
}
