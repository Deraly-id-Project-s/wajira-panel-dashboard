import React, { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ImportGuide } from '@/components/ui/csv-guide';

interface ImportMaterialModalProps {
    isOpen: boolean;
    onClose: () => void;
    onImport: (file: File) => void;
    isUploading?: boolean;
}

export function ImportMaterialModal({ isOpen, onClose, onImport, isUploading = false }: ImportMaterialModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            setSelectedFile(e.target.files[0]);
        }
    };

    const handleImport = () => {
        if (selectedFile) {
            onImport(selectedFile);
        }
    };

    const handleClose = () => {
        setSelectedFile(null);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={handleClose}>
            <DialogContent className="sm:max-w-[700px]">
                <DialogHeader>
                    <DialogTitle>Import Data Material</DialogTitle>
                    <DialogDescription>
                        Unggah file Excel atau CSV sesuai panduan template untuk mengimpor data material.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 pt-2">
                    <ImportGuide
                        title="Keterangan & Aturan Import Material"
                        imageAlt="Panduan Kolom Mandatory Import Material"
                        mandatoryFields={['kode', 'nama', 'harga', 'tipe']}
                    />

                    <div className="space-y-2">
                        <Label htmlFor="file-upload">Pilih File CSV/Excel</Label>
                        <Input
                            id="file-upload"
                            type="file"
                            accept=".csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                            ref={fileInputRef}
                            onChange={handleFileChange}
                            disabled={isUploading}
                        />
                    </div>

                    <div className="flex flex-col space-y-2 pt-4">
                        <Button onClick={handleImport} disabled={!selectedFile || isUploading} variant="outline" className="w-full sm:w-auto">
                            {isUploading ? 'Mengunggah...' : 'Import Data'}
                        </Button>
                        <Button 
                            type="button" 
                            variant="outline" 
                            className="w-full" 
                            onClick={handleClose}
                            disabled={isUploading}
                        >
                            Batal
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
