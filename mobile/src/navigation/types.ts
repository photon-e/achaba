import { NativeStackScreenProps } from "@react-navigation/native-stack";

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
};

export type CustomerStackParamList = {
  CustomerHome: undefined;
  RideTracking: undefined;
  RideChat: { rideId: number };
  RideHistory: undefined;
};

export type RiderStackParamList = {
  RiderHome: undefined;
};

export type LoginScreenProps = NativeStackScreenProps<AuthStackParamList, "Login">;
export type RegisterScreenProps = NativeStackScreenProps<AuthStackParamList, "Register">;
