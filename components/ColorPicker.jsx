
import React, {
  useEffect,
  useState,
} from "react";

import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  useWindowDimensions,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "../contexts/ThemeContext";
import { normalizeAccent } from "../constants/colors";

// =============================================
// COLOR CONVERSION
// =============================================

const clamp = (value, min, max) =>
  Math.min(max, Math.max(min, value));

function hsvToHex(h, s, v) {
  s /= 100;
  v /= 100;

  const f = (n) => {
    const k = (n + h / 60) % 6;

    const color =
      v -
      v * s *
        Math.max(0, Math.min(k, 4 - k, 1));

    return Math.round(color * 255)
      .toString(16)
      .padStart(2, "0");
  };

  return `#${f(5)}${f(3)}${f(1)}`.toUpperCase();
}

function hexToHsv(hex) {
  const valid =
    normalizeAccent(hex) || "#4E6E4D";

  const r = parseInt(valid.slice(1, 3), 16) / 255;
  const g = parseInt(valid.slice(3, 5), 16) / 255;
  const b = parseInt(valid.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let h = 0;

  if (delta !== 0) {
    if (max === r) {
      h = ((g - b) / delta) % 6;
    } else if (max === g) {
      h = (b - r) / delta + 2;
    } else {
      h = (r - g) / delta + 4;
    }

    h *= 60;

    if (h < 0) h += 360;
  }

  return {
    h,
    s: max === 0 ? 0 : (delta / max) * 100,
    v: max * 100,
  };
}

function getTextColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  const brightness =
    (r * 299 + g * 587 + b * 114) / 1000;

  return brightness > 150
    ? "#000000"
    : "#FFFFFF";
}

// =============================================
// GRADIENT CONFIGURATION
// =============================================

const GRADIENT_STEPS = 60;
const PANEL_HEIGHT = 200;
const HUE_HEIGHT = 28;

const STEPS = Array.from(
  { length: GRADIENT_STEPS },
  (_, i) => i / (GRADIENT_STEPS - 1)
);

const HUE_COLORS = STEPS.map((step) =>
  hsvToHex(step * 360, 100, 100)
);

// =============================================
// COLOR PICKER COMPONENT
// =============================================

