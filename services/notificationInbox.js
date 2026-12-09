
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

const keyFor = (uid) =>
  `taskpilot:notification-inbox:${uid}`;

const clearedKeyFor = (uid) =>
  `taskpilot:notification-inbox-cleared:${uid}`;

const TYPES = [
  "task-reminder",
  "daily-summary",
];

const MAX_ITEMS = 200;

let queue = Promise.resolve();

// =============================================
// READ NOTIFICATION INBOX
// =============================================

export async function readNotificationInbox(uid) {
  if (!uid) return [];

  try {
    const parsed = JSON.parse(
      (await AsyncStorage.getItem(keyFor(uid))) ||
        "[]"
    );

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn(
      "Could not read notification inbox:",
      error
    );

    return [];
  }
}

// =============================================
// SAVE RECEIVED NOTIFICATION
// =============================================

export function saveReceivedNotification(
  uid,
  notification
) {
  const work = async () => {
    const request = notification?.request;
    const content = request?.content;
    const data = content?.data || {};

    if (
      !uid ||
      !request?.identifier ||
      data.userId !== uid ||
      !TYPES.includes(data.type)
    ) {
      return;
    }

    const id = String(request.identifier);

    const receivedAt =
      Number(notification.date) > 0
        ? Number(notification.date)
        : Date.now();

    // Prevent previously cleared notifications
    // from returning when the inbox is refreshed.

    const clearedAt = Number(
      (await AsyncStorage.getItem(
        clearedKeyFor(uid)
      )) || 0
    );

    if (receivedAt <= clearedAt) {
      return;
    }

    const items = await readNotificationInbox(uid);

    if (items.some((item) => item.id === id)) {
      return;
    }

    const next = [
      {
        id,
        title:
          content.title || "TaskPilot Reminder",
        body: content.body || "",
        taskId: data.taskId || null,
        type: data.type,
        receivedAt,
        read: false,
      },
      ...items,
    ].slice(0, MAX_ITEMS);

    await AsyncStorage.setItem(
      keyFor(uid),
      JSON.stringify(next)
    );
  };

  queue = queue.catch(() => {}).then(work);

  return queue;
}

// =============================================
// CAPTURE ANDROID NOTIFICATIONS
// =============================================

export async function capturePresentedNotifications(
  uid
) {
  if (!uid) return;

  const presented =
    await Notifications.getPresentedNotificationsAsync();

  for (const notification of presented) {
    await saveReceivedNotification(
      uid,
      notification
    );
  }
}

// =============================================
// MARK NOTIFICATIONS AS READ
// =============================================

export async function markInboxRead(
  uid,
  id = null
) {
  if (!uid) return;

  queue = queue.catch(() => {}).then(async () => {
    const items = await readNotificationInbox(uid);

    const next = items.map((item) =>
      id === null || item.id === id
        ? { ...item, read: true }
        : item
    );

    await AsyncStorage.setItem(
      keyFor(uid),
      JSON.stringify(next)
    );
  });

  return queue;
}

// =============================================
// CLEAR ALL RECEIVED NOTIFICATIONS
// =============================================

export function clearNotificationInbox(uid) {
  if (!uid) return Promise.resolve();

  const clearedAt = Date.now();

  queue = queue.catch(() => {}).then(async () => {
    const items = await readNotificationInbox(uid);

    // Preserve any notification delivered after
    // the user pressed Clear All.

    const remaining = items.filter(
      (item) =>
        Number(item.receivedAt) > clearedAt
    );

    // Save the clear timestamp and remaining inbox.

    await AsyncStorage.multiSet([
      [
        clearedKeyFor(uid),
        String(clearedAt),
      ],
      [
        keyFor(uid),
        JSON.stringify(remaining),
      ],
    ]);

    // Dismiss only received notifications belonging
    // to the current TaskPilot account.

    try {
      const presented =
        await Notifications.getPresentedNotificationsAsync();

      for (const notification of presented) {
        const request = notification?.request;
        const data = request?.content?.data || {};

        const deliveredAt = Number(
          notification.date
        );

        if (
          data.userId === uid &&
          TYPES.includes(data.type) &&
          deliveredAt > 0 &&
          deliveredAt <= clearedAt
        ) {
          await Notifications.dismissNotificationAsync(
            request.identifier
          );
        }
      }
    } catch (error) {
      console.warn(
        "Could not dismiss Android notifications:",
        error
      );
    }
  });

  return queue;
}

// =============================================
// REMOVE NOTIFICATIONS FOR A DELETED TASK
// =============================================

export function removeTaskFromNotificationInbox(
  uid,
  taskId
) {
  if (!uid || !taskId) {
    return Promise.resolve();
  }

  queue = queue.catch(() => {}).then(async () => {
    const items = await readNotificationInbox(uid);

    const next = items.filter(
      (item) =>
        String(item.taskId) !== String(taskId)
    );

    await AsyncStorage.setItem(
      keyFor(uid),
      JSON.stringify(next)
    );
  });

  return queue;
}

// =============================================
// CLEAR DELETED TASK NOTIFICATIONS
// =============================================

export async function clearDeletedTaskNotifications(
  uid,
  taskId
) {
  if (!uid || !taskId) return;

  await removeTaskFromNotificationInbox(
    uid,
    taskId
  );

  try {
    const presented =
      await Notifications.getPresentedNotificationsAsync();

    for (const notification of presented) {
      const data =
        notification.request.content.data || {};

      if (
        String(data.taskId) === String(taskId) &&
        data.userId === uid
      ) {
        await Notifications.dismissNotificationAsync(
          notification.request.identifier
        );
      }
    }
  } catch (error) {
    console.warn(
      "Could not dismiss Android notifications:",
      error
    );
  }
}
