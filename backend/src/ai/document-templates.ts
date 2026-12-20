import { z } from 'zod';
import { DocType, Lang } from '../common/catalog';

/** Language-neutral document model rendered to Telegram, DOCX and PDF. */
export type DocSection =
  | { kind: 'text'; title: string; text: string }
  | { kind: 'list'; title: string; items: string[] }
  | { kind: 'kv'; title: string; pairs: [string, string][] }
  | { kind: 'table'; title: string; headers: string[]; rows: string[][] };

export type ExtractedTask = { title: string; owner?: string; dueText?: string; dueDate?: string };

export type RenderedDoc = {
  title: string;
  sections: DocSection[];
  signatures: string[];
  tasks: ExtractedTask[];
};

type L = Record<Lang, string>;
const str = z.string().catch('').default('');
/** Models sometimes return objects inside string lists ({withWhom, where}); flatten them to readable text, never raw JSON. */
const flatten = (x: unknown): string =>
  typeof x === 'string' ? x : x && typeof x === 'object' ? Object.values(x as Record<string, unknown>).map(flatten).filter(Boolean).join(' — ') : x == null ? '' : String(x);
const strList = z.array(z.any()).catch([]).default([]).transform(a => a.map(flatten).map(s => s.trim()).filter(Boolean));

export type DocumentTemplate<S extends z.ZodTypeAny = z.ZodTypeAny> = {
  id: DocType;
  emoji: string;
  name: L;
  /** What the model must produce, in English (output language is set separately). */
  instructions: string;
  skeleton: Record<string, unknown>;
  schema: S;
  render(data: z.infer<S>, lang: Lang): RenderedDoc;
};

const pick = (l: L, lang: Lang) => l[lang] ?? l.uz;
const nonEmpty = (s: DocSection) =>
  s.kind === 'text' ? !!s.text.trim() : s.kind === 'list' ? s.items.length > 0 : s.kind === 'kv' ? s.pairs.some(p => p[1]) : s.rows.length > 0;

const SIGN: Record<Lang, string[]> = {
  uz: ['Tuzuvchi: ____________________ (lavozimi, F.I.Sh., imzo)', 'Sana: ____________'],
  en: ['Prepared by: ____________________ (position, full name, signature)', 'Date: ____________'],
  ru: ['Составил: ____________________ (должность, Ф.И.О., подпись)', 'Дата: ____________'],
};

// ---------------------------------------------------------------- MEETING
const meetingSchema = z.object({
  title: str,
  date: str,
  place: str,
  chair: str,
  secretary: str,
  participants: strList,
  agenda: strList,
  discussion: z.array(z.object({ speaker: str, summary: str })).catch([]).default([]),
  decisions: strList,
  tasks: z.array(z.object({ task: str, owner: str, deadline: str, deadlineISO: str })).catch([]).default([]),
});

