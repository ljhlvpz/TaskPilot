import React, { useEffect, useState } from "react";
import { useAppTheme } from "../contexts/ThemeContext";
import {
  View, Text, StyleSheet, TextInput, TouchableOpacity,
  ActivityIndicator, Alert, ScrollView,
} from "react-native";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Theme } from "../constants/theme";
import { useAuth } from "../hooks/useAuth";
import { getUserProfile, updateUserProfile } from "../firebase/firestore";
import { pickProfileImage } from "../services/profileImageService";

export default function EditProfile() {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => make_styles(colors), [colors]);
  const router = useRouter();
  const { user, authLoading } = useAuth();
  const [name, setName] = useState("");
  const [profilePicture, setProfilePicture] = useState(null);
  const [pictureChanged, setPictureChanged] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pickingImage, setPickingImage] = useState(false);
  const busy = saving || pickingImage;

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      if (authLoading) return;
      setLoadFailed(false);
      setPictureChanged(false);
      setProfilePicture(null);
      setName("");
      if (!user?.uid) {
        setLoadingProfile(false);
        return;
      }
      try {
        setLoadingProfile(true);
        const profile = await getUserProfile(user.uid);
        if (!active) return;
        setName(profile?.name || profile?.fullName || user?.displayName || "");
        setProfilePicture(profile?.profilePicture || null);
      } catch (error) {
        if (!active) return;
        console.error("Edit profile loading error:", error);
        setLoadFailed(true);
        Alert.alert("Unable to Load Profile", "Please go back and try again.");
      } finally {
        if (active) setLoadingProfile(false);
      }
    };
    loadProfile();
    return () => { active = false; };
  }, [user?.uid, authLoading]);

  const handlePickImage = async () => {
    if (busy || loadFailed || !user?.uid) return;
    try {
      setPickingImage(true);
      const picture = await pickProfileImage();
      if (picture) {
        setProfilePicture(picture);
        setPictureChanged(true);
      }
    } catch (error) {
      console.error("Profile picture error:", error);
      Alert.alert("Unable to Select Picture", error.message || "Please try again.");
    } finally {
      setPickingImage(false);
    }
  };

  const handleRemoveImage = () => {
    if (busy) return;
    Alert.alert("Remove Profile Picture", "Remove your picture? Press Save Changes to confirm the update.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => {
        setProfilePicture(null);
        setPictureChanged(true);
      } },
    ]);
  };

  const handleSave = async () => {
    if (busy || loadFailed || !user?.uid) return;
    const cleanName = name.trim();
    if (!cleanName) {
      Alert.alert("Name Required", "Please enter your name.");
      return;
    }
    try {
      setSaving(true);
      await updateUserProfile(user.uid, {
        name: cleanName,
        email: user.email || "",
        ...(pictureChanged ? { profilePicture } : {}),
      });
      Alert.alert("Profile Updated", "Your profile has been updated successfully.", [
        { text: "OK", onPress: () => router.back() },
      ]);
    } catch (error) {
      console.error("Profile update error:", error);
      Alert.alert("Update Failed", "Unable to update your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || loadingProfile) {
    return (
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading profile...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} activeOpacity={0.7} disabled={busy} onPress={() => router.back()} accessibilityLabel="Go back" accessibilityRole="button">
            <Ionicons name="arrow-back" size={23} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.avatarSection}>
          <TouchableOpacity style={styles.avatarWrapper} activeOpacity={0.8} onPress={handlePickImage} disabled={busy || loadFailed || !user?.uid} accessibilityRole="button" accessibilityLabel="Change profile picture">
            <View style={styles.avatar}>
              {profilePicture ? (
                <Image source={{ uri: profilePicture }} style={styles.avatarImage} contentFit="cover" />
              ) : (
                <Text style={styles.avatarText}>{name.trim().charAt(0).toUpperCase() || "T"}</Text>
              )}
            </View>
            <View style={styles.cameraBadge}>
              {pickingImage ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="camera" size={17} color="#FFFFFF" />}
            </View>
          </TouchableOpacity>
          <TouchableOpacity onPress={handlePickImage} disabled={busy || loadFailed || !user?.uid} accessibilityRole="button">
            <Text style={styles.changePictureText}>{pickingImage ? "Processing Picture..." : profilePicture ? "Change Profile Picture" : "Add Profile Picture"}</Text>
          </TouchableOpacity>
          {!!profilePicture && (
            <TouchableOpacity onPress={handleRemoveImage} disabled={busy || loadFailed} accessibilityRole="button">
              <Text style={styles.removePictureText}>Remove Picture</Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.label}>Name</Text>
        <View style={styles.inputContainer}>
          <Ionicons name="person-outline" size={20} color={colors.secondaryText} />
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Enter your name" placeholderTextColor={colors.secondaryText} autoCapitalize="words" maxLength={60} editable={!busy && !loadFailed} />
        </View>
        <Text style={styles.label}>Email</Text>
        <View style={[styles.inputContainer, styles.disabledInput]}>
          <Ionicons name="mail-outline" size={20} color={colors.secondaryText} />
          <Text style={styles.emailText}>{user?.email || "No email available"}</Text>
        </View>
        <Text style={styles.emailNote}>Email changes are not available yet.</Text>
        <TouchableOpacity style={[styles.saveButton, (busy || loadFailed || !user?.uid) && styles.saveButtonDisabled]} activeOpacity={0.8} disabled={busy || loadFailed || !user?.uid} onPress={handleSave}>
          {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="checkmark" size={20} color="#FFFFFF" />}
          <Text style={styles.saveButtonText}>{saving ? "Saving..." : "Save Changes"}</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const make_styles = (colors) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: 18 },
  scrollContent: { paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 10, paddingBottom: 24 },
  backButton: { width: 42, height: 42, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border, borderRadius: 14, backgroundColor: colors.surface },
  headerTitle: { fontSize: 19, fontWeight: "800", color: colors.text },
  headerSpacer: { width: 42 },
  avatarSection: { alignItems: "center", marginBottom: 28 },
  avatarWrapper: { position: "relative", marginBottom: 12 },
  avatar: { width: 100, height: 100, alignItems: "center", justifyContent: "center", borderRadius: 50, backgroundColor: colors.primary, overflow: "hidden" },
  avatarImage: { width: "100%", height: "100%" },
  avatarText: { fontSize: 32, fontWeight: "800", color: "#FFFFFF" },
  cameraBadge: { position: "absolute", bottom: 0, right: 0, width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, borderWidth: 3, borderColor: colors.background },
  changePictureText: { fontSize: 13, fontWeight: "700", color: colors.primary, marginTop: 4 },
  removePictureText: { fontSize: 12, fontWeight: "600", color: colors.error, marginTop: 10 },
  label: { marginBottom: 8, fontSize: 13, fontWeight: "700", color: colors.text },
  inputContainer: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, marginBottom: 20, borderWidth: 1, borderColor: colors.border, borderRadius: Theme.radius.lg, backgroundColor: colors.surface },
  input: { flex: 1, fontSize: Theme.fonts.body, color: colors.text },
  disabledInput: { marginBottom: 7, opacity: 0.75 },
  emailText: { flex: 1, fontSize: Theme.fonts.body, color: colors.secondaryText },
  emailNote: { marginBottom: 28, fontSize: 11, color: colors.secondaryText },
  saveButton: { minHeight: 54, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: Theme.radius.lg, backgroundColor: colors.primary },
  saveButtonDisabled: { opacity: 0.6 },
  saveButtonText: { fontSize: 15, fontWeight: "800", color: "#FFFFFF" },
  loadingContainer: { flex: 1, alignItems: "center", justifyContent: "center" },
  loadingText: { marginTop: 12, color: colors.secondaryText },
});
