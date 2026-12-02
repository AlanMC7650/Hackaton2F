import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type {
  ModoTransporte,
  OpcionRuta,
  ParadaNode,
} from '../../../features/rutas/api';

interface RouteMapProps {
  paradas: ParadaNode[];
  opcion: OpcionRuta | null;
}

const MODE_COLORS: Record<ModoTransporte, { color: string; dashArray?: string }> = {
  METRO: { color: '#2563eb' },
  BUS: { color: '#d97706' },
  SCOOTER: { color: '#059669' },
  CAMINATA: { color: '#475569', dashArray: '6 6' },
};

export function RouteMap({ paradas, opcion }: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [-16.508, -68.112],
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    routeGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      routeGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = routeGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (!opcion || opcion.tramos.length === 0) return;

    const stopMap = new Map(paradas.map((p) => [p.id, p]));
    const boundsPoints: L.LatLngExpression[] = [];

    for (const tramo of opcion.tramos) {
      const from = stopMap.get(tramo.desdeId);
      const to = stopMap.get(tramo.hastaId);
      if (!from || !to) continue;

      const style = MODE_COLORS[tramo.modo];
      const latLngs: L.LatLngExpression[] = [
        [from.lat, from.lng],
        [to.lat, to.lng],
      ];
      boundsPoints.push([from.lat, from.lng], [to.lat, to.lng]);

      L.polyline(latLngs, {
        color: style.color,
        weight: tramo.modo === 'CAMINATA' ? 4 : 5.5,
        opacity: 0.92,
        dashArray: style.dashArray,
      })
        .bindTooltip(
          `<strong>${tramo.modo} (${tramo.linea})</strong><br/>${tramo.desdeNombre} &rarr; ${tramo.hastaNombre}<br/>${tramo.tiempoMin} min · Bs ${tramo.costo.toFixed(2)} · ${tramo.co2Gramos} g CO2`,
          { sticky: true },
        )
        .addTo(group);
    }

    // Draw origin, intermediate transfers, and destination stops
    const visitedIds = new Set<string>();
    const firstId = opcion.tramos[0].desdeId;
    const lastId = opcion.tramos[opcion.tramos.length - 1].hastaId;

    for (const tramo of opcion.tramos) {
      visitedIds.add(tramo.desdeId);
      visitedIds.add(tramo.hastaId);
    }

    for (const id of visitedIds) {
      const stop = stopMap.get(id);
      if (!stop) continue;

      const isOrigin = id === firstId;
      const isDest = id === lastId;
      const fillColor = isOrigin ? '#059669' : isDest ? '#dc2626' : '#ffffff';
      const color = isOrigin ? '#065f46' : isDest ? '#991b1b' : '#0f4c81';

      L.circleMarker([stop.lat, stop.lng], {
        radius: isOrigin || isDest ? 9 : 5.5,
        color,
        weight: isOrigin || isDest ? 3 : 2,
        fillColor,
        fillOpacity: 1,
      })
        .bindTooltip(
          `${isOrigin ? 'ORIGEN · ' : isDest ? 'DESTINO · ' : ''}${stop.id} — ${stop.nombre}`,
          { direction: 'top', offset: [0, -6] },
        )
        .addTo(group);
    }

    if (boundsPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [32, 32] });
    }
  }, [paradas, opcion]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Mapa de ruta multimodal seleccionada sobre OpenStreetMap"
      style={{
        width: '100%',
        height: 340,
        borderRadius: 'var(--uf-radius-sm)',
        border: '1px solid var(--uf-border)',
        overflow: 'hidden',
        zIndex: 0,
      }}
    />
  );
}