const meeting: DocumentTemplate<typeof meetingSchema> = {
  id: 'MEETING',
  emoji: '🏛',
  name: { uz: 'Majlis bayonnomasi', en: 'Meeting minutes', ru: 'Протокол совещания' },
  instructions:
    'Official minutes of a service meeting (e.g. internal affairs / public safety unit). Extract: meeting title, date, place, chairperson, secretary, participants, agenda items, ' +
    'who spoke and a short neutral summary of what they said, final decisions, and every assignment as a task with the responsible person/unit and deadline. ' +
    'deadlineISO must be YYYY-MM-DD only if the deadline can be resolved to a calendar date relative to the meeting date (or today); otherwise "".',
  skeleton: { title: '', date: '', place: '', chair: '', secretary: '', participants: [], agenda: [], discussion: [{ speaker: '', summary: '' }], decisions: [], tasks: [{ task: '', owner: '', deadline: '', deadlineISO: '' }] },
  schema: meetingSchema,
  render(d, lang) {
    const h = {
      info: { uz: 'Umumiy ma’lumot', en: 'General information', ru: 'Общие сведения' },
      date: { uz: 'Sana', en: 'Date', ru: 'Дата' },
      place: { uz: 'Joy', en: 'Place', ru: 'Место' },
      chair: { uz: 'Rais', en: 'Chair', ru: 'Председатель' },
      secretary: { uz: 'Kotib', en: 'Secretary', ru: 'Секретарь' },
      participants: { uz: 'Ishtirokchilar', en: 'Participants', ru: 'Участники' },
      agenda: { uz: 'Kun tartibi', en: 'Agenda', ru: 'Повестка дня' },
      discussion: { uz: 'Eshitildi / So‘zga chiqdi', en: 'Discussion', ru: 'Слушали / Выступили' },
      decisions: { uz: 'Qaror qilindi', en: 'Decisions', ru: 'Решили' },
      tasks: { uz: 'Topshiriqlar', en: 'Assignments', ru: 'Поручения' },
      task: { uz: 'Topshiriq', en: 'Task', ru: 'Поручение' },
      owner: { uz: 'Mas’ul', en: 'Responsible', ru: 'Ответственный' },
      deadline: { uz: 'Muddat', en: 'Deadline', ru: 'Срок' },
    };
    return {
      title: d.title || pick(meeting.name, lang),
      sections: ([
        { kind: 'kv', title: pick(h.info, lang), pairs: [[pick(h.date, lang), d.date], [pick(h.place, lang), d.place], [pick(h.chair, lang), d.chair], [pick(h.secretary, lang), d.secretary]] },
        { kind: 'list', title: pick(h.participants, lang), items: d.participants },
        { kind: 'list', title: pick(h.agenda, lang), items: d.agenda },
        { kind: 'list', title: pick(h.discussion, lang), items: d.discussion.filter(x => x.summary).map(x => (x.speaker ? `${x.speaker}: ${x.summary}` : x.summary)) },
        { kind: 'list', title: pick(h.decisions, lang), items: d.decisions },
        { kind: 'table', title: pick(h.tasks, lang), headers: ['№', pick(h.task, lang), pick(h.owner, lang), pick(h.deadline, lang)], rows: d.tasks.filter(t => t.task).map((t, i) => [String(i + 1), t.task, t.owner, t.deadline]) },
      ] as DocSection[]).filter(nonEmpty),
      signatures: [
        `${pick(h.chair, lang)}: ____________________ ${d.chair}`.trim(),
        `${pick(h.secretary, lang)}: ____________________ ${d.secretary}`.trim(),
      ],
      tasks: d.tasks.filter(t => t.task).map(t => ({ title: t.task, owner: t.owner, dueText: t.deadline, dueDate: t.deadlineISO })),
    };
  },
};

// ---------------------------------------------------------------- APPEAL
const APPEAL_CATEGORIES = ['domestic_conflict', 'theft', 'fraud', 'public_order', 'violence_threat', 'traffic', 'missing_person', 'minors', 'neighbour_dispute', 'other'] as const;
const CATEGORY_LABELS: Record<string, L> = {
  domestic_conflict: { uz: 'Oilaviy-maishiy nizo', en: 'Domestic conflict', ru: 'Семейно-бытовой конфликт' },
  theft: { uz: 'O‘g‘irlik', en: 'Theft', ru: 'Кража' },
  fraud: { uz: 'Firibgarlik', en: 'Fraud', ru: 'Мошенничество' },
  public_order: { uz: 'Jamoat tartibini buzish', en: 'Public order violation', ru: 'Нарушение общественного порядка' },
  violence_threat: { uz: 'Zo‘ravonlik / tahdid', en: 'Violence / threat', ru: 'Насилие / угроза' },
  traffic: { uz: 'Yo‘l harakati', en: 'Traffic', ru: 'Дорожное движение' },
  missing_person: { uz: 'Bedarak yo‘qolgan shaxs', en: 'Missing person', ru: 'Безвестно пропавший' },
  minors: { uz: 'Voyaga yetmaganlar', en: 'Minors', ru: 'Несовершеннолетние' },
  neighbour_dispute: { uz: 'Qo‘shnilar nizosi', en: 'Neighbour dispute', ru: 'Соседский спор' },
  other: { uz: 'Boshqa', en: 'Other', ru: 'Другое' },
};
const URGENCY_LABELS: Record<string, L> = {
  low: { uz: '🟢 Past', en: '🟢 Low', ru: '🟢 Низкая' },
  medium: { uz: '🟡 O‘rta', en: '🟡 Medium', ru: '🟡 Средняя' },
  high: { uz: '🟠 Yuqori', en: '🟠 High', ru: '🟠 Высокая' },
  critical: { uz: '🔴 Kritik — zudlik bilan', en: '🔴 Critical — immediate', ru: '🔴 Критическая — немедленно' },
};

