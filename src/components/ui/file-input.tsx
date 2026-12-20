import React from 'react';
import { Crop, Eye, FileText, RefreshCw, Upload, X } from 'lucide-react';
import ReactCrop, { centerCrop, makeAspectCrop, type Crop as CropArea, type PixelCrop } from 'react-image-crop';
import 'react-image-crop/dist/ReactCrop.css';
import { cn } from '@/lib/utils';
import { Button } from './button';
import { ImagePreview } from './image-preview';
import { getObjectStorageUrl } from './storage-image';
import { TextTruncate } from './text-truncate';

interface FileInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  value?: File | null;
  existingUrl?: string | null;
  onFileChange: (file: File | null) => void;
  helperText?: string;
  triggerClassName?: string;
  triggerContent?: React.ReactNode;
}

const IMAGE_EXT_REGEX = /\.(png|jpe?g|webp|gif|svg|avif|bmp|ico)(\?.*)?$/i;

/** File input dengan preview gambar/file dan overlay hover (Tampilkan & Ganti gambar/file). */
export function FileInput({
  value,
  existingUrl,
  onFileChange,
  id,
  className,
  disabled,
  accept,
  required,
  helperText = 'Format PNG, JPG maksimal 2MB',
  triggerClassName,
  triggerContent,
  ...props
}: FileInputProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const imageRef = React.useRef<HTMLImageElement>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = React.useState<string | null>(null);
  const [localObjectUrl, setLocalObjectUrl] = React.useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);
  const [cropOpen, setCropOpen] = React.useState(false);
  const [crop, setCrop] = React.useState<CropArea>();
  const [completedCrop, setCompletedCrop] = React.useState<PixelCrop>();

  const isLocalImage = Boolean(
    value && (value.type?.startsWith('image/') || IMAGE_EXT_REGEX.test(value.name || '')),
  );

  const resolvedExistingUrl = React.useMemo(() => {
    if (!existingUrl) return null;
    if (/^(https?:|data:|blob:)/i.test(existingUrl)) return existingUrl;
    return getObjectStorageUrl(existingUrl);
  }, [existingUrl]);

  const isExistingImage = Boolean(resolvedExistingUrl && IMAGE_EXT_REGEX.test(resolvedExistingUrl));

  React.useEffect(() => {
    if (!value) {
      setLocalPreviewUrl(null);
      setLocalObjectUrl(null);
      return;
    }

    const objectUrl = URL.createObjectURL(value);
    setLocalObjectUrl(objectUrl);

    if (!isLocalImage) {
      setLocalPreviewUrl(null);
      return () => {
        URL.revokeObjectURL(objectUrl);
      };
    }

    let cancelled = false;
    const reader = new FileReader();
    reader.onload = () => {
      if (!cancelled) {
        setLocalPreviewUrl(typeof reader.result === 'string' ? reader.result : null);
      }
    };
    reader.onerror = () => {
      if (!cancelled) {
        setLocalPreviewUrl(null);
      }
    };
    reader.readAsDataURL(value);

    return () => {
      cancelled = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [isLocalImage, value]);

  React.useEffect(() => {
    if (!value && inputRef.current) inputRef.current.value = '';
  }, [value]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    onFileChange(file);
  };

  const handleCropSave = async () => {
    const image = imageRef.current;
    if (!image || !completedCrop || !value) return;
    const scaleX = image.naturalWidth / image.width;
    const scaleY = image.naturalHeight / image.height;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(completedCrop.width * scaleX);
    canvas.height = Math.round(completedCrop.height * scaleY);
    const context = canvas.getContext('2d');
    if (!context) return;
    context.drawImage(
      image,
      completedCrop.x * scaleX,
      completedCrop.y * scaleY,
      canvas.width,
      canvas.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, value.type || 'image/jpeg', 0.92));
    if (!blob) return;
    const cropped = new File([blob], value.name, { type: blob.type, lastModified: Date.now() });
    onFileChange(cropped);
    setCropOpen(false);
  };

  const activeImageUrl = isLocalImage ? localPreviewUrl : !value && isExistingImage ? resolvedExistingUrl : null;
  const activeFileUrl = value ? localObjectUrl : resolvedExistingUrl;
  const hasPreview = Boolean(value || resolvedExistingUrl);
  const displayName = value
    ? value.name
    : resolvedExistingUrl
      ? resolvedExistingUrl.split('/').pop()?.split('?')[0] || 'File tersimpan'
      : '';
  const isImagePreview = Boolean(activeImageUrl);

  const handleShowPreview = () => {
    if (isImagePreview && activeImageUrl) {
      setLightboxOpen(true);
      return;
    }
    if (activeFileUrl) {
      window.open(activeFileUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <div className={cn('relative w-full', className)}>
      <input
        {...props}
        id={id}
        ref={inputRef}
        type="file"
        accept={accept}
        required={required && !hasPreview}
        disabled={disabled}
        className="hidden"
        onChange={handleFileChange}
      />

      {hasPreview ? (
        <div
          className={cn(
            'group relative w-full overflow-hidden rounded-md border border-slate-200 bg-white',
            triggerClassName,
          )}
        >
          {isImagePreview && activeImageUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={activeImageUrl}
              alt={`Preview ${displayName}`}
              className="h-44 w-full bg-slate-50 object-contain"
            />
          ) : (
            <div className="flex h-36 w-full flex-col items-center justify-center bg-slate-50 px-4 text-center">
              <FileText className="mb-2 h-10 w-10 text-rose-600" />
              <p className="max-w-full truncate text-sm font-medium text-slate-800">{displayName}</p>
              <p className="mt-1 text-xs text-slate-500">Dokumen siap ditampilkan</p>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-white px-3 py-2 text-xs text-slate-600">
            <span className="truncate font-medium">
              <TextTruncate text={displayName} maxLength={32} />
            </span>
            <span className="shrink-0 text-[11px] text-slate-400">
              {value ? 'File baru' : 'Tersimpan'}
            </span>
          </div>

          {/* Hover overlay actions */}
          <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-2 bg-slate-900/55 p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
            {activeFileUrl ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleShowPreview}
                className="bg-white text-slate-900 hover:bg-slate-100 cursor-pointer shadow-sm"
              >
                <Eye className="mr-1.5 h-3.5 w-3.5" />
                Tampilkan
              </Button>
            ) : null}
            {!disabled ? (
              <Button
                type="button"
                size="sm"
                variant="default"
                onClick={() => inputRef.current?.click()}
                className="bg-orange-600 text-white hover:bg-orange-700 cursor-pointer shadow-sm"
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                {isImagePreview ? 'Ganti gambar' : 'Ganti file'}
              </Button>
            ) : null}
            {!disabled && isLocalImage && localPreviewUrl ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setCropOpen(true);
                  setCrop(undefined);
                }}
                className="bg-white text-slate-900 hover:bg-slate-100 cursor-pointer shadow-sm"
              >
                <Crop className="mr-1.5 h-3.5 w-3.5" />
                Crop
              </Button>
            ) : null}
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className={cn(
            'flex w-full cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-slate-200 bg-slate-50 px-5 py-5 text-center transition hover:bg-slate-100/70 disabled:cursor-not-allowed disabled:pointer-events-none disabled:opacity-50',
            triggerClassName,
          )}
        >
          {triggerContent ?? (
            <>
              <Upload className="mb-2 h-6 w-6 text-slate-500" />
              <span className="text-sm font-medium text-slate-700">Klik untuk upload gambar/file</span>
              <span className="mt-1 text-xs text-slate-400">{helperText}</span>
            </>
          )}
        </button>
      )}

      <ImagePreview
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        src={activeImageUrl}
      />

      {cropOpen && localPreviewUrl ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Crop gambar">
          <div className="w-full max-w-2xl rounded-lg bg-white p-4 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Crop gambar</h2>
              <button type="button" onClick={() => setCropOpen(false)} aria-label="Tutup crop" className="rounded p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-auto text-center">
              <ReactCrop crop={crop} onChange={(_, percentCrop) => setCrop(percentCrop)} onComplete={(pixelCrop) => setCompletedCrop(pixelCrop)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  ref={imageRef}
                  src={localPreviewUrl}
                  alt="Gambar untuk dicrop"
                  className="mx-auto max-h-[60vh] max-w-full"
                  onLoad={(event) => {
                    const { naturalWidth, naturalHeight } = event.currentTarget;
                    const width = naturalWidth || 100;
                    const height = naturalHeight || 100;
                    setCrop(centerCrop(makeAspectCrop({ unit: '%', width: 80 }, width / height, width, height), width, height));
                  }}
                />
              </ReactCrop>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setCropOpen(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleCropSave()}
                disabled={!completedCrop?.width || !completedCrop?.height}
                className="rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Terapkan crop
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
