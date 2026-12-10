import type {
  Status,
  StockStatus,
  StockUnitStatsChartGroup,
  StockUnitStatsCustomerItem,
  StockUnitStatsSupplierItem,
} from './stock-unit.types';

export interface StockSparepartFilterParams {
  sparepart_id?: number | string;
  stock_state?: string;
  activity_type?: string;
  in_stock?: boolean | string;
  specified?: string;
  search?: string;
  warehouse_sub_block_id?: number | string;
  status?: string;
}

export interface StockSparepartStats {
  warehouse: {
    id: number;
    uuid?: string;
    name: string;
    capacity: number;
  } | null;
  summary: {
    total_units?: number;
    total_spareparts?: number;
    total_items?: number;
    total_qty?: number;
    total_available?: number;
    total_forecast?: number;
    total_sold?: number;
    total_reserved?: number;
  };
  by_status?: StockUnitStatsChartGroup;
  by_stock_state?: StockUnitStatsChartGroup;
  by_supplier?: StockUnitStatsSupplierItem[];
  by_customer?: StockUnitStatsCustomerItem[];
}

export interface StockSparepart {
  id: string;
  sparepartId: number;
  sparepartCode: string;
  sparepartName: string;
  price: number;
  qty: number;
  status: Status;
  stockStatus: StockStatus;
  warehouseSubBlock?: {
    id: number;
    name: string;
  } | null;
  activity_type?: string;
  specified?: string;
  inStock?: boolean;
}