const appealSchema = z.object({
  applicantName: str,
  applicantAddress: str,
  applicantPhone: str,
  incidentDate: str,
  incidentPlace: str,
  category: z.enum(APPEAL_CATEGORIES).catch('other').default('other'),
  urgency: z.enum(['low', 'medium', 'high', 'critical']).catch('medium').default('medium'),
  summary: str,
  facts: strList,
  persons: z.array(z.object({ name: str, role: str })).catch([]).default([]),
  request: str,
  recommendedActions: strList,
  responseLetter: str,
});

const appeal: DocumentTemplate<typeof appealSchema> = {
  id: 'APPEAL',
  emoji: '📝',
  name: { uz: 'Fuqaro murojaati kartochkasi', en: 'Citizen appeal card', ru: 'Карточка обращения гражданина' },
  instructions:
    'Registration card for an oral citizen appeal/complaint received by a police officer. Extract applicant data, when/where it happened, classify the category ' +
    `(one of: ${APPEAL_CATEGORIES.join(', ')}) and urgency (low|medium|high|critical; critical = risk to life/health or ongoing offence), a neutral summary, ` +
    'the key facts, involved persons with their role written in the output language (e.g. applicant / suspect / witness / victim, translated), what the applicant asks for, recommended next actions for the officer (procedural, neutral, no legal conclusions about guilt), ' +
    'and a short polite draft reply letter to the applicant confirming registration and the next steps.',
  skeleton: { applicantName: '', applicantAddress: '', applicantPhone: '', incidentDate: '', incidentPlace: '', category: 'other', urgency: 'medium', summary: '', facts: [], persons: [{ name: '', role: '' }], request: '', recommendedActions: [], responseLetter: '' },
  schema: appealSchema,
  render(d, lang) {
    const h = {
      applicant: { uz: 'Murojaatchi', en: 'Applicant', ru: 'Заявитель' },
      name: { uz: 'F.I.Sh.', en: 'Full name', ru: 'Ф.И.О.' },
      address: { uz: 'Manzil', en: 'Address', ru: 'Адрес' },
      phone: { uz: 'Telefon', en: 'Phone', ru: 'Телефон' },
      incident: { uz: 'Hodisa', en: 'Incident', ru: 'Происшествие' },
      when: { uz: 'Vaqti', en: 'When', ru: 'Когда' },
      where: { uz: 'Joyi', en: 'Where', ru: 'Где' },
      category: { uz: 'Toifa', en: 'Category', ru: 'Категория' },
      urgency: { uz: 'Shoshilinchlik', en: 'Urgency', ru: 'Срочность' },
      summary: { uz: 'Murojaat mazmuni', en: 'Summary', ru: 'Суть обращения' },
      facts: { uz: 'Asosiy faktlar', en: 'Key facts', ru: 'Ключевые факты' },
      persons: { uz: 'Shaxslar', en: 'Persons involved', ru: 'Участники' },
      role: { uz: 'Roli', en: 'Role', ru: 'Роль' },
      request: { uz: 'Murojaatchining talabi', en: 'Applicant’s request', ru: 'Требование заявителя' },
      actions: { uz: 'Tavsiya etilgan choralar', en: 'Recommended actions', ru: 'Рекомендуемые меры' },
      letter: { uz: 'Javob xati loyihasi', en: 'Draft reply letter', ru: 'Проект ответа' },
    };
    return {
      title: pick(appeal.name, lang),
      sections: ([
        { kind: 'kv', title: pick(h.applicant, lang), pairs: [[pick(h.name, lang), d.applicantName], [pick(h.address, lang), d.applicantAddress], [pick(h.phone, lang), d.applicantPhone]] },
        { kind: 'kv', title: pick(h.incident, lang), pairs: [[pick(h.when, lang), d.incidentDate], [pick(h.where, lang), d.incidentPlace], [pick(h.category, lang), pick(CATEGORY_LABELS[d.category], lang)], [pick(h.urgency, lang), pick(URGENCY_LABELS[d.urgency], lang)]] },
        { kind: 'text', title: pick(h.summary, lang), text: d.summary },
        { kind: 'list', title: pick(h.facts, lang), items: d.facts },
        { kind: 'table', title: pick(h.persons, lang), headers: [pick(h.name, lang), pick(h.role, lang)], rows: d.persons.filter(p => p.name).map(p => [p.name, p.role]) },
        { kind: 'text', title: pick(h.request, lang), text: d.request },
        { kind: 'list', title: pick(h.actions, lang), items: d.recommendedActions },
        { kind: 'text', title: pick(h.letter, lang), text: d.responseLetter },
      ] as DocSection[]).filter(nonEmpty),
      signatures: SIGN[lang],
      tasks: [],
    };
  },
};

