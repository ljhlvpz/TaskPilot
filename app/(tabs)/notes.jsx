
import React, {
  useEffect,
  useState,
  useMemo,
  useRef,
} from "react";

import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
  Alert,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
  Keyboard,
} from "react-native";

import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { useAppTheme } from "../../contexts/ThemeContext";
import { auth } from "../../firebase/firebaseConfig";

import {
  addUserNote,
  listenToUserNotes,
  editUserNote,
  removeUserNote,
} from "../../services/noteService";

import {
  pickPhotoAttachment,
  isValidPhotoAttachment,
} from "../../services/photoAttachmentService";

export default function NotesScreen() {
  const { colors } = useAppTheme();

  const styles = useMemo(
    () => make_styles(colors),
    [colors]
  );

  const router = useRouter();

  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalVisible, setModalVisible] =
    useState(false);

  const [editingNote, setEditingNote] =
    useState(null);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const [photo, setPhoto] = useState(null);

  const [photoLoading, setPhotoLoading] =
    useState(false);

  const [previewVisible, setPreviewVisible] =
    useState(false);

  const [saving, setSaving] = useState(false);

  const [deletingId, setDeletingId] =
    useState(null);

  const [errorMessage, setErrorMessage] =
    useState("");

  const pickerBusy = useRef(false);
  const savingRef = useRef(false);
  const editorUid = useRef(null);

  const busy = saving || photoLoading;

  // =========================================
  // LOAD NOTES
  // =========================================

  useEffect(() => {
    const unsubscribeAuth =
      auth.onAuthStateChanged((user) => {
        if (user?.uid !== editorUid.current) {
          setModalVisible(false);
          setPreviewVisible(false);
          setEditingNote(null);
          setTitle("");
          setContent("");
          setPhoto(null);
        }
      });

    return unsubscribeAuth;
  }, []);

  useEffect(() => {
    let unsubscribeNotes = null;

    const unsubscribeAuth =
      auth.onAuthStateChanged((user) => {
        if (unsubscribeNotes) {
          unsubscribeNotes();
          unsubscribeNotes = null;
        }

        setNotes([]);
        setErrorMessage("");

        if (!user?.uid) {
          setLoading(false);
          return;
        }

        setLoading(true);

        unsubscribeNotes = listenToUserNotes(
          user.uid,
          (updatedNotes) => {
            if (
              auth.currentUser?.uid !== user.uid
            ) {
              return;
            }

            setNotes(updatedNotes);
            setErrorMessage("");
            setLoading(false);
          },
          (error) => {
            console.error(
              "Note listener error:",
              error
            );

            setLoading(false);

            setErrorMessage(
              "Unable to load your notes. Please check your connection."
            );
          }
        );
      });

    return () => {
      unsubscribeAuth();

      if (unsubscribeNotes) {
        unsubscribeNotes();
      }
    };
  }, []);

  // =========================================
  // CREATE NOTE
  // =========================================

  const openCreateNote = () => {
    if (
      !auth.currentUser?.uid ||
      pickerBusy.current ||
      savingRef.current
    ) {
      return;
    }

    editorUid.current = auth.currentUser.uid;

    setEditingNote(null);
    setTitle("");
    setContent("");
    setPhoto(null);
    setPreviewVisible(false);
    setModalVisible(true);
  };

  // =========================================
  // EDIT NOTE
  // =========================================

  const openEditNote = (note) => {
    if (
      !auth.currentUser?.uid ||
      pickerBusy.current ||
      savingRef.current
    ) {
      return;
    }

    editorUid.current = auth.currentUser.uid;

    setEditingNote(note);
    setTitle(note.title || "");
    setContent(note.content || "");

    setPhoto(
      isValidPhotoAttachment(note.image)
        ? note.image
        : null
    );

    setPreviewVisible(false);
    setModalVisible(true);
  };

  // =========================================
  // CLOSE MODAL
  // =========================================

  const closeModal = () => {
    if (
      savingRef.current ||
      pickerBusy.current
    ) {
      return;
    }

    Keyboard.dismiss();

    setModalVisible(false);
    setPreviewVisible(false);
    setEditingNote(null);
    setTitle("");
    setContent("");
    setPhoto(null);

    editorUid.current = null;
  };

  // =========================================
  // ATTACH PHOTO
  // =========================================

  const handlePickPhoto = async (source) => {
    if (
      pickerBusy.current ||
      savingRef.current
    ) {
      return;
    }

    const uid = auth.currentUser?.uid;

    if (!uid || editorUid.current !== uid) {
      return;
    }

    Keyboard.dismiss();

    pickerBusy.current = true;
    setPhotoLoading(true);

    try {
      const selectedPhoto =
        await pickPhotoAttachment(source);

      if (
        selectedPhoto &&
        auth.currentUser?.uid === uid &&
        editorUid.current === uid
      ) {
        setPhoto(selectedPhoto);
      }
    } catch (error) {
      console.warn(
        "Photo attachment error:",
        error
      );

      if (auth.currentUser?.uid === uid) {
        Alert.alert(
          "Unable to Attach Photo",
          error.message ||
            "Please try another photo."
        );
      }
    } finally {
      pickerBusy.current = false;
      setPhotoLoading(false);
    }
  };

  // =========================================
  // REMOVE PHOTO
  // =========================================

  const handleRemovePhoto = () => {
    if (busy) return;

    Alert.alert(
      "Remove Photo?",
      "The photo will be removed when you save this note.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            setPreviewVisible(false);
            setPhoto(null);
          },
        },
      ]
    );
  };

  // =========================================
  // SAVE NOTE
  // =========================================

  const handleSave = async () => {
    if (
      savingRef.current ||
      pickerBusy.current
    ) {
      return;
    }

    const cleanTitle = title.trim();
    const cleanContent = content.trim();

    if (!cleanTitle) {
      Alert.alert(
        "Missing Title",
        "Please enter a title for your note."
      );

      return;
    }

    if (!cleanContent && !photo) {
      Alert.alert(
        "Missing Content",
        "Please write something or attach a photo."
      );

      return;
    }

    if (
      photo &&
      !isValidPhotoAttachment(photo)
    ) {
      Alert.alert(
        "Invalid Photo",
        "Please select another photo."
      );

      return;
    }

    const uid = auth.currentUser?.uid;

    if (!uid || editorUid.current !== uid) {
      Alert.alert(
        "Not Signed In",
        "Please reopen the note after signing in."
      );

      return;
    }

    Keyboard.dismiss();

    savingRef.current = true;
    setSaving(true);

    try {
      const noteData = {
        title: cleanTitle,
        content: cleanContent,
        image: photo || null,
      };

      if (editingNote) {
        await editUserNote(
          editingNote.id,
          noteData
        );
      } else {
        await addUserNote(uid, noteData);
      }

      if (auth.currentUser?.uid === uid) {
        setModalVisible(false);
        setPreviewVisible(false);
        setEditingNote(null);
        setTitle("");
        setContent("");
        setPhoto(null);

        editorUid.current = null;
      }
    } catch (error) {
      console.error(
        "Save note error:",
        error
      );

      Alert.alert(
        "Save Failed",
        "Unable to save your note. Please check your connection and try again."
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  // =========================================
  // DELETE NOTE
  // =========================================

  const handleDelete = (note) => {
    if (!note || deletingId || busy) return;

    const uid = auth.currentUser?.uid;

    Alert.alert(
      "Delete Note",
      `Are you sure you want to delete "${note.title}"?`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",

          onPress: async () => {
            if (
              !uid ||
              auth.currentUser?.uid !== uid
            ) {
              return;
            }

            try {
              setDeletingId(note.id);

              await removeUserNote(note.id);

              if (
                editingNote?.id === note.id
              ) {
                closeModal();
              }
            } catch (error) {
              console.error(
                "Delete note error:",
                error
              );

              Alert.alert(
                "Delete Failed",
                "Unable to delete your note. Please try again."
              );
            } finally {
              setDeletingId(null);
            }
          },
        },
      ]
    );
  };

  // =========================================
  // NOTE CARD
  // =========================================

  const renderNote = ({ item }) => {
    const hasPhoto =
      isValidPhotoAttachment(item.image);

    return (
      <TouchableOpacity
        style={styles.noteCard}
        activeOpacity={0.8}
        onPress={() => openEditNote(item)}
        disabled={deletingId === item.id}
      >
        {hasPhoto && (
          <Image
            source={{ uri: item.image }}
            style={styles.noteThumbnail}
            contentFit="cover"
            recyclingKey={item.id}
            cachePolicy="memory"
          />
        )}

        <View style={styles.noteContent}>
          <Text
            style={styles.noteTitle}
            numberOfLines={1}
          >
            {item.title}
          </Text>

          {!!item.content && (
            <Text
              style={styles.noteText}
              numberOfLines={3}
            >
              {item.content}
            </Text>
          )}

          {hasPhoto && (
            <View style={styles.photoLabel}>
              <Ionicons
                name="image-outline"
                size={15}
                color={colors.primary}
              />

              <Text style={styles.photoLabelText}>
                Photo attached
              </Text>
            </View>
          )}
        </View>

        <TouchableOpacity
          style={styles.deleteButton}
          onPress={(event) => {
            event.stopPropagation();
            handleDelete(item);
          }}
          disabled={deletingId !== null}
          accessibilityLabel="Delete note"
          hitSlop={10}
        >
          {deletingId === item.id ? (
            <ActivityIndicator
              size="small"
              color={colors.error}
            />
          ) : (
            <Ionicons
              name="trash-outline"
              size={20}
              color={colors.error}
            />
          )}
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  // =========================================
  // UI
  // =========================================

  return (
    <View style={styles.container}>

      {/* HEADER */}

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace(
                "/(tabs)/dashboard"
              );
            }
          }}
        >
          <Ionicons
            name="arrow-back"
            size={23}
            color={colors.primary}
          />
        </TouchableOpacity>

        <View style={styles.headerContent}>
          <Text style={styles.heading}>
            My Notes
          </Text>

          <Text style={styles.subtitle}>
            Write down anything you want to
            remember.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.addButton}
          onPress={openCreateNote}
          accessibilityLabel="Create note"
        >
          <Ionicons
            name="add"
            size={32}
            color={colors.onPrimary || colors.surface}
          />
        </TouchableOpacity>
      </View>

      {/* NOTES LIST */}

      {loading ? (
        <View style={styles.centerContent}>
          <ActivityIndicator
            size="large"
            color={colors.primary}
          />

          <Text style={styles.loadingText}>
            Loading notes...
          </Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.centerContent}>
          <Ionicons
            name="alert-circle-outline"
            size={48}
            color={colors.error}
          />

          <Text style={styles.emptyText}>
            {errorMessage}
          </Text>
        </View>
      ) : notes.length === 0 ? (
        <View style={styles.centerContent}>
          <Ionicons
            name="document-text-outline"
            size={64}
            color={colors.primary}
          />

          <Text style={styles.emptyTitle}>
            No notes yet
          </Text>

          <Text style={styles.emptyText}>
            Tap the + button to create your
            first note.
          </Text>
        </View>
      ) : (
        <FlatList
          data={notes}
          keyExtractor={(item) => item.id}
          renderItem={renderNote}
          contentContainerStyle={
            styles.listContent
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* CREATE / EDIT MODAL */}

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (previewVisible) {
            setPreviewVisible(false);
          } else {
            closeModal();
          }
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={
            Platform.OS === "ios"
              ? "padding"
              : "height"
          }
        >
          <View style={styles.modalContainer}>

            {/* MODAL HEADER */}

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingNote
                  ? "Edit Note"
                  : "New Note"}
              </Text>

              <TouchableOpacity
                onPress={closeModal}
                disabled={busy}
                accessibilityLabel="Close note"
              >
                <Ionicons
                  name="close"
                  size={28}
                  color={colors.text}
                />
              </TouchableOpacity>
            </View>

            {/* SCROLLABLE EDITOR */}

            <ScrollView
              style={styles.editorScroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >

              {/* TITLE */}

              <Text style={styles.inputLabel}>
                Title
              </Text>

              <TextInput
                style={styles.titleInput}
                placeholder="Note title"
                placeholderTextColor={
                  colors.secondaryText
                }
                value={title}
                onChangeText={setTitle}
                maxLength={100}
                editable={!busy}
              />

              {/* CONTENT */}

              <Text style={styles.inputLabel}>
                Content
              </Text>

              <TextInput
                style={styles.contentInput}
                placeholder="Write your note here..."
                placeholderTextColor={
                  colors.secondaryText
                }
                value={content}
                onChangeText={setContent}
                multiline
                textAlignVertical="top"
                editable={!busy}
                maxLength={20000}
              />

              {/* PHOTO ATTACHMENT */}

              <View style={styles.attachmentHeader}>
                <Text style={styles.inputLabel}>
                  Photo Attachment
                </Text>

                <Text style={styles.attachmentCount}>
                  {photo ? "1/1" : "0/1"}
                </Text>
              </View>

              {photoLoading ? (
                <View style={styles.photoPlaceholder}>
                  <ActivityIndicator
                    size="large"
                    color={colors.primary}
                  />

                  <Text style={styles.placeholderTitle}>
                    Processing photo...
                  </Text>

                  <Text style={styles.placeholderText}>
                    Optimizing your photo for storage.
                  </Text>
                </View>
              ) : photo ? (
                <View>

                  {/* PHOTO PREVIEW */}

                  <TouchableOpacity
                    style={styles.photoPreviewContainer}
                    activeOpacity={0.9}
                    disabled={busy}
                    onPress={() => {
                      Keyboard.dismiss();
                      setPreviewVisible(true);
                    }}
                  >
                    <Image
                      source={{ uri: photo }}
                      style={styles.photoPreview}
                      contentFit="contain"
                      cachePolicy="memory"
                    />

                    <View style={styles.expandButton}>
                      <Ionicons
                        name="expand-outline"
                        size={19}
                        color="#FFFFFF"
                      />
                    </View>
                  </TouchableOpacity>

                  <View style={styles.photoInfoRow}>
                    <View style={styles.photoLabel}>
                      <Ionicons
                        name="checkmark-circle"
                        size={17}
                        color={colors.success}
                      />

                      <Text style={styles.photoLabelText}>
                        Photo attached
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.removePhotoButton}
                      onPress={handleRemovePhoto}
                      disabled={busy}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={17}
                        color={colors.error}
                      />

                      <Text style={styles.removePhotoText}>
                        Remove
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Ionicons
                    name="image-outline"
                    size={38}
                    color={colors.primary}
                  />

                  <Text style={styles.placeholderTitle}>
                    No photo attached
                  </Text>

                  <Text style={styles.placeholderText}>
                    Add an optional photo to your note.
                  </Text>
                </View>
              )}

              {/* CAMERA AND GALLERY BUTTONS */}

              <View style={styles.photoActions}>
                <TouchableOpacity
                  style={[
                    styles.photoActionButton,
                    busy && styles.disabledButton,
                  ]}
                  onPress={() =>
                    handlePickPhoto("camera")
                  }
                  disabled={busy}
                >
                  <Ionicons
                    name="camera-outline"
                    size={25}
                    color={colors.primary}
                  />

                  <Text style={styles.photoActionText}>
                    Take Photo
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.photoActionButton,
                    busy && styles.disabledButton,
                  ]}
                  onPress={() =>
                    handlePickPhoto("gallery")
                  }
                  disabled={busy}
                >
                  <Ionicons
                    name="images-outline"
                    size={25}
                    color={colors.primary}
                  />

                  <Text style={styles.photoActionText}>
                    Gallery
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.photoHint}>
                {photo
                  ? "Take or choose another photo to replace the current attachment."
                  : "You can attach one photo per note. Photos are automatically compressed."}
              </Text>

            </ScrollView>

            {/* MODAL ACTIONS */}

            <View style={styles.modalActions}>
              {editingNote && (
                <TouchableOpacity
                  style={styles.modalDeleteButton}
                  onPress={() =>
                    handleDelete(editingNote)
                  }
                  disabled={
                    busy || deletingId !== null
                  }
                >
                  {deletingId === editingNote.id ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.error}
                    />
                  ) : (
                    <Ionicons
                      name="trash-outline"
                      size={20}
                      color={colors.error}
                    />
                  )}

                  <Text style={styles.modalDeleteText}>
                    Delete
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[
                  styles.saveButton,
                  (busy || deletingId !== null) &&
                    styles.disabledButton,
                ]}
                onPress={handleSave}
                disabled={
                  busy || deletingId !== null
                }
              >
                {saving && (
                  <ActivityIndicator
                    size="small"
                    color={
                      colors.onPrimary ||
                      colors.surface
                    }
                  />
                )}

                <Text style={styles.saveButtonText}>
                  {saving
                    ? "Saving..."
                    : "Save Note"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* FULL SCREEN PHOTO VIEWER */}

          {previewVisible && photo && (
            <View style={styles.fullPreview}>
              <View style={styles.fullPreviewHeader}>
                <Text style={styles.fullPreviewTitle}>
                  Photo Preview
                </Text>

                <TouchableOpacity
                  style={styles.fullPreviewClose}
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

              <Image
                source={{ uri: photo }}
                style={styles.fullPreviewImage}
                contentFit="contain"
                cachePolicy="memory"
              />

              <Text style={styles.fullPreviewHint}>
                Attached note photo
              </Text>
            </View>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

// =============================================
// STYLES
// =============================================

const make_styles = (colors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    // HEADER

    header: {
      paddingTop: 58,
      paddingHorizontal: 20,
      paddingBottom: 18,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 12,
    },

    headerContent: {
      flex: 1,
    },

    backButton: {
      width: 42,
      height: 42,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },

    heading: {
      fontSize: 25,
      fontWeight: "700",
      color: colors.text,
    },

    subtitle: {
      marginTop: 6,
      fontSize: 13,
      lineHeight: 19,
      color: colors.secondaryText,
    },

    addButton: {
      width: 52,
      height: 52,
      borderRadius: 26,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },

    // NOTES LIST

    listContent: {
      paddingHorizontal: 18,
      paddingBottom: 30,
    },

    noteCard: {
      backgroundColor: colors.surface,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 15,
      marginBottom: 14,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
    },

    noteThumbnail: {
      width: 82,
      height: 82,
      borderRadius: 11,
      backgroundColor: colors.background,
    },

    noteContent: {
      flex: 1,
    },

    noteTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 7,
    },

    noteText: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.secondaryText,
    },

    deleteButton: {
      padding: 5,
    },

    photoLabel: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      marginTop: 6,
    },

    photoLabelText: {
      fontSize: 12,
      color: colors.primary,
      fontWeight: "600",
    },

    // EMPTY / LOADING

    centerContent: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 35,
      paddingBottom: 80,
    },

    loadingText: {
      marginTop: 10,
      fontSize: 15,
      color: colors.secondaryText,
    },

    emptyTitle: {
      marginTop: 18,
      fontSize: 20,
      fontWeight: "700",
      color: colors.text,
    },

    emptyText: {
      marginTop: 8,
      textAlign: "center",
      fontSize: 14,
      lineHeight: 21,
      color: colors.secondaryText,
    },

    // MODAL

    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.35)",
      justifyContent: "flex-end",
    },

    modalContainer: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 22,
      paddingBottom: 30,
      maxHeight: "94%",
    },

    modalHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 18,
    },

    modalTitle: {
      fontSize: 22,
      fontWeight: "700",
      color: colors.text,
    },

    editorScroll: {
      flexGrow: 0,
      flexShrink: 1,
    },

    // INPUTS

    inputLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 8,
    },

    titleInput: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 15,
      height: 50,
      fontSize: 16,
      color: colors.text,
      marginBottom: 15,
      backgroundColor: colors.background,
    },

    contentInput: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 15,
      paddingTop: 14,
      paddingBottom: 14,
      minHeight: 120,
      maxHeight: 240,
      fontSize: 15,
      lineHeight: 22,
      color: colors.text,
      backgroundColor: colors.background,
    },

    // PHOTO ATTACHMENTS

    attachmentHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 18,
    },

    attachmentCount: {
      fontSize: 12,
      color: colors.secondaryText,
      marginBottom: 8,
    },

    photoPlaceholder: {
      minHeight: 135,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.border,
      borderRadius: 14,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
      padding: 16,
    },

    placeholderTitle: {
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
      marginTop: 9,
    },

    placeholderText: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.secondaryText,
      textAlign: "center",
      marginTop: 5,
    },

    photoPreviewContainer: {
      borderRadius: 14,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },

    photoPreview: {
      width: "100%",
      height: 180,
    },

    expandButton: {
      position: "absolute",
      right: 10,
      bottom: 10,
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: "rgba(0,0,0,0.6)",
      alignItems: "center",
      justifyContent: "center",
    },

    photoInfoRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 6,
    },

    removePhotoButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingVertical: 8,
    },

    removePhotoText: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.error,
    },

    photoActions: {
      flexDirection: "row",
      gap: 10,
      marginTop: 12,
    },

    photoActionButton: {
      flex: 1,
      minHeight: 68,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      padding: 10,
      gap: 5,
    },

    photoActionText: {
      fontSize: 13,
      fontWeight: "600",
      color: colors.primary,
    },

    photoHint: {
      fontSize: 11,
      lineHeight: 17,
      color: colors.secondaryText,
      marginTop: 10,
      marginBottom: 5,
    },

    // MODAL ACTIONS

    modalActions: {
      flexDirection: "row",
      alignItems: "center",
      marginTop: 18,
      gap: 12,
    },

    modalDeleteButton: {
      height: 50,
      paddingHorizontal: 15,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.error,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
    },

    modalDeleteText: {
      color: colors.error,
      fontWeight: "600",
      fontSize: 15,
    },

    saveButton: {
      flex: 1,
      height: 50,
      borderRadius: 12,
      backgroundColor: colors.primary,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },

    saveButtonText: {
      color: colors.onPrimary || colors.surface,
      fontSize: 16,
      fontWeight: "700",
      textAlign: "center",
    },

    disabledButton: {
      opacity: 0.6,
    },

    // FULL SCREEN PHOTO VIEWER

    fullPreview: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "#000000",
      paddingTop: 35,
      paddingBottom: 25,
    },

    fullPreviewHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 12,
    },

    fullPreviewTitle: {
      color: "#FFFFFF",
      fontSize: 18,
      fontWeight: "700",
    },

    fullPreviewClose: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: "rgba(255,255,255,0.15)",
      alignItems: "center",
      justifyContent: "center",
    },

    fullPreviewImage: {
      flex: 1,
      width: "100%",
    },

    fullPreviewHint: {
      color: "#BBBBBB",
      fontSize: 13,
      textAlign: "center",
      marginTop: 15,
    },
  });
