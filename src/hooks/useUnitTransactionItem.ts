import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  CreateUnitTransactionItemPayload,
  UpdateUnitTransactionItemPayload,
} from '@/@types/unit-transaction.types';
import { useCompany } from '@/contexts/CompanyContext';
import { companyQueryKeys } from '@/lib/query/company-key';
import { unitTransactionItemService } from '@/services/unitTransactionItem.service';
import { isValidParamId } from '@/lib/utils';

const invalidateUnitItemRelatedQueries = async (
  queryClient: QueryClient,
  companyId?: string | number | null,
  transactionId?: string | number | null,
) => {
  const txId = transactionId ? String(transactionId) : '';
  const tasks: Array<Promise<void>> = [];

  if (companyId) {
    tasks.push(queryClient.invalidateQueries({ queryKey: companyQueryKeys.companyScope(companyId) }));
  }

  const scopedKeys = txId
    ? [
        ['purchase-unit-items', txId],
        ['sales-unit-items', txId],
        ['purchase-by-id', txId],
        ['unit-transaction', txId],
        ['sales-transaction', txId],
        ['unit-billing-current', txId],
        ['unit-billings', txId],
      ]
    : [
        ['purchase-unit-items'],
        ['sales-unit-items'],
        ['purchase-by-id'],
        ['unit-transaction'],
        ['sales-transaction'],
        ['unit-billing-current'],
        ['unit-billings'],
      ];

  const broadKeys = [
    ['sales-by-id'],
    ['sales-transactions'],
    ['unit-transactions'],
    ['unit-billing-history'],
    ['unit-transaction-item'],
    ['unit-transaction-type-details'],
  ];

  [...scopedKeys, ...broadKeys].forEach((queryKey) => {
    tasks.push(queryClient.invalidateQueries({ queryKey }));
  });

  await Promise.all(tasks);
};

export const usePurchaseUnitItems = (purchaseId?: string) => {
  return useQuery({
    queryKey: ['purchase-unit-items', purchaseId],
    queryFn: () => unitTransactionItemService.getItems(purchaseId as string, { type: 'purchase' }),
    enabled: isValidParamId(purchaseId),
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
    staleTime: 1000 * 60 * 2,
  });
};

export const useSalesUnitItems = (salesId?: string) => {
  return useQuery({
    queryKey: ['sales-unit-items', salesId],
    queryFn: () => unitTransactionItemService.getItems(salesId as string, { type: 'sales' }),
    enabled: isValidParamId(salesId),
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: false,
    staleTime: 1000 * 60 * 2,
  });
};

export const useSalesItemsByWarehouse = (warehouseId?: string | number) => {
  return useQuery({
    queryKey: ['sales-unit-items-by-warehouse', warehouseId],
    queryFn: () => unitTransactionItemService.getSalesItemsByWarehouse(String(warehouseId)),
    enabled: warehouseId !== undefined && warehouseId !== null && String(warehouseId).length > 0,
    staleTime: 1000 * 60,
  });
};

export const useCreateUnitItem = () => {
  const queryClient = useQueryClient();
  const { companyId } = useCompany();
  return useMutation({
    mutationFn: (payload: CreateUnitTransactionItemPayload) => unitTransactionItemService.createItem(payload),
    onSuccess: async (data, variables) => {
      await invalidateUnitItemRelatedQueries(
        queryClient,
        companyId,
        data.unit_transaction_id ?? variables.unit_transaction_id,
      );
    },
  });
};

export const useUpdateUnitItem = () => {
  const queryClient = useQueryClient();
  const { companyId } = useCompany();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateUnitTransactionItemPayload }) => unitTransactionItemService.updateItem(id, payload),
    onSuccess: async (data, variables) => {
      await invalidateUnitItemRelatedQueries(
        queryClient,
        companyId,
        data.unit_transaction_id ?? variables.payload.unit_transaction_id,
      );
    },
  });
};

export const useDeleteUnitItem = () => {
  const queryClient = useQueryClient();
  const { companyId } = useCompany();
  return useMutation({
    mutationFn: ({ id, purchaseId }: { id: string; purchaseId: string }) => unitTransactionItemService.deleteItem(id).then(() => ({ purchaseId })),
    onSuccess: async ({ purchaseId }) => {
      await invalidateUnitItemRelatedQueries(queryClient, companyId, purchaseId);
    },
  });
};

export const useBulkDeleteUnitItem = () => {
  const queryClient = useQueryClient();
  const { companyId } = useCompany();
  return useMutation({
    mutationFn: ({ ids, purchaseId }: { ids: string[]; purchaseId: string }) => unitTransactionItemService.bulkDelete(ids).then(() => ({ purchaseId })),
    onSuccess: async ({ purchaseId }) => {
      await invalidateUnitItemRelatedQueries(queryClient, companyId, purchaseId);
    },
  });
};