// ---------------------------------------------------------------- EXPLANATION
const explanationSchema = z.object({
  personName: str,
  personBirthYear: str,
  personAddress: str,
  personRole: str,
  eventDate: str,
  eventPlace: str,
  statement: str,
  keyFacts: strList,
  mentionedPersons: strList,
  inconsistencies: strList,
  followUpQuestions: strList,
});

const explanation: DocumentTemplate<typeof explanationSchema> = {
  id: 'EXPLANATION',
  emoji: '🗂',
  name: { uz: 'Tushuntirish xati loyihasi', en: 'Written explanation draft', ru: 'Проект объяснения' },
  instructions:
    'Draft of a written explanation (statement) taken from a witness/victim/applicant interview. Fill the person data, event date/place and write "statement" as a coherent first-person account ' +
    'that keeps the person’s own facts and wording, without adding anything. List key facts (who, what, when, where), all persons mentioned, any contradictions or unclear points, and follow-up questions the officer should clarify.',
  skeleton: { personName: '', personBirthYear: '', personAddress: '', personRole: '', eventDate: '', eventPlace: '', statement: '', keyFacts: [], mentionedPersons: [], inconsistencies: [], followUpQuestions: [] },
  schema: explanationSchema,
  render(d, lang) {
    const h = {
      person: { uz: 'Shaxs to‘g‘risida', en: 'Person', ru: 'Сведения о лице' },
      name: { uz: 'F.I.Sh.', en: 'Full name', ru: 'Ф.И.О.' },
      born: { uz: 'Tug‘ilgan yili', en: 'Year of birth', ru: 'Год рождения' },
      address: { uz: 'Manzil', en: 'Address', ru: 'Адрес' },
      role: { uz: 'Maqomi', en: 'Status', ru: 'Статус' },
      event: { uz: 'Voqea', en: 'Event', ru: 'Событие' },
      when: { uz: 'Vaqti', en: 'When', ru: 'Когда' },
      where: { uz: 'Joyi', en: 'Where', ru: 'Где' },
      statement: { uz: 'Tushuntirish matni', en: 'Statement', ru: 'Текст объяснения' },
      facts: { uz: 'Asosiy faktlar', en: 'Key facts', ru: 'Ключевые факты' },
      persons: { uz: 'Tilga olingan shaxslar', en: 'Persons mentioned', ru: 'Упомянутые лица' },
      gaps: { uz: 'Noaniqliklar / qarama-qarshiliklar', en: 'Gaps / contradictions', ru: 'Неясности / противоречия' },
      questions: { uz: 'Aniqlashtirish uchun savollar', en: 'Follow-up questions', ru: 'Уточняющие вопросы' },
    };
    return {
      title: pick(explanation.name, lang),
      sections: ([
        { kind: 'kv', title: pick(h.person, lang), pairs: [[pick(h.name, lang), d.personName], [pick(h.born, lang), d.personBirthYear], [pick(h.address, lang), d.personAddress], [pick(h.role, lang), d.personRole]] },
        { kind: 'kv', title: pick(h.event, lang), pairs: [[pick(h.when, lang), d.eventDate], [pick(h.where, lang), d.eventPlace]] },
        { kind: 'text', title: pick(h.statement, lang), text: d.statement },
        { kind: 'list', title: pick(h.facts, lang), items: d.keyFacts },
        { kind: 'list', title: pick(h.persons, lang), items: d.mentionedPersons },
        { kind: 'list', title: pick(h.gaps, lang), items: d.inconsistencies },
        { kind: 'list', title: pick(h.questions, lang), items: d.followUpQuestions },
      ] as DocSection[]).filter(nonEmpty),
      signatures: [
        { uz: 'Tushuntirish beruvchi: ____________________ (imzo)', en: 'Person giving the statement: ____________________ (signature)', ru: 'Объяснение дал(а): ____________________ (подпись)' }[lang],
        ...SIGN[lang],
      ],
      tasks: [],
    };
  },
};

