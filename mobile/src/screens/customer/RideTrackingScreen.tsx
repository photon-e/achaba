import { Text, View } from "react-native";

import { Button } from "@/components/Button";
import { RideMap } from "@/components/RideMap";
import { Screen } from "@/components/Screen";
import { useApp } from "@/context/AppContext";
import { CustomerStackParamList } from "@/navigation/types";
import { NativeStackScreenProps } from "@react-navigation/native-stack";

type Props = NativeStackScreenProps<CustomerStackParamList, "RideTracking">;

export const RideTrackingScreen = ({ navigation }: Props) => {
  const { activeRide, setActiveRide } = useApp();
  if (!activeRide) {
    return <Screen><Text className="text-xl font-bold text-slate-900">No active ride</Text><Button title="Back to booking" onPress={() => navigation.navigate("CustomerHome")} /></Screen>;
  }

  const pickup = { latitude: activeRide.pickup_lat, longitude: activeRide.pickup_lng };
  const destination = { latitude: activeRide.destination_lat, longitude: activeRide.destination_lng };
  return (
    <Screen>
      <View className="mb-5 flex-row items-center justify-between">
        <View><Text className="text-sm font-semibold uppercase tracking-widest text-brand-700">Ride #{activeRide.id}</Text><Text className="mt-1 text-2xl font-bold capitalize text-slate-900">{activeRide.status}</Text></View>
        <Button title="Back" onPress={() => navigation.navigate("CustomerHome")} variant="ghost" />
      </View>
      <View className="mb-4 overflow-hidden rounded-3xl bg-white"><RideMap region={{ ...pickup, latitudeDelta: 0.08, longitudeDelta: 0.08 }} pickup={pickup} destination={destination} onPress={() => undefined} /></View>
      <View className="rounded-3xl bg-white p-5">
        <Text className="text-lg font-bold text-slate-900">Your trip</Text>
        <Text className="mt-3 text-slate-600">Fare · ₦{activeRide.fare}</Text>
        <Text className="mt-1 text-slate-600">Distance · {activeRide.distance_km.toFixed(2)} km</Text>
        <Text className="mt-1 text-slate-600">Rider · {activeRide.rider?.rider_profile?.bike_number ?? activeRide.rider?.phone_number ?? "Finding a rider"}</Text>
        {activeRide.status === "completed" ? <View className="mt-5"><Button title="Done" onPress={() => { setActiveRide(null); navigation.navigate("CustomerHome"); }} /></View> : null}
      </View>
    </Screen>
  );
};
