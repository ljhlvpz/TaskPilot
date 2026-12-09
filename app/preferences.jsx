
import React, { useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useAppTheme } from "../contexts/ThemeContext";
import ColorPicker from "../components/ColorPicker";

import {
  ACCENT_PRESETS,
} from "../constants/colors";

const OPTIONS = [
  {
    value: "light",
    title: "Light Mode",
    detail: "Use TaskPilot's light appearance",
    icon: "sunny-outline",
  },
  {
    value: "dark",
    title: "Dark Mode",
    detail: "Use TaskPilot's dark appearance",
    icon: "moon-outline",
  },
  {
    value: "system",
    title: "System Default",
    detail: "Follow your device appearance",
    icon: "phone-portrait-outline",
  },
];

export default function Preferences() {
  const router = useRouter();

  const {
    colors,
    themePreference,
    themeLoading,
    changeTheme,
    accentColor,
    changeAccent,
    resetAccent,
  } = useAppTheme();

  const [colorPickerVisible, setColorPickerVisible] =
    useState(false);

  const [saving, setSaving] = useState(false);


  async function selectTheme(value) {
    if (saving) return;

    setSaving(true);

    try {
      await changeTheme(value);
    } catch {
      Alert.alert(
        "Unable to Save",
        "Could not save your theme preference."
      );
    } finally {
      setSaving(false);
    }
  }

  async function selectAccent(value) {
    if (saving) return;

    setSaving(true);

    try {
      await changeAccent(value);
    } catch {
      Alert.alert(
        "Unable to Save",
        "Could not save your accent color."
      );
    } finally {
      setSaving(false);
    }
  }

  async function applyCustomColor(value) {
    if (saving) return;

    setSaving(true);

    try {
      await changeAccent(value);
      setColorPickerVisible(false);
    } catch {
      Alert.alert(
        "Unable to Save",
        "Could not save your custom color."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleResetAccent() {
    if (saving) return;

    setSaving(true);

    try {
      await resetAccent();
    } catch {
      Alert.alert(
        "Unable to Reset",
        "Could not restore the default color."
      );
    } finally {
      setSaving(false);
    }
  }

  if (themeLoading) {
    return (
      <SafeAreaView
        style={[
          styles.safe,
          { backgroundColor: colors.background },
        ]}
      >
        <ActivityIndicator
          style={{ flex: 1 }}
          color={colors.primary}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[
        styles.safe,
        { backgroundColor: colors.background },
      ]}
      edges={["top"]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={[
              styles.back,
              { backgroundColor: colors.surface },
            ]}
          >
            <Ionicons
              name="arrow-back"
              size={22}
              color={colors.text}
            />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.title,
                { color: colors.text },
              ]}
            >
              Preferences
            </Text>

            <Text
              style={[
                styles.subtitle,
                { color: colors.secondaryText },
              ]}
            >
              Customize your TaskPilot experience.
            </Text>
          </View>
        </View>

        {/* Appearance */}
        <Text
          style={[
            styles.section,
            { color: colors.text },
          ]}
        >
          Appearance
        </Text>

        {OPTIONS.map((option) => {
          const selected =
            themePreference === option.value;

          return (
            <TouchableOpacity
              key={option.value}
              disabled={saving}
              onPress={() => selectTheme(option.value)}
              activeOpacity={0.75}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: selected
                    ? colors.primary
                    : colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.iconBox,
                  {
                    backgroundColor:
                      colors.primaryLight,
                  },
                ]}
              >
                <Ionicons
                  name={option.icon}
                  size={21}
                  color={colors.primary}
                />
              </View>

              <View style={styles.cardText}>
                <Text
                  style={[
                    styles.cardTitle,
                    { color: colors.text },
                  ]}
                >
                  {option.title}
                </Text>

                <Text
                  style={[
                    styles.cardSubtitle,
                    { color: colors.secondaryText },
                  ]}
                >
                  {option.detail}
                </Text>
              </View>

              <Ionicons
                name={
                  selected
                    ? "radio-button-on"
                    : "radio-button-off"
                }
                size={22}
                color={colors.primary}
              />
            </TouchableOpacity>
          );
        })}

        {/* Accent Color */}
        <Text
          style={[
            styles.section,
            { color: colors.text },
          ]}
        >
          Accent Color
        </Text>

        <View
          style={[
            styles.colorCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.cardTitle,
              { color: colors.text },
            ]}
          >
            Choose your color
          </Text>

          <Text
            style={[
              styles.cardSubtitle,
              { color: colors.secondaryText },
            ]}
          >
            Personalize TaskPilot with your favorite color.
          </Text>

          <View style={styles.colorGrid}>
            {ACCENT_PRESETS.map((preset) => {
              const selected =
                accentColor === preset.value;

              return (
                <TouchableOpacity
                  key={preset.value}
                  disabled={saving}
                  onPress={() =>
                    selectAccent(preset.value)
                  }
                  accessibilityRole="radio"
                  accessibilityLabel={preset.name}
                  accessibilityState={{ selected }}
                  activeOpacity={0.7}
                  style={styles.colorOption}
                >
                  <View
                    style={[
                      styles.colorRing,
                      {
                        borderColor: selected
                          ? colors.primary
                          : "transparent",
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.colorCircle,
                        {
                          backgroundColor:
                            preset.value,
                        },
                      ]}
                    >
                      {selected && (
                        <Ionicons
                          name="checkmark"
                          size={23}
                          color="#FFFFFF"
                        />
                      )}
                    </View>
                  </View>

                  <Text
                    style={[
                      styles.colorLabel,
                      { color: colors.text },
                    ]}
                  >
                    {preset.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View
            style={[
              styles.divider,
              { backgroundColor: colors.border },
            ]}
          />


          {/* Custom Color Picker */}

          <Text
            style={[
              styles.cardTitle,
              { color: colors.text },
            ]}
          >
            Custom Color
          </Text>

          <Text
            style={[
              styles.cardSubtitle,
              { color: colors.secondaryText },
            ]}
          >
            Create your own personalized accent color.
          </Text>

          <TouchableOpacity
            disabled={saving}
            onPress={() => setColorPickerVisible(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel="Open custom color picker"
            style={[
              styles.colorPickerButton,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.customSwatch,
                {
                  backgroundColor: accentColor,
                  borderColor: colors.border,
                },
              ]}
            />

            <View style={{ flex: 1 }}>
              <Text
                style={[
                  styles.cardTitle,
                  { color: colors.text },
                ]}
              >
                Choose Custom Color
              </Text>

              <Text
                style={[
                  styles.cardSubtitle,
                  { color: colors.secondaryText },
                ]}
              >
                {accentColor}
              </Text>
            </View>

            <Ionicons
              name="color-palette-outline"
              size={23}
              color={colors.primary}
            />

            <Ionicons
              name="chevron-forward"
              size={17}
              color={colors.secondaryText}
            />
          </TouchableOpacity>


          {/* Live Preview */}
          <Text
            style={[
              styles.previewTitle,
              { color: colors.text },
            ]}
          >
            Live Preview
          </Text>

          <View
            style={[
              styles.preview,
              {
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.previewHeader}>
              <Ionicons
                name="checkmark-circle"
                size={25}
                color={colors.primary}
              />

              <Text
                style={[
                  styles.cardTitle,
                  { color: colors.text },
                ]}
              >
                Today's Progress
              </Text>

              <Text
                style={[
                  styles.previewPercentage,
                  { color: colors.primary },
                ]}
              >
                75%
              </Text>
            </View>

            <View
              style={[
                styles.progressTrack,
                {
                  backgroundColor:
                    colors.primaryLight,
                },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: colors.primary },
                ]}
              />
            </View>

            <View
              style={[
                styles.previewButton,
                { backgroundColor: colors.primary },
              ]}
            >
              <Ionicons
                name="add"
                size={20}
                color={colors.onPrimary}
              />

              <Text
                style={[
                  styles.applyText,
                  { color: colors.onPrimary },
                ]}
              >
                Create Task
              </Text>
            </View>
          </View>

          {/* Reset Color */}
          <TouchableOpacity
            disabled={saving}
            onPress={handleResetAccent}
            style={[
              styles.resetButton,
              { borderColor: colors.primary },
            ]}
          >
            <Ionicons
              name="refresh-outline"
              size={19}
              color={colors.primary}
            />

            <Text
              style={[
                styles.resetText,
                { color: colors.primary },
              ]}
            >
              Reset to Default Color
            </Text>
          </TouchableOpacity>
        </View>

        <Text
          style={[
            styles.note,
            { color: colors.secondaryText },
          ]}
        >
          Your appearance and accent color preferences
          are saved automatically on this device.
        </Text>

        {/* Existing Notification Settings */}
        <Text
          style={[
            styles.section,
            { color: colors.text },
          ]}
        >
          Notifications
        </Text>

        <TouchableOpacity
          onPress={() =>
            Linking.openSettings().catch(() =>
              Alert.alert(
                "Unavailable",
                "Open your device settings manually."
              )
            )
          }
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.iconBox,
              {
                backgroundColor: colors.primaryLight,
              },
            ]}
          >
            <Ionicons
              name="notifications-outline"
              size={21}
              color={colors.primary}
            />
          </View>

          <View style={styles.cardText}>
            <Text
              style={[
                styles.cardTitle,
                { color: colors.text },
              ]}
            >
              Device Notification Settings
            </Text>

            <Text
              style={[
                styles.cardSubtitle,
                { color: colors.secondaryText },
              ]}
            >
              Manage TaskPilot notification permissions
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={20}
            color={colors.secondaryText}
          />
        </TouchableOpacity>

        <Text
          style={[
            styles.note,
            { color: colors.secondaryText },
          ]}
        >
          Task reminder schedules are managed
          separately by TaskPilot.
        </Text>

        <Text
          style={[
            styles.version,
            { color: colors.secondaryText },
          ]}
        >
          TaskPilot v1.0.0
        </Text>
            </ScrollView>

      <ColorPicker
        visible={colorPickerVisible}
        initialColor={accentColor}
        onClose={() =>
          setColorPickerVisible(false)
        }
        onApply={applyCustomColor}
      />

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  colorPickerButton: {
  flexDirection: "row",
  alignItems: "center",
  gap: 10,
  borderWidth: 1,
  borderRadius: 14,
  padding: 12,
  marginTop: 12,
},
  safe: {
    flex: 1,
  },

  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginBottom: 28,
  },

  back: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    fontSize: 26,
    fontWeight: "800",
  },

  subtitle: {
    marginTop: 4,
    fontSize: 12,
  },

  section: {
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 12,
    marginTop: 10,
  },

  card: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 17,
    padding: 15,
    marginBottom: 10,
  },

  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  cardText: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },

  cardTitle: {
    fontSize: 14,
    fontWeight: "700",
  },

  cardSubtitle: {
    fontSize: 11,
    marginTop: 4,
    lineHeight: 16,
  },

  colorCard: {
    borderWidth: 1,
    borderRadius: 17,
    padding: 16,
    marginBottom: 10,
  },

  colorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 18,
    rowGap: 18,
  },

  colorOption: {
    width: "25%",
    alignItems: "center",
    paddingHorizontal: 3,
  },

  colorRing: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },

  colorCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },

  colorLabel: {
    fontSize: 10,
    fontWeight: "600",
    textAlign: "center",
    marginTop: 6,
  },

  divider: {
    height: 1,
    marginVertical: 20,
  },

  customRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },

  customSwatch: {
    width: 42,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
  },

  colorInput: {
    flex: 1,
    minWidth: 0,
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    fontSize: 14,
    fontWeight: "600",
  },

  applyButton: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  applyText: {
    fontSize: 13,
    fontWeight: "700",
  },

  previewTitle: {
    fontSize: 14,
    fontWeight: "700",
    marginTop: 24,
    marginBottom: 10,
  },

  preview: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 14,
  },

  previewHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },

  previewPercentage: {
    marginLeft: "auto",
    fontSize: 17,
    fontWeight: "800",
  },

  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: "hidden",
  },

  progressFill: {
    height: "100%",
    width: "75%",
    borderRadius: 4,
  },

  previewButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 12,
    paddingVertical: 12,
  },

  resetButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 18,
  },

  resetText: {
    fontSize: 13,
    fontWeight: "700",
  },

  note: {
    fontSize: 12,
    lineHeight: 18,
    marginTop: 8,
    marginBottom: 22,
  },

  version: {
    marginTop: 24,
    textAlign: "center",
    fontSize: 11,
  },
});
