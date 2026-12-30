import { ActivityIndicator, Pressable, Text, View } from "react-native";

interface ButtonProps {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "light";
}

export const Button = ({
  title,
  onPress,
  disabled = false,
  loading = false,
  variant = "primary"
}: ButtonProps) => {
  const isDisabled = disabled || loading;
  const variantStyles = {
    primary: "bg-brand-700 shadow-sm",
    secondary: "bg-slate-800",
    ghost: "bg-white border border-slate-300",
    light: "bg-white/10 border border-white/25"
  } satisfies Record<NonNullable<ButtonProps["variant"]>, string>;

  const textStyles = {
    primary: "text-white",
    secondary: "text-white",
    ghost: "text-slate-900",
    light: "text-white"
  } satisfies Record<NonNullable<ButtonProps["variant"]>, string>;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      className={`min-h-12 rounded-xl px-4 py-3 ${variantStyles[variant]} ${isDisabled ? "opacity-60" : ""}`}
    >
      {loading ? (
        <View className="flex-row items-center justify-center gap-3">
          <ActivityIndicator color={variant === "ghost" ? "#0f172a" : "#ffffff"} size="small" />
          <Text className={`text-base font-semibold ${textStyles[variant]}`}>{title}</Text>
        </View>
      ) : (
        <Text className={`text-center text-base font-semibold ${textStyles[variant]}`}>{title}</Text>
      )}
    </Pressable>
  );
};
