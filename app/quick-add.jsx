
import React, { useEffect, useRef, useState } from "react";

import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  DeviceEventEmitter,
  Modal,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Image } from "expo-image";

import DateTimePicker from "@react-native-community/datetimepicker";

import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from "expo-speech-recognition";

import { useAppTheme } from "../contexts/ThemeContext";
import { auth } from "../firebase/firebaseConfig";
import { addUserTask } from "../services/taskService";

import {
  scheduleTaskReminder,
} from "../services/notificationService";

import {
  pickPhotoAttachment,
  isValidPhotoAttachment,
} from "../services/photoAttachmentService";

// =============================================
// DATE AND TIME HELPERS
// =============================================

const dateKey = (date) =>
  `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;

const timeLabel = (date) =>
  date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

// =============================================
// QUICK ADD SCREEN
// =============================================

export default function QuickAdd() {
  const router = useRouter();
  const { colors } = useAppTheme();

  const primary = colors.primary;
  const onPrimary = colors.onPrimary || "#FFFFFF";

  const styles = makeStyles(colors);

  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState(null);
  const [dueTime, setDueTime] = useState(null);

  const [datePicker, setDatePicker] = useState(false);
  const [timePicker, setTimePicker] = useState(false);

  const [listening, setListening] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceLanguage, setVoiceLanguage] =
    useState("en-US");

  const [saving, setSaving] = useState(false);

  // PHOTO ATTACHMENT STATES

  const [photo, setPhoto] = useState(null);
  const [photoLoading, setPhotoLoading] =
    useState(false);

  const [previewVisible, setPreviewVisible] =
    useState(false);

  const active = useRef(false);
  const starting = useRef(false);
  const leaving = useRef(false);
  const savingRef = useRef(false);
  const photoBusyRef = useRef(false);
  const mountedRef = useRef(true);
  const ownerUidRef = useRef(auth.currentUser?.uid);

  const controlsBusy =
    saving ||
    photoLoading ||
    voiceBusy ||
    listening;

  // =============================================
  // ACCOUNT AND SCREEN LIFECYCLE
  // =============================================

  useEffect(() => {
    mountedRef.current = true;
    leaving.current = false;

    const unsubscribe = auth.onAuthStateChanged(
      (currentUser) => {
        const nextUid = currentUser?.uid;

        if (ownerUidRef.current !== nextUid) {
          ownerUidRef.current = nextUid;

          setTitle("");
          setPhoto(null);
          setDueDate(null);
          setDueTime(null);
          setPreviewVisible(false);
          setDatePicker(false);
          setTimePicker(false);

          if (active.current || starting.current) {
            try {
              ExpoSpeechRecognitionModule.abort();
            } catch (_) {}
          }
        }
      }
    );

    return () => {
      mountedRef.current = false;
      leaving.current = true;

      unsubscribe();

      if (active.current || starting.current) {
        try {
          ExpoSpeechRecognitionModule.abort();
        } catch (_) {}
      }
    };
  }, []);

  // =============================================
  // VOICE RECOGNITION EVENTS
  // =============================================

  useSpeechRecognitionEvent("start", () => {
    if (leaving.current) return;

    active.current = true;
    starting.current = false;

    setVoiceBusy(false);
    setListening(true);
  });

  useSpeechRecognitionEvent("result", (event) => {
    if (
      leaving.current ||
      savingRef.current ||
      !active.current ||
      auth.currentUser?.uid !== ownerUidRef.current
    ) {
      return;
    }

    const transcript =
      event.results?.[0]?.transcript?.trim();

    if (transcript) {
      setTitle(transcript.slice(0, 100));
    }
  });

  useSpeechRecognitionEvent("end", () => {
    active.current = false;
    starting.current = false;

    if (!mountedRef.current) return;

    setVoiceBusy(false);
    setListening(false);
  });

  useSpeechRecognitionEvent("error", (event) => {
    active.current = false;
    starting.current = false;

    if (!mountedRef.current) return;

    setVoiceBusy(false);
    setListening(false);

    if (
      !leaving.current &&
      !["no-speech", "aborted"].includes(event.error)
    ) {
      Alert.alert(
        "Voice input",
        "Speech recognition failed. You can type instead."
      );
    }
  });

  // =============================================
  // VOICE LANGUAGE
  // =============================================

  const selectLanguage = () => {
    if (
      controlsBusy ||
      starting.current ||
      active.current
    ) {
      return;
    }

    Keyboard.dismiss();

    Alert.alert(
      "Voice language",
      "Choose your preferred language.",
      [
        {
          text:
            voiceLanguage === "en-US"
              ? "✓ English"
              : "English",
          onPress: () => setVoiceLanguage("en-US"),
        },
        {
          text:
            voiceLanguage === "fil-PH"
              ? "✓ Tagalog / Taglish"
              : "Tagalog / Taglish",
          onPress: () => setVoiceLanguage("fil-PH"),
        },
        {
          text: "Cancel",
          style: "cancel",
        },
      ]
    );
  };

  // =============================================
  // START OR STOP VOICE INPUT
  // =============================================

  const toggleVoice = async () => {
    if (
      voiceBusy ||
      savingRef.current ||
      photoBusyRef.current ||
      starting.current ||
      leaving.current
    ) {
      return;
    }

    if (active.current || listening) {
      setVoiceBusy(true);

      try {
        await ExpoSpeechRecognitionModule.stop();
      } catch (_) {
        active.current = false;

        setListening(false);
        setVoiceBusy(false);
      }

      return;
    }

    const uid = auth.currentUser?.uid;

    if (!uid) {
      Alert.alert(
        "Session expired",
        "Please sign in again."
      );
      return;
    }

    Keyboard.dismiss();

    setVoiceBusy(true);
    starting.current = true;

    DeviceEventEmitter.emit(
      "taskpilot-voice-transition",
      "begin"
    );

    try {
      const permission =
        await ExpoSpeechRecognitionModule
          .requestPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Microphone permission",
          "Allow microphone access to dictate a task."
        );

        return;
      }

      if (
        leaving.current ||
        auth.currentUser?.uid !== uid
      ) {
        return;
      }

      await ExpoSpeechRecognitionModule.start({
        lang: voiceLanguage,
        interimResults: true,
        continuous: false,
      });
    } catch (_) {
      if (mountedRef.current) {
        Alert.alert(
          "Voice unavailable",
          "You can still type your task."
        );
      }
    } finally {
      DeviceEventEmitter.emit(
        "taskpilot-voice-transition",
        "end"
      );

      if (!active.current) {
        starting.current = false;

        if (mountedRef.current) {
          setVoiceBusy(false);
        }
      }
    }
  };

  // =============================================
  // CAMERA AND GALLERY
  // =============================================

  const handlePickPhoto = async (source) => {
    if (
      photoBusyRef.current ||
      savingRef.current ||
      active.current ||
      starting.current ||
      leaving.current
    ) {
      return;
    }

    const uid = auth.currentUser?.uid;

    if (!uid) {
      Alert.alert(
        "Session expired",
        "Please sign in again."
      );

      return;
    }

    photoBusyRef.current = true;
    setPhotoLoading(true);

    Keyboard.dismiss();

    setDatePicker(false);
    setTimePicker(false);

    try {
      const selectedPhoto =
        await pickPhotoAttachment(source);

      if (
        !mountedRef.current ||
        leaving.current ||
        auth.currentUser?.uid !== uid
      ) {
        return;
      }

      if (
        selectedPhoto &&
        isValidPhotoAttachment(selectedPhoto)
      ) {
        setPhoto(selectedPhoto);
      }
    } catch (error) {
      if (
        mountedRef.current &&
        !leaving.current
      ) {
        Alert.alert(
          "Unable to attach photo",
          error.message || "Please try again."
        );
      }
    } finally {
      photoBusyRef.current = false;

      if (mountedRef.current) {
        setPhotoLoading(false);
      }
    }
  };

  // =============================================
  // REMOVE PHOTO
  // =============================================

  const handleRemovePhoto = () => {
    if (controlsBusy) return;

    Alert.alert(
      "Remove photo?",
      "Remove the attached photo from this task?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            setPhoto(null);
            setPreviewVisible(false);
          },
        },
      ]
    );
  };

  // =============================================
  // SAVE TASK
  // =============================================

  const saveTask = async () => {
    if (
      savingRef.current ||
      photoBusyRef.current ||
      starting.current ||
      active.current ||
      leaving.current
    ) {
      return;
    }

    const cleanTitle = title.trim();

    if (!cleanTitle) {
      Alert.alert(
        "Task title needed",
        "Type or speak a task title first."
      );

      return;
    }

    if (photo && !isValidPhotoAttachment(photo)) {
      Alert.alert(
        "Invalid photo",
        "Please remove the photo and attach it again."
      );

      return;
    }

    if (dueTime && !dueDate) {
      Alert.alert(
        "Due date needed",
        "Please choose a due date for your selected time."
      );

      return;
    }

    const uid = auth.currentUser?.uid;

    if (!uid) {
      Alert.alert(
        "Session expired",
        "Please sign in to save your task."
      );

      return;
    }

    savingRef.current = true;
    setSaving(true);

    Keyboard.dismiss();

    try {
      const taskData = {
        title: cleanTitle,
        description: "",
        category: "Personal",
        priority: "medium",
        importance: 5,
        estimatedMinutes: 60,

        dueDate: dueDate
          ? dateKey(dueDate)
          : null,

        dueTime: dueTime
          ? timeLabel(dueTime)
          : null,

        image: photo || null,
      };

      if (auth.currentUser?.uid !== uid) {
        throw new Error("Account changed");
      }

      const taskId = await addUserTask(
        uid,
        taskData
      );

      let reminderError = false;

      // Do not pass image data to notification service.

      const {
        image: ignoredImage,
        ...reminderTaskData
      } = taskData;

      if (
        taskData.dueDate &&
        taskData.dueTime &&
        auth.currentUser?.uid === uid
      ) {
        try {
          await scheduleTaskReminder(
            uid,
            taskId,
            reminderTaskData
          );
        } catch (error) {
          console.warn(
            "Quick Add reminder scheduling failed:",
            error
          );

          reminderError = true;
        }
      }

      if (
        !mountedRef.current ||
        auth.currentUser?.uid !== uid
      ) {
        return;
      }

      leaving.current = true;

      Alert.alert(
        "Task saved!",
        reminderError
          ? "Your task was saved, but its reminder could not be scheduled."
          : photo
            ? "Your task and photo have been saved."
            : "Your task is ready in My Tasks.",
        [
          {
            text: "View Tasks",
            onPress: () =>
              router.replace({
                pathname: "/(tabs)/tasks",
                params: {
                  filter: "All",
                  requestId: String(Date.now()),
                },
              }),
          },
        ],
        {
          cancelable: false,
        }
      );
    } catch (error) {
      console.error("Quick Add failed:", error);

      if (mountedRef.current) {
        Alert.alert(
          "Unable to save task",
          "Please check your connection and try again."
        );
      }
    } finally {
      savingRef.current = false;

      if (mountedRef.current) {
        setSaving(false);
      }
    }
  };

  // =============================================
  // SCREEN
  // =============================================

  return (
    <SafeAreaView
      style={styles.safe}
      edges={["top", "bottom"]}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
      >

        {/* BACK BUTTON */}

        <TouchableOpacity
          onPress={() =>
            router.replace("/(tabs)/tasks")
          }
          disabled={controlsBusy}
          accessibilityLabel="Back"
          accessibilityRole="button"
          style={styles.back}
        >
          <Ionicons
            name="arrow-back"
            size={24}
            color={primary}
          />
        </TouchableOpacity>

        {/* HEADER */}

        <Text style={styles.heading}>
          Quick Add Task
        </Text>

        <Text style={styles.subheading}>
          Save a task in seconds. Add a photo or
          dictate a title using your voice.
        </Text>

        <View style={styles.card}>

          {/* TASK TITLE */}

          <Text style={styles.label}>
            Task title *
          </Text>

          <View style={styles.titleRow}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Review my notes"
              maxLength={100}
              style={styles.input}
              placeholderTextColor={
                colors.secondaryText
              }
              returnKeyType="done"
              editable={!saving && !photoLoading}
            />

            {/* VOICE LANGUAGE */}

            <TouchableOpacity
              onPress={selectLanguage}
              disabled={controlsBusy}
              style={styles.languageButton}
              accessibilityRole="button"
              accessibilityLabel="Select voice language"
            >
              <Ionicons
                name="language-outline"
                size={21}
                color={primary}
              />

              <Text style={styles.languageCode}>
                {voiceLanguage === "fil-PH"
                  ? "FIL"
                  : "EN"}
              </Text>
            </TouchableOpacity>

            {/* MICROPHONE */}

            <TouchableOpacity
              onPress={toggleVoice}
              disabled={
                voiceBusy ||
                saving ||
                photoLoading
              }
              style={[
                styles.mic,
                {
                  backgroundColor: primary,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                listening
                  ? "Stop voice input"
                  : "Speak task title"
              }
            >
              {voiceBusy ? (
                <ActivityIndicator
                  color={onPrimary}
                  size="small"
                />
              ) : (
                <Ionicons
                  name={
                    listening
                      ? "stop"
                      : "mic"
                  }
                  size={22}
                  color={onPrimary}
                />
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.hint}>
            {listening
              ? "Listening... tap the microphone to stop."
              : "Tap the microphone to dictate a title."}
          </Text>

          {/* PHOTO ATTACHMENT */}

          <Text
            style={[
              styles.label,
              styles.fieldLabel,
            ]}
          >
            Photo attachment (optional)
          </Text>

          {photo ? (
            <View style={styles.photoContainer}>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() =>
                  setPreviewVisible(true)
                }
                disabled={controlsBusy}
                accessibilityLabel="View attached photo"
              >
                <Image
                  source={{ uri: photo }}
                  style={styles.photo}
                  contentFit="cover"
                  transition={150}
                />

                <View style={styles.previewBadge}>
                  <Ionicons
                    name="expand-outline"
                    size={18}
                    color="#FFFFFF"
                  />
                </View>
              </TouchableOpacity>

              <View style={styles.photoInfo}>
                <View style={styles.photoInfoLeft}>
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={primary}
                  />

                  <Text style={styles.photoInfoText}>
                    Photo attached
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={handleRemovePhoto}
                  disabled={controlsBusy}
                  accessibilityLabel="Remove photo"
                >
                  <Ionicons
                    name="trash-outline"
                    size={22}
                    color={colors.error || "#EF4444"}
                  />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.photoPlaceholder}>
              <Ionicons
                name="image-outline"
                size={38}
                color={primary}
              />

              <Text style={styles.photoTitle}>
                Attach a photo
              </Text>

              <Text style={styles.photoDescription}>
                Take a picture or select one
                from your gallery.
              </Text>
            </View>
          )}

          {/* CAMERA AND GALLERY BUTTONS */}

          <View style={styles.photoActions}>

            <TouchableOpacity
              style={styles.photoButton}
              onPress={() =>
                handlePickPhoto("camera")
              }
              disabled={controlsBusy}
              accessibilityRole="button"
              accessibilityLabel="Take a photo"
            >
              <Ionicons
                name="camera-outline"
                size={22}
                color={primary}
              />

              <Text style={styles.photoButtonText}>
                Camera
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.photoButton}
              onPress={() =>
                handlePickPhoto("gallery")
              }
              disabled={controlsBusy}
              accessibilityRole="button"
              accessibilityLabel="Choose from gallery"
            >
              <Ionicons
                name="images-outline"
                size={22}
                color={primary}
              />

              <Text style={styles.photoButtonText}>
                Gallery
              </Text>
            </TouchableOpacity>
          </View>

          {photoLoading && (
            <View style={styles.photoLoading}>
              <ActivityIndicator
                size="small"
                color={primary}
              />

              <Text style={styles.hint}>
                Preparing your photo...
              </Text>
            </View>
          )}

          {/* DUE DATE */}

          <Text
            style={[
              styles.label,
              styles.fieldLabel,
            ]}
          >
            Due date (optional)
          </Text>

          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => {
              Keyboard.dismiss();

              setTimePicker(false);
              setDatePicker(true);
            }}
            disabled={controlsBusy}
          >
            <Ionicons
              name="calendar-outline"
              size={21}
              color={primary}
            />

            <Text style={styles.pickerText}>
              {dueDate
                ? dueDate.toLocaleDateString(
                    "en-US",
                    {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    }
                  )
                : "Choose a date"}
            </Text>
          </TouchableOpacity>

          {dueDate && (
            <TouchableOpacity
              onPress={() => {
                setDueDate(null);
                setDueTime(null);
              }}
              disabled={controlsBusy}
            >
              <Text style={styles.clear}>
                Remove date
              </Text>
            </TouchableOpacity>
          )}

          {datePicker && (
            <DateTimePicker
              value={dueDate || new Date()}
              mode="date"
              minimumDate={new Date()}
              display={
                Platform.OS === "ios"
                  ? "spinner"
                  : "calendar"
              }
              onChange={(event, value) => {
                if (Platform.OS === "android") {
                  setDatePicker(false);
                }

                if (
                  event.type !== "dismissed" &&
                  value
                ) {
                  setDueDate(value);
                }
              }}
            />
          )}

          {datePicker &&
            Platform.OS === "ios" && (
              <TouchableOpacity
                onPress={() =>
                  setDatePicker(false)
                }
              >
                <Text style={styles.clear}>
                  Done
                </Text>
              </TouchableOpacity>
            )}

          {/* DUE TIME */}

          <Text
            style={[
              styles.label,
              styles.fieldLabel,
            ]}
          >
            Due time (optional)
          </Text>

          <TouchableOpacity
            style={styles.pickerButton}
            onPress={() => {
              Keyboard.dismiss();

              setDatePicker(false);
              setTimePicker(true);
            }}
            disabled={controlsBusy}
          >
            <Ionicons
              name="time-outline"
              size={21}
              color={primary}
            />

            <Text style={styles.pickerText}>
              {dueTime
                ? timeLabel(dueTime)
                : "Choose a time"}
            </Text>
          </TouchableOpacity>

          {dueTime && (
            <TouchableOpacity
              onPress={() => setDueTime(null)}
              disabled={controlsBusy}
            >
              <Text style={styles.clear}>
                Remove time
              </Text>
            </TouchableOpacity>
          )}

          {timePicker && (
            <DateTimePicker
              value={dueTime || new Date()}
              mode="time"
              display={
                Platform.OS === "ios"
                  ? "spinner"
                  : "clock"
              }
              onChange={(event, value) => {
                if (Platform.OS === "android") {
                  setTimePicker(false);
                }

                if (
                  event.type !== "dismissed" &&
                  value
                ) {
                  setDueTime(value);
                }
              }}
            />
          )}

          {timePicker &&
            Platform.OS === "ios" && (
              <TouchableOpacity
                onPress={() =>
                  setTimePicker(false)
                }
              >
                <Text style={styles.clear}>
                  Done
                </Text>
              </TouchableOpacity>
            )}

          <Text style={styles.hint}>
            Category: Personal · Priority: Medium.
            You can edit these later.
          </Text>
        </View>

        {/* SAVE BUTTON */}

        <TouchableOpacity
          onPress={saveTask}
          disabled={controlsBusy}
          style={[
            styles.save,
            {
              opacity: controlsBusy ? 0.6 : 1,
            },
          ]}
          accessibilityRole="button"
        >
          {saving ? (
            <ActivityIndicator
              color={onPrimary}
            />
          ) : (
            <Ionicons
              name="checkmark-circle-outline"
              size={22}
              color={onPrimary}
            />
          )}

          <Text style={styles.saveText}>
            {saving ? "Saving..." : "Save Task"}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* FULL SCREEN PHOTO PREVIEW */}

      <Modal
        visible={previewVisible && !!photo}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setPreviewVisible(false)
        }
      >
        <SafeAreaView style={styles.previewScreen}>
          <TouchableOpacity
            style={styles.closePreview}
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

          {!!photo && (
            <Image
              source={{ uri: photo }}
              style={styles.fullPhoto}
              contentFit="contain"
            />
          )}
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

// =============================================
// DYNAMIC THEME STYLES
// =============================================

const makeStyles = (colors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.background,
    },

    page: {
      paddingHorizontal: 24,
      paddingTop: 16,
      paddingBottom: 32,
    },

    back: {
      width: 42,
      height: 42,
      justifyContent: "center",
    },

    heading: {
      fontSize: 27,
      fontWeight: "800",
      marginTop: 16,
      color: colors.text,
    },

    subheading: {
      fontSize: 14,
      lineHeight: 21,
      marginTop: 8,
      marginBottom: 26,
      color: colors.secondaryText,
    },

    card: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 18,
      borderWidth: 1,
      borderColor: colors.border,
    },

    label: {
      color: colors.text,
      fontWeight: "700",
      marginBottom: 12,
    },

    fieldLabel: {
      marginTop: 22,
    },

    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },

    input: {
      flex: 1,
      minWidth: 0,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 13,
      fontSize: 15,
      color: colors.text,
      backgroundColor: colors.background,
    },

    languageButton: {
      width: 42,
      height: 50,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primaryLight,
    },

    languageCode: {
      fontSize: 9,
      fontWeight: "800",
      color: colors.primary,
      marginTop: 2,
    },

    mic: {
      width: 46,
      height: 50,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 12,
    },

    hint: {
      color: colors.secondaryText,
      fontSize: 12,
      marginTop: 12,
      lineHeight: 18,
    },

    photoPlaceholder: {
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: colors.background,
      padding: 20,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 145,
    },

    photoTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "700",
      marginTop: 10,
    },

    photoDescription: {
      color: colors.secondaryText,
      fontSize: 12,
      textAlign: "center",
      marginTop: 6,
      lineHeight: 18,
    },

    photoContainer: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      overflow: "hidden",
      backgroundColor: colors.background,
    },

    photo: {
      width: "100%",
      height: 190,
    },

    previewBadge: {
      position: "absolute",
      top: 10,
      right: 10,
      padding: 8,
      borderRadius: 10,
      backgroundColor: "rgba(0,0,0,0.6)",
    },

    photoInfo: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      padding: 12,
    },

    photoInfoLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },

    photoInfoText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: "600",
    },

    photoActions: {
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
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.primaryLight,
      paddingVertical: 13,
    },

    photoButtonText: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primary,
    },

    photoLoading: {
      alignItems: "center",
      marginTop: 15,
    },

    pickerButton: {
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
      borderRadius: 12,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },

    pickerText: {
      color: colors.text,
      fontSize: 15,
    },

    clear: {
      marginTop: 8,
      fontWeight: "600",
      fontSize: 13,
      color: colors.primary,
    },

    save: {
      marginTop: 22,
      padding: 17,
      borderRadius: 12,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      backgroundColor: colors.primary,
    },

    saveText: {
      color: colors.onPrimary || "#FFFFFF",
      fontWeight: "700",
      fontSize: 16,
    },

    previewScreen: {
      flex: 1,
      backgroundColor: "#000000",
      justifyContent: "center",
    },

    closePreview: {
      position: "absolute",
      top: 50,
      right: 20,
      zIndex: 10,
      padding: 10,
      borderRadius: 30,
      backgroundColor: "rgba(255,255,255,0.15)",
    },

    fullPhoto: {
      width: "100%",
      height: "85%",
    },
  });
