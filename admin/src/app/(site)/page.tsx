import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Play } from 'lucide-react';
import { LandingMotion } from '../../components/site/landing-motion';
import { BOT_URL, REPO_URL } from '../../lib/site';
import './landing.css';

export const metadata: Metadata = {
  title: 'SADOO: ovozli xabardan imzolanadigan hujjat',
  description: 'IIV xodimlari uchun Telegram bot. O‘zbek nutqini matnga aylantiradi, topshiriqlarni ajratadi va bayonnoma, javob xati kabi hujjatlarni DOCX yoki PDF qilib beradi.',
};

// Bar heights and delays are fixed so server and client render the same markup.
const BARS = [0.35, 0.6, 0.9, 0.5, 0.75, 1, 0.55, 0.8, 0.4, 0.95, 0.65, 0.3, 0.85, 1, 0.6, 0.45, 0.8, 0.5, 0.9, 0.35, 0.7, 0.55];

const STEPS = [
  { title: 'Ovoz yoki material yuborasiz', text: 'Ovozli xabar, audio, video, rasm, PDF yoki oddiy matn. Bot nutqni matnga aylantiradi.' },
  { title: 'Bot ajratib beradi', text: 'Qisqa xulosa, asosiy fikrlar va topshiriqlar. Har bir topshiriqda ijrochi va muddat bor, muddat yaqinlashganda bot eslatadi.' },
  { title: 'Hujjatni tanlaysiz', text: 'Kerakli shablon tanlanadi, hujjat DOCX yoki PDF bo‘lib keladi. Siz tekshirasiz va imzolaysiz.' },
];

const DOCS = [
  ['Majlis bayonnomasi', 'Xizmat yig‘ilishi yozuvi', 'Qarorlar, topshiriqlar, imzo qatorlari'],
  ['Murojaat kartochkasi', 'Fuqaroning murojaati', 'Tasnif, shoshilinchlik darajasi, javob xati'],
  ['Tushuntirish xati', 'Voqea haqida ovozli tushuntirish', 'Rasmiy shakldagi xat'],
  ['Kunlik hisobot', 'Kun davomidagi ishlar', 'Qisqa yozma hisobot'],
  ['Firibgarlik tekshiruvi', 'Gumonli xabar yoki suhbat', 'Belgilar tahlili'],
];

const CMDS = [
  ['/bayonnoma', 'Yozishmaga javob sifatida yuboriladi. Xulosa, asosiy fikrlar va topshiriqlar chiqadi.'],
  ['/hujjat', 'Hujjat turini tanlaysiz, fayl guruhga yoki shaxsiy chatga tushadi.'],
  ['/topshiriqlar', 'Guruhdagi ochiq vazifalar. A‘zo “o‘zimga olaman” tugmasi bilan vazifani oladi.'],
  ['/sozlamalar', 'Guruh tili, fayllar qayerga tushishi, kim ishlatishi va eslatmalar. Faqat adminlar uchun.'],
];

const FACTS = [
  ['Kirish', 'Sayt parol so‘ramaydi. Kirish Telegramdagi tasdiq bilan bajariladi. Kod 5 daqiqa amal qiladi va bir marta ishlaydi.'],
  ['Ruxsatlar', 'Administratorlar faqat o‘z roliga berilgan ruxsatlar doirasida ishlaydi.'],
  ['Jurnal', 'Har bir o‘zgarish faollik jurnaliga yoziladi.'],
  ['Inson nazorati', 'Hujjat AI loyihasi sifatida beriladi. Uni xodim tekshiradi va imzolaydi. Material mos kelmasa, hujjat yaratilmaydi.'],
];

const i = (n: number) => ({ '--i': n }) as React.CSSProperties;