// ---------------------------------------------------------------- DAILY_REPORT
const dailySchema = z.object({
  date: str,
  area: str,
  activities: strList,
  preventiveTalks: strList,
  incidents: z.array(z.object({ time: str, place: str, description: str, actionTaken: str })).catch([]).default([]),
  issues: strList,
  tomorrowPlan: strList,
});

const daily: DocumentTemplate<typeof dailySchema> = {
  id: 'DAILY_REPORT',
  emoji: '📊',
  name: { uz: 'Kunlik xizmat hisoboti', en: 'Daily duty report', ru: 'Ежедневный служебный отчёт' },
  instructions:
    'Daily duty report of a police/prevention officer dictated at the end of the shift. Extract the date, service area, activities done, preventive talks held (with whom/where), ' +
    'incidents (time, place, short description, action taken), problems needing management attention, and the plan for tomorrow. Plans for tomorrow are also tasks.',
  skeleton: { date: '', area: '', activities: [], preventiveTalks: [], incidents: [{ time: '', place: '', description: '', actionTaken: '' }], issues: [], tomorrowPlan: [] },
  schema: dailySchema,
  render(d, lang) {
    const h = {
      info: { uz: 'Umumiy', en: 'General', ru: 'Общее' },
      date: { uz: 'Sana', en: 'Date', ru: 'Дата' },
      area: { uz: 'Xizmat hududi', en: 'Service area', ru: 'Участок' },
      activities: { uz: 'Bajarilgan ishlar', en: 'Activities', ru: 'Проделанная работа' },
      talks: { uz: 'Profilaktik suhbatlar', en: 'Preventive talks', ru: 'Профилактические беседы' },
      incidents: { uz: 'Hodisalar', en: 'Incidents', ru: 'Происшествия' },
      time: { uz: 'Vaqt', en: 'Time', ru: 'Время' },
      place: { uz: 'Joy', en: 'Place', ru: 'Место' },
      desc: { uz: 'Mazmuni', en: 'Description', ru: 'Описание' },
      action: { uz: 'Ko‘rilgan chora', en: 'Action taken', ru: 'Принятые меры' },
      issues: { uz: 'Muammolar', en: 'Issues', ru: 'Проблемы' },
      plan: { uz: 'Ertangi reja', en: 'Plan for tomorrow', ru: 'План на завтра' },
    };
    return {
      title: pick(daily.name, lang),
      sections: ([
        { kind: 'kv', title: pick(h.info, lang), pairs: [[pick(h.date, lang), d.date], [pick(h.area, lang), d.area]] },
        { kind: 'list', title: pick(h.activities, lang), items: d.activities },
        { kind: 'list', title: pick(h.talks, lang), items: d.preventiveTalks },
        { kind: 'table', title: pick(h.incidents, lang), headers: [pick(h.time, lang), pick(h.place, lang), pick(h.desc, lang), pick(h.action, lang)], rows: d.incidents.filter(i => i.description).map(i => [i.time, i.place, i.description, i.actionTaken]) },
        { kind: 'list', title: pick(h.issues, lang), items: d.issues },
        { kind: 'list', title: pick(h.plan, lang), items: d.tomorrowPlan },
      ] as DocSection[]).filter(nonEmpty),
      signatures: SIGN[lang],
      tasks: d.tomorrowPlan.map(p => ({ title: p })),
    };
  },
};

