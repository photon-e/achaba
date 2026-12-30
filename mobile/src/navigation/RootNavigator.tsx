import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { ActivityIndicator, View } from "react-native";

import { useApp } from "@/context/AppContext";
import { LoginScreen } from "@/screens/auth/LoginScreen";
import { RegisterScreen } from "@/screens/auth/RegisterScreen";
import { CustomerHomeScreen } from "@/screens/customer/CustomerHomeScreen";
import { RiderHomeScreen } from "@/screens/rider/RiderHomeScreen";
import { RideTrackingScreen } from "@/screens/customer/RideTrackingScreen";
import { RideChatScreen } from "@/screens/customer/RideChatScreen";
import { RideHistoryScreen } from "@/screens/customer/RideHistoryScreen";
import { AuthStackParamList, CustomerStackParamList, RiderStackParamList } from "@/navigation/types";

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const CustomerStack = createNativeStackNavigator<CustomerStackParamList>();
const RiderStack = createNativeStackNavigator<RiderStackParamList>();

export const RootNavigator = () => {
  const { loading, session } = useApp();

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-slate-50 px-6">
        <ActivityIndicator size="large" color="#15803d" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {session ? session.user.role === "rider" ? (
        <RiderStack.Navigator screenOptions={{ headerShown: false }}>
          <RiderStack.Screen name="RiderHome" component={RiderHomeScreen} />
        </RiderStack.Navigator>
      ) : (
        <CustomerStack.Navigator screenOptions={{ headerShown: false }}>
          <CustomerStack.Screen name="CustomerHome" component={CustomerHomeScreen} />
          <CustomerStack.Screen name="RideTracking" component={RideTrackingScreen} options={{ title: "Your ride" }} />
          <CustomerStack.Screen name="RideChat" component={RideChatScreen} options={{ title: "Ride chat" }} />
          <CustomerStack.Screen name="RideHistory" component={RideHistoryScreen} options={{ title: "Ride history" }} />
        </CustomerStack.Navigator>
      ) : (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
};
