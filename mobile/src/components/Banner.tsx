import { Text, View } from "react-native";

type BannerVariant = "error" | "info" | "success" | "warning";

const styles: Record<BannerVariant, { container: string; text: string }> = {
  error: { container: "border-rose-200 bg-rose-50", text: "text-rose-700" },
  info: { container: "border-brand-200 bg-brand-50", text: "text-brand-800" },
  success: { container: "border-emerald-200 bg-emerald-50", text: "text-emerald-800" },
  warning: { container: "border-amber-200 bg-amber-50", text: "text-amber-800" }
};

export const Banner = ({ message, variant = "error" }: { message: string; variant?: BannerVariant }) => {
  if (!message) {
    return null;
  }

  const palette = styles[variant];
  return (
    <View className={`mb-4 rounded-2xl border px-4 py-3 ${palette.container}`}>
      <Text className={`text-sm ${palette.text}`}>{message}</Text>
    </View>
  );
};