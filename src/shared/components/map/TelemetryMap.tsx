import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type {
  LiveVehicle,
  ParadaTelemetrySummary,
} from '../../../features/telemetria/api';

interface TelemetryMapProps {
  stops: ParadaTelemetrySummary[];
  vehicles: LiveVehicle[];
  selectedStopId: string;
  onSelectStop: (stopId: string) => void;
}

export function TelemetryMap({
  stops,
  vehicles,
  selectedStopId,
  onSelectStop,
}: TelemetryMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const stopLayersRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const vehicleLayersRef = useRef<Map<string, L.CircleMarker>>(new Map());
  const onSelectStopRef = useRef(onSelectStop);
  onSelectStopRef.current = onSelectStop;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-16.506, -68.116],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      stopLayersRef.current.clear();
      vehicleLayersRef.current.clear();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update stop markers without flickering
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const existing = stopLayersRef.current;
    const seen = new Set<string>();

    for (const stop of stops) {
      seen.add(stop.id);
      const isSelected = stop.id === selectedStopId;
      let marker = existing.get(stop.id);

      if (!marker) {
        marker = L.circleMarker([stop.lat, stop.lng], {
          radius: isSelected ? 9 : 6,
          color: '#0f4c81',
          weight: isSelected ? 3 : 2,
          fillColor: isSelected ? '#0f4c81' : '#ffffff',
          fillOpacity: 1,
        }).addTo(map);

        marker.on('click', () => {
          onSelectStopRef.current(stop.id);
        });
        existing.set(stop.id, marker);
      } else {
        marker.setLatLng([stop.lat, stop.lng]);
        marker.setStyle({
          radius: isSelected ? 9 : 6,
          weight: isSelected ? 3 : 2,
          fillColor: isSelected ? '#0f4c81' : '#ffffff',
        });
      }

      marker.bindTooltip(
        `<strong>${stop.id}</strong> · ${stop.nombre} (${stop.vehiculosEnCamino} en camino)`,
        { direction: 'top', offset: [0, -6] },
      );
    }

    for (const [id, marker] of existing.entries()) {
      if (!seen.has(id)) {
        marker.remove();
        existing.delete(id);
      }
    }
  }, [stops, selectedStopId]);

  // Smoothly update live vehicle markers every 2s
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const existing = vehicleLayersRef.current;
    const seen = new Set<string>();

    for (const v of vehicles) {
      seen.add(v.vehiculoId);
      const fillColor =
        v.tipo === 'METRO'
          ? '#2563eb'
          : v.retrasado
            ? '#dc2626'
            : '#059669';

      const popupHtml = `
        <div style="font-size:12px;line-height:1.45;min-width:170px">
          <strong>${v.vehiculoId}</strong> (${v.linea} · ${v.corredorId})<br/>
          Proxima parada: <strong>${v.proximaParadaId}</strong> (${v.distanciaMetros} m)<br/>
          Vel. real 1 min: <strong>${v.velocidadUltimoMinKmh} km/h</strong><br/>
          ETA exacto: <strong>${v.etaMinutos} min</strong><br/>
          Ocupacion: ${v.ocupacionPorcentaje}%${
            v.retrasado
              ? `<br/><span style="color:#dc2626;font-weight:700">Retraso: +${v.retrasoMinutos} min</span>`
              : ''
          }
        </div>
      `;

      let marker = existing.get(v.vehiculoId);
      if (!marker) {
        marker = L.circleMarker([v.lat, v.lng], {
          radius: v.retrasado ? 8 : 6.5,
          color: '#ffffff',
          weight: 2,
          fillColor,
          fillOpacity: 0.95,
        }).addTo(map);
        existing.set(v.vehiculoId, marker);
      } else {
        marker.setLatLng([v.lat, v.lng]);
        marker.setStyle({
          radius: v.retrasado ? 8 : 6.5,
          fillColor,
        });
      }

      marker.bindPopup(popupHtml);
    }

    for (const [id, marker] of existing.entries()) {
      if (!seen.has(id)) {
        marker.remove();
        existing.delete(id);
      }
    }
  }, [vehicles]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Mapa interactivo de corredores en vivo sobre OpenStreetMap"
      style={{
        width: '100%',
        height: 360,
        borderRadius: 'var(--uf-radius-sm)',
        border: '1px solid var(--uf-border)',
        overflow: 'hidden',
        zIndex: 0,
      }}
    />
  );
}
