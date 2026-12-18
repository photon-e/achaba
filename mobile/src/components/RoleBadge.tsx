import { Text, View } from "react-native";

export const RoleBadge = ({ role, active = true }: { role: string; active?: boolean }) => (
  <View className={`self-start rounded-full px-3 py-1 ${active ? "bg-brand-100" : "bg-slate-200"}`}>
    <Text className={`text-xs font-semibold uppercase tracking-widest ${active ? "text-brand-700" : "text-slate-600"}`}>
      {role}
    </Text>
  </View>
);
