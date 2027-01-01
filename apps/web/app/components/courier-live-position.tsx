import { useEffect, useRef, useState } from "react";

type PositionStatus =
  | { state: "idle"; message: string }
  | { state: "requesting"; message: string }
  | { state: "active"; message: string }
  | { state: "error"; message: string };

export function CourierLivePosition({
  missionId,
  active,
}: {
  missionId: string;
  active: boolean;
}) {
  const [status, setStatus] = useState<PositionStatus>(
    active
      ? { state: "idle", message: "Le partage GPS commencera après votre confirmation." }
      : { state: "idle", message: "Le partage GPS est arrêté." },
  );
  const [consented, setConsented] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const lastSentRef = useRef(0);

  useEffect(() => {
    if (!active || !consented) return;
    if (!("geolocation" in navigator)) {
      setStatus({ state: "error", message: "GPS indisponible sur cet appareil." });
      return;
    }

    setStatus({ state: "requesting", message: "Autorisation GPS en cours..." });
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now();
        if (now - lastSentRef.current < 5000) return;
        lastSentRef.current = now;

        const body = new FormData();
        body.set("intent", "position");
        body.set("missionId", missionId);
        body.set("latitude", String(position.coords.latitude));
        body.set("longitude", String(position.coords.longitude));
        body.set("accuracy", String(position.coords.accuracy));
        body.set("heading", position.coords.heading == null ? "" : String(position.coords.heading));
        body.set("speed", position.coords.speed == null ? "" : String(position.coords.speed));
        body.set("recordedAt", new Date(position.timestamp).toISOString());

        fetch("/livreur/tableau-de-bord", {
          method: "POST",
          body,
          credentials: "same-origin",
          headers: { "Accept": "application/json" },
        })
          .then(async (response) => {
            if (!response.ok) throw new Error(await response.text());
            setStatus({
              state: "active",
              message: `Partage actif · synchronisé à ${new Intl.DateTimeFormat("fr-FR", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }).format(new Date())}`,
            });
          })
          .catch(() => {
            setStatus({
              state: "error",
              message: "Position capturée, mais sa transmission a échoué.",
            });
          });
      },
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Autorisation GPS refusée. La livraison peut continuer sans partage."
            : "GPS indisponible ou hors réseau. Nouvelle tentative automatique.";
        setStatus({ state: "error", message });
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      },
    );

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [active, consented, missionId]);

  useEffect(() => {
    if (active) return;
    setConsented(false);
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, [active]);

  return (
    <div className="courier-position-share" aria-live="polite">
      <div>
        <strong>Partage de position</strong>
        <p className={status.state === "error" ? "courier-position-error" : ""}>{status.message}</p>
      </div>
      {active ? (
        <button
          className={consented ? "button button-light" : "button button-primary"}
          type="button"
          onClick={() => setConsented((value) => !value)}
        >
          {consented ? "Arrêter le partage" : "Activer le partage"}
        </button>
      ) : null}
    </div>
  );
}
