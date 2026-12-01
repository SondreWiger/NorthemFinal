'use client';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import type { Map as LMap, LayerGroup } from 'leaflet';

export interface Pin { lat: number; lng: number; label: string; sub?: string; href?: string; color?: string; code?: string; at?: string }
export interface PlaceRing { lat: number; lng: number; radius: number; name: string }

/**
 * OpenStreetMap with gear pins. `trail` joins the pins in order (newest first)
 * to show where an item has been. `pick` lets the person click to drop a pin,
 * which fills hidden lat/lng inputs named `pickName`-lat / -lng in the form.
 */
export function GearMap({ pins, places = [], trail, pick, height = 360, pickName = 'pin' }: {
  pins: Pin[]; places?: PlaceRing[]; trail?: boolean; pick?: boolean; height?: number; pickName?: string;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const picked = useRef<LayerGroup | null>(null);
  const [spot, setSpot] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import('leaflet')).default;
      if (dead || !el.current || map.current) return;
      const m = L.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
      map.current = m;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(m);
      const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
      for (const p of places) {
        L.circle([p.lat, p.lng], { radius: p.radius, color: '#6aa8ff', weight: 1, fillOpacity: 0.08 }).addTo(m).bindTooltip(esc(p.name));
      }
      const pts: [number, number][] = [];
      pins.forEach((p, i) => {
        const icon = L.divIcon({
          className: 'inv-pin-wrap',
          html: `<span class="inv-pin${trail && i > 0 ? ' inv-pin-old' : ''}" style="--pin:${p.color ?? 'var(--accent)'}">${p.code ? esc(p.code) : ''}</span>`,
          iconSize: [0, 0],
        });
        const mk = L.marker([p.lat, p.lng], { icon, zIndexOffset: trail ? 1000 - i : 0 }).addTo(m);
        const body = `<strong>${p.href ? `<a href="${esc(p.href)}">${esc(p.label)}</a>` : esc(p.label)}</strong>${p.sub ? `<br><small>${esc(p.sub)}</small>` : ''}`;
        mk.bindPopup(body);
        pts.push([p.lat, p.lng]);
      });
      if (trail && pts.length > 1) L.polyline(pts, { color: '#ff5a1f', weight: 2, opacity: 0.6, dashArray: '4 6' }).addTo(m);
      if (pts.length === 1) m.setView(pts[0], 14);
      else if (pts.length) m.fitBounds(L.latLngBounds(pts).pad(0.25), { maxZoom: 15 });
      else if (places.length) m.setView([places[0].lat, places[0].lng], 12);
      else m.setView([59.9139, 10.7522], 5);   // Oslo, zoomed out
      if (pick) {
        picked.current = L.layerGroup().addTo(m);
        m.on('click', (e) => {
          picked.current?.clearLayers();
          L.circleMarker(e.latlng, { radius: 8, color: '#ff5a1f', fillOpacity: 0.6 }).addTo(picked.current!);
          setSpot({ lat: e.latlng.lat, lng: e.latlng.lng });
        });
      }
      m.on('focus', () => m.scrollWheelZoom.enable());
      m.on('blur', () => m.scrollWheelZoom.disable());
    })();
    return () => { dead = true; map.current?.remove(); map.current = null; };
    // Pins are server data; the map is rebuilt when the page re-renders with new ones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(pins), JSON.stringify(places), trail, pick]);

  return (
    <div className="inv-map-box">
      <div ref={el} className="inv-map" style={{ height }} />
      {pick ? (
        <>
          <input type="hidden" name={`${pickName}-lat`} value={spot?.lat ?? ''} />
          <input type="hidden" name={`${pickName}-lng`} value={spot?.lng ?? ''} />
          <small className="faint">{spot ? `Pin at ${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)}` : 'Click the map to drop a pin.'}</small>
        </>
      ) : null}
    </div>
  );
}
