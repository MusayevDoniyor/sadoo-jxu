import type { Metadata } from 'next';
import Link from 'next/link';
import { DocumentCard, Empty } from '../../../../components/site/parts';
import { fmt } from '../../../../lib/site-i18n';
import { getCabinetDict, userApi, WebDocuments } from '../../../../lib/user-api';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getCabinetDict()).t.meta.docs };
}

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  const [data, { t }] = await Promise.all([userApi<WebDocuments>(`/web/documents?page=${page}`), getCabinetDict()]);
  const c = t.cab;
  return (
    <>
      <div className="s-page-head s-enter">
        <h1>{c.docsTitle}</h1>
        <p>{fmt(c.docsDesc, { n: data.total })}</p>
      </div>
      {data.items.length === 0 ? (
        <div className="s-box">
          <Empty title={c.noDocs} text={c.noDocsPage} cta c={c} />
        </div>
      ) : (
        data.items.map((doc, n) => <DocumentCard key={doc.id} doc={doc} index={n} c={c} />)
      )}
      {data.pages > 1 && (
        <nav className="s-pager" aria-label={c.pagesAria}>
          {page > 1 ? (
            <Link href={`/app/hujjatlar?page=${page - 1}`} className="s-btn outline sm">
              {c.prev}
            </Link>
          ) : (
            <span />
          )}
          <span>
            {page} / {data.pages}
          </span>
          {page < data.pages ? (
            <Link href={`/app/hujjatlar?page=${page + 1}`} className="s-btn outline sm">
              {c.next}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  );
}
