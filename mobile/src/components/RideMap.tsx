import MapView, { MapPressEvent, Marker, Polyline } from "react-native-maps";

type Coordinate = {
  latitude: number;
  longitude: number;
};

type MapRegion = Coordinate & {
  latitudeDelta: number;
  longitudeDelta: number;
};

type RideMapProps = {
  region: MapRegion;
  pickup: Coordinate;
  destination: Coordinate;
  onPress: (coordinate: Coordinate) => void;
};

export const RideMap = ({ region, pickup, destination, onPress }: RideMapProps) => {
  const handlePress = (event: MapPressEvent) => {
    onPress(event.nativeEvent.coordinate);
  };

  return (
    <MapView style={{ height: 280 }} initialRegion={region} region={region} onPress={handlePress}>
      <Marker coordinate={pickup} title="Pickup" />
      <Marker coordinate={destination} title="Destination" pinColor="green" />
      <Polyline coordinates={[pickup, destination]} strokeColor="#16a34a" strokeWidth={4} />
    </MapView>
  );
};
