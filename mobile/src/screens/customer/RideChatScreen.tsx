import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { CustomerStackParamList } from "@/navigation/types";
import { fetchRideMessages, RideMessage, sendRideMessage } from "@/services/rideService";
import { useApp } from "@/context/AppContext";

type Props = NativeStackScreenProps<CustomerStackParamList, "RideChat">;
export const RideChatScreen = ({ navigation, route }: Props) => {
  const { session } = useApp();
  const { rideId } = route.params;
  const [messages, setMessages] = useState<RideMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const load = useCallback(async () => { try { setMessages(await fetchRideMessages(rideId)); } catch { /* Preserve the last messages during transient network errors. */ } }, [rideId]);
  useEffect(() => { load(); const timer = setInterval(load, 3500); return () => clearInterval(timer); }, [load]);
  const submit = async () => {
    const body = draft.trim(); if (!body || sending) return;
    setSending(true); try { const saved = await sendRideMessage(rideId, body); setMessages((current) => [...current, saved]); setDraft(""); } finally { setSending(false); }
  };
  return <Screen>
    <View className="mb-5 flex-row items-center justify-between"><View><Text className="text-xs font-bold uppercase tracking-widest text-brand-700">RIDE #{rideId}</Text><Text className="mt-1 text-2xl font-bold text-slate-900">Ride chat</Text></View><Button title="Back" variant="ghost" onPress={() => navigation.goBack()} /></View>
    <View className="mb-4 min-h-[300px] rounded-3xl border border-slate-200 bg-white p-4">
      {messages.length === 0 ? <Text className="py-8 text-center text-slate-500">Send a message to coordinate your pickup.</Text> : messages.map((message) => {
        const own = message.sender_id === session?.user.id;
        return <View key={message.id} className={`mb-3 max-w-[85%] rounded-2xl px-4 py-3 ${own ? "self-end bg-emerald-700" : "self-start bg-slate-100"}`}><Text className={own ? "text-white" : "text-slate-900"}>{message.body}</Text><Text className={`mt-1 text-[10px] ${own ? "text-emerald-100" : "text-slate-500"}`}>{new Date(message.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</Text></View>;
      })}
    </View>
    <View className="flex-row items-center gap-2"><TextInput value={draft} onChangeText={setDraft} placeholder="Write a message" className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-base" returnKeyType="send" onSubmitEditing={submit} /><Pressable accessibilityRole="button" onPress={submit} disabled={!draft.trim() || sending} className="rounded-xl bg-emerald-700 px-5 py-3"><Text className="font-bold text-white">Send</Text></Pressable></View>
  </Screen>;
};