// ---------------------------------------------------------------- FRAUD_CHECK
const fraudSchema = z.object({
  riskLevel: z.enum(['low', 'medium', 'high']).catch('medium').default('medium'),
  scheme: str,
  summary: str,
  redFlags: strList,
  whatToDo: strList,
  extractedContacts: strList,
});
const RISK: Record<string, L> = {
  low: { uz: '🟢 Past xavf', en: '🟢 Low risk', ru: '🟢 Низкий риск' },
  medium: { uz: '🟡 Shubhali', en: '🟡 Suspicious', ru: '🟡 Подозрительно' },
  high: { uz: '🔴 Yuqori xavf — firibgarlik belgilari', en: '🔴 High risk — fraud indicators', ru: '🔴 Высокий риск — признаки мошенничества' },
};

const fraud: DocumentTemplate<typeof fraudSchema> = {
  id: 'FRAUD_CHECK',
  emoji: '🛡',
  name: { uz: 'Firibgarlik tekshiruvi', en: 'Fraud check', ru: 'Проверка на мошенничество' },
  instructions:
    'A citizen forwarded a suspicious call recording, voice message, SMS or chat. Assess the fraud risk (low|medium|high), name the likely scheme ' +
    '(e.g. fake bank employee asking for SMS code/card data, fake prize, fake relative in trouble, fake buyer/seller, investment scam, phishing link), ' +
    'list the concrete red flags found in the source, practical steps the citizen should take now (never share codes, call the bank via official number, report to 102), and phone numbers/links/cards mentioned.',
  skeleton: { riskLevel: 'medium', scheme: '', summary: '', redFlags: [], whatToDo: [], extractedContacts: [] },
  schema: fraudSchema,
  render(d, lang) {
    const h = {
      result: { uz: 'Natija', en: 'Result', ru: 'Результат' },
      risk: { uz: 'Xavf darajasi', en: 'Risk level', ru: 'Уровень риска' },
      scheme: { uz: 'Sxema', en: 'Scheme', ru: 'Схема' },
      summary: { uz: 'Xulosa', en: 'Summary', ru: 'Вывод' },
      flags: { uz: 'Xavf belgilari', en: 'Red flags', ru: 'Признаки' },
      todo: { uz: 'Nima qilish kerak', en: 'What to do', ru: 'Что делать' },
      contacts: { uz: 'Aniqlangan raqam/havolalar', en: 'Numbers/links found', ru: 'Найденные номера/ссылки' },
    };
    return {
      title: pick(fraud.name, lang),
      sections: ([
        { kind: 'kv', title: pick(h.result, lang), pairs: [[pick(h.risk, lang), pick(RISK[d.riskLevel], lang)], [pick(h.scheme, lang), d.scheme]] },
        { kind: 'text', title: pick(h.summary, lang), text: d.summary },
        { kind: 'list', title: pick(h.flags, lang), items: d.redFlags },
        { kind: 'list', title: pick(h.todo, lang), items: d.whatToDo },
        { kind: 'list', title: pick(h.contacts, lang), items: d.extractedContacts },
      ] as DocSection[]).filter(nonEmpty),
      signatures: [],
      tasks: [],
    };
  },
};

export const DOCUMENT_TEMPLATES: Record<DocType, DocumentTemplate> = {
  MEETING: meeting,
  APPEAL: appeal,
  EXPLANATION: explanation,
  DAILY_REPORT: daily,
  FRAUD_CHECK: fraud,
} as Record<DocType, DocumentTemplate>;

export const DISCLAIMER: Record<Lang, string> = {
  uz: 'AI tomonidan tayyorlangan loyiha. Xodim tomonidan tekshirilib, tasdiqlanishi shart.',
  en: 'AI-generated draft. Must be reviewed and approved by the responsible officer.',
  ru: 'Проект подготовлен ИИ. Подлежит проверке и утверждению ответственным сотрудником.',
};
