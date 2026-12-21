import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { Context, Markup, Telegraf, session } from "telegraf";
import { Update } from "telegraf/types";
import { Group, TaskStatus, User } from "@prisma/client";
import { AuthService } from "../auth/auth.service";
import { LessonsService } from "../lessons/lessons.service";
import {
  FeatureLockedError,
  LimitReachedError,
  PlansService,
} from "../plans/plans.service";
import { AiService } from "../ai/ai.service";
import { TaskGateway } from "../realtime/task.gateway";
import { PrismaService } from "../prisma/prisma.service";
import { ExportsService } from "../exports/exports.service";
import {
  DocumentsService,
  NotApplicableError,
} from "../exports/documents.service";
import { TasksService } from "../tasks/tasks.service";
import {
  DOCUMENT_TEMPLATES,
  DocSection,
  RenderedDoc,
} from "../ai/document-templates";
import {
  DOC_TYPES,
  DocType,
  Lang,
  LANG_NAMES,
  LANGS,
  normalizeLang,
} from "../common/catalog";
import { allLabels, t } from "./i18n";
import { GroupsService } from "../groups/groups.service";
import {
  canCompleteTask,
  classifyGroupUpdate,
  COMMAND_DOC,
  GROUP_MENU,
  GroupCommand,
  isGroupChat,
  parseGroupCommand,
} from "./group-logic";

type BotSession = {
  chatLessonId?: string;
  awaiting?: "feedback" | "profile_position" | "profile_unit";
  /** Last "not applicable / failed" notice of document generation: replaced by the next attempt, never piles up. */
  docNotice?: number;
  /** Bot prompt being edited in place during the 2-step profile form. */
  profileMsgId?: number;
  /** Transient messages (menu taps, hints, menu screens) removed on the user's next message — keeps the chat short. */
  trash?: number[];
};
type BotContext = Context & {
  session: BotSession;
  state: {
    user: User;
    lang: Lang;
    /** Set for updates from a group chat (group mode). */ group?: Group;
  };
};
const PROGRESS_FRAMES = [
  "▰▱▱▱▱",
  "▰▰▱▱▱",
  "▰▰▰▱▱",
  "▰▰▰▰▱",
  "▰▰▰▰▰",
  "▱▰▰▰▰",
  "▱▱▰▰▰",
  "▱▱▱▰▰",
  "▱▱▱▱▰",
  "▱▱▱▱▱",
];

/** A material requested from a group: where to post the result and which document to draft automatically. */
type GroupRequest = {
  groupId: string;
  docType?: DocType;
  sourceMsgId: number;
  dedupeKey: string;
};
type DeliveryInfo = {
  chatId: number;
  loadingMsgId?: number;
  interval?: NodeJS.Timeout;
  group?: GroupRequest;
};
type Attachment = { fileId: string; size: number; mime: string; name: string };

const MAX_TG_FILE = 20 * 1024 * 1024;
const MENU_KEYS = [
  "btn.new",
  "btn.tasks",
  "btn.history",
  "btn.cabinet",
  "btn.profile",
  "btn.language",
  "btn.help",
  "btn.feedback",
];
const MENU_LABELS = new Set(MENU_KEYS.flatMap((k) => allLabels(k)));
const PREVIEW_CHARS = 500;
const FLAGS: Record<Lang, string> = { uz: "🇺🇿", en: "🇬🇧", ru: "🇷🇺" };
const FEATURE_NAMES: Record<string, Record<Lang, string>> = {
  tasks: {
    uz: "Topshiriqlar nazorati",
    en: "Task tracking",
    ru: "Контроль поручений",
  },
  chat: { uz: "Savol-javob", en: "Q&A", ru: "Вопросы и ответы" },
  translate: { uz: "Tarjima", en: "Translation", ru: "Перевод" },
  "export:PDF": { uz: "PDF eksport", en: "PDF export", ru: "Экспорт PDF" },
  "export:DOCX": { uz: "DOCX eksport", en: "DOCX export", ru: "Экспорт DOCX" },
  "export:TXT": { uz: "TXT eksport", en: "TXT export", ru: "Экспорт TXT" },
};