export default function ColorPicker({
  visible,
  initialColor = "#4E6E4D",
  onClose,
  onApply,
}) {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();

  const modalWidth = Math.min(width - 32, 420);
  const panelWidth = modalWidth - 40;

  const [hsv, setHsv] = useState(() =>
    hexToHsv(initialColor)
  );

  const [hexInput, setHexInput] =
    useState(initialColor);

  const [saving, setSaving] = useState(false);

  const selectedColor = hsvToHex(
    hsv.h,
    hsv.s,
    hsv.v
  );

  const hueColor = hsvToHex(hsv.h, 100, 100);

  useEffect(() => {
    if (visible) {
      const valid =
        normalizeAccent(initialColor) ||
        "#4E6E4D";

      setHsv(hexToHsv(valid));
      setHexInput(valid);
    }
  }, [visible, initialColor]);

  function updateColor(next) {
    setHsv(next);

    setHexInput(
      hsvToHex(next.h, next.s, next.v)
    );
  }

  function updateSaturation(event) {
    const { locationX, locationY } =
      event.nativeEvent;

    const s = clamp(
      (locationX / panelWidth) * 100,
      0,
      100
    );

    const v = clamp(
      100 - (locationY / PANEL_HEIGHT) * 100,
      0,
      100
    );

    updateColor({
      ...hsv,
      s,
      v,
    });
  }

  function updateHue(event) {
    const { locationX } = event.nativeEvent;

    const h = clamp(
      (locationX / panelWidth) * 360,
      0,
      360
    );

    updateColor({
      ...hsv,
      h,
    });
  }

  function handleHexChange(value) {
    setHexInput(value);

    const valid = normalizeAccent(value);

    if (valid) {
      setHsv(hexToHsv(valid));
    }
  }

  async function handleApply() {
    if (saving || !normalizeAccent(hexInput)) {
      return;
    }

    setSaving(true);

    try {
      await onApply(selectedColor);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!saving) onClose();
      }}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.modal,
            {
              width: modalWidth,
              backgroundColor: colors.surface,
            },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Header */}

            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text
                  style={[
                    styles.title,
                    { color: colors.text },
                  ]}
                >
                  Custom Color
                </Text>

                <Text
                  style={[
                    styles.subtitle,
                    {
                      color: colors.secondaryText,
                    },
                  ]}
                >
                  Choose your preferred accent color.
                </Text>
              </View>

              <TouchableOpacity
                onPress={onClose}
                disabled={saving}
                accessibilityLabel="Close color picker"
                style={[
                  styles.closeButton,
                  {
                    backgroundColor:
                      colors.background,
                  },
                ]}
              >
                <Ionicons
                  name="close"
                  size={23}
                  color={colors.text}
                />
              </TouchableOpacity>
            </View>

            {/* Saturation and Brightness */}

            <Text
              style={[
                styles.label,
                { color: colors.text },
              ]}
            >
              Saturation and Brightness
            </Text>

            <View
              style={[
                styles.colorPanel,
                {
                  width: panelWidth,
                  height: PANEL_HEIGHT,
                  backgroundColor: hueColor,
                },
              ]}
            >
              {/* White saturation gradient */}

              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFillObject,
                  { flexDirection: "row" },
                ]}
              >
                {STEPS.map((step, index) => (
                  <View
                    key={index}
                    style={{
                      flex: 1,
                      backgroundColor:
                        `rgba(255,255,255,${1 - step})`,
                    }}
                  />
                ))}
              </View>

              {/* Black brightness gradient */}

              <View
                pointerEvents="none"
                style={StyleSheet.absoluteFillObject}
              >
                {STEPS.map((step, index) => (
                  <View
                    key={index}
                    style={{
                      flex: 1,
                      backgroundColor:
                        `rgba(0,0,0,${step})`,
                    }}
                  />
                ))}
              </View>

              {/* Selection indicator */}

              <View
                pointerEvents="none"
                style={[
                  styles.panelIndicator,
                  {
                    left: clamp(
                      (hsv.s / 100) * panelWidth - 12,
                      0,
                      panelWidth - 24
                    ),
                    top: clamp(
                      (1 - hsv.v / 100) *
                        PANEL_HEIGHT - 12,
                      0,
                      PANEL_HEIGHT - 24
                    ),
                    backgroundColor: selectedColor,
                  },
                ]}
              />

              {/* Touch handling layer */}

              <View
                style={StyleSheet.absoluteFillObject}
                onStartShouldSetResponder={() => true}
                onMoveShouldSetResponder={() => true}
                onResponderGrant={updateSaturation}
                onResponderMove={updateSaturation}
                onResponderTerminationRequest={
                  () => false
                }
              />
            </View>

            {/* Hue Slider */}

            <Text
              style={[
                styles.label,
                { color: colors.text },
              ]}
            >
              Hue
            </Text>

            <View
              style={[
                styles.hueSlider,
                {
                  width: panelWidth,
                  height: HUE_HEIGHT,
                },
              ]}
            >
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFillObject,
                  { flexDirection: "row" },
                ]}
              >
                {HUE_COLORS.map((color, index) => (
                  <View
                    key={index}
                    style={{
                      flex: 1,
                      backgroundColor: color,
                    }}
                  />
                ))}
              </View>

              <View
                pointerEvents="none"
                style={[
                  styles.hueIndicator,
                  {
                    left: clamp(
                      (hsv.h / 360) *
                        panelWidth - 12,
                      0,
                      panelWidth - 24
                    ),
                    backgroundColor: hueColor,
                  },
                ]}
              />

              <View
                style={StyleSheet.absoluteFillObject}
                onStartShouldSetResponder={() => true}
                onMoveShouldSetResponder={() => true}
                onResponderGrant={updateHue}
                onResponderMove={updateHue}
                onResponderTerminationRequest={
                  () => false
                }
              />
            </View>

            {/* Selected Color */}

            <Text
              style={[
                styles.label,
                { color: colors.text },
              ]}
            >
              Selected Color
            </Text>

            <View style={styles.colorRow}>
              <View
                style={[
                  styles.swatch,
                  {
                    backgroundColor: selectedColor,
                    borderColor: colors.border,
                  },
                ]}
              />

              <TextInput
                value={hexInput}
                onChangeText={handleHexChange}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={7}
                editable={!saving}
                accessibilityLabel="HEX color value"
                placeholder="#4E6E4D"
                placeholderTextColor={
                  colors.secondaryText
                }
                style={[
                  styles.hexInput,
                  {
                    color: colors.text,
                    borderColor: colors.border,
                    backgroundColor:
                      colors.background,
                  },
                ]}
              />
            </View>

            {/* Live Preview */}

            <Text
              style={[
                styles.label,
                { color: colors.text },
              ]}
            >
              Color Preview
            </Text>

            <View
              style={[
                styles.preview,
                {
                  backgroundColor: selectedColor,
                },
              ]}
            >
              <Ionicons
                name="add-circle-outline"
                size={23}
                color={getTextColor(selectedColor)}
              />

              <Text
                style={[
                  styles.previewText,
                  {
                    color: getTextColor(
                      selectedColor
                    ),
                  },
                ]}
              >
                Create Task
              </Text>
            </View>

            {/* Action Buttons */}

            <View style={styles.actions}>
              <TouchableOpacity
                disabled={saving}
                onPress={onClose}
                style={[
                  styles.cancelButton,
                  {
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.actionText,
                    { color: colors.text },
                  ]}
                >
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                disabled={
                  saving ||
                  !normalizeAccent(hexInput)
                }
                onPress={handleApply}
                style={[
                  styles.applyButton,
                  {
                    backgroundColor: colors.primary,
                    opacity:
                      saving ||
                      !normalizeAccent(hexInput)
                        ? 0.5
                        : 1,
                  },
                ]}
              >
                <Ionicons
                  name="checkmark"
                  size={20}
                  color={colors.onPrimary}
                />

                <Text
                  style={[
                    styles.actionText,
                    { color: colors.onPrimary },
                  ]}
                >
                  {saving
                    ? "Applying..."
                    : "Apply Color"}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// =============================================
// STYLES
// =============================================

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.60)",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 30,
  },

  modal: {
    borderRadius: 24,
    padding: 20,
    maxHeight: "94%",
    elevation: 12,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
  },

  title: {
    fontSize: 22,
    fontWeight: "800",
  },

  subtitle: {
    fontSize: 12,
    marginTop: 5,
    lineHeight: 17,
  },

  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  label: {
    fontSize: 13,
    fontWeight: "700",
    marginTop: 18,
    marginBottom: 10,
  },

  colorPanel: {
    borderRadius: 12,
    overflow: "hidden",
    position: "relative",
  },

  panelIndicator: {
    position: "absolute",
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    elevation: 4,
  },

  hueSlider: {
    borderRadius: 14,
    overflow: "hidden",
    position: "relative",
  },

  hueIndicator: {
    position: "absolute",
    top: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    elevation: 4,
  },

  colorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  swatch: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
  },

  hexInput: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 16,
    fontWeight: "700",
  },

  preview: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: 12,
  },

  previewText: {
    fontSize: 14,
    fontWeight: "700",
  },

  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 24,
    marginBottom: 4,
  },

  cancelButton: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },

  applyButton: {
    flex: 1.5,
    height: 46,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },

  actionText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
