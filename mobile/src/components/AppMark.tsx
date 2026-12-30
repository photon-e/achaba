import { Text, View } from "react-native";

export const AppMark = ({ size = 42 }: { size?: number }) => (
  <View accessibilityLabel="Achaba" className="items-center justify-center rounded-2xl bg-emerald-700" style={{ width: size, height: size }}>
    <Text className="text-xl font-black text-white">A</Text>
  </View>
);
