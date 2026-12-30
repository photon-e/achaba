import { Linking, Pressable, Share, Text, View } from "react-native";
import { useState } from "react";

import { Button } from "@/components/Button";
import { RideMap } from "@/components/RideMap";
import { Screen } from "@/components/Screen";
import { useApp } from "@/context/AppContext";
import { CustomerStackParamList } from "@/navigation/types";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { cancelRide, confirmCashPayment, createRideShare, rateRide } from "@/services/rideService";
import { getApiBaseUrl } from "@/services/api";

type Props = NativeStackScreenProps<CustomerStackParamList, "RideTracking">;

export const RideTrackingScreen = ({ navigation }: Props) => {
  const { activeRide, setActiveRide } = useApp();
  const [rating, setRating] = useState(0);
  const [savingRating, setSavingRating] = useState(false);
  const [ratingError, setRatingError] = useState("");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const shareTrip = async () => {
    if (!activeRide) return;
    const { token } = await createRideShare(activeRide.id);
    await Share.share({ message: `Follow my Achaba ride #${activeRide.id}: ${getApiBaseUrl()}/rides/shared/${token}/` });
  };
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
        {activeRide.status === "completed" ? <View className="mt-5 rounded-2xl bg-slate-50 p-4"><Text className="text-xs font-bold uppercase tracking-wider text-slate-500">Receipt · Ride #{activeRide.id}</Text><Text className="mt-2 text-lg font-bold text-slate-900">{activeRide.payment_status === "paid" ? "Cash payment recorded" : "Cash payment due"}</Text><Text className="mt-1 text-sm text-slate-600">Fare paid to rider · ₦{Number(activeRide.fare).toLocaleString("en-NG", { maximumFractionDigits: 0 })}</Text>{activeRide.payment_status !== "paid" ? <View className="mt-3"><Button title="I paid the rider in cash" loading={paymentBusy} onPress={async () => { setPaymentBusy(true); try { setActiveRide(await confirmCashPayment(activeRide.id)); } catch { setRatingError("Could not record the payment. Please try again."); } finally { setPaymentBusy(false); } }} /></View> : null}</View> : null}
        {activeRide.rider?.phone_number ? <View className="mt-4 flex-row gap-3"><View className="flex-1"><Button title="Call rider" variant="ghost" onPress={() => Linking.openURL(`tel:${activeRide.rider?.phone_number}`)} /></View><View className="flex-1"><Button title="Chat" variant="ghost" onPress={() => navigation.navigate("RideChat", { rideId: activeRide.id })} /></View></View> : null}
        {activeRide.status !== "completed" && activeRide.status !== "cancelled" ? <View className="mt-3 gap-3"><Button title="Share live trip" variant="secondary" onPress={() => shareTrip().catch(() => undefined)} /><Button title="Emergency call · 112" variant="ghost" onPress={() => Linking.openURL("tel:112")} />{["requested", "accepted"].includes(activeRide.status) ? <Button title="Cancel ride" variant="ghost" onPress={async () => { try { const result = await cancelRide(activeRide.id, "Customer cancelled the ride"); setActiveRide(result.ride); } catch { setRatingError("This ride can no longer be cancelled."); } }} /> : null}</View> : null}
        {activeRide.status === "completed" ? <View className="mt-5 border-t border-slate-100 pt-5">{activeRide.rating ? <Text className="font-semibold text-emerald-800">Thanks for rating this ride {"★".repeat(activeRide.rating)}</Text> : <><Text className="text-base font-bold text-slate-900">How was your ride?</Text><Text className="mt-1 text-sm text-slate-500">Your feedback helps us recognize great riders.</Text><View className="my-3 flex-row justify-center gap-3">{[1, 2, 3, 4, 5].map((value) => <Pressable key={value} accessibilityRole="button" accessibilityLabel={`${value} stars`} onPress={() => setRating(value)}><Text className={`text-4xl ${value <= rating ? "text-amber-400" : "text-slate-300"}`}>★</Text></Pressable>)}</View>{ratingError ? <Text className="mb-2 text-center text-sm text-rose-700">{ratingError}</Text> : null}<Button title="Submit rating" loading={savingRating} disabled={rating === 0} onPress={async () => { if (!rating) return; setSavingRating(true); setRatingError(""); try { const updated = await rateRide(activeRide.id, rating); setActiveRide(updated); } catch { setRatingError("Could not submit your rating. Please try again."); } finally { setSavingRating(false); } }} /></>}</View> : null}
        {activeRide.status === "completed" ? <View className="mt-5"><Button title="Done" onPress={() => { setActiveRide(null); navigation.navigate("CustomerHome"); }} /></View> : null}
      </View>
    </Screen>
  );
};
