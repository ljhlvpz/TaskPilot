
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { useAppTheme } from "../contexts/ThemeContext";

export default function PinKeypad({
  title = "Enter your PIN",
  subtitle = "",
  pinLength = 4,
  onComplete,
  disabled = false,
}) {
  const { colors, isDark } = useAppTheme();
  const [pin, setPin] = useState("");

  // =============================================
  // DYNAMIC THEME COLORS
  // =============================================

  const palette = {
    title: colors.text,
    subtitle: colors.secondaryText,

    lockBackground: colors.primaryLight,
    lockIcon: colors.primary,

    keyBackground: isDark
      ? colors.primaryLight
      : colors.surface,

    keyBorder: colors.border,
    keyText: colors.primary,

    pressedBackground: colors.primary,
    pressedText: colors.onPrimary || "#FFFFFF",

    emptyDot: colors.primary,
    filledDot: colors.primary,
  };

  // =============================================
  // PIN INPUT
  // =============================================

  const handleNumber = (number) => {
    if (disabled || pin.length >= pinLength) return;

    const nextPin = pin + number;
    setPin(nextPin);

    if (nextPin.length === pinLength) {
      setPin("");
      onComplete?.(nextPin);
    }
  };

  const handleDelete = () => {
    if (disabled) return;

    setPin((current) => current.slice(0, -1));
  };

  const keys = [
    "1", "2", "3",
    "4", "5", "6",
    "7", "8", "9",
    "", "0", "delete",
  ];

  return (
    <View style={styles.container}>

      {/* LOCK ICON */}
      <View
        style={[
          styles.lockCircle,
          {
            backgroundColor: palette.lockBackground,
          },
        ]}
      >
        <Ionicons
          name="lock-closed-outline"
          size={32}
          color={palette.lockIcon}
        />
      </View>

      {/* TITLE */}
      <Text
        style={[
          styles.title,
          { color: palette.title },
        ]}
      >
        {title}
      </Text>

      {/* SUBTITLE */}
      {!!subtitle && (
        <Text
          style={[
            styles.subtitle,
            { color: palette.subtitle },
          ]}
        >
          {subtitle}
        </Text>
      )}

      {/* PIN INDICATORS */}
      <View style={styles.dots}>
        {Array.from({ length: pinLength }).map(
          (_, index) => {
            const filled = index < pin.length;

            return (
              <View
                key={index}
                style={[
                  styles.dot,
                  {
                    borderColor: palette.emptyDot,
                    backgroundColor: filled
                      ? palette.filledDot
                      : "transparent",
                  },
                ]}
              />
            );
          }
        )}
      </View>

      {/* NUMERIC KEYPAD */}
      <View style={styles.keypad}>
        {keys.map((key, index) => (
          <View
            key={index}
            style={styles.keySlot}
          >
            {key !== "" && (
              <Pressable
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={
                  key === "delete"
                    ? "Delete last PIN digit"
                    : `Digit ${key}`
                }
                onPress={() =>
                  key === "delete"
                    ? handleDelete()
                    : handleNumber(key)
                }
                style={({ pressed }) => [
                  styles.key,
                  {
                    backgroundColor: pressed
                      ? palette.pressedBackground
                      : palette.keyBackground,

                    borderColor: pressed
                      ? colors.primary
                      : palette.keyBorder,

                    opacity: disabled ? 0.55 : 1,
                  },
                ]}
              >
                {({ pressed }) => {
                  const foregroundColor = pressed
                    ? palette.pressedText
                    : palette.keyText;

                  return key === "delete" ? (
                    <Ionicons
                      name="backspace-outline"
                      size={25}
                      color={foregroundColor}
                    />
                  ) : (
                    <Text
                      style={[
                        styles.keyText,
                        { color: foregroundColor },
                      ]}
                    >
                      {key}
                    </Text>
                  );
                }}
              </Pressable>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },

  lockCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  title: {
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },

  subtitle: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 8,
    lineHeight: 19,
  },

  dots: {
    flexDirection: "row",
    gap: 15,
    marginTop: 28,
    marginBottom: 32,
  },

  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
  },

  keypad: {
    width: 264,
    flexDirection: "row",
    flexWrap: "wrap",
  },

  keySlot: {
    width: "33.333%",
    height: 78,
    alignItems: "center",
    justifyContent: "center",
  },

  key: {
    width: 66,
    height: 66,
    borderRadius: 33,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  keyText: {
    fontSize: 25,
    fontWeight: "600",
  },
});
