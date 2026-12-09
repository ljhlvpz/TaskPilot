
import React, { useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  Keyboard,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAppTheme } from "../contexts/ThemeContext";
import {
  pickPhotoAttachment,
  isValidPhotoAttachment,
} from "../services/photoAttachmentService";

export default function TaskPhotoAttachment({
  image = null,
  onChange,
  onBusyChange,
  disabled = false,
  readOnly = false,
}) {
  const { colors } = useAppTheme();

  const styles = React.useMemo(
    () => makeStyles(colors),
    [colors]
  );

  const [busy, setBusy] = useState(false);
  const [previewVisible, setPreviewVisible] =
    useState(false);

  const busyRef = useRef(false);

  const hasImage = isValidPhotoAttachment(image);

  const handlePickPhoto = async (source) => {
    if (disabled || readOnly || busyRef.current) {
      return;
    }

    busyRef.current = true;

    try {
      Keyboard.dismiss();
      setBusy(true);
      onBusyChange?.(true);

      const selectedPhoto =
        await pickPhotoAttachment(source);

      if (selectedPhoto) {
        onChange?.(selectedPhoto);
      }
    } catch (error) {
      console.error("Task photo error:", error);

      Alert.alert(
        "Unable to attach photo",
        error?.message ||
          "Please try selecting another photo."
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
      onBusyChange?.(false);
    }
  };

  const handleRemovePhoto = () => {
    if (disabled || busyRef.current || readOnly) {
      return;
    }

    Alert.alert(
      "Remove photo?",
      "The photo will be removed when you save the task.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => onChange?.(null),
        },
      ]
    );
  };

  if (readOnly && !hasImage) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <Text style={styles.label}>
          Photo attachment
        </Text>

        {!readOnly && (
          <Text style={styles.optional}>
            Optional
          </Text>
        )}
      </View>

      <View style={styles.card}>
        {hasImage ? (
          <TouchableOpacity
            style={styles.imageContainer}
            activeOpacity={0.85}
            disabled={busy || disabled}
            onPress={() => setPreviewVisible(true)}
            accessibilityLabel="Enlarge attached photo"
          >
            <Image
              source={{ uri: image }}
              style={styles.image}
              contentFit="contain"
              cachePolicy="none"
            />

            <View style={styles.expandButton}>
              <Ionicons
                name="expand-outline"
                size={20}
                color="#FFFFFF"
              />
            </View>
          </TouchableOpacity>
        ) : (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Ionicons
                name="image-outline"
                size={30}
                color={colors.primary}
              />
            </View>

            <Text style={styles.emptyTitle}>
              Add a photo to your task
            </Text>

            <Text style={styles.helperText}>
              Attach a picture of a place, item,
              or anything you want to remember.
            </Text>
          </View>
        )}

        {busy && (
          <View style={styles.loadingRow}>
            <ActivityIndicator
              size="small"
              color={colors.primary}
            />

            <Text style={styles.helperText}>
              Preparing photo...
            </Text>
          </View>
        )}

        {!readOnly && (
          <>
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[
                  styles.photoButton,
                  (disabled || busy) &&
                    styles.disabledButton,
                ]}
                activeOpacity={0.75}
                disabled={disabled || busy}
                onPress={() =>
                  handlePickPhoto("camera")
                }
              >
                <Ionicons
                  name="camera-outline"
                  size={21}
                  color={colors.primary}
                />

                <Text style={styles.buttonText}>
                  Take Photo
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.photoButton,
                  (disabled || busy) &&
                    styles.disabledButton,
                ]}
                activeOpacity={0.75}
                disabled={disabled || busy}
                onPress={() =>
                  handlePickPhoto("gallery")
                }
              >
                <Ionicons
                  name="images-outline"
                  size={21}
                  color={colors.primary}
                />

                <Text style={styles.buttonText}>
                  Gallery
                </Text>
              </TouchableOpacity>
            </View>

            {hasImage && (
              <TouchableOpacity
                style={styles.removeButton}
                disabled={disabled || busy}
                onPress={handleRemovePhoto}
              >
                <Ionicons
                  name="trash-outline"
                  size={17}
                  color={colors.error}
                />

                <Text style={styles.removeText}>
                  Remove photo
                </Text>
              </TouchableOpacity>
            )}

            <Text style={styles.footerText}>
              Photos are automatically compressed
              to save storage space.
            </Text>
          </>
        )}

        {readOnly && (
          <Text style={styles.footerText}>
            Tap the photo to enlarge it.
          </Text>
        )}
      </View>

      <Modal
        visible={previewVisible && hasImage}
        animationType="fade"
        presentationStyle="fullScreen"
        onRequestClose={() =>
          setPreviewVisible(false)
        }
      >
        <SafeAreaView style={styles.previewScreen}>
          <View style={styles.previewHeader}>
            <Text style={styles.previewTitle}>
              Attached photo
            </Text>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() =>
                setPreviewVisible(false)
              }
              accessibilityLabel="Close photo preview"
            >
              <Ionicons
                name="close"
                size={28}
                color="#FFFFFF"
              />
            </TouchableOpacity>
          </View>

          {hasImage && (
            <Image
              source={{ uri: image }}
              style={styles.fullImage}
              contentFit="contain"
              cachePolicy="none"
            />
          )}

          <Text style={styles.previewFooter}>
            TaskPilot photo attachment
          </Text>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: {
      marginTop: 18,
      marginBottom: 18,
    },

    headingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
    },

    label: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },

    optional: {
      fontSize: 12,
      color: colors.secondaryText,
    },

    card: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      padding: 12,
    },

    emptyContainer: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 22,
      paddingHorizontal: 12,
    },

    emptyIcon: {
      width: 60,
      height: 60,
      borderRadius: 20,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 12,
    },

    emptyTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 6,
      textAlign: "center",
    },

    helperText: {
      fontSize: 12,
      color: colors.secondaryText,
      textAlign: "center",
      lineHeight: 18,
    },

    imageContainer: {
      height: 210,
      borderRadius: 12,
      overflow: "hidden",
      backgroundColor: colors.background,
    },

    image: {
      width: "100%",
      height: "100%",
    },

    expandButton: {
      position: "absolute",
      right: 10,
      bottom: 10,
      width: 36,
      height: 36,
      borderRadius: 12,
      backgroundColor: "rgba(0,0,0,0.65)",
      alignItems: "center",
      justifyContent: "center",
    },

    buttonRow: {
      flexDirection: "row",
      gap: 10,
      marginTop: 12,
    },

    photoButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
      minHeight: 46,
      paddingHorizontal: 6,
      borderRadius: 12,
      backgroundColor: colors.primaryLight,
      borderWidth: 1,
      borderColor: colors.border,
    },

    buttonText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primary,
    },

    disabledButton: {
      opacity: 0.5,
    },

    removeButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      paddingVertical: 13,
    },

    removeText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.error,
    },

    footerText: {
      fontSize: 11,
      color: colors.secondaryText,
      textAlign: "center",
      lineHeight: 16,
      marginTop: 10,
    },

    loadingRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      marginTop: 12,
    },

    previewScreen: {
      flex: 1,
      backgroundColor: "#101010",
    },

    previewHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 12,
    },

    previewTitle: {
      color: "#FFFFFF",
      fontSize: 18,
      fontWeight: "700",
    },

    closeButton: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: "#303030",
      alignItems: "center",
      justifyContent: "center",
    },

    fullImage: {
      flex: 1,
      width: "100%",
    },

    previewFooter: {
      color: "#AAAAAA",
      textAlign: "center",
      fontSize: 12,
      padding: 20,
    },
  });
