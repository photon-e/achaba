import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Linking, Switch, Text, View } from "react-native";

import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { useApp } from "@/context/AppContext";
import { toggleRiderStatus } from "@/services/authService";
import { subscribeToRideChannel } from "@/services/firebaseService";
import { getApiErrorMessage } from "@/services/api";
import { acceptRide, cancelRide, completeRide, rideHistory, startRide, watchRideHistory } from "@/services/rideService";
import { Ride } from "@/types";
import { getCurrentCoordinates } from "@/utils/location";
import { RideMap } from "@/components/RideMap";
import { AppMark } from "@/components/AppMark";
import * as DocumentPicker from "expo-document-picker";
import { listRiderDocuments, RiderDocument, uploadRiderDocument } from "@/services/authService";
import { reverseGeocode } from "@/services/geocoding";

const ACTIVE_RIDE_STATUSES: Ride["status"][] = ["requested", "accepted", "ongoing"];

const pickActiveRide = (rides: Ride[]) =>
  rides
    .filter((ride) => ACTIVE_RIDE_STATUSES.includes(ride.status))
    .sort((left, right) => right.id - left.id)[0] ?? null;

export const RiderHomeScreen = () => {
  const { session, setSession } = useApp();
  const [isOnline, setIsOnline] = useState(session?.user.rider_profile?.is_online ?? false);
  const [incomingRide, setIncomingRide] = useState<Ride | null>(null);
  const [history, setHistory] = useState<Ride[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [documents, setDocuments] = useState<RiderDocument[]>([]);
  const [uploadingKind, setUploadingKind] = useState<RiderDocument["kind"] | null>(null);
  const [pickupLabel, setPickupLabel] = useState("");
  const [destinationLabel, setDestinationLabel] = useState("");

  const riderName = session?.user.phone_number ?? "Rider";
  const customerPhone = incomingRide?.user?.phone_number;
  const completedRides = useMemo(
    () => history.filter((ride) => ride.status === "completed").length,
    [history]
  );

  useEffect(() => {
    setIsOnline(session?.user.rider_profile?.is_online ?? false);
  }, [session?.user.rider_profile?.is_online]);

  useEffect(() => {
    if (!session?.user.id) {
      return undefined;
    }

    const unsubscribeRealtime = subscribeToRideChannel(`rider-${session.user.id}`, (payload) => {
      if (payload.ride_id) {
        setIncomingRide((currentRide) => ({
          id: Number(payload.ride_id),
          pickup_lat: currentRide?.pickup_lat ?? 6.5244,
          pickup_lng: currentRide?.pickup_lng ?? 3.3792,
          destination_lat: currentRide?.destination_lat ?? 6.6018,
          destination_lng: currentRide?.destination_lng ?? 3.3515,
          status: (typeof payload.status === "string" ? payload.status : "requested") as Ride["status"],
          fare: currentRide?.fare ?? "0.00",
          distance_km: currentRide?.distance_km ?? 0,
          rider: currentRide?.rider,
          user: currentRide?.user
        }));
      }
    });

    const unsubscribePolling = watchRideHistory(
      pickActiveRide,
      (ride) => {
        setIncomingRide(ride);
      },
      {
        onError: (error) => {
          setErrorMessage((currentMessage) => currentMessage || getApiErrorMessage(error, "Unable to refresh incoming rides right now."));
        }
      }
    );

    return () => {
      unsubscribeRealtime();
      unsubscribePolling();
    };
  }, [session?.user.id]);

  const loadHistory = async (forceRefresh = false) => {
    setLoadingHistory(true);
    try {
      const rides = await rideHistory({ forceRefresh });
      setHistory(rides);
      setIncomingRide(pickActiveRide(rides));
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to load ride history right now."));
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadHistory().catch(() => undefined);
  }, []);

  const loadDocuments = async () => {
    try { setDocuments(await listRiderDocuments()); } catch { setErrorMessage("Could not load document review status."); }
  };
  useEffect(() => { loadDocuments(); }, []);

  useEffect(() => {
    if (!incomingRide) { setPickupLabel(""); setDestinationLabel(""); return; }
    let current = true;
    Promise.all([
      reverseGeocode({ latitude: incomingRide.pickup_lat, longitude: incomingRide.pickup_lng }),
      reverseGeocode({ latitude: incomingRide.destination_lat, longitude: incomingRide.destination_lng })
    ]).then(([pickup, destination]) => {
      if (current) { setPickupLabel(pickup); setDestinationLabel(destination); }
    }).catch(() => {
      if (current) {
        setPickupLabel(`${incomingRide.pickup_lat.toFixed(5)}, ${incomingRide.pickup_lng.toFixed(5)}`);
        setDestinationLabel(`${incomingRide.destination_lat.toFixed(5)}, ${incomingRide.destination_lng.toFixed(5)}`);
      }
    });
    return () => { current = false; };
  }, [incomingRide?.id, incomingRide?.pickup_lat, incomingRide?.pickup_lng, incomingRide?.destination_lat, incomingRide?.destination_lng]);

  const submitDocument = async (kind: RiderDocument["kind"]) => {
    const result = await DocumentPicker.getDocumentAsync({ type: ["image/*", "application/pdf"], copyToCacheDirectory: true });
    if (result.canceled || !result.assets[0]) return;
    setUploadingKind(kind);
    try {
      await uploadRiderDocument(kind, { uri: result.assets[0].uri, name: result.assets[0].name, mimeType: result.assets[0].mimeType ?? undefined });
      await loadDocuments();
      setErrorMessage("");
    } catch (error) { setErrorMessage(getApiErrorMessage(error, "Document upload failed. Please try again.")); }
    finally { setUploadingKind(null); }
  };

  const syncAvailability = async (nextStatus: boolean) => {
    if (nextStatus && !session?.user.rider_profile?.is_verified) {
      setErrorMessage("Your account is awaiting admin verification. You can go online after approval.");
      return;
    }
    setBusy(true);
    setErrorMessage("");
    try {
      const coords = await getCurrentCoordinates();
      await toggleRiderStatus({
        is_online: nextStatus,
        current_lat: coords.latitude,
        current_lng: coords.longitude
      });
      setIsOnline(nextStatus);
      await setSession(
        session
          ? {
              ...session,
              user: {
                ...session.user,
                rider_profile: session.user.rider_profile
                  ? { ...session.user.rider_profile, is_online: nextStatus, current_lat: coords.latitude, current_lng: coords.longitude }
                  : session.user.rider_profile
              }
            }
          : null
      );
    } catch (error) {
      setErrorMessage(
        getApiErrorMessage(error, "Status update failed. Please check location permissions and your internet connection.")
      );
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptRide = async () => {
    if (!incomingRide) {
      return;
    }

    setBusy(true);
    setErrorMessage("");
    try {
      const response = await acceptRide(incomingRide.id);
      setIncomingRide(response.ride);
      await loadHistory(true);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Could not accept ride. It may have been taken already."));
    } finally {
      setBusy(false);
    }
  };

  const handleStartRide = async () => {
    if (!incomingRide) {
      return;
    }

    setBusy(true);
    setErrorMessage("");
    try {
      const response = await startRide(incomingRide.id);
      setIncomingRide(response.ride);
      await loadHistory(true);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Could not start ride. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const handleCompleteRide = async () => {
    if (!incomingRide) {
      return;
    }

    setBusy(true);
    setErrorMessage("");
    try {
      const response = await completeRide(incomingRide.id);
      setIncomingRide(response.ride.status === "completed" ? null : response.ride);
      await loadHistory(true);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Could not complete ride. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View className="mb-5 rounded-3xl bg-white p-5 shadow-sm">
        <View className="flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center pr-3">
            <AppMark />
            <View className="ml-3 flex-1">
              <Text className="text-xs font-bold uppercase tracking-[2px] text-brand-700">RIDER PARTNER</Text>
              <Text className="mt-1 text-xl font-bold text-slate-900">Good day</Text>
              <Text className="mt-0.5 text-sm text-slate-500">{riderName}</Text>
            </View>
          </View>
          <Button title="Sign out" onPress={() => setSession(null)} variant="ghost" />
        </View>
        <View className="mt-4 flex-row gap-3">
          <View className="flex-1 rounded-2xl bg-emerald-50 p-3">
            <Text className="text-xs font-medium text-emerald-800">Availability</Text>
            <Text className="mt-1 text-lg font-bold text-emerald-900">{isOnline ? "Online" : "Offline"}</Text>
          </View>
          <View className="flex-1 rounded-2xl bg-slate-100 p-3">
            <Text className="text-xs font-medium text-slate-600">Completed trips</Text>
            <Text className="mt-1 text-lg font-bold text-slate-900">{completedRides}</Text>
          </View>
        </View>
      </View>

      <Banner message={errorMessage} variant="error" />

      {!session?.user.rider_profile?.is_verified ? (
        <View className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <Text className="font-bold text-amber-900">Verification pending</Text>
          <Text className="mt-1 text-sm leading-5 text-amber-800">An admin must verify your rider details before you can go online and receive trips.</Text>
        </View>
      ) : null}

      <View className="mb-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <Text className="text-lg font-bold text-slate-900">Verification documents</Text>
        <Text className="mb-3 mt-1 text-sm leading-5 text-slate-500">Upload a clear photo or PDF. Admin review notes appear here.</Text>
        {(["identity", "bike"] as const).map((kind) => {
          const doc = documents.find((item) => item.kind === kind);
          const label = kind === "identity" ? "Identity document" : "Bike registration";
          return <View key={kind} className="mb-3 rounded-2xl bg-slate-50 p-4"><View className="flex-row items-center justify-between"><View className="flex-1 pr-2"><Text className="font-semibold text-slate-900">{label}</Text><Text className={`mt-1 text-xs font-semibold capitalize ${doc?.status === "approved" ? "text-emerald-700" : doc?.status === "rejected" ? "text-rose-700" : "text-amber-700"}`}>{doc?.status ?? "Not submitted"}</Text></View><Button title={uploadingKind === kind ? "Uploading…" : doc?.status === "rejected" ? "Resubmit" : doc ? "Replace" : "Upload"} variant="ghost" disabled={Boolean(uploadingKind)} loading={uploadingKind === kind} onPress={() => submitDocument(kind)} /></View>{doc?.review_notes ? <Text className="mt-2 text-sm text-rose-800">Admin note: {doc.review_notes}</Text> : null}</View>;
        })}
      </View>

      <View className="mb-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <Text className="mb-3 text-lg font-bold text-slate-900">Ride availability</Text>
        <View className="flex-row items-center justify-between gap-4">
          <View className="flex-1">
            <Text className="text-base text-slate-700">Go online to receive requests</Text>
            <Text className="mt-1 text-sm text-slate-500">
              Bike number: {session?.user.rider_profile?.bike_number ?? "Not provided"}
            </Text>
          </View>
          <Switch value={isOnline} onValueChange={syncAvailability} disabled={busy || !session?.user.rider_profile?.is_verified} />
        </View>
      </View>

      <View className="mb-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <Text className="mb-4 text-lg font-bold text-slate-900">Current trip</Text>
        {incomingRide ? (
          <>
            <View className="mb-4 overflow-hidden rounded-2xl">
              <RideMap
                region={{ latitude: incomingRide.pickup_lat, longitude: incomingRide.pickup_lng, latitudeDelta: 0.08, longitudeDelta: 0.08 }}
                pickup={{ latitude: incomingRide.pickup_lat, longitude: incomingRide.pickup_lng }}
                destination={{ latitude: incomingRide.destination_lat, longitude: incomingRide.destination_lng }}
                onPress={() => undefined}
              />
            </View>
            <View className="rounded-2xl bg-slate-50 p-4">
              <Text className="text-xs font-semibold uppercase tracking-widest text-brand-700">Ride #{incomingRide.id}</Text>
              <Text className="mt-1 text-xl font-bold capitalize text-slate-900">{incomingRide.status}</Text>
              <Text className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-500">Pickup</Text>
              <Text className="mt-1 text-sm leading-5 text-slate-800">{pickupLabel || "Finding pickup address…"}</Text>
              <Text className="mt-3 text-xs font-bold uppercase tracking-wider text-slate-500">Drop-off</Text>
              <Text className="mt-1 text-sm leading-5 text-slate-800">{destinationLabel || "Finding destination address…"}</Text>
              <Text className="mt-3 text-sm font-medium text-slate-800">₦{incomingRide.fare} · {incomingRide.distance_km.toFixed(2)} km</Text>
              {incomingRide.user ? <Text className="mt-1 text-sm text-slate-600">Customer · {incomingRide.user.phone_number}</Text> : null}
            </View>
            {customerPhone && incomingRide.status !== "requested" ? (
              <View className="mt-3 flex-row gap-3">
                <View className="flex-1"><Button title="Call customer" variant="ghost" onPress={() => Linking.openURL(`tel:${customerPhone}`)} /></View>
                <View className="flex-1"><Button title="Text customer" variant="ghost" onPress={() => Linking.openURL(`sms:${customerPhone}`)} /></View>
              </View>
            ) : null}
            <View className="mt-3"><Button title="Open directions" variant="ghost" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&origin=${incomingRide.pickup_lat},${incomingRide.pickup_lng}&destination=${incomingRide.destination_lat},${incomingRide.destination_lng}&travelmode=driving`)} /></View>
            <View className="mt-4 gap-3">
              {incomingRide.status === "requested" ? (
                <Button title="Accept ride" onPress={handleAcceptRide} loading={busy} />
              ) : null}
              {incomingRide.status === "requested" || incomingRide.status === "accepted" ? (
                <Button title="Decline ride" variant="ghost" onPress={async () => { setBusy(true); try { await cancelRide(incomingRide.id, "Rider declined the ride"); setIncomingRide(null); await loadHistory(true); } catch (error) { setErrorMessage(getApiErrorMessage(error, "Could not decline this ride.")); } finally { setBusy(false); } }} loading={busy} />
              ) : null}
              {incomingRide.status === "accepted" ? (
                <Button title="Start ride" onPress={handleStartRide} loading={busy} />
              ) : null}
              {incomingRide.status === "ongoing" ? (
                <Button title="Complete ride" onPress={handleCompleteRide} loading={busy} />
              ) : null}
              {incomingRide.status === "completed" ? (
                <Button title="Waiting for next ride" onPress={() => undefined} disabled variant="secondary" />
              ) : null}
            </View>
          </>
        ) : (
          <Text className="text-sm text-slate-500">
            No request yet. Turn on availability and wait for Firebase or polling updates.
          </Text>
        )}
      </View>

      <View className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <View className="mb-4 flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-slate-900">Ride history</Text>
          <Button title="Refresh" onPress={() => loadHistory(true)} variant="ghost" disabled={busy} />
        </View>
        {loadingHistory ? (
          <View className="flex-row items-center gap-3 rounded-2xl bg-slate-50 p-4">
            <ActivityIndicator color="#15803d" />
            <Text className="text-sm text-slate-600">Loading your recent rides...</Text>
          </View>
        ) : history.length === 0 ? (
          <Text className="text-sm text-slate-500">Completed rides will appear here.</Text>
        ) : (
          history.slice(0, 5).map((ride) => (
            <View key={ride.id} className="mb-3 rounded-2xl bg-slate-50 p-4">
              <Text className="font-semibold text-slate-800">Ride #{ride.id}</Text>
              <Text className="text-sm capitalize text-slate-600">
                {ride.status} · ₦{ride.fare} · {ride.distance_km.toFixed(2)} km
              </Text>
            </View>
          ))
        )}
      </View>
    </Screen>
  );
};
