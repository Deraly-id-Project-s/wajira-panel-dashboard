'use client';

import { DataImportModal } from '@/components/features/master-data/DataImportModal';

interface ImportAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (file: File) => void | Promise<void>;
  isUploading?: boolean;
}

export function ImportAssetModal({
  isOpen,
  onClose,
  onImport,
  isUploading = false,
}: ImportAssetModalProps) {
  return (
    <DataImportModal
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      entityName="Aset"
      title="Import Data Aset"
      description="Unggah file .xlsx, .xls, atau .csv untuk mengimport data aset."
      accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
      onImport={async (file) => {
        await Promise.resolve(onImport(file));
      }}
      isPending={isUploading}
      templateUrl="https://docs.google.com/spreadsheets/d/1NxcV9_5Nsulh0RK2NPDmzzcPSxk2UWaEoGAO7QWbsAE/edit?usp=sharing"
      guideNotes={
        <>
          Tipe valid pada kolom <em>type</em>: <strong>inventory, vehicles, buildings, land</strong>.
        </>
      }
    />
  );
}
