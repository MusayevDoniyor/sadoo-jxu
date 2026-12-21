import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Check, FileText, Languages, ListChecks, LockKeyhole, Mic, Play, ShieldCheck, UsersRound, LayoutDashboard } from 'lucide-react';
import { BOT_URL, BOT_USERNAME, REPO_URL } from '../../lib/site';

export const metadata: Metadata = {
  title: 'SADOO — ovozdan tayyor hujjatgacha',
  description: 'IIV xodimlari uchun Telegram bot: o‘zbek nutqini matnga aylantiradi, topshiriqlarni ajratadi va imzolashga tayyor hujjat yaratadi.',
};

const WAVE = [9, 16, 24, 12, 20, 28, 14, 22, 10, 26, 18, 8, 24, 30, 16, 12, 22, 14, 26, 10, 18, 24, 12, 20];

const STEPS = [
  { title: 'Ovoz yuboring', text: 'Botga ovozli xabar, majlis yozuvi, video, rasm, PDF yoki oddiy matn yuboring. O‘zbek, rus va ingliz tillari qo‘llab-quvvatlanadi.' },
  { title: 'SADOO tahlil qiladi', text: 'Nutq matnga aylanadi, qisqa xulosa, asosiy fikrlar va ijrochi hamda muddat ko‘rsatilgan topshiriqlar ajratiladi.' },
  { title: 'Hujjat tayyor', text: 'Kerakli hujjat turini tanlang — DOCX yoki PDF ni yuklab oling, tekshiring va imzolang.' },
];

const FEATURES = [
  { icon: Mic, title: 'O‘zbek nutqini tushunadi', text: 'Ovozli xabar va yozuvlar aniq matnga aylanadi. Lavozim va bo‘linma nomlari hujjatga avtomatik qo‘yiladi.' },
  {
    icon: FileText,
    title: 'Rasmiy hujjat shablonlari',
    text: 'Bayonnoma, murojaat javobi, tushuntirish xati, kunlik hisobot — Times New Roman, jadvallar va imzo qatorlari bilan.',
  },
  { icon: ListChecks, title: 'Topshiriqlar va eslatmalar', text: 'Har bir topshiriq ijrochi va muddat bilan saqlanadi. Muddat yaqinlashganda bot o‘zi eslatadi.' },
  { icon: UsersRound, title: 'Bo‘lim guruhlari uchun', text: 'Botni ish guruhiga qo‘shing: bitta buyruq bilan yozishma bayonnomaga, vazifalar esa a’zolarga aylanadi.' },
  { icon: LayoutDashboard, title: 'Boshqaruv paneli', text: 'Rahbariyat uchun hujjatlar, ijro holati va murojaatlar bo‘yicha dashboard, rollar va faollik jurnali.' },
  { icon: ShieldCheck, title: 'Xavfsizlik birinchi o‘rinda', text: 'Rollar bo‘yicha ruxsatlar, urinishlar cheklovi, AI uchun himoya filtri va har bir o‘zgarishning jurnali.' },
];

const DOCS = [
  { e: '📋', name: 'Majlis bayonnomasi', text: 'Qarorlar va topshiriqlar bilan' },
  { e: '📨', name: 'Murojaat kartochkasi', text: 'Tasnif, shoshilinchlik va javob xati' },
  { e: '✍️', name: 'Tushuntirish xati', text: 'Rasmiy shaklda, imzo uchun tayyor' },
  { e: '📊', name: 'Kunlik hisobot', text: 'Kun davomidagi ishlar xulosasi' },
  { e: '🔎', name: 'Firibgarlik tekshiruvi', text: 'Gumonli holatlar belgilari tahlili' },
];

const CMDS = [
  ['/bayonnoma', 'Yozishmaga javob sifatida yuboring — xulosa, asosiy fikrlar va topshiriqlar kartasi chiqadi.'],
  ['/hujjat', 'Kerakli hujjat turini tanlang va guruhga yoki shaxsiy chatga oling.'],
  ['/topshiriqlar', 'Guruhdagi ochiq vazifalar. A’zo “o‘zimga olaman” tugmasi bilan vazifani oladi.'],
  ['/sozlamalar', 'Guruh tili, fayllar qayerga tushishi, kim ishlatishi va eslatmalar (adminlar uchun).'],
];

