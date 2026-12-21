import { DocType } from "../common/catalog";

/**
 * Pure rules of the group mode (no Telegram or database calls), kept apart so they can be unit-tested.
 * In a group the bot never reads ordinary chatter: it reacts only to its own commands, its buttons
 * and membership changes.
 */

export type GroupCommand =
  | "bayonnoma"
  | "hujjat"
  | "topshiriqlar"
  | "sozlamalar"
  | "yordam";

/** Command words accepted in a group → the group command they run. */
const GROUP_COMMAND_ALIASES: Record<string, GroupCommand> = {
  bayonnoma: "bayonnoma",
  minutes: "bayonnoma",
  hujjat: "hujjat",
  document: "hujjat",
  topshiriqlar: "topshiriqlar",
  tasks: "topshiriqlar",
  sozlamalar: "sozlamalar",
  settings: "sozlamalar",
  yordam: "yordam",
  help: "yordam",
  start: "yordam",
};

/** Commands shown in the group command menu (scope all_group_chats). */
export const GROUP_MENU: GroupCommand[] = [
  "bayonnoma",
  "hujjat",
  "topshiriqlar",
  "sozlamalar",
  "yordam",
];

/** Document drafted automatically by a group command (`hujjat` lets the requester pick one instead). */
export const COMMAND_DOC: Partial<Record<GroupCommand, DocType>> = {
  bayonnoma: "MEETING",
};

export const isGroupChat = (type?: string) =>
  type === "group" || type === "supergroup";

/**
 * Parses "/cmd", "/cmd@bot" or "/cmd@bot args". Returns null for ordinary text, unknown commands,
 * or a command addressed to another bot.
 */
export function parseGroupCommand(
  text: string | undefined,
  botUsername: string | undefined,
): GroupCommand | null {
  const m = /^\/([A-Za-z_]+)(?:@([A-Za-z0-9_]+))?(?:\s|$)/.exec(text ?? "");
  if (!m) return null;
  if (
    m[2] &&
    (!botUsername || m[2].toLowerCase() !== botUsername.toLowerCase())
  )
    return null;
  return GROUP_COMMAND_ALIASES[m[1].toLowerCase()] ?? null;
}

export type GroupUpdateKind =
  | "membership"
  | "migration"
  | "command"
  | "callback"
  | "ignore";

/** What the bot does with an update that comes from a group chat. */
export function classifyGroupUpdate(
  update: {
    my_chat_member?: unknown;
    callback_query?: unknown;
    message?: { text?: string; migrate_to_chat_id?: number };
  },
  botUsername: string | undefined,
): GroupUpdateKind {
  if (update.my_chat_member) return "membership";
  if (update.callback_query) return "callback";
  if (update.message?.migrate_to_chat_id) return "migration";
  if (parseGroupCommand(update.message?.text, botUsername)) return "command";
  return "ignore";
}

export type MemberRef = {
  id: string;
  fullName: string | null;
  telegramUsername: string | null;
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[ʻʼ’‘`']/g, "")
    .replace(/[^\p{L}\p{N}@_ ]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

/**
 * Matches the "responsible" text the AI extracted (e.g. "Karimov A.", "@ali_k", "katta leytenant Karimovga")
 * to one known group member. An exact @username wins; otherwise the member's surname (the last word of a two-word
 * name, or the only word) must begin an owner word, so Uzbek case endings such as "Karimovga" still match but a shared
 * first name ("Aziz") never assigns the task to the wrong person. Returns null when no member or more than one matches.
 */
export function matchAssignee(
  owner: string | null | undefined,
  members: MemberRef[],
): string | null {
  if (!owner?.trim() || !members.length) return null;
  const words = normalize(owner);
  const handles = words.filter((w) => w.startsWith("@")).map((w) => w.slice(1));
  if (handles.length) {
    const byHandle = members.filter(
      (m) =>
        m.telegramUsername &&
        handles.includes(m.telegramUsername.toLowerCase()),
    );
    if (byHandle.length === 1) return byHandle[0].id;
  }
  const plain = words.filter((w) => !w.startsWith("@"));
  const hits = members.filter((m) => {
    const surname = normalize(m.fullName ?? "").at(-1);
    return (
      !!surname &&
      surname.length >= 4 &&
      plain.some((w) => w.startsWith(surname))
    );
  });
  return hits.length === 1 ? hits[0].id : null;
}

/** Who may mark a group task done: the assignee, the person who created it, or a group administrator. */
export function canCompleteTask(
  task: { userId: string; assigneeId: string | null },
  actorUserId: string,
  actorIsGroupAdmin: boolean,
) {
  return (
    task.userId === actorUserId ||
    task.assigneeId === actorUserId ||
    actorIsGroupAdmin
  );
}
