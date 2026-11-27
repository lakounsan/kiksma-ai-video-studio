/** Root navigator: auth stack vs main stack + bottom tabs. */
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { colors } from '../config/theme';
import { useAuth } from '../context/AuthContext';
import { ProjectProvider } from '../context/ProjectContext';
import HomeScreen from '../screens/HomeScreen';
import StorySummarizerScreen from '../screens/StorySummarizerScreen';
import HistoryScreen from '../screens/HistoryScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SplashScreen from '../screens/SplashScreen';
import OnboardingScreen from '../screens/OnboardingScreen';
import LoginScreen from '../screens/LoginScreen';
import UploadVideoScreen from '../screens/UploadVideoScreen';
import VideoEditorScreen from '../screens/VideoEditorScreen';
import TranslationEditorScreen from '../screens/TranslationEditorScreen';
import VoiceSelectionScreen from '../screens/VoiceSelectionScreen';
import RenderingScreen from '../screens/RenderingScreen';
import ExportResultScreen from '../screens/ExportResultScreen';
import SettingsScreen from '../screens/SettingsScreen';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();

const TAB_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  Home: 'home',
  StorySummarizer: 'book-outline',
  History: 'time-outline',
  Profile: 'person-outline',
};

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: { backgroundColor: colors.bgSoft, borderTopColor: colors.border },
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name] ?? 'ellipse-outline'} size={size} color={color} />
        ),
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="StorySummarizer" component={StorySummarizerScreen} options={{ title: 'Story' }} />
      <Tab.Screen name="History" component={HistoryScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.text,
  headerTitleStyle: { fontWeight: '700' as const },
  headerShadowVisible: false,
  headerBackTitleVisible: false,
  contentStyle: { backgroundColor: colors.bg },
};

function BootingScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator color={colors.accent} />
    </View>
  );
}

export default function RootNavigator() {
  const { token, booting } = useAuth();

  return (
    <ProjectProvider>
      {booting ? (
        <BootingScreen />
      ) : (
        <Stack.Navigator screenOptions={stackScreenOptions}>
          {token ? (
            <>
              <Stack.Screen name="Tabs" component={MainTabs} options={{ headerShown: false }} />
              <Stack.Screen name="UploadVideo" component={UploadVideoScreen} options={{ title: 'New Project' }} />
              <Stack.Screen name="VideoEditor" component={VideoEditorScreen} options={{ title: 'Video Editor' }} />
              <Stack.Screen name="TranslationEditor" component={TranslationEditorScreen} options={{ title: 'Translation' }} />
              <Stack.Screen name="VoiceSelection" component={VoiceSelectionScreen} options={{ title: 'AI Voices' }} />
              <Stack.Screen name="Rendering" component={RenderingScreen} options={{ title: 'Render and Export' }} />
              <Stack.Screen
                name="ExportResult"
                component={ExportResultScreen}
                options={{ title: 'Export', headerLeft: () => null }}
              />
              <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'Settings' }} />
            </>
          ) : (
            <>
              <Stack.Screen name="Splash" component={SplashScreen} options={{ headerShown: false }} />
              <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ headerShown: false }} />
              <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            </>
          )}
        </Stack.Navigator>
      )}
    </ProjectProvider>
  );
}
