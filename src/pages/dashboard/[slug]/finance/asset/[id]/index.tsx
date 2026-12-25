import { useEffect } from 'react';
import { useRouter } from 'next/router';

export default function FinanceAssetDetailDisabledPage() {
  const router = useRouter();
  const { slug } = router.query;

  useEffect(() => {
    if (!router.isReady) return;
    if (slug) {
      router.replace(`/dashboard/${slug}/finance/asset`);
    }
  }, [router, slug]);

  return null;
}
