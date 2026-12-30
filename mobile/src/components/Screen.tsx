import { PropsWithChildren } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export const Screen = ({ children }: PropsWithChildren) => (
  <SafeAreaView className="flex-1 bg-[#f5f7f5]">
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : Platform.OS === "android" ? "padding" : undefined}
      className="flex-1"
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View className="mx-auto w-full max-w-3xl flex-1 px-5 py-6">{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>
);
