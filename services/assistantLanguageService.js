
export function normalizeAssistantCommand(message) {
    let text = String(message || "").trim();

    // Remove trailing punctuation.
    text = text.replace(/[.!?]+$/, "");

    // CREATE TASK
    text = text.replace(
        /^(?:gumawa|gumawa ka|magdagdag|mag-add|i-add|i-create|mag-create|dagdagan)(?:\s+mo)?(?:\s+ako)?\s+(?:(?:ng|isang)\s+)*(?:task\s*)?(?:na\s+)?/i,
        "add task "
    );

    // REMINDERS
    text = text.replace(
        /^(?:paalalahanan|ipaalala|i-remind|remind)(?:\s+mo)?(?:\s+ako(?:ng)?)?(?:\s+me)?(?:\s+to)?(?:\s+na)?\s+/i,
        "add task "
    );

    // DELETE TASK
    text = text.replace(
        /^(?:burahin|tanggalin|alisin|i-delete|i-remove)(?:\s+mo)?\s+(?:ang\s+)?(?:task\s+)?(?:na\s+)?/i,
        "delete task "
    );

    // COMPLETE TASK
    text = text.replace(
        /^(?:tapos na|natapos ko na|nakumpleto ko na|kumpleto na|i-complete|i-mark as done)(?:\s+mo)?\s+(?:ang\s+)?(?:task\s+)?(?:na\s+)?/i,
        "complete "
    );

    // RESCHEDULE TASK
    if (/^(ilipat|i-move|i-reschedule|iusog)/i.test(text)) {
        text = text.replace(
            /^(?:ilipat|i-move|i-reschedule|iusog)(?:\s+mo)?\s+(?:ang\s+)?(?:task\s+)?(?:na\s+)?/i,
            "move "
        );

        text = text.replace(/\s+sa\s+/i, " to ");
    }

    // RENAME TASK
    text = text.replace(
        /^(?:palitan ang pangalan ng|palitan mo ang pangalan ng|i-rename)\s+(.+?)\s+(?:ng|bilang|to)\s+(.+)$/i,
        "rename $1 to $2"
    );

    // CHANGE PRIORITY
    text = text.replace(
        /^(?:gawing|gawin mong|i-set sa)\s+(high|medium|low)(?:\s+priority)?\s+(?:ang\s+)?(.+)$/i,
        "change $2 to $1 priority"
    );

    // READ / PRODUCTIVITY COMMANDS
    if (!/^(add|create|make|delete|remove|complete|finish|move|reschedule|rename|change|set)\s/i.test(text)) {

        if (/\b(unahin|prioritize|prayoridad)\b/i.test(text)) {
            return "What should I do first?";
        }

        if (/\b(magplano|plano|planuhin|i-plan)\b/i.test(text)) {
            return "Plan my day";
        }

        if (/\b(ilan|gaano karami)\b/i.test(text)) {
            return "How many tasks are left?";
        }

        if (/\b(overdue|late|lampas)\b/i.test(text)) {
            return "Do I have overdue tasks?";
        }

        if (/\b(tips?|payo|productivity)\b/i.test(text)) {
            return "Give me a productivity tip";
        }
    }

    // FILIPINO DATE EXPRESSIONS
    text = text
        .replace(/\bngayong araw\b/gi, "today")
        .replace(/\bngayon\b/gi, "today")
        .replace(/\bbukas\b/gi, "tomorrow")
        .replace(/\blinggo\b/gi, "Sunday")
        .replace(/\blunes\b/gi, "Monday")
        .replace(/\bmartes\b/gi, "Tuesday")
        .replace(/\bmiyerkules\b/gi, "Wednesday")
        .replace(/\bhuwebes\b/gi, "Thursday")
        .replace(/\bbiyernes\b/gi, "Friday")
        .replace(/\bsabado\b/gi, "Saturday");

    // FILIPINO SPOKEN NUMBERS
    const numbers = {
        una: 1,
        uno: 1,
        dos: 2,
        tres: 3,
        kuwatro: 4,
        kwatro: 4,
        singko: 5,
        sais: 6,
        siyete: 7,
        otso: 8,
        nuwebe: 9,
        diyes: 10,
        onse: 11,
        dose: 12,
    };

    text = text.replace(
        /\balas\s+([a-z]+)\b/gi,
        (match, word) => {
            const number = numbers[word.toLowerCase()];
            return number ? `at ${number}` : match;
        }
    );

    // FILIPINO TIME EXPRESSIONS
    text = text
        .replace(/\b(?:ng|nang)\s+at\s+/gi, "at ")
        .replace(/\b(?:ng|sa|nang)\s+umaga\b/gi, "AM")
        .replace(/\b(?:ng|sa|nang)\s+hapon\b/gi, "PM")
        .replace(/\b(?:ng|sa|nang)\s+gabi\b/gi, "PM")
        .replace(/\b(?:ng|sa)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/gi, "at $1");

    return text.replace(/\s+/g, " ").trim();
}
