import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function DataPenerimaanPiutangRemovedPage() {
  const router = useRouter();
  const slug = typeof router.query.slug === 'string' ? router.query.slug : '';

  useEffect(() => {
    if (!router.isReady || !slug) return;
    void router.replace(`/dashboard/${slug}/finance/data-piutang`);
  }, [router, slug]);

  return null;
}
