'use client';

import { useRouter } from 'next/router';
import PurchaseRefundFormPageContent from '@/components/features/refund-administrasi/PurchaseRefundFormPageContent';

export default function TransaksiRefundJualEditPage() {
  const router = useRouter();
  const refundId = typeof router.query.id === 'string' ? router.query.id : undefined;

  return <PurchaseRefundFormPageContent mode="edit" refundId={refundId} transactionType="sales" />;
}
