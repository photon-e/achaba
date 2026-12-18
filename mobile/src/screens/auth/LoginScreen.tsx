import { useMemo, useState } from "react";
import { Text, View } from "react-native";

import { Banner } from "@/components/Banner";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { Screen } from "@/components/Screen";
import { useApp } from "@/context/AppContext";
import { requestOtp, verifyOtp } from "@/services/authService";
import { getApiBaseUrl, getApiErrorMessage, isLocalApiBaseUrl } from "@/services/api";

export const LoginScreen = ({ navigation }: any) => {
  const { setSession } = useApp();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [requestingOtp, setRequestingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [mockOtp, setMockOtp] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const phoneError = useMemo(() => {
    if (!phoneNumber) {
      return "";
    }

    return /^\+?[0-9]{10,15}$/.test(phoneNumber.trim()) ? "" : "Use a valid phone number.";
  }, [phoneNumber]);

  const otpError = useMemo(() => {
    if (!otp) {
      return "";
    }

    return /^\d{6}$/.test(otp.trim()) ? "" : "OTP must be 6 digits.";
  }, [otp]);

  const handleRequestOtp = async () => {
    if (!phoneNumber.trim() || phoneError) {
      setErrorMessage("Enter a valid phone number to request an OTP.");
      return;
    }

    setRequestingOtp(true);
    setErrorMessage("");
    try {
      const response = await requestOtp(phoneNumber.trim());
      setMockOtp(response.otp_code);
      setOtp(response.otp_code);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Unable to request OTP. Please try again."));
    } finally {
      setRequestingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!phoneNumber.trim() || phoneError || !otp.trim() || otpError) {
      setErrorMessage("Provide a valid phone number and 6-digit OTP.");
      return;
    }

    setVerifyingOtp(true);
    setErrorMessage("");
    try {
      const session = await verifyOtp(phoneNumber.trim(), otp.trim());
      await setSession(session);
    } catch (error) {
      setErrorMessage(getApiErrorMessage(error, "Invalid OTP. Please request a new OTP and try again."));
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <Screen>
      <View className="flex-1 justify-center">
        <View className="rounded-[32px] bg-slate-900 p-7">
          <Text className="text-sm font-semibold uppercase tracking-[3px] text-brand-200">Achaba</Text>
          <Text className="mt-3 text-3xl font-bold text-white">Move through the city faster.</Text>
          <Text className="mt-3 text-base leading-6 text-slate-300">
            Sign in with your phone number to request or manage motorcycle rides with fewer taps.
          </Text>
        </View>

        <View className="-mt-6 rounded-[32px] bg-white p-6 shadow-sm">
          <Text className="mb-2 text-2xl font-bold text-slate-900">Welcome back</Text>
          <Text className="mb-2 text-base text-slate-600">
            We will generate a mock OTP for local development and auto-fill it for you.
          </Text>
          <Text className="mb-6 text-sm text-slate-500">
            After `seed_demo`: customer +2348011111111, rider +2348022222222.
          </Text>

          {isLocalApiBaseUrl() ? (
            <Banner
              variant="warning"
              message={`API base URL is ${getApiBaseUrl()}. On a physical phone, set EXPO_PUBLIC_API_BASE_URL to your computer's LAN IP instead of localhost.`}
            />
          ) : null}

          <Banner message={errorMessage} variant="error" />

          <Input
            label="Phone number"
            value={phoneNumber}
            onChangeText={setPhoneNumber}
            placeholder="+2348012345678"
            keyboardType="phone-pad"
            error={phoneError}
            hint="Use the phone number tied to your customer or rider profile."
          />
          <Input
            label="OTP code"
            value={otp}
            onChangeText={setOtp}
            placeholder="Enter the 6-digit OTP"
            keyboardType="numeric"
            error={otpError}
            hint="Request a code first if you are signing in locally."
          />

          <Banner variant="info" message={mockOtp ? `Mock OTP ready: ${mockOtp}` : ""} />

          <View className="gap-3">
            <Button
              title="Request OTP"
              onPress={handleRequestOtp}
              loading={requestingOtp}
              disabled={Boolean(phoneError) || verifyingOtp}
              variant="ghost"
            />
            <Button
              title="Login"
              onPress={handleVerifyOtp}
              loading={verifyingOtp}
              disabled={Boolean(phoneError) || Boolean(otpError) || requestingOtp}
            />
            <Button
              title="Create account"
              onPress={() => navigation.navigate("Register")}
              variant="secondary"
              disabled={requestingOtp || verifyingOtp}
            />
          </View>
        </View>
      </View>
    </Screen>
  );
};
