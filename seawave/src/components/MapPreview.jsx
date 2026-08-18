import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const gpsMarkerIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

export function MapPreview({ lat, lng }) {
  const mapText = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  const position = [lat, lng];

  return (
    <div className="map-card glass-card">
      <div className="map-title">Surface buoy GPS preview</div>
      <div className="map-view">
        <MapContainer center={position} zoom={12} scrollWheelZoom={false} className="gps-map">
          <TileLayer
            attribution="&copy; OpenStreetMap contributors"
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={position} icon={gpsMarkerIcon}>
            <Popup>
              Surface buoy location<br />
              {mapText}
            </Popup>
          </Marker>
        </MapContainer>
      </div>
      <div className="map-coordinates">{mapText}</div>
    </div>
  );
}