export default function Landing() {
  return (
    <>
      <header className="s-head">
        <div className="s-wrap">
          <Link href="/" className="s-logo" aria-label="SADOO bosh sahifa">
            <Image src="/logo-mark.png" alt="" width={32} height={32} priority />
            SADOO
          </Link>
          <nav className="s-nav" aria-label="Bo‘limlar">
            <a href="#qanday">Qanday ishlaydi</a>
            <a href="#imkoniyatlar">Imkoniyatlar</a>
            <a href="#guruh">Guruh rejimi</a>
            <a href="#xavfsizlik">Xavfsizlik</a>
          </nav>
          <div className="s-head-actions">
            <Link href="/kirish" className="s-btn ghost sm">
              Saytga kirish
            </Link>
            <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn primary sm">
              Botni ochish
            </a>
          </div>
        </div>
      </header>

      <section className="s-hero">
        <div className="s-wrap">
          <div>
            <span className="s-label">IIV xodimlari uchun · Telegram bot</span>
            <h1>
              Ovozdan — <em>tayyor hujjatgacha</em>.
            </h1>
            <p className="s-sub">
              Ovozli xabar yuboring. SADOO o‘zbek nutqini matnga aylantiradi, topshiriqlarni ajratadi va imzolashga tayyor bayonnoma, murojaat javobi yoki tushuntirish xatini
              yaratadi.
            </p>
            <div className="s-cta">
              <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn primary">
                Telegram’da boshlash <ArrowRight size={18} />
              </a>
              <Link href="/kirish" className="s-btn ghost">
                Saytga kirish
              </Link>
            </div>
            <div className="s-hero-meta">
              <span>O‘zbek · Rus · Ingliz</span>
              <span>DOCX · PDF</span>
              <span>Guruh rejimi</span>
            </div>
          </div>

          <div className="s-phone" aria-hidden="true">
            <div className="s-phone-bar">
              <Image src="/logo-mark.png" alt="" width={30} height={30} />
              <div>
                <b>SADOO</b>
                <small>@{BOT_USERNAME}</small>
              </div>
            </div>
            <div className="s-chat">
              <div className="s-msg out">
                <div className="s-voice">
                  <span className="s-play">
                    <Play size={13} fill="currentColor" />
                  </span>
                  <span className="s-wave">
                    {WAVE.map((h, i) => (
                      <i key={i} style={{ height: h, animationDelay: `${(i % 8) * 0.12}s` }} />
                    ))}
                  </span>
                  <small>0:42</small>
                </div>
              </div>
              <div className="s-msg in">
                <h4>📋 Majlis bayonnomasi</h4>
                Hududda profilaktika choralari rejasi muhokama qilindi, ijrochilar va muddatlar belgilandi.
                <ul>
                  <li>Reyd jadvalini tayyorlash — 25.12</li>
                  <li>Natijalar bo‘yicha hisobot — 27.12</li>
                </ul>
                <div className="s-msg-btns">
                  <span>PDF</span>
                  <span>DOCX</span>
                  <span>📌 Topshiriqlar</span>
                </div>
              </div>
            </div>
            <div className="s-sample">Namuna</div>
          </div>
        </div>
      </section>

      <div className="s-facts">
        <div className="s-wrap">
          <div className="s-fact">
            <b>5</b>
            <span>tayyor hujjat shabloni</span>
          </div>
          <div className="s-fact">
            <b>3</b>
            <span>til: o‘zbek, rus, ingliz</span>
          </div>
          <div className="s-fact">
            <b>DOCX · PDF</b>
            <span>imzolashga tayyor format</span>
          </div>
          <div className="s-fact">
            <b>Telegram</b>
            <span>alohida ilova o‘rnatish shart emas</span>
          </div>
        </div>
      </div>

      <section className="s-section" id="qanday">
        <div className="s-wrap">
          <div className="s-section-head">
            <span className="s-label" style={{ color: 'var(--accent)' }}>
              Qanday ishlaydi
            </span>
            <h2 className="s-h2">Uch qadam, daqiqalar ichida</h2>
            <p className="s-lead">Qo‘lda yozish, qayta terish va topshiriqlarni daftarda yuritish o‘rniga — bitta xabar.</p>
          </div>
          <div className="s-steps">
            {STEPS.map(s => (
              <div className="s-step" key={s.title}>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="s-section alt" id="imkoniyatlar">
        <div className="s-wrap">
          <div className="s-section-head">
            <span className="s-label" style={{ color: 'var(--accent)' }}>
              Imkoniyatlar
            </span>
            <h2 className="s-h2">Xodim uchun qulay, rahbar uchun shaffof</h2>
          </div>
          <div className="s-grid">
            {FEATURES.map(f => (
              <div className="s-card" key={f.title}>
                <div className="s-ico">
                  <f.icon size={22} />
                </div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="s-section">
        <div className="s-wrap">
          <div className="s-section-head">
            <span className="s-label" style={{ color: 'var(--accent)' }}>
              Hujjat turlari
            </span>
            <h2 className="s-h2">Kundalik ishning asosiy hujjatlari</h2>
          </div>
          <div className="s-docs">
            {DOCS.map(d => (
              <div className="s-doc" key={d.name}>
                <span className="e">{d.e}</span>
                <b>{d.name}</b>
                <small>{d.text}</small>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="s-section s-group" id="guruh">
        <div className="s-wrap">
          <div>
            <span className="s-label">Guruh rejimi</span>
            <h2 className="s-h2" style={{ margin: '14px 0 14px' }}>
              Bo‘lim chatini ish quroliga aylantiring
            </h2>
            <p className="s-lead">
              Botni guruhga qo‘shing. U faqat o‘z buyruqlariga javob beradi, odamlar suhbatiga aralashmaydi. Topshiriqlar a’zolarga familiya yoki @username bo‘yicha biriktiriladi.
            </p>
          </div>
          <div className="s-cmds">
            {CMDS.map(([c, d]) => (
              <div className="s-cmd" key={c}>
                <code>{c}</code>
                <span>{d}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="s-section alt">
        <div className="s-wrap">
          <div className="s-two">
            <div className="s-panel main">
              <span className="s-label">Asosiy ish — botda</span>
              <h3>Material yuborish va hujjat olish</h3>
              <p>Hamma narsa Telegram’da: yangi material, hujjat tayyorlash, topshiriqlar, guruh buyruqlari va eslatmalar.</p>
              <ul className="s-ticks">
                <li>
                  <Check size={16} /> Ilova o‘rnatish va parol shart emas
                </li>
                <li>
                  <Check size={16} /> Telegram akkaunti — yagona kirish
                </li>
                <li>
                  <Check size={16} /> Telefon va kompyuterda bir xil ishlaydi
                </li>
              </ul>
              <div className="s-cta">
                <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn primary">
                  Botni ochish <ArrowRight size={18} />
                </a>
              </div>
            </div>
            <div className="s-panel">
              <span className="s-label" style={{ color: 'var(--accent)' }}>
                Sayt — shaxsiy kabinet
              </span>
              <h3>Hujjatlar va topshiriqlar bir joyda</h3>
              <p>Telegram orqali kiring: tayyor hujjatlarni DOCX/PDF qilib yuklab oling, topshiriqlar holatini belgilang va tarif limitingizni kuzating.</p>
              <ul className="s-ticks">
                <li>
                  <Check size={16} color="var(--accent)" /> Parolsiz, bot orqali tasdiqlanadigan kirish
                </li>
                <li>
                  <Check size={16} color="var(--accent)" /> Barcha hujjatlar va xulosalar tarixi
                </li>
                <li>
                  <Check size={16} color="var(--accent)" /> Ochiq va bajarilgan topshiriqlar
                </li>
              </ul>
              <div className="s-cta">
                <Link href="/kirish" className="s-btn solid">
                  Saytga kirish
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="s-section" id="xavfsizlik">
        <div className="s-wrap">
          <div className="s-section-head">
            <span className="s-label" style={{ color: 'var(--accent)' }}>
              Xavfsizlik
            </span>
            <h2 className="s-h2">Rasmiy ish uchun mos qurilgan</h2>
          </div>
          <div className="s-grid">
            <div className="s-card">
              <div className="s-ico">
                <LockKeyhole size={22} />
              </div>
              <h3>Parolsiz kirish</h3>
              <p>Saytga kirish Telegram’dagi tasdiq orqali amalga oshadi. Kod 5 daqiqa amal qiladi va bir marta ishlaydi.</p>
            </div>
            <div className="s-card">
              <div className="s-ico">
                <ShieldCheck size={22} />
              </div>
              <h3>Rollar va jurnal</h3>
              <p>Administratorlar faqat o‘z ruxsatlari doirasida ishlaydi. Har bir o‘zgarish faollik jurnaliga yoziladi.</p>
            </div>
            <div className="s-card">
              <div className="s-ico">
                <Languages size={22} />
              </div>
              <h3>Inson nazorati</h3>
              <p>Hujjatlar AI loyihasi sifatida beriladi: xodim tekshiradi va imzolaydi. Mos kelmagan material hujjatga aylantirilmaydi.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="s-final">
        <div className="s-wrap">
          <h2>Keyingi majlis bayonnomasini ovozdan yarating</h2>
          <p>Botni oching va birinchi ovozli xabaringizni yuboring.</p>
          <div className="s-cta">
            <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn primary">
              Telegram’da boshlash <ArrowRight size={18} />
            </a>
            <Link href="/kirish" className="s-btn ghost">
              Saytga kirish
            </Link>
          </div>
        </div>
      </section>

      <footer className="s-foot">
        <div className="s-wrap">
          <span>SADOO · “Jamoat xavfsizligi – 2026” hackathoni uchun ishlab chiqilgan · Jamoa Bitrix</span>
          <span style={{ display: 'flex', gap: 18 }}>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <Link href="/login">Administratorlar uchun</Link>
          </span>
        </div>
      </footer>
    </>
  );
}
