import Link from 'next/link';
import { DocumentCard, Empty } from '../../../../components/site/parts';
import { userApi, WebDocuments } from '../../../../lib/user-api';

export const metadata = { title: 'Hujjatlar | SADOO' };

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  const data = await userApi<WebDocuments>(`/web/documents?page=${page}`);
  return (
    <>
      <div className="s-page-head">
        <h1>Hujjatlar</h1>
        <p>Botga yuborgan materiallaringiz va ulardan tayyorlangan hujjatlar. Jami: {data.total}.</p>
      </div>
      {data.items.length === 0 ? (
        <div className="s-box">
          <Empty title="Hozircha hujjat yo‘q" text="Botga ovozli xabar yoki matn yuboring, natija shu yerda paydo bo‘ladi." cta />
        </div>
      ) : (
        data.items.map((doc, i) => <DocumentCard key={doc.id} doc={doc} index={i} />)
      )}
      {data.pages > 1 && (
        <nav className="s-pager" aria-label="Sahifalar">
          {page > 1 ? (
            <Link href={`/app/hujjatlar?page=${page - 1}`} className="s-btn outline sm">
              Oldingi
            </Link>
          ) : (
            <span />
          )}
          <span>
            {page} / {data.pages}
          </span>
          {page < data.pages ? (
            <Link href={`/app/hujjatlar?page=${page + 1}`} className="s-btn outline sm">
              Keyingi
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
