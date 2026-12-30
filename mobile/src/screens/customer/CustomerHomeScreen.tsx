import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { RideMap } from "@/components/RideMap";
import { Screen } from "@/components/Screen";
import { useApp } from "@/context/AppContext";
import { subscribeToRideChannel } from "@/services/firebaseService";
import { getApiErrorMessage } from "@/services/api";
import { estimateRide, fetchNearbyRiders, NearbyRider, requestRide, RideEstimate, watchRideHistory } from "@/services/rideService";
import { getCurrentCoordinates } from "@/utils/location";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { CustomerStackParamList } from "@/navigation/types";
import { geocodeAddress, reverseGeocode } from "@/services/geocoding";
import { AppMark } from "@/components/AppMark";

const DEFAULT_PICKUP = { latitude: 6.5244, longitude: 3.3792 };
const DEFAULT_DESTINATION = { latitude: 6.6018, longitude: 3.3515 };
const DEFAULT_PICKUP_ADDRESS = "Lagos Island, Lagos, Nigeria";
const DEFAULT_DESTINATION_ADDRESS = "Lekki Phase 1, Lagos, Nigeria";

const parseCoordinate = (value: string, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const isValidCoordinate = (value: string, min: number, max: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max;
};

export const CustomerHomeScreen = ({ navigation }: NativeStackScreenProps<CustomerStackParamList, "CustomerHome">) => {
  const { activeRide, session, setActiveRide, setSession } = useApp();
  const [pickupLat, setPickupLat] = useState(DEFAULT_PICKUP.latitude.toFixed(5));
  const [pickupLng, setPickupLng] = useState(DEFAULT_PICKUP.longitude.toFixed(5));
  const [destinationLat, setDestinationLat] = useState(DEFAULT_DESTINATION.latitude.toFixed(5));
  const [destinationLng, setDestinationLng] = useState(DEFAULT_DESTINATION.longitude.toFixed(5));
  const [pickupAddress, setPickupAddress] = useState(DEFAULT_PICKUP_ADDRESS);
  const [destinationAddress, setDestinationAddress] = useState(DEFAULT_DESTINATION_ADDRESS);
  const [lookingUpAddress, setLookingUpAddress] = useState(false);
  const [estimate, setEstimate] = useState<RideEstimate | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(true);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [nearbyRiders, setNearbyRiders] = useState<NearbyRider[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const [locationMessage, setLocationMessage] = useState("Checking your pickup location...");
  const [pinTarget, setPinTarget] = useState<"pickup" | "destination">("pickup");

  const coordinateErrors = useMemo(
    () => ({
      pickupLat: pickupLat ? (isValidCoordinate(pickupLat, -90, 90) ? "" : "Latitude must be between -90 and 90.") : "",
      pickupLng: pickupLng ? (isValidCoordinate(pickupLng, -180, 180) ? "" : "Longitude must be between -180 and 180.") : "",
      destinationLat: destinationLat
        ? isValidCoordinate(destinationLat, -90, 90)
          ? ""
          : "Latitude must be between -90 and 90."
        : "",
      destinationLng: destinationLng
        ? isValidCoordinate(destinationLng, -180, 180)
          ? ""
          : "Longitude must be between -180 and 180."
        : ""
    }),
    [destinationLat, destinationLng, pickupLat, pickupLng]
  );

  const hasCoordinateError = Object.values(coordinateErrors).some(Boolean);
  const pickupLatitude = parseCoordinate(pickupLat, DEFAULT_PICKUP.latitude);
  const pickupLongitude = parseCoordinate(pickupLng, DEFAULT_PICKUP.longitude);
  const destinationLatitude = parseCoordinate(destinationLat, DEFAULT_DESTINATION.latitude);
  const destinationLongitude = parseCoordinate(destinationLng, DEFAULT_DESTINATION.longitude);

  useEffect(() => {
    let isMounted = true;

    getCurrentCoordinates()
      .then((coords) => {
        if (!isMounted) {
          return;
        }
        setPickupLat(coords.latitude.toFixed(5));
        setPickupLng(coords.longitude.toFixed(5));
        setLocationMessage("Pickup updated with your current location.");
      })
      .catch(() => {
        if (!isMounted) {
          return;
        }
        setLocationMessage("Using Lagos defaults because location access is unavailable.");
      })
      .finally(() => {
        if (isMounted) {
          setLoadingLocation(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!activeRide) {
      return undefined;
    }

    const unsubscribeRealtime = subscribeToRideChannel(`ride-${activeRide.id}`, (payload) => {
      if (payload.status) {
        setActiveRide((currentRide) =>
          currentRide ? { ...currentRide, status: payload.status as typeof currentRide.status } : currentRide
        );
      }
    });

    const unsubscribePolling = watchRideHistory(
      (rides) => rides.find((ride) => ride.id === activeRide.id) ?? null,
      (ride) => {
        if (ride) {
          setActiveRide(ride);
          return;
        }

        setActiveRide(null);
      },
      {
        onError: (error) => {
          setErrorMessage((currentMessage) => currentMessage || getApiErrorMessage(error, "Unable to refresh the latest ride status."));
        }
      }
    );

    return () => {
      unsubscribeRealtime();
      unsubscribePolling();
    };
  }, [activeRide?.id, setActiveRide]);

  useEffect(() => {
    if (activeRide?.status !== "completed") {
      return undefined;
    }

    const timeout = setTimeout(() => setActiveRide(null), 5000);
    return () => clearTimeout(timeout);
  }, [activeRide?.status, setActiveRide]);

  const loadNearbyRiders = useCallback(async (forceRefresh = false) => {
    if (hasCoordinateError) {
      return;
    }

    setLoadingNearby(true);
    try {
      const riders = await fetchNearbyRiders(pickupLatitude, pickupLongitude, { forceRefresh });
      setNearbyRiders(riders);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to load nearby riders right now."));
    } finally {
      setLoadingNearby(false);
    }
  }, [hasCoordinateError, pickupLatitude, pickupLongitude]);

  useEffect(() => {
    loadNearbyRiders().catch(() => undefined);
  }, [loadNearbyRiders]);

  const refreshPickupLocation = async () => {
    setLoadingLocation(true);
    try {
      const coords = await getCurrentCoordinates();
      setPickupLat(coords.latitude.toFixed(5));
      setPickupLng(coords.longitude.toFixed(5));
      setLocationMessage("Pickup updated with your current location.");
      try { setPickupAddress(await reverseGeocode(coords)); } catch { setPickupAddress("Current location"); }
      setErrorMessage("");
    } catch {
      setLocationMessage("Could not detect location. Tap the map or enter coordinates manually.");
    } finally {
      setLoadingLocation(false);
    }
  };

  const handleMapPress = async ({ latitude, longitude }: { latitude: number; longitude: number }) => {
    const coordinate = { latitude, longitude };
    if (pinTarget === "pickup") {
      setPickupLat(latitude.toFixed(5));
      setPickupLng(longitude.toFixed(5));
      try { setPickupAddress(await reverseGeocode(coordinate)); } catch { setPickupAddress("Pinned map location"); }
      setLocationMessage("Pickup pin moved on the map.");
    } else {
      setDestinationLat(latitude.toFixed(5));
      setDestinationLng(longitude.toFixed(5));
      try { setDestinationAddress(await reverseGeocode(coordinate)); } catch { setDestinationAddress("Pinned map location"); }
      setLocationMessage("Destination pin moved on the map.");
    }
  };

  const mapRegion = useMemo(
    () => ({
      latitude: pickupLatitude,
      longitude: pickupLongitude,
      latitudeDelta: 0.08,
      longitudeDelta: 0.08
    }),
    [pickupLatitude, pickupLongitude]
  );

  const handleRideRequest = async () => {
    if (!pickupAddress.trim() || !destinationAddress.trim()) {
      setErrorMessage("Enter both pickup and destination addresses.");
      return;
    }

    setRequesting(true);
    setErrorMessage("");
    try {
      setLookingUpAddress(true);
      const [pickupResult, destinationResult] = await Promise.all([geocodeAddress(pickupAddress), geocodeAddress(destinationAddress)]);
      const { latitude: pickupLatitude, longitude: pickupLongitude } = pickupResult.coordinate;
      const { latitude: destinationLatitude, longitude: destinationLongitude } = destinationResult.coordinate;
      setPickupLat(pickupLatitude.toFixed(5)); setPickupLng(pickupLongitude.toFixed(5));
      setDestinationLat(destinationLatitude.toFixed(5)); setDestinationLng(destinationLongitude.toFixed(5));
      const response = await requestRide({
        pickup_lat: pickupLatitude,
        pickup_lng: pickupLongitude,
        destination_lat: destinationLatitude,
        destination_lng: destinationLongitude
      });
      setActiveRide(response.ride);
      navigation.navigate("RideTracking");
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Request failed. Please confirm the coordinates and try again."));
    } finally {
      setLookingUpAddress(false);
      setRequesting(false);
    }
  };

  const handleEstimate = async () => {
    if (!pickupAddress.trim() || !destinationAddress.trim()) { setErrorMessage("Enter both addresses to see an estimate."); return; }
    setLookingUpAddress(true); setErrorMessage("");
    try {
      const [pickup, destination] = await Promise.all([geocodeAddress(pickupAddress), geocodeAddress(destinationAddress)]);
      const result = await estimateRide({ pickup_lat: pickup.coordinate.latitude, pickup_lng: pickup.coordinate.longitude, destination_lat: destination.coordinate.latitude, destination_lng: destination.coordinate.longitude });
      setEstimate(result);
      setPickupLat(pickup.coordinate.latitude.toFixed(5)); setPickupLng(pickup.coordinate.longitude.toFixed(5));
      setDestinationLat(destination.coordinate.latitude.toFixed(5)); setDestinationLng(destination.coordinate.longitude.toFixed(5));
    } catch (error) { setEstimate(null); setErrorMessage(getApiErrorMessage(error, "Could not estimate this route.")); }
    finally { setLookingUpAddress(false); }
  };

  return (
    <Screen>
      <View className="mb-5 flex-row items-center justify-between px-1">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center pr-3">
            <AppMark />
            <View className="ml-3 flex-1">
              <Text className="text-xs font-bold uppercase tracking-[2px] text-brand-700">ACHABA</Text>
              <Text className="mt-1 text-xl font-bold text-slate-900">Hi{session?.user.first_name ? `, ${session.user.first_name}` : " there"}</Text>
              <Text className="mt-0.5 text-sm text-slate-500">Where would you like to go?</Text>
            </View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => setSession(null)} className="rounded-full bg-white px-3 py-2"><Text className="text-sm font-semibold text-slate-600">Sign out</Text></Pressable>
        </View>
      </View>

      <View className="mb-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <Text className="mb-1 text-xl font-bold text-slate-900">Plan your ride</Text>
        <Text className="mb-4 text-sm text-slate-500">Add your pickup and destination to see the route.</Text>
        <Input label="Pickup" value={pickupAddress} onChangeText={(value) => { setPickupAddress(value); setEstimate(null); }} placeholder="Choose pickup address" autoCapitalize="words" />
        <Input label="Destination" value={destinationAddress} onChangeText={(value) => { setDestinationAddress(value); setEstimate(null); }} placeholder="Where are you going?" autoCapitalize="words" />
        {estimate ? <View className="mb-3 rounded-2xl bg-emerald-50 p-4"><Text className="text-xs font-bold uppercase tracking-wider text-emerald-800">Trip estimate</Text><View className="mt-2 flex-row justify-between"><View><Text className="text-xs text-emerald-800">Estimated fare</Text><Text className="text-xl font-bold text-emerald-950">₦{Number(estimate.fare).toLocaleString("en-NG", { maximumFractionDigits: 0 })}</Text></View><View><Text className="text-xs text-emerald-800">Distance · ETA</Text><Text className="text-base font-bold text-emerald-950">{estimate.distance_km} km · ~{estimate.eta_minutes} min</Text></View></View><Text className="mt-2 text-xs text-emerald-800">ETA is an estimate based on typical urban speed.</Text></View> : null}
        {estimate ? <Button title="Confirm and find a rider" onPress={handleRideRequest} loading={requesting || lookingUpAddress} /> : <Button title="See fare estimate" onPress={handleEstimate} loading={lookingUpAddress} />}
        <View className="mt-3"><Button title="View ride history" variant="ghost" onPress={() => navigation.navigate("RideHistory")} /></View>
        <Banner message={errorMessage} variant="error" />
      </View>

      <View className="mb-4 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <View className="px-4 pb-2 pt-4"><Text className="text-base font-bold text-slate-900">Route preview</Text><Text className="mt-1 text-xs text-slate-500">Tap a pin option below, then tap the map to adjust it.</Text></View>
        <RideMap
          region={mapRegion}
          pickup={{ latitude: pickupLatitude, longitude: pickupLongitude }}
          destination={{ latitude: destinationLatitude, longitude: destinationLongitude }}
          onPress={handleMapPress}
        />
        <View className="border-t border-slate-100 px-4 py-3">
          <Text className="mt-1 text-sm text-slate-600">{loadingLocation ? "Detecting your location..." : locationMessage}</Text>
          <View className="mt-3 flex-row flex-wrap gap-2">
            <Pressable
              onPress={() => setPinTarget("pickup")}
              className={`rounded-full px-3 py-1.5 ${pinTarget === "pickup" ? "bg-brand-600" : "bg-slate-100"}`}
            >
              <Text className={`text-xs font-semibold ${pinTarget === "pickup" ? "text-white" : "text-slate-700"}`}>
                Edit pickup
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setPinTarget("destination")}
              className={`rounded-full px-3 py-1.5 ${pinTarget === "destination" ? "bg-brand-600" : "bg-slate-100"}`}
            >
              <Text className={`text-xs font-semibold ${pinTarget === "destination" ? "text-white" : "text-slate-700"}`}>
                Edit destination
              </Text>
            </Pressable>
            <Pressable onPress={refreshPickupLocation} className="rounded-full bg-slate-100 px-3 py-1.5">
              <Text className="text-xs font-semibold text-slate-700">Use GPS</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <View className="mt-5 rounded-2xl bg-slate-50 p-4">
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-bold text-slate-900">Riders near you</Text>
            <Pressable accessibilityRole="button" onPress={() => loadNearbyRiders(true)} className="rounded-xl bg-white px-3 py-2"><Text className="text-xs font-bold text-emerald-800">Refresh</Text></Pressable>
          </View>
          {nearbyRiders.length === 0 ? (
            <Text className="mt-3 text-sm text-slate-500">No riders detected yet. Try refreshing after riders go online.</Text>
          ) : (
            nearbyRiders.slice(0, 3).map((item, index) => (
              <View key={`${item.rider.phone}-${index}`} className="mt-3 rounded-2xl bg-white px-4 py-3">
                <Text className="font-semibold text-slate-800">{item.rider.bike_number}</Text>
                <Text className="text-sm text-slate-600">
                  {item.distance_km.toFixed(2)} km away · Rating {item.rider.rating}
                </Text>
              </View>
            ))
          )}
        </View>

        {activeRide ? (
          <View className="mt-5 rounded-2xl bg-brand-50 p-4">
            <Text className="text-base font-semibold capitalize text-brand-800">Ride status: {activeRide.status}</Text>
            <Text className="mt-1 text-sm text-brand-700">Fare: ₦{activeRide.fare}</Text>
            <Text className="mt-1 text-sm text-brand-700">Distance: {activeRide.distance_km.toFixed(2)} km</Text>
            <Text className="mt-1 text-sm text-brand-700">Rider ID: {activeRide.rider?.id ?? "Searching..."}</Text>
            {activeRide.status === "completed" ? (
              <Text className="mt-2 text-sm font-medium text-brand-800">Ride completed. Thanks for riding with Achaba.</Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </Screen>
  );
};
