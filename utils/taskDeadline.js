export function isTaskOverdue(task, now = new Date()) {
  if (!task || task.completed || !task.dueDate) {
    return false;
  }

  const dateMatch = String(task.dueDate).match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (!dateMatch) return false;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);

  const deadline = new Date(
    year,
    month - 1,
    day,
    23,
    59,
    59,
    999
  );

  if (
    deadline.getFullYear() !== year ||
    deadline.getMonth() !== month - 1 ||
    deadline.getDate() !== day
  ) {
    return false;
  }

  if (task.dueTime) {
    const normalized = String(task.dueTime)
      .replace(/\u202f|\u00a0/g, " ")
      .trim();

    const timeMatch = normalized.match(
      /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i
    );

    if (timeMatch) {
      let hours = Number(timeMatch[1]);
      const minutes = Number(timeMatch[2]);
      const period = timeMatch[3]?.toUpperCase();

      let validTime =
        hours >= 0 &&
        hours <= 23 &&
        minutes >= 0 &&
        minutes <= 59;

      if (period) {
        validTime =
          validTime &&
          hours >= 1 &&
          hours <= 12;

        hours =
          (hours % 12) +
          (period === "PM" ? 12 : 0);
      }

      if (validTime) {
        deadline.setHours(
          hours,
          minutes,
          0,
          0
        );
      }
    }
  }

  return deadline.getTime() < now.getTime();
}