import React from "react";
import { useAppTheme } from "../../contexts/ThemeContext";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { isTaskOverdue } from "../../utils/taskDeadline";
import { useFocusEffect } from "@react-navigation/native";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Animated,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import {
  capturePresentedNotifications,
  markInboxRead,
  readNotificationInbox,
  saveReceivedNotification,
  clearNotificationInbox,
} from "../../services/notificationInbox";
import { syncTaskNotifications } from "../../services/notificationService";

import ScreenContainer from "../../components/ScreenContainer";
import { Theme } from "../../constants/theme";
import { auth } from "../../firebase/firebaseConfig";
import { getUserProfile } from "../../firebase/firestore";
import { fetchTaskById, listenToUserTasks } from "../../services/taskService";


function DashboardSkeleton({ colors, count = 3 }) {
  const opacity = React.useRef(new Animated.Value(0.45)).current;

  React.useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 850,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => animation.stop();
  }, [opacity]);

  const placeholder = {
    backgroundColor: colors.border,
    borderRadius: 8,
  };

  return (
    <View style={{ gap: 12 }}>
      {Array.from({ length: count }, (_, index) => (
        <Animated.View
          key={index}
          style={{
            opacity,
            flexDirection: "row",
            alignItems: "center",
            padding: 16,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: 16,
            backgroundColor: colors.surface,
          }}
        >
          <View
            style={{
              ...placeholder,
              width: 38,
              height: 38,
              borderRadius: 12,
            }}
          />

          <View style={{ flex: 1, marginLeft: 14, gap: 9 }}>
            <View
              style={{
                ...placeholder,
                height: 15,
                width: "70%",
              }}
            />

            <View
              style={{
                ...placeholder,
                height: 11,
                width: "45%",
              }}
            />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}
export default function Dashboard() {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => make_styles(colors), [colors]);
  const notificationStyles = React.useMemo(() => make_notificationStyles(colors), [colors]);

  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [loadingProfile, setLoadingProfile] = useState(true);

  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [clearingNotifications, setClearingNotifications] =
    useState(false);
  const [inboxReminders, setInboxReminders] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentDate(new Date());
    }, 15000);

    return () => clearInterval(interval);
  }, []);
  useFocusEffect(
    useCallback(() => {
      setCurrentDate(new Date());
      let isActive = true;

      const loadUserProfile = async () => {
        try {
          const currentUser = auth.currentUser;

          if (!currentUser) {
            if (isActive) {
              setLoadingProfile(false);
            }
            return;
          }

          setLoadingProfile(true);

          const profile = await getUserProfile(
            currentUser.uid
          );

          if (!isActive) {
            return;
          }

          if (profile?.name) {
            setFullName(profile.name);
          } else if (profile?.fullName) {
            setFullName(profile.fullName);
          } else if (currentUser.displayName) {
            setFullName(currentUser.displayName);
          } else if (currentUser.email) {
            setFullName(
              currentUser.email.split("@")[0]
            );
          }
        } catch (error) {
          console.error(
            "Dashboard profile error:",
            error
          );
        } finally {
          if (isActive) {
            setLoadingProfile(false);
          }
        }
      };

      loadUserProfile();

      return () => {
        isActive = false;
      };
    }, [])
  );

  useEffect(() => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setTasks([]);
      setLoadingTasks(false);
      return;
    }

    setLoadingTasks(true);

    const unsubscribe = listenToUserTasks(
      currentUser.uid,
      (receivedTasks) => {
        setTasks(receivedTasks);
        syncTaskNotifications(currentUser.uid, receivedTasks).catch((error) =>
          console.error("Notification synchronization error:", error)
        );
        setLoadingTasks(false);
      },
      (error) => {
        console.error("Dashboard task listener error:", error);
        setLoadingTasks(false);
      }
    );

    return unsubscribe;
  }, []);

  const greeting = useMemo(() => {
    const hour = currentDate.getHours();

    if (hour < 12) {
      return "Good Morning";
    }

    if (hour < 18) {
      return "Good Afternoon";
    }

    return "Good Evening";
  }, [currentDate]);

  const firstName = fullName.trim().split(" ")[0] || "User";

  const today = useMemo(() => {
    const date = currentDate;

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  }, [currentDate]);

  const todayTasks = useMemo(() => {
    return tasks.filter(
      (task) => task.dueDate === today
    );
  }, [tasks, today]);

  const completedToday = useMemo(() => {
    return todayTasks.filter(
      (task) => task.completed
    ).length;
  }, [todayTasks]);

  const pendingToday = useMemo(() => {
    return todayTasks.filter(
      (task) => !task.completed
    ).length;
  }, [todayTasks]);

  const overdueTasks = useMemo(() => {
    return tasks.filter((task) =>
      isTaskOverdue(task, currentDate)
    );
  }, [tasks, currentDate]);
  const sortTime = (value) => {
    if (!value) return 9999;
    const normalized = String(value).replace(/\u202f|\u00a0/g, " ").trim();
    const match = normalized.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
    if (!match) return 9999;
    let hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (minutes > 59 || hours > 23) return 9999;
    if (match[3]) {
      if (hours < 1 || hours > 12) return 9999;
      hours = (hours % 12) + (match[3].toUpperCase() === "PM" ? 12 : 0);
    }
    return hours * 60 + minutes;
  };

  const upcomingTasks = useMemo(() => {
    return tasks
      .filter(
        (task) =>
          !task.completed &&
          task.dueDate &&
          task.dueDate > today
      )
      .sort((a, b) => {
        if (a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }

        return sortTime(a.dueTime) - sortTime(b.dueTime);
      })
      .slice(0, 3);
  }, [tasks, today]);

  const progress =
    todayTasks.length > 0
      ? Math.round(
        (completedToday / todayTasks.length) * 100
      )
      : 0;

  // Keep the bell count synced with the saved, delivered notification inbox.
  const refreshUnreadCount = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      setUnreadCount(0);
      return;
    }
    await capturePresentedNotifications(uid);
    const items = await readNotificationInbox(uid);
    setUnreadCount(items.filter((item) => !item.read).length);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshUnreadCount().catch((error) =>
        console.warn("Unread notification refresh error:", error)
      );
    }, [refreshUnreadCount])
  );

  const loadNotifications = async () => {
    setNotificationLoading(true);
    try {
      const uid = auth.currentUser?.uid;
      if (!uid) { setInboxReminders([]); setUnreadCount(0); return; }
      await capturePresentedNotifications(uid);
      const items = await readNotificationInbox(uid);
      setInboxReminders(items);
      setUnreadCount(items.filter((item) => !item.read).length);
    } catch (error) {
      console.error("Dashboard notifications error:", error);
      Alert.alert("Notifications", "Could not load reminders. Please try again.");
    } finally {
      setNotificationLoading(false);
    }
  };

  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener(async (notification) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      try {
        await saveReceivedNotification(uid, notification);
        const items = await readNotificationInbox(uid);
        setUnreadCount(items.filter((item) => !item.read).length);
        if (notificationOpen) setInboxReminders(items);
      } catch (error) { console.warn("Notification inbox update:", error); }
    });
    return () => subscription.remove();
  }, [notificationOpen]);

  const markAllNotificationsRead = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    await markInboxRead(uid);
    const items = await readNotificationInbox(uid);
    setInboxReminders(items);
    setUnreadCount(items.filter((item) => !item.read).length);
  };

  const handleClearNotifications = () => {
    if (
      clearingNotifications ||
      notificationLoading
    ) {
      return;
    }

    const uid = auth.currentUser?.uid;

    if (!uid || inboxReminders.length === 0) {
      return;
    }

    Alert.alert(
      "Clear All Notifications?",
      "This will remove your received notifications. Your tasks and future scheduled reminders will not be affected.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Clear All",
          style: "destructive",
          onPress: async () => {
            if (auth.currentUser?.uid !== uid) {
              return;
            }

            setClearingNotifications(true);

            try {
              await clearNotificationInbox(uid);

              const items =
                await readNotificationInbox(uid);

              if (auth.currentUser?.uid !== uid) {
                return;
              }

              setInboxReminders(items);

              setUnreadCount(
                items.filter(
                  (item) => !item.read
                ).length
              );
            } catch (error) {
              console.warn(
                "Could not clear notifications:",
                error
              );

              Alert.alert(
                "Unable to Clear",
                "Could not clear your notifications. Please try again."
              );
            } finally {
              setClearingNotifications(false);
            }
          },
        },
      ]
    );
  };



  const showNotificationInfo = () => {
    setNotificationOpen(true);
    loadNotifications();
  };

  const openReminderTask = async (item) => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      Alert.alert("Sign in required", "Please sign in to view this task.");
      return;
    }

    try {
      await markInboxRead(uid, item.id);
      const items = await readNotificationInbox(uid);
      setInboxReminders(items);
      setUnreadCount(items.filter((entry) => !entry.read).length);
    } catch (error) {
      console.warn("Could not mark notification as read:", error);
    }

    // Daily summaries do not point to an individual task.
    if (!item.taskId) {
      setNotificationOpen(false);
      return;
    }

    try {
      // Check before navigating, so old reminders cannot open deleted tasks.
      const task = await fetchTaskById(String(item.taskId));
      if (!task || task.userId !== uid) {
        Alert.alert(
          "Task unavailable",
          "This task may have been deleted or is no longer accessible."
        );
        return;
      }

      setNotificationOpen(false);
      router.push(`/task/${encodeURIComponent(String(item.taskId))}`);
    } catch (error) {
      // Firestore can report permission-denied for a missing document,
      // depending on the app's security rules. Do not assume deletion.
      console.warn("Could not open notification task:", error);
      Alert.alert(
        "Task unavailable",
        "This task may have been deleted, or you may not have access to it."
      );
    }
  };

  const navigateToTasks = () => {
    router.push({
      pathname: "/(tabs)/tasks",
      params: {
        filter: "All",
        requestId: String(Date.now()),
      },
    });
  };

  const navigateToOverdueTasks = () => {
    router.push({
      pathname: "/(tabs)/tasks",
      params: {
        filter: "Overdue",
        requestId: String(Date.now()),
      },
    });
  };

  const navigateToAssistant = () => {
    router.push("/(tabs)/assistant");
  };
  const navigateToNotes = () => {
    router.push("/(tabs)/notes");
  };
  const navigateToCreateTask = () => {
    router.push("/create-task");
  };
  const formatUpcomingDate = (dateString) => {
    if (!dateString) {
      return "No date";
    }

    const [year, month, day] = dateString
      .split("-")
      .map(Number);

    const date = new Date(
      year,
      month - 1,
      day
    );

    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  };
  return (
    <ScreenContainer>
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.greetingContainer}>
            {loadingProfile ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Text style={styles.greeting}>
                  {greeting}, {firstName}!
                </Text>

                <Text style={styles.headerSubtitle}>
                  Let&apos;s make today productive.
                </Text>
              </>
            )}
          </View>

          <View style={styles.bellWrapper}>
            <TouchableOpacity
              style={styles.notificationButton}
              onPress={showNotificationInfo}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Notifications, ${unreadCount} unread`}
            >
              <Ionicons
                name="notifications-outline"
                size={24}
                color={colors.text}
              />
            </TouchableOpacity>
            {unreadCount > 0 && (
              <View style={styles.notificationBadge} pointerEvents="none">
                <Text style={styles.notificationBadgeText}>
                  {unreadCount > 9 ? "9+" : unreadCount}
                </Text>
              </View>
            )}
          </View>
        </View>


        <Modal
          visible={notificationOpen}
          transparent
          animationType="slide"
          onRequestClose={() =>
            setNotificationOpen(false)
          }
        >
          <View style={notificationStyles.overlay}>
            <View style={notificationStyles.sheet}>

              {/* Notification Header */}

              <View style={notificationStyles.header}>
                <View style={{ flex: 1 }}>
                  <Text style={notificationStyles.heading}>
                    Notifications
                  </Text>

                  <Text
                    style={notificationStyles.headerSubtitle}
                  >
                    {inboxReminders.filter(
                      (item) => !item.read
                    ).length} unread notifications
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() =>
                    setNotificationOpen(false)
                  }
                  accessibilityLabel="Close notifications"
                  style={notificationStyles.closeButton}
                >
                  <Ionicons
                    name="close"
                    size={24}
                    color={colors.text}
                  />
                </TouchableOpacity>
              </View>

              <Text style={notificationStyles.help}>
                Your received task reminders and daily
                summaries.
              </Text>

              {/* Notification Actions */}

              <View style={notificationStyles.actionRow}>
                <TouchableOpacity
                  disabled={
                    notificationLoading ||
                    clearingNotifications ||
                    !inboxReminders.some(
                      (item) => !item.read
                    )
                  }
                  onPress={markAllNotificationsRead}
                  style={[
                    notificationStyles.actionButton,
                    {
                      opacity: inboxReminders.some(
                        (item) => !item.read
                      ) ? 1 : 0.45,
                    },
                  ]}
                  accessibilityLabel="Mark all notifications as read"
                >
                  <Ionicons
                    name="checkmark-done-outline"
                    size={19}
                    color={colors.primary}
                  />

                  <Text
                    style={notificationStyles.actionText}
                  >
                    Mark all as read
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={
                    notificationLoading ||
                    clearingNotifications ||
                    inboxReminders.length === 0
                  }
                  onPress={handleClearNotifications}
                  accessibilityLabel="Clear all notifications"
                  style={[
                    notificationStyles.clearButton,
                    {
                      opacity:
                        inboxReminders.length === 0
                          ? 0.45
                          : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name="trash-outline"
                    size={18}
                    color={colors.error}
                  />

                  <Text
                    style={notificationStyles.clearText}
                  >
                    Clear All
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Notification List */}

              {notificationLoading ||
                clearingNotifications ? (
                <ActivityIndicator
                  color={colors.primary}
                  style={{ marginVertical: 30 }}
                />
              ) : (
                <ScrollView
                  style={notificationStyles.list}
                  showsVerticalScrollIndicator={false}
                >
                  <Text style={notificationStyles.section}>
                    Inbox ({inboxReminders.length})
                  </Text>

                  {/* Empty State */}

                  {inboxReminders.length === 0 && (
                    <View
                      style={notificationStyles.emptyContainer}
                    >
                      <View
                        style={notificationStyles.emptyIcon}
                      >
                        <Ionicons
                          name="notifications-off-outline"
                          size={34}
                          color={colors.primary}
                        />
                      </View>

                      <Text
                        style={notificationStyles.emptyTitle}
                      >
                        You're all caught up!
                      </Text>

                      <Text
                        style={notificationStyles.empty}
                      >
                        No notifications to display.
                        Future reminders will appear here.
                      </Text>
                    </View>
                  )}

                  {/* Received Notifications */}

                  {inboxReminders.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      activeOpacity={0.75}
                      onPress={() =>
                        openReminderTask(item)
                      }
                      accessibilityLabel={
                        `${item.read ? "Read" : "Unread"} notification: ${item.title}`
                      }
                      style={[
                        notificationStyles.item,
                        !item.read &&
                        notificationStyles.unreadItem,
                      ]}
                    >
                      <View
                        style={notificationStyles.itemRow}
                      >
                        {/* Notification Icon */}

                        <View
                          style={notificationStyles.itemIcon}
                        >
                          <Ionicons
                            name={
                              item.type === "daily-summary"
                                ? "calendar-outline"
                                : "alarm-outline"
                            }
                            size={21}
                            color={colors.primary}
                          />
                        </View>

                        {/* Notification Content */}

                        <View
                          style={notificationStyles.itemContent}
                        >
                          <Text
                            style={[
                              notificationStyles.itemTitle,
                              !item.read &&
                              notificationStyles.unreadTitle,
                            ]}
                          >
                            {item.title}
                          </Text>

                          <Text
                            style={[
                              notificationStyles.itemBody,
                              !item.read &&
                              notificationStyles.unreadBody,
                            ]}
                          >
                            {item.body}
                          </Text>

                          <Text
                            style={notificationStyles.itemTime}
                          >
                            {new Date(
                              item.receivedAt
                            ).toLocaleString()}
                          </Text>
                        </View>

                        {/* Unread Indicator */}

                        {!item.read && (
                          <View
                            style={notificationStyles.unreadDot}
                          />
                        )}
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}

              {/* Refresh Button */}

              <TouchableOpacity
                disabled={
                  notificationLoading ||
                  clearingNotifications
                }
                style={notificationStyles.refresh}
                onPress={loadNotifications}
              >
                <Ionicons
                  name="refresh-outline"
                  size={19}
                  color={colors.onPrimary}
                />

                <Text
                  style={notificationStyles.refreshText}
                >
                  Refresh Inbox
                </Text>
              </TouchableOpacity>

            </View>
          </View>
        </Modal>


        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <View>
              <Text style={styles.sectionLabel}>Today&apos;s Progress</Text>

              <Text style={styles.progressText}>
                {completedToday} of {todayTasks.length} tasks completed today
              </Text>
            </View>

            <Text style={styles.progressPercentage}>{progress}%</Text>
          </View>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${progress}%`,
                },
              ]}
            />
          </View>

          <View style={styles.summaryRow}>
            <SummaryItem
              icon="list-outline"
              value={todayTasks.length}
              label="Tasks Today"
            />

            <View style={styles.summaryDivider} />

            <SummaryItem
              icon="checkmark-circle-outline"
              value={completedToday}
              label="Completed"
            />

            <View style={styles.summaryDivider} />

            <SummaryItem
              icon="time-outline"
              value={pendingToday}
              label="Pending"
            />
          </View>
        </View>
        {overdueTasks.length > 0 && (
          <TouchableOpacity
            style={styles.overdueCard}
            activeOpacity={0.75}
            onPress={navigateToOverdueTasks}
            accessibilityRole="button"
            accessibilityLabel="View overdue tasks"
          >
            <View style={styles.overdueIcon}>
              <Ionicons
                name="warning-outline"
                size={22}
                color={colors.error}
              />
            </View>

            <View style={styles.overdueContent}>
              <Text style={styles.overdueTitle}>
                {overdueTasks.length === 1
                  ? "1 overdue task"
                  : `${overdueTasks.length} overdue tasks`}
              </Text>

              <Text style={styles.overdueText}>
                Some tasks have passed their due date. Tap to review them.
              </Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={20}
              color={colors.secondaryText}
            />
          </TouchableOpacity>
        )}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
        </View>

        <View style={styles.quickActionsRow}>
          <QuickAction
            icon="list-outline"
            label="Task List"
            onPress={navigateToTasks}
          />

          <QuickAction
            icon="mic-outline"
            label="Voice Task"
            onPress={navigateToAssistant}
          />

          <QuickAction
            icon="document-text-outline"
            label="Notes"
            onPress={navigateToNotes}
          />
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Today&apos;s Tasks</Text>

          <TouchableOpacity onPress={navigateToTasks}>
            <Text style={styles.viewAllText}>View All</Text>
          </TouchableOpacity>
        </View>

        {loadingTasks ? (
          <DashboardSkeleton colors={colors} count={3} />
        ) : todayTasks.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons
              name="checkmark-done-circle-outline"
              size={48}
              color={colors.secondaryText}
            />

            <Text style={styles.emptyTitle}>No tasks for today</Text>

            <Text style={styles.emptyText}>
              Add your first task and start organizing your day.
            </Text>

            <TouchableOpacity
              style={styles.emptyButton}
              onPress={navigateToCreateTask}
            >
              <Ionicons
                name="add"
                size={20}
                color={colors.onPrimary}
              />

              <Text style={styles.emptyButtonText}>Create Task</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.taskList}>
            {todayTasks.map((task) => (
              <TaskItem
                key={task.id}
                task={task}
                onPress={() =>
                  router.push(`/task/${task.id}`)
                }
              />
            ))}
          </View>
        )}


        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Upcoming Tasks
          </Text>

          <TouchableOpacity onPress={navigateToTasks}>
            <Text style={styles.viewAllText}>
              View All
            </Text>
          </TouchableOpacity>
        </View>

        {loadingTasks ? (
          <DashboardSkeleton colors={colors} count={2} />
        ) : upcomingTasks.length === 0 ? (
          <View style={styles.upcomingEmpty}>
            <Ionicons
              name="calendar-outline"
              size={28}
              color={colors.secondaryText}
            />

            <Text style={styles.upcomingEmptyTitle}>
              Nothing upcoming
            </Text>

            <Text style={styles.upcomingEmptyText}>
              Future tasks will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.upcomingList}>
            {upcomingTasks.map((task) => (
              <TouchableOpacity
                key={task.id}
                style={styles.upcomingCard}
                activeOpacity={0.75}
                onPress={() =>
                  router.push(`/task/${task.id}`)
                }
              >
                <View style={styles.upcomingDateBox}>
                  <Text style={styles.upcomingDateText}>
                    {formatUpcomingDate(
                      task.dueDate
                    )}
                  </Text>
                </View>

                <View style={styles.upcomingContent}>
                  <Text
                    style={styles.upcomingTitle}
                    numberOfLines={1}
                  >
                    {task.title}
                  </Text>

                  <View style={styles.upcomingMeta}>
                    {!!task.dueTime && (
                      <View
                        style={styles.upcomingMetaItem}
                      >
                        <Ionicons
                          name="time-outline"
                          size={14}
                          color={
                            colors.secondaryText
                          }
                        />

                        <Text
                          style={styles.upcomingMetaText}
                        >
                          {task.dueTime}
                        </Text>
                      </View>
                    )}

                    <View
                      style={styles.upcomingMetaItem}
                    >
                      <Ionicons
                        name="flag-outline"
                        size={14}
                        color={
                          colors.secondaryText
                        }
                      />

                      <Text
                        style={[
                          styles.upcomingMetaText,
                          {
                            textTransform:
                              "capitalize",
                          },
                        ]}
                      >
                        {task.priority || "medium"}
                      </Text>
                    </View>
                  </View>
                </View>

                <Ionicons
                  name="chevron-forward"
                  size={19}
                  color={colors.secondaryText}
                />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </ScreenContainer>

  );
}

function SummaryItem({ icon, value, label }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => make_styles(colors), [colors]);
  const notificationStyles = React.useMemo(() => make_notificationStyles(colors), [colors]);

  return (
    <View style={styles.summaryItem}>
      <Ionicons
        name={icon}
        size={22}
        color={colors.primary}
      />

      <Text style={styles.summaryValue}>{value}</Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

function QuickAction({ icon, label, onPress }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => make_styles(colors), [colors]);
  const notificationStyles = React.useMemo(() => make_notificationStyles(colors), [colors]);

  return (
    <TouchableOpacity
      style={styles.quickAction}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <View style={styles.quickActionIcon}>
        <Ionicons
          name={icon}
          size={25}
          color={colors.primary}
        />
      </View>

      <Text style={styles.quickActionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function TaskItem({ task, onPress }) {
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => make_styles(colors), [colors]);
  const notificationStyles = React.useMemo(() => make_notificationStyles(colors), [colors]);

  const priorityColor = {
    high: colors.high,
    medium: colors.medium,
    low: colors.low,
  }[task.priority];

  return (
    <TouchableOpacity
      style={styles.taskCard}
      activeOpacity={0.75}
      onPress={onPress}
    >
      <View
        style={[
          styles.checkbox,
          task.completed && styles.checkboxCompleted,
        ]}
      >
        {task.completed && (
          <Ionicons name="checkmark" size={16} color="#FFFFFF" />
        )}
      </View>

      <View style={styles.taskContent}>
        <Text
          style={[
            styles.taskTitle,
            task.completed && styles.taskTitleCompleted,
          ]}
        >
          {task.title}
        </Text>

        <View style={styles.taskDetails}>
          <View style={styles.taskTimeContainer}>
            <Ionicons
              name="time-outline"
              size={15}
              color={colors.secondaryText}
            />

            <Text style={styles.taskTime}>
              {task.dueTime || "No time set"}
            </Text>
          </View>

          <View
            style={[
              styles.priorityBadge,
              {
                backgroundColor: `${priorityColor}20`,
              },
            ]}
          >
            <View
              style={[
                styles.priorityDot,
                {
                  backgroundColor: priorityColor,
                },
              ]}
            />

            <Text
              style={[
                styles.priorityText,
                {
                  color: priorityColor,
                },
              ]}
            >
              {task.priority}
            </Text>
          </View>
        </View>
      </View>

      <Ionicons
        name="chevron-forward"
        size={20}
        color={colors.secondaryText}
      />
    </TouchableOpacity>
  );
}

const make_styles = (colors) => StyleSheet.create({
  upcomingList: {
    gap: 10,
  },

  upcomingCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Theme.radius.lg,
    backgroundColor: colors.surface,
  },

  upcomingDateBox: {
    minWidth: 58,
    paddingHorizontal: 8,
    paddingVertical: 9,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
  },

  upcomingDateText: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.primary,
  },

  upcomingContent: {
    flex: 1,
    marginHorizontal: 12,
  },

  upcomingTitle: {
    fontSize: Theme.fonts.body,
    fontWeight: "700",
    color: colors.text,
  },

  upcomingMeta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
    marginTop: 6,
  },

  upcomingMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  upcomingMetaText: {
    fontSize: 11,
    color: colors.secondaryText,
  },

  upcomingEmpty: {
    alignItems: "center",
    paddingVertical: 24,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Theme.radius.lg,
    backgroundColor: colors.surface,
  },

  upcomingEmptyTitle: {
    marginTop: 8,
    fontSize: Theme.fonts.body,
    fontWeight: "700",
    color: colors.text,
  },

  upcomingEmptyText: {
    marginTop: 4,
    fontSize: Theme.fonts.caption,
    color: colors.secondaryText,
  },

  overdueCard: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    padding: 15,
    borderRadius: Theme.radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.error,
  },

  overdueIcon: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    backgroundColor: `${colors.error}15`,
  },

  overdueContent: {
    flex: 1,
    marginHorizontal: 12,
  },

  overdueTitle: {
    fontSize: Theme.fonts.body,
    fontWeight: "700",
    color: colors.error,
  },

  overdueText: {
    marginTop: 3,
    fontSize: Theme.fonts.caption,
    lineHeight: 17,
    color: colors.secondaryText,
  },
  container: {
    width: "100%",
    maxWidth: 550,
    alignSelf: "center",
    paddingBottom: 32,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },

  greetingContainer: {
    flex: 1,
  },

  greeting: {
    fontSize: Theme.fonts.title,
    fontWeight: "700",
    color: colors.text,
  },

  headerSubtitle: {
    marginTop: 4,
    fontSize: Theme.fonts.body,
    color: colors.secondaryText,
  },

  bellWrapper: {
    position: "relative",
    marginRight: 3,
  },
  notificationBadge: {
    position: "absolute",
    top: -5,
    right: -6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    backgroundColor: "#EF5B45",
    borderWidth: 2,
    borderColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    elevation: 2,
  },
  notificationBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    textAlign: "center",
    includeFontPadding: false,
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },


  progressCard: {
    padding: 20,
    borderRadius: Theme.radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...Theme.shadows.card,
  },

  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  sectionLabel: {
    fontSize: Theme.fonts.subtitle,
    fontWeight: "700",
    color: colors.text,
  },

  progressText: {
    marginTop: 5,
    color: colors.secondaryText,
    fontSize: Theme.fonts.caption,
  },

  progressPercentage: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.primary,
  },

  progressTrack: {
    height: 9,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: colors.primaryLight,
    marginTop: 18,
    marginBottom: 22,
  },

  progressFill: {
    height: "100%",
    borderRadius: 10,
    backgroundColor: colors.primary,
  },

  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  summaryItem: {
    flex: 1,
    alignItems: "center",
  },

  summaryValue: {
    marginTop: 6,
    fontSize: 20,
    fontWeight: "700",
    color: colors.text,
  },

  summaryLabel: {
    marginTop: 2,
    fontSize: 11,
    textAlign: "center",
    color: colors.secondaryText,
  },

  summaryDivider: {
    width: 1,
    height: 46,
    backgroundColor: colors.border,
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 28,
    marginBottom: 14,
  },

  sectionTitle: {
    fontSize: Theme.fonts.subtitle,
    fontWeight: "700",
    color: colors.text,
  },

  viewAllText: {
    fontWeight: "600",
    color: colors.primary,
  },

  quickActionsRow: {
    flexDirection: "row",
    gap: 12,
  },

  quickAction: {
    flex: 1,
    minHeight: 104,
    alignItems: "center",
    justifyContent: "center",
    padding: 12,
    borderRadius: Theme.radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },

  quickActionIcon: {
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: colors.primaryLight,
  },

  quickActionLabel: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
    color: colors.text,
  },

  taskList: {
    gap: 12,
  },

  taskCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    borderRadius: Theme.radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },

  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.primary,
  },

  checkboxCompleted: {
    backgroundColor: colors.primary,
  },

  taskContent: {
    flex: 1,
    marginHorizontal: 12,
  },

  taskTitle: {
    fontSize: Theme.fonts.body,
    fontWeight: "600",
    color: colors.text,
  },

  taskTitleCompleted: {
    textDecorationLine: "line-through",
    color: colors.secondaryText,
  },

  taskDetails: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 9,
    gap: 12,
  },

  taskTimeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },

  taskTime: {
    fontSize: 12,
    color: colors.secondaryText,
  },

  priorityBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
  },

  priorityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  priorityText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
  },

  emptyState: {
    alignItems: "center",
    paddingVertical: 38,
    paddingHorizontal: 20,
    borderRadius: Theme.radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },

  emptyTitle: {
    marginTop: 14,
    fontSize: Theme.fonts.subtitle,
    fontWeight: "700",
    color: colors.text,
  },

  emptyText: {
    maxWidth: 280,
    marginTop: 7,
    textAlign: "center",
    lineHeight: 20,
    color: colors.secondaryText,
  },

  emptyButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 20,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Theme.radius.md,
    backgroundColor: colors.primary,
  },

  emptyButtonText: {
    fontWeight: "700",
    color: "#FFFFFF",
  },
  loadingTasksContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 28,
  },

  loadingTasksText: {
    fontSize: Theme.fonts.body,
    color: colors.secondaryText,
  },
});