@Injectable()
export class BotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(BotService.name);
  private bot?: Telegraf<BotContext>;
  private readonly deliveries = new Map<string, DeliveryInfo>();
  /** user:lesson:type keys of documents being generated — a double tap must not start a second (paid) AI call. */
  private readonly generating = new Set<string>();
  /** chat:message:command of group requests in progress — the same message is not processed twice. */
  private readonly groupRequests = new Set<string>();
  private settingsCache: {
    at: number;
    maintenance: boolean;
    botEnabled: boolean;
    registration: boolean;
  } | null = null;

  constructor(
    private auth: AuthService,
    private lessons: LessonsService,
    private plans: PlansService,
    private ai: AiService,
    private gateway: TaskGateway,
    private prisma: PrismaService,
    private exportsService: ExportsService,
    private documents: DocumentsService,
    private tasks: TasksService,
    private groups: GroupsService,
  ) {}

  // ------------------------------------------------------------------ lifecycle
  async onModuleInit() {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    if (!token) {
      this.logger.warn("Telegram bot disabled: TELEGRAM_BOT_TOKEN is absent");
      return;
    }
    this.bot = new Telegraf<BotContext>(token);
    this.bot.use(
      session<BotSession, BotContext>({ defaultSession: () => ({}) }),
    );
    this.bot.use((ctx, next) => this.groupGate(ctx, next));
    this.bot.use((ctx, next) => this.identify(ctx, next));
    this.bot.use((ctx, next) => this.housekeeping(ctx, next));
    this.registerHandlers(this.bot);
    this.bot.catch((err, ctx) => {
      this.logger.error(
        `Bot error: ${err instanceof Error ? err.message : err}`,
      );
      void ctx.reply(t(ctx.state?.lang ?? "uz", "error")).catch(() => {});
    });

    // A delivery failure (user blocked the bot, chat not found…) must never become an unhandled rejection: Node would exit.
    const safe = (job: Promise<unknown>, lessonId: string) =>
      job.catch((err) =>
        this.logger.warn(
          `Delivery for ${lessonId} failed: ${err instanceof Error ? err.message : err}`,
        ),
      );
    this.gateway.events.on(
      "lesson.completed",
      ({ lessonId }: { lessonId: string }) =>
        void safe(this.deliverResult(lessonId), lessonId),
    );
    this.gateway.events.on(
      "lesson.failed",
      ({ lessonId }: { lessonId: string }) =>
        void safe(this.deliverFailure(lessonId), lessonId),
    );

    await this.registerCommands();

    const webhookUrl = process.env.BOT_WEBHOOK_URL;
    if (
      process.env.NODE_ENV === "production" &&
      process.env.BOT_MODE !== "polling" &&
      webhookUrl
    ) {
      await this.bot.telegram.setWebhook(webhookUrl, {
        secret_token: process.env.BOT_WEBHOOK_SECRET,
        drop_pending_updates: true,
      });
      this.logger.log("Telegram bot webhook registered");
    } else {
      this.bot
        .launch({ dropPendingUpdates: true })
        .catch((err) =>
          this.logger.error(
            `Bot launch error: ${err instanceof Error ? err.message : err}`,
          ),
        );
      this.logger.log("Telegram bot launched in polling mode");
    }
  }

  async onModuleDestroy() {
    for (const d of this.deliveries.values())
      if (d.interval) clearInterval(d.interval);
    this.bot?.stop("Application shutdown");
  }

  async handleUpdate(update: object) {
    await this.bot?.handleUpdate(update as Update);
  }

  private commands(lang: Lang) {
    return (
      [
        "start",
        "tasks",
        "history",
        "cabinet",
        "profile",
        "language",
        "help",
        "cancel",
      ] as const
    ).map((c) => ({ command: c, description: t(lang, `cmd.${c}`) }));
  }

  private groupCommands(lang: Lang) {
    return GROUP_MENU.map((c) => ({
      command: c,
      description: t(lang, `gcmd.${c}`),
    }));
  }

  /** Uzbek is the default menu for everyone; a user's own language choice is applied per chat (see the `lang:` action). */
  private async registerCommands() {
    const tg = this.bot!.telegram;
    await Promise.all([
      tg.setMyCommands(this.commands("uz")),
      tg.deleteMyCommands({ language_code: "ru" }),
      tg.deleteMyCommands({ language_code: "en" }),
      tg.setMyCommands(this.groupCommands("uz"), {
        scope: { type: "all_group_chats" },
      }),
    ]).catch((err) =>
      this.logger.warn(
        `setMyCommands failed: ${err instanceof Error ? err.message : err}`,
      ),
    );
  }

  // ------------------------------------------------------------------ middleware
  private async systemSettings() {
    if (this.settingsCache && Date.now() - this.settingsCache.at < 30_000)
      return this.settingsCache;
    const s = await this.prisma.systemSettings.findUnique({ where: { id: 1 } });
    this.settingsCache = {
      at: Date.now(),
      maintenance: !!s?.maintenanceMode,
      botEnabled: s?.botEnabled ?? true,
      registration: s?.registrationEnabled ?? true,
    };
    return this.settingsCache;
  }

  /** Resolves the user + language for every update and enforces block / maintenance / registration settings. */
  private async identify(ctx: BotContext, next: () => Promise<void>) {
    const from = ctx.from;
    if (!from || from.is_bot) return;
    const settings = await this.systemSettings();
    // In a group the bot does not post status notices for everyone to see; it only answers the button press.
    // In a group a button press gets a popup and a command gets a reply under it (never a silent drop).
    const notice = (text: string) =>
      ctx.state.group && ctx.callbackQuery
        ? ctx.answerCbQuery(text, { show_alert: true }).catch(() => {})
        : ctx.state.group && ctx.message
          ? ctx
              .reply(text, {
                reply_parameters: {
                  message_id: ctx.message.message_id,
                  allow_sending_without_reply: true,
                },
              })
              .catch(() => {})
          : ctx.reply(text).catch(() => {});
    if (settings.maintenance || !settings.botEnabled) {
      await notice(t("uz", "maintenance"));
      return;
    }
    const exists = await this.prisma.user.findUnique({
      where: { telegramId: BigInt(from.id) },
      select: { id: true },
    });
    if (!exists && !settings.registration) {
      await notice(t("uz", "maintenance"));
      return;
    }
    // Telegraf sets ctx.startPayload only inside bot.start(), which runs after this middleware — parse it here.
    const text = ctx.message && "text" in ctx.message ? ctx.message.text : "";
    const payload = text.startsWith("/start ") ? text.slice(7).trim() : "";
    const referralCode =
      !exists && payload.startsWith("ref_") ? payload.slice(4) : undefined;
    const user = await this.auth.upsertTelegramUser({
      telegramId: String(from.id),
      username: from.username,
      fullName: [from.first_name, from.last_name].filter(Boolean).join(" "),
      referralCode,
    });
    const lang = normalizeLang(user.language);
    if (!user.isActive) {
      await notice(t(lang, "blocked"));
      return;
    }
    ctx.state.user = user;
    ctx.state.lang = lang;
    if (ctx.state.group)
      void this.groups.touchMember(ctx.state.group.id, user.id).catch(() => {});
    return next();
  }

  /**
   * On every new user message: delete the previous transient messages, and leave any pending input mode
   * (profile form, feedback, Q&A) when the user taps a menu button, sends a command or a file — so a later
   * message is never mistaken for an answer to an old prompt.
   */
  private async housekeeping(ctx: BotContext, next: () => Promise<void>) {
    const msg = ctx.message as
      | { message_id: number; text?: string }
      | undefined;
    if (!msg || !ctx.chat || ctx.state.group) return next(); // never delete other people's messages in a group
    const chatId = ctx.chat.id;
    const old = ctx.session.trash ?? [];
    ctx.session.trash = [];
    if (old.length)
      void Promise.allSettled(
        old.map((id) => ctx.telegram.deleteMessage(chatId, id)),
      );
    const text = msg.text ?? "";
    const isMenu = MENU_LABELS.has(text);
    const isCommand = text.startsWith("/");
    const isMedia = !("text" in (ctx.message as object));
    if (isMenu || isCommand || isMedia) {
      if (
        ctx.session.awaiting?.startsWith("profile") &&
        ctx.session.profileMsgId
      )
        void ctx.telegram
          .deleteMessage(chatId, ctx.session.profileMsgId)
          .catch(() => {});
      ctx.session.awaiting = undefined;
      ctx.session.profileMsgId = undefined;
      ctx.session.chatLessonId = undefined;
    }
    if (isMenu || isCommand) ctx.session.trash.push(msg.message_id);
    return next();
  }

  /** Sends a transient reply (deleted on the user's next message). */
  private async eph(ctx: any, text: string, extra: object = {}) {
    const m = await ctx.reply(text, extra);
    (ctx.session.trash ??= []).push(m.message_id);
    return m;
  }

  /** Edits the current card in place; falls back to a new message when editing is impossible. */
  private async showView(
    ctx: any,
    text: string,
    keyboard: ReturnType<typeof Markup.inlineKeyboard>,
  ) {
    try {
      await ctx.editMessageText(text, { parse_mode: "HTML", ...keyboard });
    } catch (err) {
      if (String((err as Error)?.message).includes("not modified"))
        return ctx
          .editMessageReplyMarkup(keyboard.reply_markup)
          .catch(() => {});
      return ctx.reply(text, { parse_mode: "HTML", ...keyboard });
    }
  }

  private backTo(lang: Lang, lessonId: string) {
    return Markup.inlineKeyboard([
      [Markup.button.callback(t(lang, "a.back"), `view:${lessonId}`)],
    ]);
  }

  // ------------------------------------------------------------------ keyboards
  private menu(lang: Lang) {
    return Markup.keyboard([
      [t(lang, "btn.new"), t(lang, "btn.tasks")],
      [t(lang, "btn.history"), t(lang, "btn.cabinet")],
      [t(lang, "btn.profile"), t(lang, "btn.language")],
      [t(lang, "btn.help"), t(lang, "btn.feedback")],
    ]).resize();
  }

  private langKeyboard() {
    return Markup.inlineKeyboard([
      LANGS.map((l) =>
        Markup.button.callback(`${FLAGS[l]} ${LANG_NAMES[l]}`, `lang:${l}`),
      ),
    ]);
  }

  /** Compact by default (main action first); «⋯ Boshqa» expands to the full set. */
  private resultActions(
    lang: Lang,
    id: string,
    returnPage?: number,
    full = false,
  ) {
    const last = returnPage
      ? Markup.button.callback(t(lang, "a.back"), `hist:page:${returnPage}`)
      : Markup.button.callback(t(lang, "a.close"), "close");
    if (!full) {
      return Markup.inlineKeyboard([
        [Markup.button.callback(t(lang, "a.docs"), `docs:${id}`)],
        [
          Markup.button.callback(t(lang, "a.docx"), `export:DOCX:${id}`),
          Markup.button.callback(t(lang, "a.pdf"), `export:PDF:${id}`),
        ],
        [Markup.button.callback(t(lang, "a.more"), `more:${id}`), last],
      ]);
    }
    const rows = [
      [Markup.button.callback(t(lang, "a.docs"), `docs:${id}`)],
      [
        Markup.button.callback(t(lang, "a.summary"), `summary:${id}`),
        Markup.button.callback(t(lang, "a.tasks"), `actions:${id}`),
      ],
      [
        Markup.button.callback(t(lang, "a.copy"), `copy:${id}`),
        Markup.button.callback(t(lang, "a.script"), `script:${id}`),
      ],
      [
        Markup.button.callback(t(lang, "a.chat"), `chat:${id}`),
        Markup.button.callback(t(lang, "a.translate"), `trm:${id}`),
      ],
      [Markup.button.callback(t(lang, "a.back"), `view:${id}`)],
    ];
    return Markup.inlineKeyboard(rows);
  }

  private async docPicker(lang: Lang, userId: string, lessonId: string) {
    const limits = await this.plans.getLimits(userId);
    const rows = DOC_TYPES.map((type) => {
      const tpl = DOCUMENT_TEMPLATES[type];
      const locked = !limits.features.has(`doc:${type}`);
      return [
        Markup.button.callback(
          `${locked ? "🔒" : tpl.emoji} ${tpl.name[lang]}`,
          `doc:${type}:${lessonId}`,
        ),
      ];
    });
    rows.push([Markup.button.callback(t(lang, "a.back"), `view:${lessonId}`)]);
    return Markup.inlineKeyboard(rows);
  }

  private docActions(
    lang: Lang,
    type: DocType,
    lessonId: string,
    hasTasks: boolean,
  ) {
    const rows = [
      [
        Markup.button.callback(
          t(lang, "a.docx"),
          `dexp:DOCX:${type}:${lessonId}`,
        ),
        Markup.button.callback(
          t(lang, "a.pdf"),
          `dexp:PDF:${type}:${lessonId}`,
        ),
      ],
      [
        Markup.button.callback(t(lang, "a.regen"), `doc:${type}:${lessonId}`),
        Markup.button.callback(t(lang, "a.back"), `docs:${lessonId}`),
      ],
    ];
    if (hasTasks)
      rows.unshift([
        Markup.button.callback(t(lang, "a.open_tasks"), "cmd:tasks"),
      ]);
    return Markup.inlineKeyboard(rows);
  }

  private adminContact(lang: Lang) {
    const admin = process.env.ADMIN_TELEGRAM_USERNAME?.replace(/^@/, "");
    return admin
      ? Markup.inlineKeyboard([
          [
            Markup.button.url(
              t(lang, "locked.contact"),
              `https://t.me/${admin}`,
            ),
          ],
        ])
      : undefined;
  }

  /**
   * Sends a user's feedback to the team member set by FEEDBACK_TELEGRAM_USERNAME (default @Musayev_Doniyor).
   * The Bot API cannot message by username, so the recipient must have started the bot (be a known user).
   */
  private async forwardFeedback(ctx: any, user: User, text: string) {
    const username = (
      process.env.FEEDBACK_TELEGRAM_USERNAME || "Musayev_Doniyor"
    ).replace(/^@/, "");
    const recipient = await this.prisma.user.findFirst({
      where: { telegramUsername: { equals: username, mode: "insensitive" } },
      select: { telegramId: true },
    });
    if (!recipient?.telegramId) {
      this.logger.warn(
        `Feedback not forwarded: @${username} has not started the bot`,
      );
      return;
    }
    const name = this.esc(user.fullName || "—");
    const lines = [
      "💬 <b>Yangi fikr-mulohaza</b>",
      "",
      `👤 <a href="tg://user?id=${ctx.from.id}">${name}</a>${user.telegramUsername ? ` · @${this.esc(user.telegramUsername)}` : ""}`,
      `🆔 <code>${ctx.from.id}</code> · 🌐 ${user.language.toUpperCase()}`,
    ];
    const job = [user.position, user.unit]
      .filter(Boolean)
      .map((s) => this.esc(String(s)))
      .join(" · ");
    if (job) lines.push(`💼 ${job}`);
    lines.push(
      `🕒 ${new Date().toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", dateStyle: "short", timeStyle: "short" })}`,
    );
    lines.push("", `<blockquote>${this.esc(text.slice(0, 3500))}</blockquote>`);
    await ctx.telegram.sendMessage(
      recipient.telegramId.toString(),
      lines.join("\n"),
      { parse_mode: "HTML", link_preview_options: { is_disabled: true } },
    );
  }

  // ------------------------------------------------------------------ handlers
  private registerHandlers(bot: Telegraf<BotContext>) {
    // Group updates that passed the gate never reach the private-chat handlers below.
    bot.use((ctx, next) => (ctx.state.group ? this.handleGroup(ctx) : next()));
    bot.command(["bayonnoma", "hujjat", "sozlamalar"], (ctx) =>
      this.eph(ctx, t(ctx.state.lang, "g.private_only")),
    );
    bot.command("yordam", (ctx) =>
      this.eph(ctx, t(ctx.state.lang, "help"), { parse_mode: "HTML" }),
    );
    bot.start((ctx) => this.welcome(ctx));
    bot.help((ctx) =>
      this.eph(ctx, t(ctx.state.lang, "help"), { parse_mode: "HTML" }),
    );
    bot.command(["tasks", "topshiriqlar"], (ctx) => this.showTasks(ctx));
    bot.command("history", (ctx) => this.renderHistory(ctx, 1, false));
    bot.command(["cabinet", "stats"], (ctx) => this.cabinet(ctx));
    bot.command("profile", (ctx) => this.profile(ctx));
    bot.command("language", (ctx) =>
      this.eph(ctx, t(ctx.state.lang, "lang.choose"), this.langKeyboard()),
    );
    bot.command("referral", (ctx) => this.referral(ctx));
    bot.command("cancel", (ctx) =>
      this.eph(ctx, t(ctx.state.lang, "cancelled"), this.menu(ctx.state.lang)),
    );

    bot.hears(allLabels("btn.new"), (ctx) =>
      this.eph(ctx, t(ctx.state.lang, "send.prompt")),
    );
    bot.hears(allLabels("btn.tasks"), (ctx) => this.showTasks(ctx));
    bot.hears(allLabels("btn.history"), (ctx) =>
      this.renderHistory(ctx, 1, false),
    );
    bot.hears(allLabels("btn.cabinet"), (ctx) => this.cabinet(ctx));
    bot.hears(allLabels("btn.profile"), (ctx) => this.profile(ctx));
    bot.hears(allLabels("btn.language"), (ctx) =>
      this.eph(ctx, t(ctx.state.lang, "lang.choose"), this.langKeyboard()),
    );
    bot.hears(allLabels("btn.help"), (ctx) =>
      this.eph(ctx, t(ctx.state.lang, "help"), { parse_mode: "HTML" }),
    );
    bot.hears(allLabels("btn.feedback"), (ctx) => {
      ctx.session.awaiting = "feedback";
      return this.eph(ctx, t(ctx.state.lang, "feedback.prompt"));
    });

    bot.on("contact", async (ctx) => {
      // Only the sender's own number is accepted; forwarded contact cards are ignored.
      if (ctx.message.contact.user_id !== ctx.from.id) return;
      await this.auth.upsertTelegramUser({
        telegramId: String(ctx.from.id),
        phone: ctx.message.contact.phone_number,
      });
      await ctx.reply("✅", this.menu(ctx.state.lang));
    });

    bot.on("text", (ctx) => this.handleText(ctx));
    bot.on(
      ["voice", "audio", "video", "video_note", "photo", "document"],
      (ctx) => this.handleMedia(ctx),
    );
    bot.on("callback_query", (ctx) => this.handleAction(ctx));
  }

  private async welcome(ctx: any) {
    const { user, lang } = ctx.state;
    const d = await this.plans.dashboard(user.id);
    const minutes = Math.max(
      0,
      d.usage.mediaMinutes[1] - d.usage.mediaMinutes[0],
    );
    await ctx.reply(
      t(lang, "start.welcome", {
        name: this.esc(user.fullName || "👮"),
        minutes,
      }),
      { parse_mode: "HTML", ...this.menu(lang) },
    );
  }

  private async handleText(ctx: any) {
    const text: string = ctx.message.text;
    if (text.startsWith("/")) return;
    const { user, lang } = ctx.state as { user: User; lang: Lang };

    if (ctx.session.awaiting === "feedback") {
      ctx.session.awaiting = undefined;
      await this.prisma.activityLog
        .create({
          data: {
            action: "USER_FEEDBACK",
            entity: "USER",
            entityId: user.id,
            details: {
              telegramId: String(ctx.from.id),
              text: text.slice(0, 2000),
            },
          },
        })
        .catch(() => null);
      void this.forwardFeedback(ctx, user, text).catch((err) =>
        this.logger.warn(`Feedback forward failed: ${(err as Error)?.message}`),
      );
      return this.eph(ctx, t(lang, "feedback.thanks"), this.menu(lang));
    }

    if (
      ctx.session.awaiting === "profile_position" ||
      ctx.session.awaiting === "profile_unit"
    ) {
      const field =
        ctx.session.awaiting === "profile_position" ? "position" : "unit";
      await this.prisma.user.update({
        where: { id: user.id },
        data: { [field]: text.trim().slice(0, 120) || null },
      });
      await ctx.deleteMessage().catch(() => {}); // the answer is shown inside the profile card instead
      return this.profileStep(ctx, field === "position" ? 2 : 3);
    }

    if (ctx.session.chatLessonId)
      return this.answerQuestion(ctx, ctx.session.chatLessonId, text);

    if (text.trim().length < 40) return this.eph(ctx, t(lang, "text.short"));

    // Typed or pasted text becomes a material just like a recording.
    let progress: Awaited<ReturnType<BotService["startProgress"]>> | undefined;
    try {
      progress = await this.startProgress(ctx, t(lang, "media.received"));
      const title = text.trim().split("\n")[0].slice(0, 60);
      const lesson = await this.lessons.createTextLesson(user.id, title, text);
      this.deliveries.set(lesson.id, {
        chatId: ctx.chat.id,
        loadingMsgId: progress.msgId,
        interval: progress.interval,
      });
    } catch (err) {
      await progress?.stop();
      return this.replyError(ctx, err);
    }
  }

  /** The file of a Telegram message (voice, audio, video, video note, document or photo), or null. */
  private attachmentOf(m: any): Attachment | null {
    if (!m) return null;
    const a =
      m.voice ||
      m.audio ||
      m.video ||
      m.video_note ||
      m.document ||
      m.photo?.at(-1);
    if (!a?.file_id) return null;
    const mime =
      m.document?.mime_type ||
      (m.photo
        ? "image/jpeg"
        : m.voice
          ? "audio/ogg"
          : m.video || m.video_note
            ? m.video?.mime_type || "video/mp4"
            : m.audio?.mime_type || "audio/mpeg");
    const name =
      m.document?.file_name ||
      m.audio?.file_name ||
      m.video?.file_name ||
      (m.photo
        ? "Rasm.jpg"
        : m.video || m.video_note
          ? "Video.mp4"
          : m.voice
            ? "Ovozli_xabar.ogg"
            : "Audio.mp3");
    return { fileId: a.file_id, size: a.file_size || 0, mime, name };
  }

  private async download(ctx: any, attachment: Attachment) {
    const link = await ctx.telegram.getFileLink(attachment.fileId);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60_000);
    const response = await fetch(link.href, {
      signal: controller.signal,
    }).finally(() => clearTimeout(timeout));
    if (!response.ok) throw new Error("Telegram download failed");
    const buffer = Buffer.from(await response.arrayBuffer());
    return {
      buffer,
      originalname: attachment.name,
      mimetype: attachment.mime,
      size: buffer.length,
    } as Express.Multer.File;
  }

  private async handleMedia(ctx: any) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const attachment = this.attachmentOf(ctx.message);
    if (!attachment) return;
    if (attachment.size > MAX_TG_FILE)
      return ctx.reply(t(lang, "media.too_big"), { parse_mode: "HTML" });

    let progress: Awaited<ReturnType<BotService["startProgress"]>> | undefined;
    try {
      progress = await this.startProgress(ctx, t(lang, "media.received"));
      const lesson = await this.lessons.createUpload(
        user.id,
        await this.download(ctx, attachment),
      );
      this.deliveries.set(lesson.id, {
        chatId: ctx.chat.id,
        loadingMsgId: progress.msgId,
        interval: progress.interval,
      });
    } catch (err) {
      await progress?.stop();
      return this.replyError(ctx, err);
    }
  }

  /**
   * Live "skeleton" for long operations: sends the message with an animated bar, then every 4 s
   * refreshes the bar + elapsed seconds and the Telegram chat action. Caller clears the interval and deletes the message.
   */
  private async startProgress(
    ctx: any,
    html: string,
    action: "typing" | "upload_document" = "typing",
  ) {
    const chatId: number = ctx.chat.id;
    const msg = await ctx.reply(`${html}\n\n${PROGRESS_FRAMES[0]}`, {
      parse_mode: "HTML",
    });
    const started = Date.now();
    let i = 0;
    void ctx.sendChatAction(action).catch(() => {});
    const interval = setInterval(() => {
      i++;
      void ctx.sendChatAction(action).catch(() => {});
      const sec = Math.round((Date.now() - started) / 1000);
      void this.bot?.telegram
        .editMessageText(
          chatId,
          msg.message_id,
          undefined,
          `${html}\n\n${PROGRESS_FRAMES[i % PROGRESS_FRAMES.length]}  <i>${sec} s</i>`,
          { parse_mode: "HTML" },
        )
        .catch(() => {});
    }, 4000);
    return {
      msgId: msg.message_id as number,
      interval,
      stop: () => {
        clearInterval(interval);
        return ctx.deleteMessage(msg.message_id).catch(() => {});
      },
    };
  }

  private async replyError(ctx: any, err: unknown) {
    const lang: Lang = ctx.state?.lang ?? "uz";
    if (err instanceof FeatureLockedError) {
      const f = err.feature;
      const docType = f.startsWith("doc:") ? (f.slice(4) as DocType) : null;
      const feature = docType
        ? DOCUMENT_TEMPLATES[docType]?.name[lang]
        : (FEATURE_NAMES[f]?.[lang] ?? f);
      return ctx.reply(t(lang, "locked", { feature }), {
        parse_mode: "HTML",
        ...(this.adminContact(lang) ?? {}),
      });
    }
    if (err instanceof NotApplicableError) {
      return ctx.reply(
        t(lang, "doc.not_applicable", {
          name: DOCUMENT_TEMPLATES[err.docType]?.name[lang] ?? err.docType,
        }),
        { parse_mode: "HTML" },
      );
    }
    if (err instanceof LimitReachedError) {
      return ctx.reply(
        t(lang, "limit", { resource: t(lang, `res.${err.resource}`) }),
        { parse_mode: "HTML", ...(this.adminContact(lang) ?? {}) },
      );
    }
    this.logger.error(
      `Bot action failed: ${err instanceof Error ? err.message : err}`,
    );
    return ctx.reply(t(lang, "error"));
  }

  // ------------------------------------------------------------------ callbacks
  private async handleAction(ctx: any) {
    const data: string | undefined = ctx.callbackQuery?.data;
    if (!data) return;
    await ctx.answerCbQuery().catch(() => {});
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const parts = data.split(":");

    try {
      switch (parts[0]) {
        case "lang": {
          const next = normalizeLang(parts[1]);
          await this.prisma.user.update({
            where: { id: user.id },
            data: { language: next },
          });
          if (ctx.chat)
            await ctx.telegram
              .setMyCommands(this.commands(next), {
                scope: { type: "chat", chat_id: ctx.chat.id },
              })
              .catch(() => {});
          await ctx.deleteMessage().catch(() => {});
          ctx.state.lang = next;
          return this.eph(ctx, t(next, "lang.set"), this.menu(next));
        }
        case "chatoff":
          ctx.session.chatLessonId = undefined;
          return ctx.deleteMessage().catch(() => {});
        case "prof":
          if (parts[1] === "edit") return this.profileStep(ctx, 1, true);
          if (parts[1] === "skip")
            return this.profileStep(
              ctx,
              ctx.session.awaiting === "profile_position" ? 2 : 3,
              true,
            );
          return this.profileStep(ctx, 3, true); // cancel
        case "close":
          return ctx.deleteMessage().catch(() => {});
        case "cmd":
          return parts[1] === "tasks" ? this.showTasks(ctx) : undefined;
        case "hist":
          return parts[1] === "page"
            ? this.renderHistory(ctx, Number(parts[2]) || 1, true)
            : this.renderHistoryItem(ctx, parts[2], Number(parts[3]) || 1);
        case "task": {
          await this.tasks.setStatus(user.id, parts[2], TaskStatus.DONE);
          await ctx.answerCbQuery(t(lang, "tasks.done")).catch(() => {});
          return this.showTasks(ctx, true);
        }
      }

      // Everything below targets one of the user's materials.
      const action = parts[0];
      const lessonId = parts.at(-1)!;
      const lesson = await this.lessons
        .getOwned(user.id, lessonId)
        .catch(() => null);
      if (!lesson) return ctx.reply(t(lang, "not_found"));
      if (lesson.status !== "COMPLETED")
        return ctx.reply(t(lang, "doc.not_ready"));
      const a = (lesson.analysis ?? {}) as any;
      const transcript: string = a.transcript || lesson.rawTranscript || "";

      switch (action) {
        case "view":
          return this.showView(
            ctx,
            this.mainCard(lesson, lang),
            this.resultActions(lang, lessonId),
          );
        case "more":
          return ctx
            .editMessageReplyMarkup(
              this.resultActions(lang, lessonId, undefined, true).reply_markup,
            )
            .catch(() =>
              ctx.reply(
                "👇",
                this.resultActions(lang, lessonId, undefined, true),
              ),
            );
        case "docs":
          return ctx
            .editMessageReplyMarkup(
              (await this.docPicker(lang, user.id, lessonId)).reply_markup,
            )
            .catch(async () =>
              ctx.reply(t(lang, "doc.choose"), {
                parse_mode: "HTML",
                ...(await this.docPicker(lang, user.id, lessonId)),
              }),
            );
        case "doc":
          return this.generateDocument(ctx, parts[1] as DocType, lessonId);
        case "dexp": {
          void ctx.sendChatAction("upload_document").catch(() => {});
          const output = await this.exportsService.exportDocument(
            user.id,
            lessonId,
            parts[2] as DocType,
            parts[1] as "PDF" | "DOCX",
          );
          return ctx.replyWithDocument({
            source: output.content,
            filename: output.filename,
          });
        }
        case "export": {
          void ctx.sendChatAction("upload_document").catch(() => {});
          const output = await this.exportsService.generate(
            user.id,
            lessonId,
            parts[1] as "PDF" | "DOCX" | "TXT",
          );
          return ctx.replyWithDocument({
            source: output.content,
            filename: output.filename,
          });
        }
        case "summary": {
          const points = (a.keyPoints ?? [])
            .map((x: string) => `• ${this.esc(x)}`)
            .join("\n");
          const body = [
            a.executiveSummary ? this.esc(a.executiveSummary) : "",
            points,
          ]
            .filter(Boolean)
            .join("\n\n");
          return this.showView(
            ctx,
            body
              ? `${t(lang, "summary.title")}\n\n${body}`.slice(0, 4000)
              : t(lang, "summary.none"),
            this.backTo(lang, lessonId),
          );
        }
        case "actions": {
          const items: string[] = a.actionItems ?? [];
          return this.showView(
            ctx,
            items.length
              ? `${t(lang, "result.actions")}\n\n${items.map((x) => `▫️ ${this.esc(x)}`).join("\n")}`.slice(
                  0,
                  4000,
                )
              : t(lang, "actions.none"),
            this.backTo(lang, lessonId),
          );
        }
        case "copy":
          return this.showView(
            ctx,
            `${t(lang, "result.text")}\n<pre>${this.esc(transcript.slice(0, 3700) || "—")}</pre>${transcript.length > 3700 ? `\n${t(lang, "result.cut")}` : ""}`,
            this.backTo(lang, lessonId),
          );
        case "script":
          return this.showView(
            ctx,
            this.esc(this.transliterate(transcript).slice(0, 3900)) || "—",
            this.backTo(lang, lessonId),
          );
        case "chat":
          await this.plans.assertCapability(user.id, "chat");
          ctx.session.chatLessonId = lessonId;
          return this.eph(ctx, t(lang, "chat.on"), {
            parse_mode: "HTML",
            ...Markup.inlineKeyboard([
              [Markup.button.callback(t(lang, "chat.exit"), "chatoff")],
            ]),
          });
        case "trm":
          return this.showView(
            ctx,
            t(lang, "translate.choose"),
            Markup.inlineKeyboard([
              ...LANGS.map((l) => [
                Markup.button.callback(
                  `${FLAGS[l]} ${LANG_NAMES[l]}`,
                  `tr:${l}:${lessonId}`,
                ),
              ]),
              [Markup.button.callback(t(lang, "a.back"), `view:${lessonId}`)],
            ]),
          );
        case "tr": {
          await this.plans.assertCapability(user.id, "translate");
          const target = LANG_NAMES[normalizeLang(parts[1])];
          const plan = await this.plans.effectivePlan(user.id);
          const progress = await this.startProgress(
            ctx,
            t(lang, "translate.progress", { lang: target }),
          );
          const translated = await this.ai
            .translate(transcript, target, plan.aiModel)
            .finally(() => progress.stop());
          return this.showView(
            ctx,
            `🌍 <b>${target}</b>\n\n${this.esc(translated.slice(0, 3800))}`,
            this.backTo(lang, lessonId),
          );
        }
      }
    } catch (err) {
      return this.replyError(ctx, err);
    }
  }

  private async generateDocument(ctx: any, type: DocType, lessonId: string) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const tpl = DOCUMENT_TEMPLATES[type];
    if (!tpl) return;
    const key = `${user.id}:${lessonId}:${type}`;
    if (this.generating.has(key)) return; // already in progress (double tap)
    this.generating.add(key);
    // Only one notice per user at a time: the previous "not applicable" message is replaced.
    if (ctx.session.docNotice)
      void ctx.telegram
        .deleteMessage(ctx.chat.id, ctx.session.docNotice)
        .catch(() => {});
    ctx.session.docNotice = undefined;
    const progress = await this.startProgress(
      ctx,
      t(lang, "doc.generating", { name: tpl.name[lang] }),
    );
    try {
      const result = await this.documents.generate(user.id, lessonId, type);
      await progress.stop();
      // One message per document: header + card (+ disclaimer and actions on the last chunk).
      const chunks = this.renderCard(result.rendered, lang);
      chunks[0] = `${t(lang, "doc.ready", { name: tpl.name[lang], tasks: result.tasksCreated })}\n\n${chunks[0]}`;
      chunks[chunks.length - 1] += `\n\n${t(lang, "doc.disclaimer")}`;
      for (const [i, chunk] of chunks.entries()) {
        await ctx.reply(chunk.slice(0, 4096), {
          parse_mode: "HTML",
          ...(i === chunks.length - 1
            ? this.docActions(lang, type, lessonId, result.tasksCreated > 0)
            : {}),
        });
      }
    } catch (err) {
      await progress.stop();
      if (err instanceof NotApplicableError) {
        const m = await this.eph(
          ctx,
          t(lang, "doc.not_applicable", { name: tpl.name[lang] }),
          { parse_mode: "HTML" },
        );
        ctx.session.docNotice = m.message_id;
        return;
      }
      return this.replyError(ctx, err);
    } finally {
      this.generating.delete(key);
    }
  }

  /** Telegram HTML card for a rendered document, split into ≤3800-char messages. */
  private renderCard(doc: RenderedDoc, lang: Lang): string[] {
    const blocks = [`<b>${this.esc(doc.title.toUpperCase())}</b>`];
    const sectionHtml = (s: DocSection) => {
      const head = `<b>${this.esc(s.title)}</b>`;
      if (s.kind === "text") return `${head}\n${this.esc(s.text)}`;
      if (s.kind === "list")
        return `${head}\n${s.items.map((i) => `• ${this.esc(i)}`).join("\n")}`;
      if (s.kind === "kv")
        return `${head}\n${s.pairs
          .filter((p) => p[1])
          .map(([k, v]) => `${this.esc(k)}: <i>${this.esc(v)}</i>`)
          .join("\n")}`;
      return `${head}\n${s.rows
        .map(
          (r) =>
            `▫️ ${r
              .filter((c, i) => c && !(s.headers[i] === "№"))
              .map((c) => this.esc(c))
              .join(" — ")}`,
        )
        .join("\n")}`;
    };
    for (const s of doc.sections) blocks.push(sectionHtml(s));
    const chunks: string[] = [];
    let current = "";
    for (const b of blocks) {
      if ((current + "\n\n" + b).length > 3800) {
        if (current) chunks.push(current);
        // Never cut inside an HTML tag: an oversized block is sent as plain (tag-free) text.
        current =
          b.length > 3800 ? b.replace(/<[^>]+>/g, "").slice(0, 3800) : b;
      } else current = current ? `${current}\n\n${b}` : b;
    }
    if (current) chunks.push(current);
    return chunks.length ? chunks : [t(lang, "summary.none")];
  }

  private async answerQuestion(ctx: any, lessonId: string, question: string) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    let progress: Awaited<ReturnType<BotService["startProgress"]>> | undefined;
    try {
      progress = await this.startProgress(ctx, t(lang, "chat.thinking"));
      const lesson = await this.lessons.getOwned(user.id, lessonId);
      await this.plans.assertCapability(user.id, "conversation");
      await this.plans.consume(user.id, "conversation", 1);
      const plan = await this.plans.effectivePlan(user.id);
      const a = (lesson.analysis ?? {}) as any;
      const answer = await this.ai.chat(
        a.transcript || lesson.rawTranscript || "",
        question,
        lang,
        plan.aiModel,
      );
      await progress.stop();
      return ctx.reply(
        `${t(lang, "chat.answer")}\n\n${this.esc(answer.slice(0, 3800))}`,
        {
          parse_mode: "HTML",
          ...Markup.inlineKeyboard([
            [Markup.button.callback(t(lang, "chat.exit"), "chatoff")],
          ]),
        },
      );
    } catch (err) {
      await progress?.stop();
      return this.replyError(ctx, err);
    }
  }

  // ------------------------------------------------------------------ screens
  private async showTasks(ctx: any, edit = false) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const list = await this.tasks.listOpen(user.id);
    if (!list.length)
      return edit
        ? ctx
            .editMessageText(t(lang, "tasks.empty"))
            .catch(() => this.eph(ctx, t(lang, "tasks.empty")))
        : this.eph(ctx, t(lang, "tasks.empty"));
    const now = Date.now();
    const lines = [t(lang, "tasks.title", { n: list.length }), ""];
    list.forEach((task, i) => {
      const due = task.dueDate
        ? task.dueDate.toLocaleDateString("ru-RU", {
            timeZone: "Asia/Tashkent",
          })
        : task.dueText;
      const overdue =
        task.dueDate && task.dueDate.getTime() < now
          ? ` ${t(lang, "tasks.overdue")}`
          : "";
      lines.push(`<b>${i + 1}.</b> ${this.esc(task.title)}`);
      const meta = [
        task.owner ? `${t(lang, "tasks.owner")}: ${this.esc(task.owner)}` : "",
        due ? `${t(lang, "tasks.due")}: ${this.esc(due)}${overdue}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      if (meta) lines.push(`   <i>${meta}</i>`);
    });
    const buttons = list
      .slice(0, 20)
      .map((task, i) =>
        Markup.button.callback(
          t(lang, "tasks.done_btn", { n: i + 1 }),
          `task:done:${task.id}`,
        ),
      );
    const rows: any[][] = [];
    for (let i = 0; i < buttons.length; i += 3)
      rows.push(buttons.slice(i, i + 3));
    const text = lines.join("\n").slice(0, 4000);
    const extra = { parse_mode: "HTML", ...Markup.inlineKeyboard(rows) };
    return edit
      ? ctx.editMessageText(text, extra).catch(() => this.eph(ctx, text, extra))
      : this.eph(ctx, text, extra);
  }

  private async cabinet(ctx: any) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const d = await this.plans.dashboard(user.id);
    const invites = await this.prisma.user.count({
      where: { referredById: user.id },
    });
    const i18n = (d.plan.i18n ?? {}) as Record<string, { name?: string }>;
    const docsLimit =
      d.usage.documents[1] <= 0 ? t(lang, "unlimited") : d.usage.documents[1];
    return this.eph(
      ctx,
      t(lang, "cabinet", {
        name: this.esc(user.fullName || user.telegramUsername || "—"),
        plan: this.esc(i18n[lang]?.name || d.plan.name),
        expires: d.plan.expiresAt
          ? new Date(d.plan.expiresAt).toLocaleDateString("ru-RU")
          : "",
        mediaUsed: d.usage.mediaMinutes[0],
        mediaLimit: d.usage.mediaMinutes[1],
        docsUsed: d.usage.documents[0],
        docsLimit,
        chatUsed: d.usage.conversations[0],
        chatLimit: d.usage.conversations[1],
        invites,
      }),
      { parse_mode: "HTML", ...(this.adminContact(lang) ?? {}) },
    );
  }

  private profileCard(user: User, lang: Lang, saved = false) {
    const text =
      (saved ? `${t(lang, "profile.saved")}\n\n` : "") +
      t(lang, "profile.card", {
        name: this.esc(user.fullName || t(lang, "none")),
        position: this.esc(user.position || t(lang, "none")),
        unit: this.esc(user.unit || t(lang, "none")),
      });
    const label =
      user.position || user.unit
        ? t(lang, "profile.edit")
        : t(lang, "profile.fill");
    return {
      text,
      keyboard: Markup.inlineKeyboard([
        [Markup.button.callback(label, "prof:edit")],
      ]),
    };
  }

  private async profile(ctx: any) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const card = this.profileCard(user, lang);
    return this.eph(ctx, card.text, { parse_mode: "HTML", ...card.keyboard });
  }

  /**
   * Two-step profile form edited inside one message: 1 = who you are, 2 = where you study/work, 3 = done (card).
   * `fromButton` edits the message the button belongs to; otherwise the stored prompt message is edited.
   */
  private async profileStep(ctx: any, step: 1 | 2 | 3, fromButton = false) {
    const lang: Lang = ctx.state.lang;
    const msgId: number | undefined = fromButton
      ? ctx.callbackQuery?.message?.message_id
      : ctx.session.profileMsgId;
    const edit = (
      text: string,
      keyboard: ReturnType<typeof Markup.inlineKeyboard>,
    ) =>
      msgId
        ? ctx.telegram
            .editMessageText(ctx.chat.id, msgId, undefined, text, {
              parse_mode: "HTML",
              ...keyboard,
            })
            .catch(() =>
              this.eph(ctx, text, { parse_mode: "HTML", ...keyboard }),
            )
        : this.eph(ctx, text, { parse_mode: "HTML", ...keyboard });
    if (step === 3) {
      ctx.session.awaiting = undefined;
      ctx.session.profileMsgId = undefined;
      if (msgId) (ctx.session.trash ??= []).push(msgId); // the finished card is transient again
      const user = await this.prisma.user.findUniqueOrThrow({
        where: { id: ctx.state.user.id },
      });
      const card = this.profileCard(user, lang, true);
      return edit(card.text, card.keyboard);
    }
    ctx.session.awaiting = step === 1 ? "profile_position" : "profile_unit";
    ctx.session.profileMsgId = msgId;
    // Keep the form message alive while the user types answers (housekeeping would delete transient messages).
    if (msgId)
      ctx.session.trash = (ctx.session.trash ?? []).filter(
        (id: number) => id !== msgId,
      );
    const nav = Markup.inlineKeyboard([
      [
        Markup.button.callback(t(lang, "profile.skip"), "prof:skip"),
        Markup.button.callback(t(lang, "profile.cancel"), "prof:cancel"),
      ],
    ]);
    return edit(
      t(lang, step === 1 ? "profile.ask_position" : "profile.ask_unit"),
      nav,
    );
  }

  private async referral(ctx: any) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const me = await ctx.telegram.getMe().catch(() => null);
    const n = await this.prisma.user.count({
      where: { referredById: user.id },
    });
    return ctx.reply(
      t(lang, "referral", {
        link: `https://t.me/${me?.username ?? process.env.BOT_USERNAME}?start=ref_${user.referralCode}`,
        n,
      }),
      { parse_mode: "HTML" },
    );
  }

  private title(lesson: any, lang: Lang) {
    const raw = (lesson.title || "")
      .replace(/\.[a-zA-Z0-9]{2,5}$/, "")
      .replace(/_+/g, " ")
      .trim();
    if (raw && !/^[\w-]{20,}$/.test(raw) && !raw.startsWith("CQAC"))
      return raw.slice(0, 32);
    const summary = (lesson.analysis as any)?.executiveSummary as
      | string
      | undefined;
    return summary ? summary.slice(0, 32) : t(lang, "btn.new");
  }

  private async renderHistory(ctx: any, page: number, edit: boolean) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const items = (await this.lessons.list(user.id)).items.filter(
      (i) => i.status === "COMPLETED",
    );
    if (!items.length) return this.eph(ctx, t(lang, "history.empty"));
    const size = 5;
    const pages = Math.ceil(items.length / size);
    const current = Math.min(Math.max(1, page), pages);
    const rows: any[][] = items
      .slice((current - 1) * size, current * size)
      .map((l) => {
        const docs = Object.keys(
          ((l.analysis as any)?.documents ?? {}) as object,
        ).length;
        return [
          Markup.button.callback(
            `${docs ? "📑" : "📝"} ${this.title(l, lang)} · ${new Date(l.createdAt).toLocaleDateString("ru-RU")}`,
            `hist:view:${l.id}:${current}`,
          ),
        ];
      });
    const nav = [];
    if (current > 1)
      nav.push(
        Markup.button.callback(
          t(lang, "history.prev"),
          `hist:page:${current - 1}`,
        ),
      );
    if (current < pages)
      nav.push(
        Markup.button.callback(
          t(lang, "history.next"),
          `hist:page:${current + 1}`,
        ),
      );
    if (nav.length) rows.push(nav);
    rows.push([Markup.button.callback(t(lang, "a.close"), "close")]);
    const text = t(lang, "history.title", {
      total: items.length,
      page: current,
      pages,
    });
    const extra = { parse_mode: "HTML", ...Markup.inlineKeyboard(rows) };
    return edit
      ? ctx.editMessageText(text, extra).catch(() => this.eph(ctx, text, extra))
      : this.eph(ctx, text, extra);
  }

  private async renderHistoryItem(ctx: any, lessonId: string, page: number) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const lesson = await this.lessons
      .getOwned(user.id, lessonId)
      .catch(() => null);
    if (!lesson) return ctx.reply(t(lang, "not_found"));
    const a = (lesson.analysis ?? {}) as any;
    const docs = Object.keys(a.documents ?? {}) as DocType[];
    const lines = [
      `<b>${this.esc(this.title(lesson, lang))}</b> · ${new Date(lesson.createdAt).toLocaleDateString("ru-RU")}`,
    ];
    if (a.executiveSummary)
      lines.push(
        "",
        `${t(lang, "result.summary")}\n${this.esc(String(a.executiveSummary).slice(0, 600))}`,
      );
    if (docs.length)
      lines.push(
        "",
        docs
          .map(
            (d) =>
              `${DOCUMENT_TEMPLATES[d]?.emoji ?? "📑"} ${DOCUMENT_TEMPLATES[d]?.name[lang] ?? d}`,
          )
          .join("\n"),
      );
    const keyboard = this.resultActions(lang, lesson.id, page);
    docs.forEach((d) =>
      keyboard.reply_markup.inline_keyboard.unshift([
        Markup.button.callback(
          `${t(lang, "a.docx")} · ${DOCUMENT_TEMPLATES[d]?.name[lang] ?? d}`,
          `dexp:DOCX:${d}:${lesson.id}`,
        ),
      ]),
    );
    const text = lines.join("\n");
    return ctx
      .editMessageText(text, { parse_mode: "HTML", ...keyboard })
      .catch(() => ctx.reply(text, { parse_mode: "HTML", ...keyboard }));
  }

  // ------------------------------------------------------------------ group mode
  /**
   * Runs before `identify`. In a group or supergroup the bot handles only its own commands, its buttons and
   * membership changes; ordinary chatter is dropped here, so it is never stored, charged or answered.
   */
  private async groupGate(ctx: BotContext, next: () => Promise<void>) {
    const chat = ctx.chat as
      | { id: number; type: string; title?: string }
      | undefined;
    if (!chat || !isGroupChat(chat.type)) return next();
    const kind = classifyGroupUpdate(
      ctx.update as never,
      ctx.botInfo?.username,
    );
    if (kind === "ignore") return;
    if (kind === "membership") return this.onMembership(ctx);
    if (kind === "migration") {
      await this.groups
        .migrate(
          chat.id,
          (ctx.message as { migrate_to_chat_id: number }).migrate_to_chat_id,
        )
        .catch(() => {});
      return;
    }
    // A group the bot joined before group mode existed is registered on its first command.
    const group =
      (await this.groups.findByChat(chat.id)) ??
      (await this.groups.upsert(chat.id, chat.title ?? "Guruh"));
    if (!group.isActive) {
      // Blocked from the admin panel: say so when someone calls the bot, instead of staying silent.
      const text = t(normalizeLang(group.language), "g.blocked");
      if (kind === "callback")
        await ctx.answerCbQuery(text, { show_alert: true }).catch(() => {});
      else
        await ctx
          .reply(text, {
            reply_parameters: {
              message_id: (ctx.message as { message_id: number }).message_id,
              allow_sending_without_reply: true,
            },
          })
          .catch(() => {});
      return;
    }
    if (!group.botPresent)
      await this.groups.upsert(chat.id, chat.title ?? group.title);
    ctx.state.group = group;
    return next();
  }

  /** The bot was added to or removed from a group. */
  private async onMembership(ctx: BotContext) {
    const upd = (
      ctx.update as {
        my_chat_member?: {
          chat: { id: number; title?: string };
          from: { id: number };
          old_chat_member: { status: string };
          new_chat_member: { status: string };
        };
      }
    ).my_chat_member;
    if (!upd) return;
    const now = upd.new_chat_member.status;
    if (now === "left" || now === "kicked") {
      await this.groups.markRemoved(upd.chat.id).catch(() => {});
      return;
    }
    const adder = await this.prisma.user.findUnique({
      where: { telegramId: BigInt(upd.from.id) },
      select: { id: true },
    });
    const group = await this.groups.upsert(
      upd.chat.id,
      upd.chat.title ?? "Guruh",
      adder?.id,
    );
    if (adder)
      await this.groups.touchMember(group.id, adder.id).catch(() => {});
    const wasOut = ["left", "kicked"].includes(upd.old_chat_member.status);
    if (wasOut && group.isActive) {
      const lang = normalizeLang(group.language);
      await ctx.telegram
        .sendMessage(
          upd.chat.id,
          `${t(lang, "g.hello", { title: this.esc(group.title) })}\n\n${t(lang, "g.help")}`,
          { parse_mode: "HTML" },
        )
        .catch(() => {});
    }
  }

  private async isGroupAdmin(ctx: any) {
    const m = await ctx.telegram
      .getChatMember(ctx.chat.id, ctx.from.id)
      .catch(() => null);
    return m?.status === "creator" || m?.status === "administrator";
  }

  private displayName(
    u:
      | { fullName?: string | null; telegramUsername?: string | null }
      | null
      | undefined,
  ) {
    return this.esc(
      u?.fullName || (u?.telegramUsername ? `@${u.telegramUsername}` : "—"),
    );
  }

  private async handleGroup(ctx: any) {
    if (ctx.callbackQuery) return this.handleGroupAction(ctx);
    const group: Group = ctx.state.group;
    const glang = normalizeLang(group.language);
    const cmd = parseGroupCommand(
      ctx.message?.text,
      ctx.botInfo?.username,
    ) as GroupCommand;
    const reply = (text: string, extra: object = {}) =>
      ctx.reply(text, {
        parse_mode: "HTML",
        reply_parameters: {
          message_id: ctx.message.message_id,
          allow_sending_without_reply: true,
        },
        ...extra,
      });
    try {
      switch (cmd) {
        case "yordam":
          return reply(t(glang, "g.help"));
        case "topshiriqlar":
          return this.showGroupTasks(ctx, false);
        case "sozlamalar":
          if (!(await this.isGroupAdmin(ctx)))
            return reply(t(glang, "g.settings_admins"));
          return ctx.reply(this.groupSettingsText(group), {
            parse_mode: "HTML",
            ...this.groupSettingsKeyboard(group),
          });
        case "bayonnoma":
        case "hujjat":
          return this.startGroupRequest(ctx, group, cmd, reply);
      }
    } catch (err) {
      return this.replyError(ctx, err);
    }
  }

  /** /bayonnoma or /hujjat sent as a reply: the replied message becomes the requester's material. */
  private async startGroupRequest(
    ctx: any,
    group: Group,
    cmd: GroupCommand,
    reply: (text: string, extra?: object) => Promise<unknown>,
  ) {
    const { user, lang } = ctx.state as { user: User; lang: Lang };
    const glang = normalizeLang(group.language);
    if (group.whoCanUse === "admins" && !(await this.isGroupAdmin(ctx)))
      return reply(t(glang, "g.admins_only"));
    // A normal reply carries reply_to_message; a reply to a channel post or another chat (e.g. in a channel's
    // discussion group) carries external_reply with the same media fields, and a quoted part comes as quote.
    const msg = ctx.message;
    const source = msg.reply_to_message ?? msg.external_reply;
    if (!source || source.from?.id === ctx.botInfo?.id) {
      this.logger.warn(
        `Group command without a reply: chat=${ctx.chat.type} fields=${Object.keys(msg).join(",")}`,
      );
      return reply(t(glang, "g.need_reply"));
    }
    const attachment = this.attachmentOf(source);
    const text: string = (
      source.text ||
      source.caption ||
      msg.quote?.text ||
      ""
    ).trim();
    // external_reply.message_id belongs to the other chat: answer under the command itself then.
    const sourceMsgId: number = msg.reply_to_message?.message_id ?? msg.message_id;
    if (!attachment && text.length < 40) return reply(t(glang, "g.no_media"));
    if (attachment && attachment.size > MAX_TG_FILE)
      return reply(t(lang, "media.too_big"));
    const dedupeKey = `${ctx.chat.id}:${sourceMsgId}:${cmd}`;
    if (this.groupRequests.has(dedupeKey)) return;
    this.groupRequests.add(dedupeKey);

    let progress: Awaited<ReturnType<BotService["startProgress"]>> | undefined;
    try {
      progress = await this.startProgress(ctx, t(glang, "media.received"));
      const lesson = attachment
        ? await this.lessons.createUpload(
            user.id,
            await this.download(ctx, attachment),
            group.id,
          )
        : await this.lessons.createTextLesson(
            user.id,
            text.split("\n")[0].slice(0, 60),
            text,
            undefined,
            group.id,
          );
      this.deliveries.set(lesson.id, {
        chatId: ctx.chat.id,
        loadingMsgId: progress.msgId,
        interval: progress.interval,
        group: {
          groupId: group.id,
          docType: COMMAND_DOC[cmd],
          sourceMsgId,
          dedupeKey,
        },
      });
    } catch (err) {
      this.groupRequests.delete(dedupeKey);
      await progress?.stop();
      return this.replyError(ctx, err);
    }
  }

  /** Processing of a group request finished: draft the document right away, or let the requester pick one. */
  private async deliverGroupResult(
    lesson: {
      id: string;
      userId: string;
      analysis: unknown;
      rawTranscript: string | null;
    },
    d: DeliveryInfo & { group: GroupRequest },
  ) {
    const tg = this.bot!.telegram;
    if (d.loadingMsgId)
      await tg.deleteMessage(d.chatId, d.loadingMsgId).catch(() => {});
    const [group, user] = await Promise.all([
      this.prisma.group.findUnique({ where: { id: d.group.groupId } }),
      this.prisma.user.findUnique({ where: { id: lesson.userId } }),
    ]);
    if (!group || !user) return;
    const glang = normalizeLang(group.language);
    const replyTo = {
      reply_parameters: {
        message_id: d.group.sourceMsgId,
        allow_sending_without_reply: true,
      },
    };
    const a = (lesson.analysis ?? {}) as any;
    const transcript = String(
      a.transcript || lesson.rawTranscript || "",
    ).trim();
    if (!transcript || transcript === "[NO_SPEECH]") {
      await tg.sendMessage(d.chatId, t(glang, "result.empty"), {
        parse_mode: "HTML",
        ...replyTo,
      });
      return;
    }
    // The group always sees what the recording was about (summary, key points, tasks), with buttons to draft any
    // document type; /bayonnoma additionally drafts the minutes right away.
    const card = await tg.sendMessage(d.chatId, this.groupCard(a, transcript, glang, user), {
      parse_mode: "HTML",
      ...replyTo,
      ...this.groupDocPicker(glang, lesson.id),
    });
    if (d.group.docType)
      return this.groupGenerateDoc(group, user, lesson.id, d.group.docType, card.message_id);
  }

  /** Compact result card for a group: who sent it, summary, key points, action items and a short text preview. */
  private groupCard(a: any, transcript: string, glang: Lang, user: User) {
    const sections = [t(glang, "g.card_head", { who: this.displayName(user) })];
    const translation = String(a.translation || "").trim();
    const foreign = translation && a.detectedLanguage && normalizeLang(a.detectedLanguage) !== glang;
    if (foreign && a.languageName)
      sections.push(`🌍 ${t(glang, "result.lang")}: ${this.esc(a.languageName)} → ${t(glang, "result.translated")}`);
    if (a.executiveSummary)
      sections.push(`${t(glang, "result.summary")}\n${this.esc(String(a.executiveSummary).slice(0, 700))}`);
    const points: string[] = (a.keyPoints ?? []).slice(0, 5);
    if (points.length)
      sections.push(`${t(glang, "g.points")}\n${points.map((x) => `• ${this.esc(x)}`).join("\n")}`);
    const actions: string[] = a.actionItems ?? [];
    if (actions.length)
      sections.push(
        `${t(glang, "result.actions")}\n${actions.slice(0, 5).map((x) => `▫️ ${this.esc(x)}`).join("\n")}${actions.length > 5 ? `\n<i>+${actions.length - 5}</i>` : ""}`,
      );
    const source = foreign ? translation : transcript;
    const preview = source.length > 300 ? `${source.slice(0, 300).replace(/\s+\S*$/, "")}…` : source;
    sections.push(`${t(glang, "result.text")}\n<i>${this.esc(preview)}</i>`);
    sections.push(t(glang, "g.card_pick"));
    return sections.join("\n\n").slice(0, 4000);
  }

  private groupDocPicker(glang: Lang, lessonId: string) {
    const buttons = DOC_TYPES.map((type) =>
      Markup.button.callback(
        `${DOCUMENT_TEMPLATES[type].emoji} ${DOCUMENT_TEMPLATES[type].name[glang]}`,
        `gdoc:${type}:${lessonId}`,
      ),
    );
    const rows: (typeof buttons)[] = [];
    for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
    return Markup.inlineKeyboard(rows);
  }

  /**
   * Drafts a document for a group request. The group sees a short notice with the extracted tasks; the document
   * itself goes to the requester's private chat (or into the group when the group chose so).
   */
  private async groupGenerateDoc(
    group: Group,
    user: User,
    lessonId: string,
    type: DocType,
    replyToMsgId?: number,
  ) {
    const tg = this.bot!.telegram;
    const chatId = Number(group.chatId);
    const glang = normalizeLang(group.language);
    const tpl = DOCUMENT_TEMPLATES[type];
    const key = `${user.id}:${lessonId}:${type}`;
    if (!tpl || this.generating.has(key)) return;
    this.generating.add(key);
    const replyTo = replyToMsgId
      ? {
          reply_parameters: {
            message_id: replyToMsgId,
            allow_sending_without_reply: true,
          },
        }
      : {};
    const wait = await tg
      .sendMessage(
        chatId,
        t(glang, "doc.generating", { name: tpl.name[glang] }),
        { parse_mode: "HTML", ...replyTo },
      )
      .catch(() => null);
    try {
      const result = await this.documents.generate(user.id, lessonId, type);
      const tasks = await this.tasks.listByLesson(lessonId);
      const lines = [
        t(glang, "g.doc_ready", {
          name: tpl.name[glang],
          who: this.displayName(user),
        }),
      ];
      if (tasks.length) {
        lines.push("", t(glang, "g.tasks_title", { n: tasks.length }));
        tasks.slice(0, 15).forEach((task, i) => {
          const due = task.dueDate
            ? task.dueDate.toLocaleDateString("ru-RU", {
                timeZone: "Asia/Tashkent",
              })
            : task.dueText;
          const who = task.assignee
            ? this.displayName(task.assignee)
            : `<i>${t(glang, "g.unassigned")}</i>`;
          lines.push(
            `<b>${i + 1}.</b> ${this.esc(task.title)}\n   👤 ${who}${due ? ` · ${t(glang, "tasks.due")}: ${this.esc(due)}` : ""}`,
          );
        });
      }

      const ulang = normalizeLang(user.language);
      const chunks = this.renderCard(result.rendered, ulang);
      chunks[chunks.length - 1] += `\n\n${t(ulang, "doc.disclaimer")}`;
      let dmFailed = false;
      if (group.deliverDocs === "group") {
        lines.push("", t(glang, "g.doc_in_group"));
      } else {
        try {
          await this.sendDocToPrivate(
            user,
            lessonId,
            type,
            result.tasksCreated > 0,
            chunks,
          );
          lines.push("", t(glang, "g.doc_sent_dm"));
        } catch {
          dmFailed = true;
          lines.push(
            "",
            t(glang, "g.dm_failed", { who: this.displayName(user) }),
          );
        }
      }
      const buttons = [];
      if (dmFailed) {
        const me = this.bot!.botInfo?.username ?? process.env.BOT_USERNAME;
        buttons.push([
          Markup.button.url(
            t(glang, "g.open_bot"),
            `https://t.me/${me}?start=group`,
          ),
          Markup.button.callback(
            t(glang, "g.resend"),
            `gresend:${type}:${lessonId}`,
          ),
        ]);
      }
      if (tasks.length)
        buttons.push([
          Markup.button.callback(t(glang, "g.tasks_btn"), "gtasks"),
        ]);
      await tg.sendMessage(chatId, lines.join("\n").slice(0, 4000), {
        parse_mode: "HTML",
        ...replyTo,
        ...Markup.inlineKeyboard(buttons),
      });
      if (group.deliverDocs === "group") {
        const file = await this.exportsService.exportDocument(
          user.id,
          lessonId,
          type,
          "DOCX",
        );
        await tg.sendDocument(chatId, {
          source: file.content,
          filename: file.filename,
        });
      }
      await this.notifyAssignees(group, user.id, tasks);
    } catch (err) {
      await this.groupError(chatId, glang, err, type, replyTo);
    } finally {
      this.generating.delete(key);
      if (wait) await tg.deleteMessage(chatId, wait.message_id).catch(() => {});
    }
  }

  /** The document card with DOCX/PDF buttons, in the requester's private chat. Throws if the bot cannot write there. */
  private async sendDocToPrivate(
    user: User,
    lessonId: string,
    type: DocType,
    hasTasks: boolean,
    chunks?: string[],
  ) {
    const tg = this.bot!.telegram;
    const ulang = normalizeLang(user.language);
    if (!user.telegramId) throw new Error("no private chat");
    if (!chunks) {
      const doc = await this.documents.load(user.id, lessonId, type);
      if (!doc) throw new Error("document not found");
      chunks = this.renderCard(doc.rendered, ulang);
      chunks[chunks.length - 1] += `\n\n${t(ulang, "doc.disclaimer")}`;
    }
    chunks[0] = `${t(ulang, "doc.ready", { name: DOCUMENT_TEMPLATES[type].name[ulang], tasks: 0 })}\n\n${chunks[0]}`;
    for (const [i, chunk] of chunks.entries()) {
      await tg.sendMessage(Number(user.telegramId), chunk.slice(0, 4096), {
        parse_mode: "HTML",
        ...(i === chunks.length - 1
          ? this.docActions(ulang, type, lessonId, hasTasks)
          : {}),
      });
    }
  }

  /** Tells each matched assignee (other than the requester) about the task in a private message, if they started the bot. */
  private async notifyAssignees(
    group: Group,
    requesterId: string,
    tasks: Awaited<ReturnType<TasksService["listByLesson"]>>,
  ) {
    for (const task of tasks) {
      const a = task.assignee;
      if (!a?.telegramId || a.id === requesterId) continue;
      const lang = normalizeLang(a.language);
      const due = task.dueDate
        ? task.dueDate.toLocaleDateString("ru-RU", {
            timeZone: "Asia/Tashkent",
          })
        : task.dueText;
      await this.bot!.telegram.sendMessage(
        Number(a.telegramId),
        t(lang, "g.assigned_dm", {
          group: this.esc(group.title),
          title: this.esc(task.title),
          due: due ? `${t(lang, "tasks.due")}: ${this.esc(due)}` : "",
        }),
        {
          parse_mode: "HTML",
          ...Markup.inlineKeyboard([
            [
              Markup.button.callback(
                t(lang, "tasks.mark_done"),
                `task:done:${task.id}`,
              ),
            ],
          ]),
        },
      ).catch(() => {});
    }
  }

  private async groupError(
    chatId: number,
    glang: Lang,
    err: unknown,
    type: DocType,
    replyTo: object,
  ) {
    const tg = this.bot!.telegram;
    let text: string;
    if (err instanceof NotApplicableError)
      text = t(glang, "doc.not_applicable", {
        name: DOCUMENT_TEMPLATES[type]?.name[glang] ?? type,
      });
    else if (err instanceof LimitReachedError)
      text = t(glang, "limit", { resource: t(glang, `res.${err.resource}`) });
    else if (err instanceof FeatureLockedError) {
      const f = err.feature;
      text = t(glang, "locked", {
        feature: f.startsWith("doc:")
          ? (DOCUMENT_TEMPLATES[f.slice(4) as DocType]?.name[glang] ?? f)
          : (FEATURE_NAMES[f]?.[glang] ?? f),
      });
    } else {
      this.logger.error(
        `Group document failed: ${err instanceof Error ? err.message : err}`,
      );
      text = t(glang, "error");
    }
    await tg
      .sendMessage(chatId, text, { parse_mode: "HTML", ...replyTo })
      .catch(() => {});
  }

  private async showGroupTasks(ctx: any, edit: boolean) {
    const group: Group = ctx.state.group;
    const glang = normalizeLang(group.language);
    const list = await this.tasks.listGroupOpen(group.id);
    if (!list.length)
      return edit
        ? ctx.editMessageText(t(glang, "g.tasks_empty")).catch(() => {})
        : ctx.reply(t(glang, "g.tasks_empty"));
    const now = Date.now();
    const lines = [t(glang, "g.tasks_title", { n: list.length }), ""];
    const buttons: ReturnType<typeof Markup.button.callback>[] = [];
    list.slice(0, 15).forEach((task, i) => {
      const due = task.dueDate
        ? task.dueDate.toLocaleDateString("ru-RU", {
            timeZone: "Asia/Tashkent",
          })
        : task.dueText;
      const overdue =
        task.dueDate && task.dueDate.getTime() < now
          ? ` ${t(glang, "tasks.overdue")}`
          : "";
      const who = task.assignee
        ? this.displayName(task.assignee)
        : `<i>${t(glang, "g.unassigned")}</i>`;
      lines.push(
        `<b>${i + 1}.</b> ${this.esc(task.title)}`,
        `   👤 ${who}${due ? ` · ${t(glang, "tasks.due")}: ${this.esc(due)}${overdue}` : ""}`,
      );
      buttons.push(
        Markup.button.callback(`✅ ${i + 1}`, `gtask:done:${task.id}`),
      );
      if (!task.assigneeId)
        buttons.push(
          Markup.button.callback(`🙋 ${i + 1}`, `gtask:claim:${task.id}`),
        );
    });
    lines.push("", t(glang, "g.tasks_hint"));
    const rows: (typeof buttons)[] = [];
    for (let i = 0; i < buttons.length; i += 4)
      rows.push(buttons.slice(i, i + 4));
    const text = lines.join("\n").slice(0, 4000);
    const extra = { parse_mode: "HTML", ...Markup.inlineKeyboard(rows) };
    return edit
      ? ctx.editMessageText(text, extra).catch(() => {})
      : ctx.reply(text, extra);
  }

  private groupSettingsText(group: Group) {
    const l = normalizeLang(group.language);
    return t(l, "g.settings", {
      lang: LANG_NAMES[l],
      deliver: t(
        l,
        `g.deliver.${group.deliverDocs === "group" ? "group" : "private"}`,
      ),
      who: t(l, `g.who.${group.whoCanUse === "admins" ? "admins" : "all"}`),
      rem: t(l, group.groupReminders ? "g.on" : "g.off"),
    });
  }

  private groupSettingsKeyboard(group: Group) {
    const l = normalizeLang(group.language);
    return Markup.inlineKeyboard([
      LANGS.map((code) =>
        Markup.button.callback(
          `${code === l ? "✓ " : ""}${FLAGS[code]} ${LANG_NAMES[code]}`,
          `gset:lang:${code}`,
        ),
      ),
      [
        Markup.button.callback(
          t(l, "g.btn.deliver", {
            v: t(
              l,
              `g.deliver.${group.deliverDocs === "group" ? "group" : "private"}`,
            ),
          }),
          "gset:deliver",
        ),
      ],
      [
        Markup.button.callback(
          t(l, "g.btn.who", {
            v: t(l, `g.who.${group.whoCanUse === "admins" ? "admins" : "all"}`),
          }),
          "gset:who",
        ),
      ],
      [
        Markup.button.callback(
          t(l, "g.btn.rem", {
            v: t(l, group.groupReminders ? "g.on" : "g.off"),
          }),
          "gset:rem",
        ),
      ],
      [Markup.button.callback(t(l, "a.close"), "gclose")],
    ]);
  }

  /** Buttons pressed in a group. Each action checks who may press it; refusals are shown as a popup only to that person. */
  private async handleGroupAction(ctx: any) {
    const data: string = ctx.callbackQuery?.data ?? "";
    const { user } = ctx.state as { user: User; lang: Lang };
    let group: Group = ctx.state.group;
    const glang = normalizeLang(group.language);
    const alert = (text: string) =>
      ctx.answerCbQuery(text, { show_alert: true }).catch(() => {});
    const parts = data.split(":");
    try {
      switch (parts[0]) {
        case "gclose":
          if (!(await this.isGroupAdmin(ctx)))
            return alert(t(glang, "g.settings_admins"));
          await ctx.answerCbQuery().catch(() => {});
          return ctx.deleteMessage().catch(() => {});
        case "gtasks":
          await ctx.answerCbQuery().catch(() => {});
          return this.showGroupTasks(ctx, false);
        case "gdoc": {
          const lesson = await this.prisma.lesson.findUnique({
            where: { id: parts[2] },
            select: { userId: true, groupId: true },
          });
          if (!lesson || lesson.groupId !== group.id)
            return alert(t(glang, "not_found"));
          if (lesson.userId !== user.id) return alert(t(glang, "g.owner_only"));
          await ctx.answerCbQuery().catch(() => {});
          return this.groupGenerateDoc(
            group,
            user,
            parts[2],
            parts[1] as DocType,
            ctx.callbackQuery.message?.message_id,
          );
        }
        case "gresend": {
          const lesson = await this.prisma.lesson.findUnique({
            where: { id: parts[2] },
            select: { userId: true, groupId: true },
          });
          if (!lesson || lesson.groupId !== group.id)
            return alert(t(glang, "not_found"));
          if (lesson.userId !== user.id) return alert(t(glang, "g.owner_only"));
          try {
            const hasTasks =
              (await this.tasks.listByLesson(parts[2])).length > 0;
            await this.sendDocToPrivate(
              user,
              parts[2],
              parts[1] as DocType,
              hasTasks,
            );
            return alert(t(glang, "g.resent"));
          } catch {
            return alert(t(glang, "g.dm_failed_alert"));
          }
        }
        case "gtask": {
          const task = await this.tasks.findById(parts[2]);
          if (
            !task ||
            task.groupId !== group.id ||
            task.status !== TaskStatus.OPEN
          ) {
            await alert(t(glang, "not_found"));
            return this.showGroupTasks(ctx, true);
          }
          if (parts[1] === "claim") {
            const ok = await this.tasks.claim(task.id, user.id);
            await alert(t(glang, ok ? "g.claimed" : "g.claim_taken"));
            return this.showGroupTasks(ctx, true);
          }
          const own = task.userId === user.id || task.assigneeId === user.id;
          if (
            !canCompleteTask(
              task,
              user.id,
              own ? false : await this.isGroupAdmin(ctx),
            )
          )
            return alert(t(glang, "g.task_forbidden"));
          await this.tasks.complete(task.id);
          await ctx.answerCbQuery(t(glang, "tasks.done")).catch(() => {});
          // A reminder message is replaced by the confirmation; the task list is refreshed in place.
          const isList = String(ctx.callbackQuery.message?.text ?? "").includes(
            "\n1.",
          );
          return isList
            ? this.showGroupTasks(ctx, true)
            : ctx
                .editMessageText(
                  `${t(glang, "tasks.done")}\n\n${this.esc(task.title)}`,
                )
                .catch(() => {});
        }
        case "gset": {
          if (!(await this.isGroupAdmin(ctx)))
            return alert(t(glang, "g.settings_admins"));
          const patch =
            parts[1] === "lang"
              ? { language: normalizeLang(parts[2]) }
              : parts[1] === "deliver"
                ? {
                    deliverDocs:
                      group.deliverDocs === "group" ? "private" : "group",
                  }
                : parts[1] === "who"
                  ? {
                      whoCanUse:
                        group.whoCanUse === "admins" ? "all" : "admins",
                    }
                  : { groupReminders: !group.groupReminders };
          group = await this.groups.updateSettings(group.id, patch);
          if (parts[1] === "lang")
            await ctx.telegram
              .setMyCommands(
                this.groupCommands(normalizeLang(group.language)),
                { scope: { type: "chat", chat_id: ctx.chat.id } },
              )
              .catch(() => {});
          await ctx
            .answerCbQuery(t(normalizeLang(group.language), "g.saved"))
            .catch(() => {});
          return ctx
            .editMessageText(this.groupSettingsText(group), {
              parse_mode: "HTML",
              ...this.groupSettingsKeyboard(group),
            })
            .catch(() => {});
        }
        default:
          // Buttons of private-chat screens are not used in groups.
          return ctx.answerCbQuery().catch(() => {});
      }
    } catch (err) {
      this.logger.error(
        `Group action failed: ${err instanceof Error ? err.message : err}`,
      );
      return alert(t(glang, "error"));
    }
  }

  // ------------------------------------------------------------------ delivery + reminders
  private async deliverResult(lessonId: string) {
    const delivery = this.deliveries.get(lessonId);
    if (delivery?.interval) clearInterval(delivery.interval);
    this.deliveries.delete(lessonId);
    if (delivery?.group) this.groupRequests.delete(delivery.group.dedupeKey);
    const lesson = await this.lessons
      .getForDelivery(lessonId)
      .catch(() => null);
    if (!lesson || !this.bot) return;
    if (delivery?.group)
      return this.deliverGroupResult(
        lesson,
        delivery as DeliveryInfo & { group: GroupRequest },
      );
    const user = await this.prisma.user.findUnique({
      where: { id: lesson.userId },
    });
    const chatId =
      delivery?.chatId ?? (user?.telegramId ? Number(user.telegramId) : null);
    if (!chatId || !user) return;
    const lang = normalizeLang(user.language);
    if (delivery?.loadingMsgId)
      await this.bot.telegram
        .deleteMessage(chatId, delivery.loadingMsgId)
        .catch(() => {});

    const a = (lesson.analysis ?? {}) as any;
    const transcript = String(
      a.transcript || lesson.rawTranscript || "",
    ).trim();
    if (!transcript || transcript === "[NO_SPEECH]") {
      await this.bot.telegram.sendMessage(chatId, t(lang, "result.empty"), {
        parse_mode: "HTML",
      });
      return;
    }
    await this.bot.telegram.sendMessage(chatId, this.mainCard(lesson, lang), {
      parse_mode: "HTML",
      ...this.resultActions(lang, lessonId),
    });
  }

  /** Compact material card: summary, action items and a short text preview; the full text is one tap away («📝 To‘liq matn»). */
  private mainCard(
    lesson: { analysis: unknown; rawTranscript: string | null },
    lang: Lang,
  ) {
    const a = (lesson.analysis ?? {}) as any;
    const transcript = String(
      a.transcript || lesson.rawTranscript || "",
    ).trim();
    const translation = String(a.translation || "").trim();
    const foreign =
      translation &&
      a.detectedLanguage &&
      normalizeLang(a.detectedLanguage) !== lang;
    const source = foreign ? translation : transcript;
    const preview =
      source.length > PREVIEW_CHARS
        ? `${source.slice(0, PREVIEW_CHARS).replace(/\s+\S*$/, "")}…`
        : source;
    const sections: string[] = [];
    if (foreign && a.languageName)
      sections.push(
        `🌍 ${t(lang, "result.lang")}: ${this.esc(a.languageName)} → ${t(lang, "result.translated")}`,
      );
    if (a.executiveSummary)
      sections.push(
        `${t(lang, "result.summary")}\n${this.esc(String(a.executiveSummary).slice(0, 900))}`,
      );
    const actions: string[] = a.actionItems ?? [];
    if (actions.length)
      sections.push(
        `${t(lang, "result.actions")}\n${actions
          .slice(0, 5)
          .map((x) => `▫️ ${this.esc(x)}`)
          .join(
            "\n",
          )}${actions.length > 5 ? `\n<i>+${actions.length - 5}</i>` : ""}`,
      );
    sections.push(`${t(lang, "result.text")}\n<i>${this.esc(preview)}</i>`);
    sections.push(t(lang, "result.next"));
    return sections.join("\n\n").slice(0, 4000);
  }

  private async deliverFailure(lessonId: string) {
    const delivery = this.deliveries.get(lessonId);
    if (delivery?.interval) clearInterval(delivery.interval);
    this.deliveries.delete(lessonId);
    if (delivery?.group) this.groupRequests.delete(delivery.group.dedupeKey);
    const lesson = await this.lessons
      .getForDelivery(lessonId)
      .catch(() => null);
    const user = lesson
      ? await this.prisma.user.findUnique({ where: { id: lesson.userId } })
      : null;
    const chatId =
      delivery?.chatId ?? (user?.telegramId ? Number(user.telegramId) : null);
    if (!chatId || !this.bot) return;
    if (delivery?.loadingMsgId)
      await this.bot.telegram
        .deleteMessage(chatId, delivery.loadingMsgId)
        .catch(() => {});
    await this.bot.telegram.sendMessage(
      chatId,
      t(normalizeLang(user?.language), "media.failed"),
    );
  }

  /**
   * Sends an admin announcement to active bot users (plain text, no HTML parsing).
   * ~20 messages/second keeps us under Telegram's 30/s global limit. Users who blocked the bot count as failed.
   */
  async broadcast(
    text: string,
    language?: string,
  ): Promise<{ total: number; sent: number; failed: number }> {
    const users = await this.prisma.user.findMany({
      where: {
        isActive: true,
        telegramId: { not: null },
        ...(language ? { language } : {}),
      },
      select: { telegramId: true },
    });
    let sent = 0;
    let failed = 0;
    for (const u of users) {
      try {
        if (!this.bot) throw new Error("bot disabled");
        await this.bot.telegram.sendMessage(Number(u.telegramId), `📢 ${text}`);
        sent++;
      } catch {
        failed++;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    return { total: users.length, sent, failed };
  }

  @Cron(CronExpression.EVERY_30_MINUTES)
  async sendTaskReminders() {
    if (!this.bot) return;
    const due = await this.tasks.dueForReminder().catch(() => []);
    const sent: string[] = [];
    for (const task of due) {
      const when = task.dueDate
        ? task.dueDate.toLocaleDateString("ru-RU", {
            timeZone: "Asia/Tashkent",
          })
        : (task.dueText ?? "");
      // A group task reminds its assignee (else its creator) privately, and the group too if the group wants it.
      // An assignee who never started the bot cannot be written to: the creator is reminded instead.
      const people =
        task.assignee?.isActive && task.assignee.telegramId
          ? [task.assignee, task.user]
          : [task.user];
      let ok = false;
      for (const person of people) {
        const lang = normalizeLang(person.language);
        const text = t(lang, "tasks.reminder", {
          title: this.esc(task.title),
          due: `${t(lang, "tasks.due")}: ${this.esc(when)}${task.owner ? ` · ${t(lang, "tasks.owner")}: ${this.esc(task.owner)}` : ""}`,
        });
        try {
          await this.bot.telegram.sendMessage(Number(person.telegramId), text, {
            parse_mode: "HTML",
            ...Markup.inlineKeyboard([
              [
                Markup.button.callback(
                  t(lang, "tasks.mark_done"),
                  `task:done:${task.id}`,
                ),
              ],
            ]),
          });
          ok = true;
          break;
        } catch (err) {
          this.logger.warn(
            `Reminder ${task.id} failed: ${err instanceof Error ? err.message : err}`,
          );
        }
      }
      const g = task.group;
      if (g && g.isActive && g.botPresent && g.groupReminders) {
        const glang = normalizeLang(g.language);
        const who = task.assignee
          ? this.esc(
              task.assignee.fullName ||
                (task.assignee.telegramUsername
                  ? `@${task.assignee.telegramUsername}`
                  : ""),
            )
          : "";
        try {
          await this.bot.telegram.sendMessage(
            Number(g.chatId),
            t(glang, "g.reminder", {
              title: this.esc(task.title),
              due: `${t(glang, "tasks.due")}: ${this.esc(when)}`,
              who,
            }),
            {
              parse_mode: "HTML",
              ...Markup.inlineKeyboard([
                [
                  Markup.button.callback(
                    t(glang, "tasks.mark_done"),
                    `gtask:done:${task.id}`,
                  ),
                ],
              ]),
            },
          );
          ok = true;
        } catch (err) {
          this.logger.warn(
            `Group reminder ${task.id} failed: ${err instanceof Error ? err.message : err}`,
          );
        }
      }
      if (ok) sent.push(task.id);
    }
    if (sent.length) await this.tasks.markReminded(sent);
    if (due.length) this.logger.log(`Task reminders: ${sent.length} of ${due.length} sent`);
  }

  // ------------------------------------------------------------------ utils
  private esc(text: string) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  private transliterate(text: string): string {
    const isCyrillic = /[а-яё]/i.test(text);
    if (isCyrillic) {
      const map: Record<string, string> = {
        а: "a",
        б: "b",
        в: "v",
        г: "g",
        д: "d",
        е: "e",
        ё: "yo",
        ж: "j",
        з: "z",
        и: "i",
        й: "y",
        к: "k",
        л: "l",
        м: "m",
        н: "n",
        о: "o",
        п: "p",
        р: "r",
        с: "s",
        т: "t",
        у: "u",
        ф: "f",
        х: "x",
        ц: "ts",
        ч: "ch",
        ш: "sh",
        щ: "shch",
        ъ: "",
        ы: "y",
        ь: "",
        э: "e",
        ю: "yu",
        я: "ya",
        қ: "q",
        ғ: "gʻ",
        ҳ: "h",
        ў: "oʻ",
      };
      return [...text]
        .map((c) => {
          const r = map[c.toLowerCase()];
          if (r === undefined) return c;
          return c !== c.toLowerCase() && r
            ? r[0].toUpperCase() + r.slice(1)
            : r;
        })
        .join("");
    }
    const multi: [string, string][] = [
      ["shch", "щ"],
      ["sh", "ш"],
      ["ch", "ч"],
      ["yo", "ё"],
      ["yu", "ю"],
      ["ya", "я"],
      ["ts", "ц"],
      ["oʻ", "ў"],
      ["o'", "ў"],
      ["o’", "ў"],
      ["gʻ", "ғ"],
      ["g'", "ғ"],
      ["g’", "ғ"],
    ];
    let res = text;
    for (const [lat, cyr] of multi)
      res = res.replace(new RegExp(lat, "gi"), (m) =>
        m[0] === m[0].toUpperCase() ? cyr.toUpperCase() : cyr,
      );
    const single: Record<string, string> = {
      a: "а",
      b: "б",
      d: "д",
      e: "е",
      f: "ф",
      g: "г",
      h: "ҳ",
      i: "и",
      j: "ж",
      k: "к",
      l: "л",
      m: "м",
      n: "н",
      o: "о",
      p: "п",
      q: "қ",
      r: "р",
      s: "с",
      t: "т",
      u: "у",
      v: "в",
      x: "х",
      y: "й",
      z: "з",
    };
    return [...res]
      .map((c) =>
        single[c.toLowerCase()]
          ? c === c.toUpperCase()
            ? single[c.toLowerCase()].toUpperCase()
            : single[c.toLowerCase()]
          : c,
      )
      .join("");
  }
}
