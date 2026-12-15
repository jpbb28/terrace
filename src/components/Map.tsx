"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { useLang } from "@/lib/LanguageContext";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Terrace } from "@/lib/types";
import { getHoursStatus, isOffSeason, montrealToday } from "@/lib/utils";

const FALLBACK_CENTER: [number, number] = [45.5152, -73.58];

function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    !Number.isNaN(lat) &&
    !Number.isNaN(lng) &&
    isFinite(lat) &&
    isFinite(lng)
  );
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createIcon(active: boolean, name: string) {
  const activeClass = active ? "active" : "";
  const label = escapeHtml(name);
  return L.divIcon({
    className: "",
    html: `<div class="terrace-marker-wrapper ${activeClass}" style="position:relative;width:36px"><div class="terrace-marker ${activeClass}"><span class="terrace-marker-inner"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" width="16" height="16"><polygon points="16,1 14,8 18,8" fill="white"/><polygon points="16,31 14,24 18,24" fill="white"/><polygon points="1,16 8,14 8,18" fill="white"/><polygon points="31,16 24,14 24,18" fill="white"/><polygon points="5.4,5.4 10.2,8.4 7.8,10.8" fill="white"/><polygon points="26.6,26.6 21.8,23.6 24.2,21.2" fill="white"/><polygon points="26.6,5.4 23.6,10.2 21.2,7.8" fill="white"/><polygon points="5.4,26.6 8.4,21.8 10.8,24.2" fill="white"/><circle cx="16" cy="16" r="6" fill="white"/></svg></span></div><div class="terrace-marker-label-wrap"><div class="terrace-marker-label-nub"></div><span class="terrace-marker-label">${label}</span></div></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36],
  });
}

// The pins stay clickable with a mouse or finger, but are left out of the Tab order and hidden from
// screen readers: the list beside the map has the same terraces, so keyboard and screen-reader users
// get them there instead of 217 tab stops.
function MapA11y() {
  const map = useMap();
  const { lang } = useLang();
  useEffect(() => {
    const el = map.getContainer();
    el.setAttribute("role", "region");
    el.setAttribute(
      "aria-label",
      lang === "fr"
        ? "Carte des terrasses (la liste contient les mêmes terrasses)"
        : "Map of terraces (the list has the same places)",
    );
    map.getPane("markerPane")?.setAttribute("aria-hidden", "true");
  }, [map, lang]);
  return null;
}

function UserDot({ position }: { position: [number, number] }) {
  const map = useMap();
  const markerRef = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    if (markerRef.current) markerRef.current.remove();
    markerRef.current = L.circleMarker(position, {
      radius: 8,
      fillColor: "#4285F4",
      fillOpacity: 1,
      color: "#fff",
      weight: 2,
    }).addTo(map);
    return () => {
      markerRef.current?.remove();
    };
  }, [position, map]);

  return null;
}

function FlyTo({
  center,
  zoom,
  flyTrigger,
  panelOffset,
}: {
  center: [number, number];
  zoom: number;
  flyTrigger?: number;
  panelOffset?: number;
}) {
  const map = useMap();
  const prevCenter = useRef(center);
  const prevTrigger = useRef(flyTrigger);

  useEffect(() => {
    const forced =
      flyTrigger !== undefined && flyTrigger !== prevTrigger.current;
    if (
      !forced &&
      prevCenter.current[0] === center[0] &&
      prevCenter.current[1] === center[1]
    ) {
      return;
    }
    prevCenter.current = center;
    prevTrigger.current = flyTrigger;

    if (!isValidLatLng(center[0], center[1])) return;

    try {
      map.stop();
      map.invalidateSize();
      const size = map.getSize();
      if (
        !size ||
        !isFinite(size.x) ||
        !isFinite(size.y) ||
        size.x === 0 ||
        size.y === 0
      )
        return;
      if (panelOffset) {
        const pt = map.project(center, zoom);
        const adjusted = map.unproject(L.point(pt.x + panelOffset, pt.y), zoom);
        map.flyTo(adjusted, zoom, { duration: 0.8 });
      } else {
        map.flyTo(center, zoom, { duration: 0.8 });
      }
    } catch {
      // Leaflet can throw on invalid state during initialization
    }
  }, [center, zoom, map, flyTrigger]);

  return null;
}

const terraceTypeLabel: Record<string, string> = {
  sidewalk: "Sidewalk",
  rooftop: "Rooftop",
  backyard: "Backyard",
  courtyard: "Courtyard",
  balcony: "Balcony",
  garden: "Garden",
  plaza: "Plaza",
};

function StarRating({ rating }: { rating: number }) {
  return (
    <span style={{ color: "#c45d3e", fontSize: 12, letterSpacing: 1 }}>
      {"★".repeat(Math.round(rating))}
      {"☆".repeat(5 - Math.round(rating))}
    </span>
  );
}

function TerracePopup({
  t,
  onViewDetails,
}: {
  t: Terrace;
  onViewDetails?: (id: string) => void;
}) {
  const map = useMap();
  // Map is client-only (no SSR), so a render-time date check is safe here.
  const hours = isOffSeason(montrealToday())
    ? { open: false, qualifier: "For the season" }
    : getHoursStatus(t);
  const [activePhoto, setActivePhoto] = useState(0);
  const touchStartX = useRef(0);
  const photo = t.photos?.[activePhoto];

  return (
    <div
      style={{
        width: 215,
        fontFamily: "var(--font-dm-sans), system-ui, sans-serif",
      }}
    >
      {/* Photo */}
      {photo && (
        <div
          style={{ height: 110, overflow: "hidden", position: "relative" }}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0].clientX;
          }}
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - touchStartX.current;
            if (Math.abs(dx) > 40 && t.photos.length > 1) {
              if (dx < 0)
                setActivePhoto((p) => Math.min(p + 1, t.photos.length - 1));
              else setActivePhoto((p) => Math.max(p - 1, 0));
            }
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo}
            alt={t.name}
            loading="lazy"
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              display: "block",
            }}
          />
          {/* Gradient overlay for close button legibility */}
          <div
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              width: 60,
              height: 40,
              background:
                "linear-gradient(135deg, transparent 40%, rgba(0,0,0,0.35) 100%)",
            }}
          />
          {t.photos.length > 1 && (
            <div
              style={{
                position: "absolute",
                bottom: 6,
                left: 0,
                right: 0,
                display: "flex",
                justifyContent: "center",
                gap: 4,
                pointerEvents: "none",
              }}
            >
              {t.photos.map((_, i) => (
                <span
                  key={i}
                  style={{
                    display: "block",
                    borderRadius: 999,
                    background: "white",
                    opacity: i === activePhoto ? 1 : 0.45,
                    width: i === activePhoto ? 14 : 6,
                    height: 6,
                    transition: "all 0.2s",
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div style={{ padding: "12px 14px 13px" }}>
        {/* Name */}
        <p
          style={{
            fontFamily: "var(--font-playfair), Georgia, serif",
            fontSize: 15,
            fontWeight: 700,
            color: "#2c2418",
            marginBottom: 3,
            lineHeight: 1.25,
          }}
        >
          {t.name}
        </p>

        {/* Neighborhood · cuisine */}
        <p style={{ fontSize: 11, color: "#6f604c", marginBottom: 7 }}>
          {t.neighborhood}
          {t.cuisineType ? ` · ${t.cuisineType}` : ""}
        </p>

        {/* Open/closed status */}
        {hours && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              marginBottom: 7,
            }}
          >
            <span
              style={{
                fontSize: 10,
                fontWeight: 700,
                letterSpacing: "0.04em",
                padding: "2px 7px",
                borderRadius: 20,
                background: hours.open
                  ? "rgba(74,142,74,0.12)"
                  : "rgba(180,60,40,0.1)",
                color: hours.open ? "#3a8a3a" : "#b43c28",
              }}
            >
              {hours.open ? "OPEN" : "CLOSED"}
            </span>
            {hours.qualifier && (
              <span style={{ fontSize: 11, color: "#6f604c" }}>
                {hours.qualifier}
              </span>
            )}
          </div>
        )}

        {/* Rating */}
        {t.googleRating && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              marginBottom: 8,
            }}
          >
            <StarRating rating={t.googleRating} />
            <span style={{ fontSize: 11, color: "#6f604c" }}>
              {t.googleRating.toFixed(1)}
              {t.googleReviewCount
                ? ` (${t.googleReviewCount.toLocaleString()})`
                : ""}
            </span>
          </div>
        )}

        {/* Badges row */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
          {t.terraceType?.map((tt) => (
            <span
              key={tt}
              style={{
                fontSize: 10,
                fontWeight: 500,
                padding: "2px 7px",
                borderRadius: 20,
                background: "rgba(196,93,62,0.1)",
                color: "#c45d3e",
              }}
            >
              {terraceTypeLabel[tt]}
            </span>
          ))}
          {t.dogFriendly && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 500,
                padding: "2px 7px",
                borderRadius: 20,
                background: "rgba(100,80,50,0.08)",
                color: "#7a6040",
              }}
            >
              🐾 Dog friendly
            </span>
          )}
          {t.heated && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 500,
                padding: "2px 7px",
                borderRadius: 20,
                background: "rgba(100,80,50,0.08)",
                color: "#7a6040",
              }}
            >
              🔥 Heated
            </span>
          )}
          {t.covered && (
            <span
              style={{
                fontSize: 10,
                fontWeight: 500,
                padding: "2px 7px",
                borderRadius: 20,
                background: "rgba(100,80,50,0.08)",
                color: "#7a6040",
              }}
            >
              ☂ Covered
            </span>
          )}
        </div>

        {/* View details button */}
        {onViewDetails && (
          <button
            onClick={() => {
              map.closePopup();
              onViewDetails(t.id);
            }}
            style={{
              marginTop: 11,
              width: "100%",
              padding: "7px 0",
              borderRadius: 8,
              background: "#c45d3e",
              color: "#fff",
              fontSize: 12,
              fontWeight: 600,
              border: "none",
              cursor: "pointer",
              letterSpacing: "0.02em",
            }}
          >
            View details →
          </button>
        )}
      </div>
    </div>
  );
}

interface MapProps {
  terraces: Terrace[];
  selectedId: string | null;
  hoveredId?: string | null;
  onSelect?: (id: string) => void;
  onViewDetails?: (id: string) => void;
  center: [number, number];
  zoom: number;
  userPosition?: [number, number] | null;
  flyTrigger?: number;
  panelOffset?: number;
}

export default function Map({
  terraces,
  selectedId,
  hoveredId,
  onSelect,
  onViewDetails,
  center,
  zoom,
  userPosition,
  flyTrigger,
  panelOffset,
}: MapProps) {
  const safeCenter = isValidLatLng(center[0], center[1])
    ? center
    : FALLBACK_CENTER;

  const validTerraces = terraces.filter((t) => isValidLatLng(t.lat, t.lng));

  return (
    <MapContainer
      center={safeCenter}
      zoom={zoom}
      className="h-full w-full"
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FlyTo
        center={safeCenter}
        zoom={zoom}
        flyTrigger={flyTrigger}
        panelOffset={panelOffset}
      />
      <MapA11y />
      {userPosition && <UserDot position={userPosition} />}
      {validTerraces.map((t) => (
        <Marker
          key={t.id}
          position={[t.lat, t.lng]}
          icon={createIcon(selectedId === t.id || hoveredId === t.id, t.name)}
          eventHandlers={{ click: () => onSelect?.(t.id) }}
          title={t.name}
          alt={t.name}
          keyboard={false}
          zIndexOffset={
            selectedId === t.id ? 1000 : hoveredId === t.id ? 500 : 0
          }
        >
          <Popup>
            <TerracePopup t={t} onViewDetails={onViewDetails} />
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
