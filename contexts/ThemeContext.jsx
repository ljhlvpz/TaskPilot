
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useColorScheme,
  StatusBar,
  Platform,
  NativeModules,
} from "react-native";

import AsyncStorage from
  "@react-native-async-storage/async-storage";

import {
  DEFAULT_ACCENT,
  normalizeAccent,
  createThemeColors,
} from "../constants/colors";

const STORAGE_KEY =
  "@taskpilot/themePreference";

const ACCENT_STORAGE_KEY =
  "@taskpilot/accentColor";

const ThemeContext = createContext(null);

// =============================================
// WIDGET THEME SYNCHRONIZATION
// =============================================

async function syncWidgetTheme(colors) {
  if (Platform.OS !== "android") {
    return;
  }

  const widgetModule =
    NativeModules.TaskPilotWidget;

  // Prevent crashes when running an older
  // development build without the native module.

  if (
    !widgetModule ||
    typeof widgetModule.updateTheme !== "function"
  ) {
    return;
  }

  try {
    await widgetModule.updateTheme({
      background: colors.surface,
      title: colors.text,
      subtitle: colors.secondaryText,
      primary: colors.primary,
      onPrimary:
        colors.onPrimary || "#FFFFFF",
    });
  } catch (error) {
    console.warn(
      "Unable to synchronize widget theme:",
      error
    );
  }
}

// =============================================
// THEME PROVIDER
// =============================================

export function ThemeProvider({ children }) {
  const systemScheme = useColorScheme();

  const [
    themePreference,
    setThemePreference,
  ] = useState("system");

  const [
    accentColor,
    setAccentColor,
  ] = useState(DEFAULT_ACCENT);

  const [
    themeLoading,
    setThemeLoading,
  ] = useState(true);

  // ===========================================
  // LOAD SAVED PREFERENCES
  // ===========================================

  useEffect(() => {
    let mounted = true;

    async function loadPreferences() {
      try {
        const saved =
          await AsyncStorage.multiGet([
            STORAGE_KEY,
            ACCENT_STORAGE_KEY,
          ]);

        if (!mounted) return;

        const savedTheme = saved[0][1];

        const savedAccent =
          normalizeAccent(saved[1][1]);

        if (
          ["light", "dark", "system"]
            .includes(savedTheme)
        ) {
          setThemePreference(savedTheme);
        }

        if (savedAccent) {
          setAccentColor(savedAccent);
        }
      } catch (error) {
        console.warn(
          "Could not load theme preferences:",
          error
        );
      } finally {
        if (mounted) {
          setThemeLoading(false);
        }
      }
    }

    loadPreferences();

    return () => {
      mounted = false;
    };
  }, []);

  // ===========================================
  // GENERATE THEME COLORS
  // ===========================================

  const isDark =
    themePreference === "dark" ||
    (
      themePreference === "system" &&
      systemScheme === "dark"
    );

  const colors = useMemo(
    () =>
      createThemeColors(
        isDark,
        accentColor
      ),

    [isDark, accentColor]
  );

  // ===========================================
  // AUTOMATIC WIDGET COLOR UPDATE
  // ===========================================

  useEffect(() => {
    if (themeLoading) return;

    syncWidgetTheme(colors);
  }, [colors, themeLoading]);

  // ===========================================
  // CHANGE LIGHT / DARK MODE
  // ===========================================

  async function changeTheme(next) {
    if (
      !["light", "dark", "system"]
        .includes(next)
    ) {
      return;
    }

    const previous = themePreference;

    setThemePreference(next);

    try {
      await AsyncStorage.setItem(
        STORAGE_KEY,
        next
      );
    } catch (error) {
      setThemePreference(previous);
      throw error;
    }
  }

  // ===========================================
  // CHANGE CUSTOM ACCENT COLOR
  // ===========================================

  async function changeAccent(next) {
    const normalized = normalizeAccent(next);

    if (!normalized) {
      throw new Error("Invalid HEX color.");
    }

    const previous = accentColor;

    setAccentColor(normalized);

    try {
      await AsyncStorage.setItem(
        ACCENT_STORAGE_KEY,
        normalized
      );
    } catch (error) {
      setAccentColor(previous);
      throw error;
    }
  }

  // ===========================================
  // RESET DEFAULT ACCENT
  // ===========================================

  async function resetAccent() {
    await changeAccent(DEFAULT_ACCENT);
  }

  // ===========================================
  // CONTEXT VALUE
  // ===========================================

  const value = useMemo(
    () => ({
      themePreference,
      themeLoading,
      isDark,
      colors,
      accentColor,
      changeTheme,
      changeAccent,
      resetAccent,
    }),

    [
      themePreference,
      themeLoading,
      isDark,
      colors,
      accentColor,
    ]
  );

  return (
    <ThemeContext.Provider value={value}>
      <StatusBar
        barStyle={
          isDark
            ? "light-content"
            : "dark-content"
        }
      />

      {children}
    </ThemeContext.Provider>
  );
}

// =============================================
// THEME HOOK
// =============================================

export function useAppTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error(
      "useAppTheme must be used inside ThemeProvider"
    );
  }

  return context;
}