const make_notificationStyles = (colors) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      justifyContent: "flex-end",
      backgroundColor: "rgba(0,0,0,0.45)",
    },

    sheet: {
      backgroundColor: colors.surface,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 20,
      paddingBottom: 28,
      maxHeight: "85%",
      minHeight: 340,
    },

    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },

    heading: {
      fontSize: 23,
      fontWeight: "800",
      color: colors.text,
    },

    headerSubtitle: {
      fontSize: 12,
      color: colors.secondaryText,
      marginTop: 4,
    },

    closeButton: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
    },

    help: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.secondaryText,
      marginTop: 12,
      marginBottom: 14,
    },

    actionRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      paddingBottom: 12,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    actionButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingVertical: 8,
    },

    actionText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },

    clearButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingVertical: 8,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.error,
    },

    clearText: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.error,
    },

    list: {
      flexGrow: 0,
      flexShrink: 1,
    },

    section: {
      fontSize: 13,
      color: colors.secondaryText,
      fontWeight: "700",
      marginTop: 16,
      marginBottom: 10,
    },

    item: {
      padding: 13,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      borderRadius: 14,
      marginBottom: 10,
    },

    unreadItem: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },

    itemRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 11,
    },

    itemIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
    },

    itemContent: {
      flex: 1,
    },

    itemTitle: {
      fontSize: 13,
      fontWeight: "400",
      color: colors.text,
      lineHeight: 19,
    },

    unreadTitle: {
      fontWeight: "800",
    },

    itemBody: {
      fontSize: 12,
      fontWeight: "400",
      color: colors.secondaryText,
      marginTop: 5,
      lineHeight: 18,
    },

    unreadBody: {
      fontWeight: "600",
      color: colors.text,
    },

    itemTime: {
      fontSize: 10,
      color: colors.secondaryText,
      marginTop: 8,
    },

    unreadDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: colors.primary,
      marginTop: 5,
    },

    emptyContainer: {
      alignItems: "center",
      paddingVertical: 28,
      paddingHorizontal: 16,
    },

    emptyIcon: {
      width: 70,
      height: 70,
      borderRadius: 35,
      backgroundColor: colors.primaryLight,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 14,
    },

    emptyTitle: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.text,
    },

    empty: {
      fontSize: 12,
      color: colors.secondaryText,
      textAlign: "center",
      lineHeight: 19,
      marginTop: 7,
    },

    refresh: {
      marginTop: 14,
      backgroundColor: colors.primary,
      borderRadius: 12,
      padding: 13,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 7,
    },

    refreshText: {
      color: colors.onPrimary,
      fontWeight: "700",
      fontSize: 13,
    },
  });

