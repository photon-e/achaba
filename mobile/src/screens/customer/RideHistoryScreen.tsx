import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Button } from "@/components/Button";
import { RideMap } from "@/components/RideMap";
import { Screen } from "@/components/Screen";
import { CustomerStackParamList } from "@/navigation/types";
import { Ride } from "@/types";
import { rideHistory } from "@/services/rideService";

type Props = NativeStackScreenProps<CustomerStackParamList, "RideHistory">;
const money = (value: string) => `₦${Number(value).toLocaleString("en-NG", { maximumFractionDigits: 0 })}`;

export const RideHistoryScreen = ({ navigation }: Props) => {
  const [rides, setRides] = useState<Ride[]>([]);
  const [selected, setSelected] = useState<Ride | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const items = await rideHistory({ forceRefresh: true }); setRides(items); }
    catch { setError("Ride history could not be loaded. Check your connection and try again."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return <Screen>
    <View className="mb-5 flex-row items-center justify-between"><View><Text className="text-xs font-bold uppercase tracking-widest text-emerald-700">YOUR ACHABA TRIPS</Text><Text className="mt-1 text-2xl font-bold text-slate-900">Ride history</Text></View><Button title="Back" variant="ghost" onPress={() => navigation.goBack()} /></View>
    {selected ? <View className="mb-4 overflow-hidden rounded-3xl border border-slate-200 bg-white"><View className="p-4"><Text className="text-lg font-bold text-slate-900">Ride #{selected.id}</Text><Text className="mt-1 text-sm capitalize text-slate-500">{selected.status} · {money(selected.fare)} · {selected.distance_km.toFixed(1)} km</Text></View><RideMap region={{ latitude: selected.pickup_lat, longitude: selected.pickup_lng, latitudeDelta: 0.08, longitudeDelta: 0.08 }} pickup={{ latitude: selected.pickup_lat, longitude: selected.pickup_lng }} destination={{ latitude: selected.destination_lat, longitude: selected.destination_lng }} onPress={() => undefined} /><View className="p-4"><Button title="Close trip details" variant="ghost" onPress={() => setSelected(null)} /></View></View> : null}
    {loading ? <View className="items-center rounded-3xl bg-white p-10"><ActivityIndicator color="#15803d" /><Text className="mt-3 text-sm text-slate-500">Loading your trips…</Text></View> : error ? <View className="rounded-2xl bg-rose-50 p-4"><Text className="text-rose-800">{error}</Text><View className="mt-3"><Button title="Try again" onPress={load} /></View></View> : rides.length === 0 ? <View className="items-center rounded-3xl border border-slate-200 bg-white px-6 py-10"><Text className="text-3xl">⌁</Text><Text className="mt-3 text-lg font-bold text-slate-900">No trips yet</Text><Text className="mt-1 text-center text-sm text-slate-500">Your completed and cancelled trips will appear here.</Text><View className="mt-5"><Button title="Book a ride" onPress={() => navigation.navigate("CustomerHome")} /></View></View> : rides.map((ride) => <View key={ride.id} className="mb-3 rounded-2xl border border-slate-200 bg-white p-4"><View className="flex-row items-start justify-between"><View><Text className="font-bold text-slate-900">Ride #{ride.id}</Text><Text className="mt-1 text-sm capitalize text-slate-500">{ride.status}</Text></View><Text className="font-bold text-slate-900">{money(ride.fare)}</Text></View><Text className="mt-3 text-sm text-slate-600">{ride.distance_km.toFixed(1)} km · {ride.created_at ? new Date(ride.created_at).toLocaleDateString() : "Trip date unavailable"}</Text><View className="mt-3"><Button title="View route" variant="ghost" onPress={() => setSelected(ride)} /></View></View>)}
  </Screen>;
};