export default function Landing() {
  return (
    <div className="l-root">
      {/* Enables the reveal styles before first paint; without JS nothing is hidden. */}
      <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('rv-on')" }} />
      <LandingMotion />

      <header className="l-head">
        <div className="l-wrap">
          <Link href="/" className="s-logo" aria-label="SADOO, bosh sahifa">
            <Image src="/logo-mark.png" alt="" width={30} height={30} priority />
            SADOO
          </Link>
          <nav className="l-nav" aria-label="Bo‘limlar">
            <a href="#qanday">Qanday ishlaydi</a>
            <a href="#hujjatlar">Hujjatlar</a>
            <a href="#guruh">Guruhda</a>
            <a href="#xavfsizlik">Xavfsizlik</a>
          </nav>
          <div className="l-head-actions">
            <Link href="/kirish" className="l-link">
              Saytga kirish
            </Link>
            <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid sm">
              Botda boshlash
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="l-hero">
          <div className="l-wrap">
            <div>
              <h1>
                <span className="ln">
                  <span>Ovozli xabar yuboring.</span>
                </span>
                <span className="ln">
                  <span>Imzolanadigan hujjat oling.</span>
                </span>
              </h1>
              <p className="lede l-in" style={i(4)}>
                Xizmat yig‘ilishi yoki fuqaro murojaatini botga ovoz bilan ayting. Bayonnoma, javob xati va topshiriqlar tayyor holda qaytadi.
              </p>
              <div className="l-cta l-in" style={i(5)}>
                <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid">
                  Botda boshlash
                </a>
                <Link href="/kirish" className="l-link">
                  Saytga kirish
                </Link>
              </div>
              <p className="l-fine l-in" style={i(6)}>
                O‘zbek, rus va ingliz tillarida ishlaydi. Telegramda, alohida ilova o‘rnatish shart emas.
              </p>
            </div>

            <div className="l-in" style={i(2)}>
              <div className="l-stage">
                <div className="l-voice" aria-hidden="true">
                  <span className="l-play">
                    <Play size={14} fill="currentColor" />
                  </span>
                  <span className="l-bars">
                    {BARS.map((h, n) => (
                      <i key={n} style={{ '--h': h, '--d': `${(n % 7) * -0.17}s` } as React.CSSProperties} />
                    ))}
                  </span>
                  <small>0:42</small>
                </div>

                <div className="l-sheet" role="img" aria-label="Namuna: ovozli xabardan yaratilgan bayonnoma varag‘i">
                  <div data-w="l1" className="ttl">
                    BAYONNOMA № 14
                  </div>
                  <div data-w="l2" className="sub">
                    Xizmat yig‘ilishi, 21 dekabr 2026, 09:30
                  </div>
                  <p data-w="l3">
                    <b>Eshitildi:</b> hududda profilaktika choralari rejasi.
                  </p>
                  <p data-w="l4" style={{ marginBottom: 4 }}>
                    <b>Qaror qilindi:</b>
                  </p>
                  <ol>
                    <li data-w="l5">Reyd jadvali tayyorlansin. Mas‘ul: Karimov. Muddat: 25.12.</li>
                    <li data-w="l6">Natijalar bo‘yicha hisobot topshirilsin. Mas‘ul: Aliyeva. Muddat: 27.12.</li>
                  </ol>
                  <div data-w="l7" className="l-sign">
                    <span>Raislik qiluvchi</span>
                    <span>Kotib</span>
                  </div>
                  <div className="l-stamp" aria-hidden="true">
                    <div>
                      SADOO
                      <small>TAYYOR</small>
                    </div>
                  </div>
                </div>
              </div>
              <p className="l-caption">Namuna. Bot 42 soniyalik ovozli xabardan shu varaqni yaratadi, matn esa DOCX yoki PDF bo‘lib yuklanadi.</p>
            </div>
          </div>
        </section>

        <section className="l-sec" id="qanday">
          <div className="l-wrap l-split">
            <div>
              <h2 data-rv>Qo‘lda yozish o‘rniga bitta xabar</h2>
              <p className="intro" data-rv style={i(1)}>
                Majlisdan keyin bayonnoma yozish, topshiriqlarni daftarga ko‘chirish va muddatlarni eslab yurish kerak emas.
              </p>
            </div>
            <ol className="l-steps">
              {STEPS.map((s, n) => (
                <li key={s.title} data-rv style={i(n)}>
                  <div>
                    <h3>{s.title}</h3>
                    <p>{s.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="l-sec alt" id="hujjatlar">
          <div className="l-wrap">
            <h2 data-rv>Beshta hujjat shabloni</h2>
            <table className="l-table">
              <thead>
                <tr data-rv style={i(1)}>
                  <th scope="col">Hujjat</th>
                  <th scope="col">Nimadan tayyorlanadi</th>
                  <th scope="col">Ichida nima bor</th>
                </tr>
              </thead>
              <tbody>
                {DOCS.map(([name, from, inside], n) => (
                  <tr key={name} data-rv style={i(n + 2)}>
                    <td>{name}</td>
                    <td>{from}</td>
                    <td>{inside}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="l-aside" data-rv>
              Hujjatlar rasmiy ko‘rinishda: Times New Roman, jadvallar va imzo qatorlari. Foydalanuvchining lavozimi va bo‘linmasi avtomatik qo‘yiladi. Material shablonga mos kelmasa, bot hujjat yaratmaydi va limitdan yechmaydi.
            </p>
          </div>
        </section>

        <section className="l-sec l-band" id="guruh">
          <div className="l-wrap l-split">
            <div>
              <h2 data-rv>Bo‘lim chatida ham ishlaydi</h2>
              <p className="intro" data-rv style={i(1)}>
                Botni guruhga qo‘shing. U faqat o‘z buyruqlariga javob beradi va odamlar suhbatiga aralashmaydi. Topshiriqlar a‘zolarga familiya yoki @username bo‘yicha biriktiriladi.
              </p>
              <dl className="l-cmds">
                {CMDS.map(([c, d], n) => (
                  <div key={c} data-rv style={i(n + 2)}>
                    <dt>{c}</dt>
                    <dd>{d}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div>
              <div className="l-chat" role="img" aria-label="Namuna guruh suhbati: bot bayonnoma va topshiriqlar kartasini chiqaradi">
                <div className="l-m" data-rv style={i(0)}>
                  <b>Aliyeva</b>
                  Reyd jadvalini Karimov tayyorlaydi, 25-dekabrgacha.
                </div>
                <div className="l-m b2" data-rv style={i(1)}>
                  <b>Karimov</b>
                  Qabul qildim, ertaga tashlayman.
                </div>
                <div className="l-m" data-rv style={i(2)}>
                  <b>Aliyeva</b>
                  <span className="cmd">/bayonnoma</span>
                </div>
                <div className="l-botslot">
                  <div className="l-typing" data-rv style={i(3)} aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className="l-m bot" data-rv style={i(7)}>
                  <b>SADOO</b>
                  Bayonnoma tayyor. Topshiriqlar:
                  <ul>
                    <li>Reyd jadvalini tayyorlash, Karimov, 25.12</li>
                  </ul>
                    <div className="l-actions">
                      <span>O‘zimga olaman</span>
                      <span>DOCX</span>
                    </div>
                  </div>
                </div>
              </div>
              <p className="l-chat-note">Namuna suhbat.</p>
            </div>
          </div>
        </section>

        <section className="l-sec">
          <div className="l-wrap l-two">
            <div data-rv>
              <h2>Ish botda. Sayt arxiv va nazorat uchun.</h2>
              <p>Yangi material, hujjat tayyorlash, guruh buyruqlari va eslatmalar Telegramda bajariladi. Saytda esa tayyor hujjatlaringiz, topshiriqlar holati va tarif limitingiz turadi.</p>
            </div>
            <div data-rv style={i(1)}>
              <p style={{ marginTop: 0 }}>Kirish parolsiz: Telegramdagi tasdiq yetarli. Ichkarida hujjatlarni yuklab olasiz va bajarilgan topshiriqlarni belgilaysiz.</p>
              <Link href="/kirish" className="s-btn solid">
                Saytga kirish
              </Link>
            </div>
          </div>
        </section>

        <section className="l-sec alt" id="xavfsizlik">
          <div className="l-wrap">
            <h2 data-rv>Rasmiy ish uchun mo‘ljallangan</h2>
            <dl className="l-facts" style={{ marginTop: 40 }}>
              {FACTS.map(([t, d], n) => (
                <div key={t} data-rv style={i(n)}>
                  <dt>{t}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="l-final">
          <div className="l-wrap">
            <h2 data-rv>Birinchi bayonnomani bugun ovozdan yarating.</h2>
            <div className="l-cta" data-rv style={i(2)}>
              <a href={BOT_URL} target="_blank" rel="noopener noreferrer" className="s-btn solid">
                Botda boshlash
              </a>
              <Link href="/kirish" className="l-link">
                Saytga kirish
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="l-foot">
        <div className="l-wrap">
          <span>SADOO. “Jamoat xavfsizligi 2026” hackathoni uchun ishlab chiqilgan, jamoa Bitrix.</span>
          <span style={{ display: 'flex', gap: 22 }}>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            <Link href="/login">Administratorlar uchun</Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
