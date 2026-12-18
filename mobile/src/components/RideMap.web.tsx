import { Text, View } from "react-native";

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

export const RideMap = (_props: RideMapProps) => (
  <View className="h-[280px] items-center justify-center bg-brand-50 px-6">
    <Text className="text-center text-base font-semibold text-slate-800">Route preview</Text>
    <Text className="mt-2 text-center text-sm leading-6 text-slate-600">
      Maps run on device builds. Use the coordinate tools below or open the app in Expo Go for the full map experience.
    </Text>
  </View>
);
