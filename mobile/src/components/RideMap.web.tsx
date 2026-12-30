import { useEffect } from "react";
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Text, View } from "react-native";

type Coordinate = { latitude: number; longitude: number };
type MapRegion = Coordinate & { latitudeDelta: number; longitudeDelta: number };
type RideMapProps = {
  region: MapRegion;
  pickup: Coordinate;
  destination: Coordinate;
  onPress: (coordinate: Coordinate) => void;
};

const pickupIcon = L.divIcon({
  className: "achaba-map-pin",
  html: '<span style="display:grid;place-items:center;width:34px;height:34px;border:3px solid white;border-radius:50%;background:#15803d;color:white;font:700 15px system-ui;box-shadow:0 2px 8px #0f172a55">P</span>',
  iconSize: [34, 34], iconAnchor: [17, 17]
});
const destinationIcon = L.divIcon({
  className: "achaba-map-pin",
  html: '<span style="display:grid;place-items:center;width:34px;height:34px;border:3px solid white;border-radius:50%;background:#0f172a;color:white;font:700 15px system-ui;box-shadow:0 2px 8px #0f172a55">D</span>',
  iconSize: [34, 34], iconAnchor: [17, 17]
});

const MapClickHandler = ({ onPress }: { onPress: RideMapProps["onPress"] }) => {
  useMapEvents({ click: (event) => onPress({ latitude: event.latlng.lat, longitude: event.latlng.lng }) });
  return null;
};

const FitRoute = ({ pickup, destination }: Pick<RideMapProps, "pickup" | "destination">) => {
  const map = useMap();
  useEffect(() => {
    map.fitBounds([[pickup.latitude, pickup.longitude], [destination.latitude, destination.longitude]], { padding: [42, 42], maxZoom: 15 });
  }, [map, pickup.latitude, pickup.longitude, destination.latitude, destination.longitude]);
  return null;
};

export const RideMap = ({ region, pickup, destination, onPress }: RideMapProps) => (
  <View style={{ height: 320, overflow: "hidden", backgroundColor: "#e9f0e8" }}>
    <MapContainer
      center={[region.latitude, region.longitude]}
      zoom={13}
      scrollWheelZoom
      style={{ height: "100%", width: "100%" }}
      zoomControl
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapClickHandler onPress={onPress} />
      <FitRoute pickup={pickup} destination={destination} />
      <Polyline positions={[[pickup.latitude, pickup.longitude], [destination.latitude, destination.longitude]]} pathOptions={{ color: "#15803d", weight: 5, dashArray: "8 8" }} />
      <Marker position={[pickup.latitude, pickup.longitude]} icon={pickupIcon} />
      <Marker position={[destination.latitude, destination.longitude]} icon={destinationIcon} />
    </MapContainer>
    <Text accessibilityRole="text" style={{ position: "absolute", left: 12, bottom: 12, overflow: "hidden", borderRadius: 12, backgroundColor: "white", paddingHorizontal: 12, paddingVertical: 8, color: "#334155", fontSize: 12, fontWeight: "600" }}>
      Tap map to place {"P"} or {"D"} pin
    </Text>
  </View>
);
