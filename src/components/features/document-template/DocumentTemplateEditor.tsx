import { useEffect, useState, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import type { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import {
  Bold,
  Eye,
  EyeOff,
  GripVertical,
  ImageIcon,
  Italic,
  List,
  ListOrdered,
  Move,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Trash2,
  Type,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut,
  Download,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileInput } from '@/components/ui/file-input';
import { getObjectStorageUrl } from '@/components/ui/storage-image';
import type { DocumentTemplate, DocumentTemplateLanguageCode } from '@/@types/document-template.types';
import { documentTemplateSchema, type DocumentTemplateFormValues } from '@/scheme/document-template.schema';
import type {
  ComponentPosition,
  CustomImageBlock,
  CustomTextBlock,
  SignatureBlock,
} from '@/components/features/document-template/CustomableReportDocumentDialog';
import {
  DEFAULT_CANVAS_POSITIONS,
  generatePdfFromHtmlElement,
} from '@/lib/custom-document-helpers';
import {
  DOCUMENT_TEMPLATE_LANGUAGE_OPTIONS,
  parseSignerLocation,
} from '@/services/document-template.service';
import { cn } from '@/lib/utils';

const dummyRows = [
  ['1', 'Honda Vario 160', 'Hitam', 'MH1PC6112PK123456', 'JFX1E-1234567', 'Rp 28.500.000'],
  ['2', 'Honda PCX 160', 'Putih', 'MH1KF5113PK234567', 'K1Z1E-2345678', 'Rp 32.000.000'],
  ['3', 'Honda Beat CBS', 'Merah', 'MH1JM8114PK345678', 'JM81E-3456789', 'Rp 18.050.000'],
];

export const LANGUAGE_OPTIONS = DOCUMENT_TEMPLATE_LANGUAGE_OPTIONS;

/** Teks antarmuka web / menu / tab (tetap statis dalam Bahasa Indonesia) */
const UI_TEXT = {
  tabInfo: 'Informasi & Desain',
  tabText: 'Konten Teks',
  tabMedia: 'Media & TTD',
  nameLabel: 'Nama Template',
  namePlaceholder: 'Nama template dokumen',
  tableColorLabel: 'Warna Header Tabel',
  signerLabel: 'Penandatangan',
  signerPlaceholder: 'Nama penandatangan',
  signatureLabel: 'Tanda Tangan',
  signatureHint: 'Upload berkas gambar tanda tangan penandatangan.',
  documentLabel: 'Desain Dokumen (Kop Surat)',
  documentHint: 'Upload gambar kop surat/desain dokumen latar belakang.',
  resetLayout: 'Reset Posisi Tata Letak ke Standar',
  selectLangLabel: 'Pilih Bahasa Terjemahan Konten:',
  activeLangLabel: 'Bahasa Aktif:',
  subjectFieldLabel: 'Subject',
  subjectFieldHelp: 'Judul / Perihal Dokumen',
  headerInformationLabel: 'Konten Header',
  headerInformationHelp: 'Teks Pengantar',
  headerInformationHint: 'Pesan pengantar yang ditampilkan di bawah subject.',
  salutationFieldLabel: 'Salam Pembuka (Salutation)',
  salutationFieldHelp: 'Label pembuka pengantar (misal: Dengan hormat,)',
  paymentInfoLabel: 'Informasi Pembayaran (Footer)',
  paymentInfoHelp: 'Teks Penutup',
  paymentInfoHint: 'Informasi nomor rekening atau instruksi pembayaran dokumen.',
  paymentTitleFieldLabel: 'Judul Informasi Pembayaran',
  paymentTitleFieldHelp: 'Label judul penutup pembayaran (misal: Informasi Pembayaran)',
  textBlocksLabel: 'Blok Teks Bebas',
  addTextBlock: 'Tambah Blok Teks',
  signaturesLabel: 'Tata Letak Tanda Tangan',
  addSignature: 'Tambah TTD',
  imagesLabel: 'Stempel & Gambar',
  addImage: 'Tambah Gambar',
  cancel: 'Batal',
  save: 'Simpan Template',
  saving: 'Menyimpan Template...',
};

const SIGNER_TYPE_OPTIONS = [
  { value: 'signer', label: 'Hormat Kami' },
  { value: 'verify', label: 'Mengetahui' },
] as const;

type SignerType = (typeof SIGNER_TYPE_OPTIONS)[number]['value'];

const getSignerType = (value?: string, label?: string): SignerType =>
  value === 'verify' || /mengetahui|verify/i.test(label ?? '') ? 'verify' : 'signer';

const getSignerTypeLabel = (type: SignerType): string =>
  SIGNER_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? SIGNER_TYPE_OPTIONS[0].label;

/** Teks konten default & elemen preview dokumen cetak per bahasa */
const DOCUMENT_PREVIEW_TRANSLATIONS: Record<
  DocumentTemplateLanguageCode,
  {
    invoiceNumber: string;
    subjectLabel: string;
    toLabel: string;
    customerDummy: string;
    sheetLabel: string;
    dateLabel: string;
    salutation: string;
    intro: string;
    tableHeaders: string[];
    total: string;
    paymentInfo: string;
    closing: string;
    defaultSubject: string;
    defaultFooterInfo: string;
    fallbackSubject: string;
  }
> = {
  id: {
    invoiceNumber: 'Nomor Invoice',
    subjectLabel: 'Perihal',
    toLabel: 'Kepada',
    customerDummy: 'Pelanggan Dummy',
    sheetLabel: 'Lembar',
    dateLabel: 'Yogyakarta, 23 Agustus 2026',
    salutation: 'Dengan hormat,',
    intro: 'Berikut adalah rincian transaksi unit yang dihasilkan oleh sistem:',
    tableHeaders: ['NO', 'TIPE UNIT', 'WARNA', 'NO RANGKA', 'NO MESIN', 'HARGA'],
    total: 'TOTAL',
    paymentInfo: 'Informasi Pembayaran',
    closing: 'Hormat kami,',
    defaultSubject: 'Invoice Pembayaran Motor',
    defaultFooterInfo: 'Mohon pembayaran dapat dilakukan ke :\nNama : PT. WAJIRA JAGRATARA MORINDO\nNo Rekening BCA : 456-581-1313\nNPWP : 65.546.691.0-542.000',
    fallbackSubject: 'DOKUMEN TEMPLATE',
  },
  en: {
    invoiceNumber: 'Invoice Number',
    subjectLabel: 'Subject',
    toLabel: 'To',
    customerDummy: 'Customer Dummy',
    sheetLabel: 'Sheet',
    dateLabel: 'Yogyakarta, August 23, 2026',
    salutation: 'Dear Sir/Madam,',
    intro: 'Here are the unit transaction details generated by the system:',
    tableHeaders: ['NO', 'UNIT TYPE', 'COLOR', 'FRAME NO', 'ENGINE NO', 'PRICE'],
    total: 'TOTAL',
    paymentInfo: 'Payment Information',
    closing: 'Sincerely yours,',
    defaultSubject: 'Motorcycle Payment Invoice',
    defaultFooterInfo: 'Please make payment to :\nName : PT. WAJIRA JAGRATARA MORINDO\nBCA Account Number : 456-581-1313\nNPWP : 65.546.691.0-542.000',
    fallbackSubject: 'DOCUMENT TEMPLATE',
  },
  zh: {
    invoiceNumber: '发票号码',
    subjectLabel: '关于',
    toLabel: '致',
    customerDummy: '示例客户',
    sheetLabel: '页码',
    dateLabel: '2026年8月23日',
    salutation: '尊敬的先生/女士：',
    intro: '以下是系统生成的交易明细：',
    tableHeaders: ['序号', '车型', '颜色', '车架号', '发动机号', '价格'],
    total: '合计',
    paymentInfo: '付款信息',
    closing: '此致敬礼',
    defaultSubject: '摩托车付款发票',
    defaultFooterInfo: '请付款至：\n名称：PT. WAJIRA JAGRATARA MORINDO\nBCA 账号：456-581-1313\nNPWP：65.546.691.0-542.000',
    fallbackSubject: '文档模板',
  },
  es: {
    invoiceNumber: 'Número de Factura',
    subjectLabel: 'Asunto',
    toLabel: 'Para',
    customerDummy: 'Cliente de Prueba',
    sheetLabel: 'Hoja',
    dateLabel: '23 de agosto de 2026',
    salutation: 'Estimado/a Señor/a:',
    intro: 'A continuación se presentan los detalles de la transacción generados por el sistema:',
    tableHeaders: ['N°', 'TIPO DE UNIDAD', 'COLOR', 'N° DE BASTIDOR', 'N° DE MOTOR', 'PRECIO'],
    total: 'TOTAL',
    paymentInfo: 'Información de Pago',
    closing: 'Atentamente,',
    defaultSubject: 'Factura de Pago de Motocicleta',
    defaultFooterInfo: 'Por favor realice el pago a:\nNombre: PT. WAJIRA JAGRATARA MORINDO\nN° de cuenta BCA: 456-581-1313\nNPWP: 65.546.691.0-542.000',
    fallbackSubject: 'PLANTILLA DE DOCUMENTO',
  },
  ja: {
    invoiceNumber: '請求書番号',
    subjectLabel: '件名',
    toLabel: '宛先',
    customerDummy: 'サンプル顧客',
    sheetLabel: 'ページ',
    dateLabel: '2026年8月23日',
    salutation: '拝啓',
    intro: 'システムにより生成された取引明细は以下の通りです：',
    tableHeaders: ['番号', 'モデル名', 'カラー', '車台番号', 'エンジン番号', '価格'],
    total: '合計',
    paymentInfo: '支払先情報',
    closing: '敬具',
    defaultSubject: 'オートバイ購入請求書',
    defaultFooterInfo: 'お支払いは以下にお願いいたします：\n名義：PT. WAJIRA JAGRATARA MORINDO\nBCA 口座番号：456-581-1313\nNPWP：65.546.691.0-542.000',
    fallbackSubject: 'ドキュメントテンプレート',
  },
  hi: {
    invoiceNumber: 'चालान संख्या',
    subjectLabel: 'विषय',
    toLabel: 'सेवा में',
    customerDummy: 'ग्राहक डमी',
    sheetLabel: 'पृष्ठ',
    dateLabel: '23 अगस्त 2026',
    salutation: 'महोदय/महोदया,',
    intro: 'सिस्टम द्वारा जनरेट किए गए लेनदेन का विवरण निम्नलिखित है:',
    tableHeaders: ['क्र.', 'इकाई प्रकार', 'रंग', 'चेसिस संख्या', 'इंजन संख्या', 'मूल्य'],
    total: 'कुल',
    paymentInfo: 'भुगतान जानकारी',
    closing: 'सादर,',
    defaultSubject: 'मोटरसाइकिल भुगतान चालान',
    defaultFooterInfo: 'कृपया भुगतान निम्नलिखित खाते में करें:\nनाम: PT. WAJIRA JAGRATARA MORINDO\nBCA खाता संख्या: 456-581-1313\nNPWP: 65.546.691.0-542.000',
    fallbackSubject: 'दस्तावेज़ टेम्पलेट',
  },
};

const translations = DOCUMENT_PREVIEW_TRANSLATIONS;

interface Props {
  initialData?: DocumentTemplate;
  isSubmitting?: boolean;
  onSubmit: (values: DocumentTemplateFormValues) => void;
  onCancel: () => void;
}

function EditorToolbar({ editor }: { editor: Editor | null }) {
  if (!editor) return null;

  return (
    <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-1.5 shadow-xs">
      <button
        type="button"
        title="Tebal"
        aria-label="Tebal"
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={cn(
          'rounded p-1 text-slate-600 hover:bg-slate-100',
          editor.isActive('bold') && 'bg-slate-200 text-blue-700'
        )}
      >
        <Bold className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Miring"
        aria-label="Miring"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={cn(
          'rounded p-1 text-slate-600 hover:bg-slate-100',
          editor.isActive('italic') && 'bg-slate-200 text-blue-700'
        )}
      >
        <Italic className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Daftar Bullet"
        aria-label="Bullet list"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        className={cn(
          'rounded p-1 text-slate-600 hover:bg-slate-100',
          editor.isActive('bulletList') && 'bg-slate-200 text-blue-700'
        )}
      >
        <List className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Daftar Angka"
        aria-label="Numbered list"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        className={cn(
          'rounded p-1 text-slate-600 hover:bg-slate-100',
          editor.isActive('orderedList') && 'bg-slate-200 text-blue-700'
        )}
      >
        <ListOrdered className="h-3.5 w-3.5" />
      </button>
      <div className="mx-1 h-3.5 w-[1px] bg-slate-200" />
      <button
        type="button"
        title="Undo"
        aria-label="Undo"
        onClick={() => editor.chain().focus().undo().run()}
        className="rounded p-1 text-slate-600 hover:bg-slate-100"
      >
        <Undo2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        title="Redo"
        aria-label="Redo"
        onClick={() => editor.chain().focus().redo().run()}
        className="rounded p-1 text-slate-600 hover:bg-slate-100"
      >
        <Redo2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

const VALID_LANGS: DocumentTemplateLanguageCode[] = ['id', 'en', 'zh', 'es', 'ja', 'hi'];

const normalizeMap = (val: any, defaultKey: string, fallback: string): Record<string, string> => {
  const map: Record<string, string> = {};
  if (typeof val === 'object' && val !== null && !Array.isArray(val)) {
    Object.keys(val).forEach((k) => {
      map[k] = String(val[k] ?? '');
    });
  } else if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
          Object.keys(parsed).forEach((k) => {
            map[k] = String(parsed[k] ?? '');
          });
        }
      } catch {
        map[defaultKey] = val;
      }
    } else if (val) {
      map[defaultKey] = val;
    }
  }
  if (!map[defaultKey]) {
    map[defaultKey] = fallback;
  }
  return map;
};

const extractSalutation = (htmlOrText: string): { salutation: string; body: string } => {
  if (!htmlOrText) return { salutation: '', body: '' };
  const match = htmlOrText.match(/<[^>]*data-type="salutation"[^>]*>(.*?)<\/[^>]*>/i);
  if (match) {
    const salutation = match[1].replace(/<[^>]*>/g, '').trim();
    const body = htmlOrText.replace(match[0], '').trim();
    return { salutation, body };
  }
  return { salutation: '', body: htmlOrText };
};

const extractPaymentTitle = (htmlOrText: string): { title: string; body: string } => {
  if (!htmlOrText) return { title: '', body: '' };
  const match = htmlOrText.match(/<[^>]*data-type="payment-title"[^>]*>(.*?)<\/[^>]*>/i);
  if (match) {
    const title = match[1].replace(/<[^>]*>/g, '').trim();
    const body = htmlOrText.replace(match[0], '').trim();
    return { title, body };
  }
  return { title: '', body: htmlOrText };
};

export interface ScaledComponentPosition extends ComponentPosition {
  scale?: number;
}

export interface EditorSignatureBlock extends SignatureBlock {
  signerDbId?: number | string;
  signatureFile?: File | null;
  scale?: number;
  signerType?: SignerType;
}

export interface ScaledCustomTextBlock extends CustomTextBlock {
  scale?: number;
}

export interface ScaledCustomImageBlock extends CustomImageBlock {
  scale?: number;
}

const adjustScale = (currentScale: number | undefined, delta: number) => {
  const cur = currentScale ?? 1;
  return Math.max(0.5, Math.min(2.0, Math.round((cur + delta) * 100) / 100));
};

function SectionZoomControl({
  scale = 1,
  onZoomIn,
  onZoomOut,
  onReset,
}: {
  scale?: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset?: () => void;
}) {
  return (
    <div
      data-html2canvas-ignore="true"
      className="flex items-center gap-0.5 rounded bg-black/35 px-1 py-0.5 text-[8.5px] font-mono text-white shadow-xs"
    >
      <button
        type="button"
        title="Perkecil ukuran section (-5%)"
        onClick={(e) => {
          e.stopPropagation();
          onZoomOut();
        }}
        className="rounded px-1 text-slate-200 hover:bg-white/20 hover:text-white active:scale-90 transition-transform cursor-pointer"
      >
        -
      </button>
      <button
        type="button"
        title="Klik untuk reset ukuran ke 100%"
        onClick={(e) => {
          e.stopPropagation();
          onReset?.();
        }}
        className="px-0.5 font-bold text-white hover:underline cursor-pointer"
      >
        {Math.round(scale * 100)}%
      </button>
      <button
        type="button"
        title="Perbesar ukuran section (+5%)"
        onClick={(e) => {
          e.stopPropagation();
          onZoomIn();
        }}
        className="rounded px-1 text-slate-200 hover:bg-white/20 hover:text-white active:scale-90 transition-transform cursor-pointer"
      >
        +
      </button>
    </div>
  );
}

function SidebarSectionZoomRow({
  label = 'Skala / Zoom Section',
  scale = 1,
  min = 0.5,
  max = 1.8,
  step = 0.05,
  onChange,
  onZoomIn,
  onZoomOut,
  onReset,
}: {
  label?: string;
  scale?: number;
  min?: number;
  max?: number;
  step?: number;
  onChange?: (val: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}) {
  const currentScale = scale ?? 1;
  return (
    <div className="rounded border border-slate-200 bg-slate-50/80 p-2 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-slate-700">{label}</span>
        <span className="font-mono text-[11px] font-bold text-slate-700">
          {Math.round(currentScale * 100)}%
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-6 w-6 p-0"
          onClick={onZoomOut}
          disabled={currentScale <= min}
          title="Perkecil (-5%)"
        >
          <ZoomOut className="h-3 w-3" />
        </Button>
        {onChange && (
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={currentScale}
            onChange={(e) => onChange(Number(e.target.value))}
            className="w-full h-1 bg-slate-200 rounded cursor-pointer accent-[#1e3a5f]"
          />
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-6 w-6 p-0"
          onClick={onZoomIn}
          disabled={currentScale >= max}
          title="Perbesar (+5%)"
        >
          <ZoomIn className="h-3 w-3" />
        </Button>
        {currentScale !== 1 && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 px-1.5 text-[10px] text-blue-600 hover:text-blue-800"
            onClick={onReset}
          >
            Reset
          </Button>
        )}
      </div>
    </div>
  );
}

function DragCenterNotch({ isVisible }: { isVisible: boolean }) {
  if (!isVisible) return null;
  return (
    <>
      <div
        data-html2canvas-ignore="true"
        className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[6px] border-t-emerald-500 z-50 pointer-events-none"
      />
      <div
        data-html2canvas-ignore="true"
        className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[6px] border-b-emerald-500 z-50 pointer-events-none"
      />
    </>
  );
}

export function DocumentTemplateEditor({ initialData, isSubmitting, onSubmit, onCancel }: Props) {
  const [documentPreview, setDocumentPreview] = useState<string | null>(initialData?.documentTemplate ?? null);
  const [signaturePreview, setSignaturePreview] = useState<string | null>(initialData?.personSignature ?? null);

  const langInit: DocumentTemplateLanguageCode = 'id';
  const [editingLang, setEditingLang] = useState<DocumentTemplateLanguageCode>(langInit);

  const [salutationMap, setSalutationMap] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    VALID_LANGS.forEach((l) => {
      map[l] = translations[l]?.salutation || '';
    });
    if (initialData?.headerInformation) {
      const rawMap = normalizeMap(initialData.headerInformation, langInit, '');
      Object.entries(rawMap).forEach(([l, val]) => {
        const extracted = extractSalutation(val);
        if (extracted.salutation) {
          map[l] = extracted.salutation;
        }
      });
    }
    return map;
  });

  const [paymentTitleMap, setPaymentTitleMap] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    VALID_LANGS.forEach((l) => {
      map[l] = translations[l]?.paymentInfo || '';
    });
    if (initialData?.footerInformation) {
      const rawMap = normalizeMap(initialData.footerInformation, langInit, '');
      Object.entries(rawMap).forEach(([l, val]) => {
        const extracted = extractPaymentTitle(val);
        if (extracted.title) {
          map[l] = extracted.title;
        }
      });
    }
    return map;
  });

  const [subjectMap, setSubjectMap] = useState<Record<string, string>>(() =>
    normalizeMap(initialData?.subject, langInit, translations[langInit]?.defaultSubject || 'Invoice')
  );
  const [headerMap, setHeaderMap] = useState<Record<string, string>>(() => {
    const rawMap = normalizeMap(
      initialData?.headerInformation,
      langInit,
      `<p>${translations[langInit]?.intro || ''}</p>`
    );
    const cleaned: Record<string, string> = {};
    Object.entries(rawMap).forEach(([l, val]) => {
      cleaned[l] = extractSalutation(val).body;
    });
    if (!cleaned[langInit]) {
      cleaned[langInit] = `<p>${translations[langInit]?.intro || ''}</p>`;
    }
    return cleaned;
  });
  const [footerMap, setFooterMap] = useState<Record<string, string>>(() => {
    const rawMap = normalizeMap(
      initialData?.footerInformation,
      langInit,
      translations[langInit]?.defaultFooterInfo || ''
    );
    const cleaned: Record<string, string> = {};
    Object.entries(rawMap).forEach(([l, val]) => {
      cleaned[l] = extractPaymentTitle(val).body;
    });
    if (!cleaned[langInit]) {
      cleaned[langInit] = translations[langInit]?.defaultFooterInfo || '';
    }
    return cleaned;
  });

  const defaultSubject = subjectMap[langInit] || translations[langInit]?.defaultSubject || '';
  const defaultHeader = headerMap[langInit] || `<p>${translations[langInit]?.intro || ''}</p>`;
  const defaultFooter = footerMap[langInit] || translations[langInit]?.defaultFooterInfo || '';
  const defaultTableColor = initialData?.tableColor || '#1f4163';

  // React Hook Form
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<DocumentTemplateFormValues>({
    resolver: zodResolver(documentTemplateSchema),
    defaultValues: {
      name: initialData?.name ?? '',
      subject: defaultSubject,
      headerInformation: defaultHeader,
      footerInformation: defaultFooter,
      tableColor: defaultTableColor,
      personSignature: null,
      personSigner: initialData?.personSigner ?? 'Zaifudin Yukhri',
      documentTemplate: null,
    },
  });

  const tableColor = watch('tableColor');
  const personSigner = watch('personSigner');

  const previewLang = editingLang;
  const docPreview = DOCUMENT_PREVIEW_TRANSLATIONS[editingLang] || DOCUMENT_PREVIEW_TRANSLATIONS.id;
  const t = docPreview;

  // Active Tab for sidebar controls
  const [activeTab, setActiveTab] = useState<'info' | 'text' | 'media'>('info');

  // Preview & Canvas Canvas State
  const previewRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [showDragHandles, setShowDragHandles] = useState(true);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [isCentered, setIsCentered] = useState(false);
  const [dragPointerY, setDragPointerY] = useState(0);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Hidden file inputs for canvas/blocks
  const imageBlockInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);
  const [activeSigIdForUpload, setActiveSigIdForUpload] = useState<string | null>(null);

  // Section visibility states (hapus/sembunyikan header, footer, kop, & tanggal cetak)
  const [showHeaderSection, setShowHeaderSection] = useState<boolean>(() => {
    let raw = initialData?.additional_contents ?? initialData?.additionalContents;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch {}
    }
    if (Array.isArray(raw)) {
      const cfg = raw.find((item: any) => item?.type === 'layout_config');
      if (typeof cfg?.location?.showHeaderSection === 'boolean') {
        return cfg.location.showHeaderSection;
      }
    }
    if (initialData?.headerInformation) {
      const map = normalizeMap(initialData.headerInformation, 'id', '');
      return Object.values(map).some((v) => v.trim() !== '' && v.trim() !== '<p></p>');
    }
    return true;
  });

  const [showFooterSection, setShowFooterSection] = useState<boolean>(() => {
    let raw = initialData?.additional_contents ?? initialData?.additionalContents;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch {}
    }
    if (Array.isArray(raw)) {
      const cfg = raw.find((item: any) => item?.type === 'layout_config');
      if (typeof cfg?.location?.showFooterSection === 'boolean') {
        return cfg.location.showFooterSection;
      }
    }
    if (initialData?.footerInformation) {
      const map = normalizeMap(initialData.footerInformation, 'id', '');
      return Object.values(map).some((v) => v.trim() !== '' && v.trim() !== '<p></p>');
    }
    return true;
  });

  const [showHeaderInfo, setShowHeaderInfo] = useState<boolean>(() => {
    let raw = initialData?.additional_contents ?? initialData?.additionalContents;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch {}
    }
    if (Array.isArray(raw)) {
      const cfg = raw.find((item: any) => item?.type === 'layout_config');
      if (typeof cfg?.location?.showHeaderInfo === 'boolean') {
        return cfg.location.showHeaderInfo;
      }
    }
    return true;
  });

  const [showPrintDate, setShowPrintDate] = useState<boolean>(() => {
    let raw = initialData?.additional_contents ?? initialData?.additionalContents;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch {}
    }
    if (Array.isArray(raw)) {
      const cfg = raw.find((item: any) => item?.type === 'layout_config');
      if (typeof cfg?.location?.showPrintDate === 'boolean') {
        return cfg.location.showPrintDate;
      }
    }
    return true;
  });

  // Helper to extract saved position and zoom from layout_config
  const getSavedPosition = (key: 'headerInfo' | 'introText' | 'table' | 'closingText' | 'printDate') => {
    let raw = initialData?.additional_contents ?? initialData?.additionalContents;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch {}
    }
    if (Array.isArray(raw)) {
      const cfg = raw.find((item: any) => item?.type === 'layout_config');
      if (cfg?.location?.[key]) {
        return { ...DEFAULT_CANVAS_POSITIONS[key], ...cfg.location[key] };
      }
    }
    return { ...DEFAULT_CANVAS_POSITIONS[key], scale: 1 };
  };

  // Relocatable Component Positions with independent section zoom scale
  const [headerInfoPos, setHeaderInfoPos] = useState<ScaledComponentPosition>(() => getSavedPosition('headerInfo'));
  const [introTextPos, setIntroTextPos] = useState<ScaledComponentPosition>(() => getSavedPosition('introText'));
  const [tablePos, setTablePos] = useState<ScaledComponentPosition>(() => getSavedPosition('table'));
  const [closingTextPos, setClosingTextPos] = useState<ScaledComponentPosition>(() => getSavedPosition('closingText'));
  const [printDatePos, setPrintDatePos] = useState<ScaledComponentPosition>(() => getSavedPosition('printDate'));

  const mapSignersToEditorBlocks = (
    signers: NonNullable<DocumentTemplate['signers']>
  ): EditorSignatureBlock[] =>
    signers.map((s, idx) => {
      const signerType = getSignerType(s.signer_type, s.signer_type);
      const loc = parseSignerLocation(s.location, idx);
      return {
        id: s.id ? `sig-${s.id}` : `sig-${Date.now()}-${idx}`,
        signerDbId: s.id,
        signerType,
        label: getSignerTypeLabel(signerType),
        signerName: s.signer_name || '',
        signatureUrl: s.signature ? (typeof s.signature === 'string' ? getObjectStorageUrl(s.signature) : null) : null,
        signatureFile: null,
        x: loc.x,
        y: loc.y,
        width: loc.width,
        scale: loc.scale,
      };
    });

  // Multiple Signatures Array initialized from initialData?.signers with fallback
  const [signatures, setSignatures] = useState<EditorSignatureBlock[]>(() => {
    if (Array.isArray(initialData?.signers) && initialData.signers.length > 0) {
      return mapSignersToEditorBlocks(initialData.signers);
    }
    return [
      {
        id: 'sig-primary',
        signerType: 'signer' as SignerType,
        label: getSignerTypeLabel('signer'),
        signerName: initialData?.personSigner ?? 'Zaifudin Yukhri',
        signatureUrl: initialData?.personSignature ? getObjectStorageUrl(initialData.personSignature) : null,
        signatureFile: null,
        x: 520,
        y: 920,
        width: 190,
        scale: 1,
      },
    ];
  });

  // Custom Text Blocks initialized from initialData?.additional_contents / additionalContents
  const [textBlocks, setTextBlocks] = useState<ScaledCustomTextBlock[]>(() => {
    let raw = initialData?.additional_contents ?? initialData?.additionalContents;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch { raw = []; }
    }
    if (Array.isArray(raw)) {
      const texts = raw.filter((item: any) => item?.type === 'text');
      if (texts.length > 0) {
        return texts.map((item: any, idx: number) => ({
          id: `text-${idx}-${Date.now()}`,
          text: item.content || '',
          x: item.location?.x ?? 60,
          y: item.location?.y ?? 380,
          width: item.location?.width ?? 300,
          scale: item.location?.scale ?? 1,
          fontSize: item.location?.fontSize ?? 9,
          fontWeight: item.location?.fontWeight ?? 'normal',
          fontStyle: item.location?.fontStyle ?? 'normal',
          color: item.location?.color ?? '#334155',
          textAlign: item.location?.textAlign ?? 'left',
          border: item.location?.border ?? false,
        }));
      }
    }
    return [];
  });

  // Custom Image Blocks initialized from initialData?.additional_contents / additionalContents
  const [imageBlocks, setImageBlocks] = useState<ScaledCustomImageBlock[]>(() => {
    let raw = initialData?.additional_contents ?? initialData?.additionalContents;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch { raw = []; }
    }
    if (Array.isArray(raw)) {
      const images = raw.filter((item: any) => item?.type === 'image');
      if (images.length > 0) {
        return images.map((item: any, idx: number) => ({
          id: `img-${idx}-${Date.now()}`,
          name: `Gambar #${idx + 1}`,
          url: item.content
            ? (item.content.startsWith('data:') || item.content.startsWith('http')
                ? item.content
                : getObjectStorageUrl(item.content))
            : '',
          x: item.location?.x ?? 430,
          y: item.location?.y ?? 890,
          width: item.location?.width ?? 130,
          scale: item.location?.scale ?? 1,
          opacity: item.location?.opacity ?? 0.95,
        }));
      }
    }
    return [];
  });

  // Tiptap Rich Text Editors
  const headerEditor = useEditor({
    extensions: [StarterKit],
    content: defaultHeader,
    immediatelyRender: false,
    onUpdate: ({ editor: next }: { editor: Editor }) => {
      const html = next.getHTML();
      setHeaderMap((prev) => ({ ...prev, [editingLang]: html }));
      setValue('headerInformation', html, { shouldDirty: true, shouldValidate: true });
    },
  });

  const footerEditor = useEditor({
    extensions: [StarterKit],
    content: defaultFooter,
    immediatelyRender: false,
    onUpdate: ({ editor: next }: { editor: Editor }) => {
      const html = next.getHTML();
      setFooterMap((prev) => ({ ...prev, [editingLang]: html }));
      setValue('footerInformation', html, { shouldDirty: true, shouldValidate: true });
    },
  });

  const handleSwitchEditingLang = (newLang: DocumentTemplateLanguageCode) => {
    if (newLang === editingLang) return;
    const curHeader = headerEditor?.getHTML() || '';
    const curFooter = footerEditor?.getHTML() || '';
    setHeaderMap((prev) => ({ ...prev, [editingLang]: curHeader }));
    setFooterMap((prev) => ({ ...prev, [editingLang]: curFooter }));

    setEditingLang(newLang);

    const nextHeader = headerMap[newLang] || `<p>${translations[newLang]?.intro || ''}</p>`;
    const nextFooter = footerMap[newLang] ?? (translations[newLang]?.defaultFooterInfo || '');
    headerEditor?.commands.setContent(nextHeader);
    footerEditor?.commands.setContent(nextFooter);
    setValue('subject', subjectMap[newLang] || '', { shouldValidate: true });
    setValue('headerInformation', nextHeader, { shouldValidate: true });
    setValue('footerInformation', nextFooter, { shouldValidate: true });
  };

  // Sync state if initialData arrives or changes asynchronously
  useEffect(() => {
    if (!initialData) return;
    if (initialData.name) setValue('name', initialData.name);
    if (initialData.tableColor) setValue('tableColor', initialData.tableColor);
    if (initialData.documentTemplate) setDocumentPreview(initialData.documentTemplate);
    if (Array.isArray(initialData.signers) && initialData.signers.length > 0) {
      setSignatures(mapSignersToEditorBlocks(initialData.signers));
    }

    let raw = initialData.additional_contents ?? initialData.additionalContents;
    if (typeof raw === 'string') {
      try { raw = JSON.parse(raw); } catch { raw = []; }
    }
    if (Array.isArray(raw)) {
      const cfg = raw.find((item: any) => item?.type === 'layout_config');
      if (cfg?.location) {
        if (cfg.location.headerInfo) setHeaderInfoPos(cfg.location.headerInfo);
        if (cfg.location.introText) setIntroTextPos(cfg.location.introText);
        if (cfg.location.table) setTablePos(cfg.location.table);
        if (cfg.location.closingText) setClosingTextPos(cfg.location.closingText);
        if (cfg.location.printDate) setPrintDatePos(cfg.location.printDate);
        if (typeof cfg.location.showHeaderSection === 'boolean') setShowHeaderSection(cfg.location.showHeaderSection);
        if (typeof cfg.location.showFooterSection === 'boolean') setShowFooterSection(cfg.location.showFooterSection);
        if (typeof cfg.location.showHeaderInfo === 'boolean') setShowHeaderInfo(cfg.location.showHeaderInfo);
        if (typeof cfg.location.showPrintDate === 'boolean') setShowPrintDate(cfg.location.showPrintDate);
      }
      const texts = raw.filter((item: any) => item?.type === 'text');
      if (texts.length > 0) {
        setTextBlocks(texts.map((item: any, idx: number) => ({
          id: `text-${idx}-${Date.now()}`,
          text: item.content || '',
          x: item.location?.x ?? 60,
          y: item.location?.y ?? 380,
          width: item.location?.width ?? 300,
          scale: item.location?.scale ?? 1,
          fontSize: item.location?.fontSize ?? 9,
          fontWeight: item.location?.fontWeight ?? 'normal',
          fontStyle: item.location?.fontStyle ?? 'normal',
          color: item.location?.color ?? '#334155',
          textAlign: item.location?.textAlign ?? 'left',
          border: item.location?.border ?? false,
        })));
      }
      const images = raw.filter((item: any) => item?.type === 'image');
      if (images.length > 0) {
        setImageBlocks(images.map((item: any, idx: number) => ({
          id: `img-${idx}-${Date.now()}`,
          name: `Gambar #${idx + 1}`,
          url: item.content
            ? (item.content.startsWith('data:') || item.content.startsWith('http')
                ? item.content
                : getObjectStorageUrl(item.content))
            : '',
          x: item.location?.x ?? 430,
          y: item.location?.y ?? 890,
          width: item.location?.width ?? 130,
          scale: item.location?.scale ?? 1,
          opacity: item.location?.opacity ?? 0.95,
        })));
      }
    }
  }, [initialData, setValue]);

  // File Preview Helper
  const fileUrl = (file: File | null, setPreview: (url: string | null) => void) => {
    if (!file) {
      setPreview(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPreview(typeof reader.result === 'string' ? reader.result : null);
    };
    reader.onerror = () => {
      setPreview(null);
    };
    reader.readAsDataURL(file);
  };

  // Drag and Drop Handler
  type ItemType =
    | 'headerInfo'
    | 'introText'
    | 'table'
    | 'closingText'
    | 'printDate'
    | 'signature'
    | 'text'
    | 'image';

  const getItemWidth = (itemType: ItemType, itemId: string): number => {
    switch (itemType) {
      case 'headerInfo':
        return (headerInfoPos.width ?? 684) * (headerInfoPos.scale ?? 1);
      case 'introText':
        return (introTextPos.width ?? 684) * (introTextPos.scale ?? 1);
      case 'table':
        return (tablePos.width ?? 684) * (tablePos.scale ?? 1);
      case 'closingText':
        return (closingTextPos.width ?? 684) * (closingTextPos.scale ?? 1);
      case 'printDate':
        return (printDatePos.width ?? 320) * (printDatePos.scale ?? 1);
      case 'signature': {
        const s = signatures.find((sig) => sig.id === itemId);
        return (s?.width ?? 190) * (s?.scale ?? 1);
      }
      case 'text': {
        const t = textBlocks.find((tb) => tb.id === itemId);
        return (t?.width ?? 300) * (t?.scale ?? 1);
      }
      case 'image': {
        const img = imageBlocks.find((i) => i.id === itemId);
        return (img?.width ?? 130) * (img?.scale ?? 1);
      }
      default:
        return 684;
    }
  };

  const handleCenterSection = (type: ItemType, id: string) => {
    const w = getItemWidth(type, id);
    const centerX = Math.max(0, Math.round((794 - w) / 2));
    switch (type) {
      case 'headerInfo':
        setHeaderInfoPos((prev) => ({ ...prev, x: centerX }));
        break;
      case 'introText':
        setIntroTextPos((prev) => ({ ...prev, x: centerX }));
        break;
      case 'table':
        setTablePos((prev) => ({ ...prev, x: centerX }));
        break;
      case 'closingText':
        setClosingTextPos((prev) => ({ ...prev, x: centerX }));
        break;
      case 'printDate':
        setPrintDatePos((prev) => ({ ...prev, x: centerX }));
        break;
      case 'signature':
        setSignatures((prev) => prev.map((s) => (s.id === id ? { ...s, x: centerX } : s)));
        break;
      case 'text':
        setTextBlocks((prev) => prev.map((t) => (t.id === id ? { ...t, x: centerX } : t)));
        break;
      case 'image':
        setImageBlocks((prev) => prev.map((img) => (img.id === id ? { ...img, x: centerX } : img)));
        break;
    }
    toast.success('Section diposisikan tepat di tengah dokumen');
  };

  const handleDragStart = (
    e: React.PointerEvent,
    itemId: string,
    itemType: ItemType,
    currentX: number,
    currentY: number
  ) => {
    const target = e.target as HTMLElement;
    if (target.closest('button, input, textarea, select')) return;

    e.preventDefault();
    e.stopPropagation();

    setActiveDragId(itemId);
    const startPointerX = e.clientX;
    const startPointerY = e.clientY;
    const currentZoom = zoom || 1;

    const CANVAS_WIDTH = 794;
    const itemWidth = getItemWidth(itemType, itemId);
    const exactCenterX = Math.max(0, Math.round((CANVAS_WIDTH - itemWidth) / 2));
    const SNAP_THRESHOLD = 8;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const deltaX = (moveEvent.clientX - startPointerX) / currentZoom;
      const deltaY = (moveEvent.clientY - startPointerY) / currentZoom;

      const rawNextX = Math.round(currentX + deltaX);
      const nearCenter = Math.abs(rawNextX - exactCenterX) <= SNAP_THRESHOLD;
      const nextX = nearCenter
        ? exactCenterX
        : Math.max(0, Math.min(740, rawNextX));
      const nextY = Math.max(0, Math.min(1080, Math.round(currentY + deltaY)));

      setIsCentered(nearCenter);
      setDragPointerY(nextY);

      switch (itemType) {
        case 'headerInfo':
          setHeaderInfoPos((prev) => ({ ...prev, x: nextX, y: nextY }));
          break;
        case 'introText':
          setIntroTextPos((prev) => ({ ...prev, x: nextX, y: nextY }));
          break;
        case 'table':
          setTablePos((prev) => ({ ...prev, x: nextX, y: nextY }));
          break;
        case 'closingText':
          setClosingTextPos((prev) => ({ ...prev, x: nextX, y: nextY }));
          break;
        case 'printDate':
          setPrintDatePos((prev) => ({ ...prev, x: nextX, y: nextY }));
          break;
        case 'signature':
          setSignatures((prev) =>
            prev.map((s) => (s.id === itemId ? { ...s, x: nextX, y: nextY } : s))
          );
          break;
        case 'text':
          setTextBlocks((prev) =>
            prev.map((t) => (t.id === itemId ? { ...t, x: nextX, y: nextY } : t))
          );
          break;
        case 'image':
          setImageBlocks((prev) =>
            prev.map((img) => (img.id === itemId ? { ...img, x: nextX, y: nextY } : img))
          );
          break;
      }
    };

    const handlePointerUp = () => {
      setActiveDragId(null);
      setIsCentered(false);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  // Zoom In / Zoom Out handler for each individual section
  const handleZoomSection = (
    type: 'headerInfo' | 'introText' | 'table' | 'closingText' | 'printDate' | 'signature' | 'text' | 'image',
    id: string,
    delta: number
  ) => {
    switch (type) {
      case 'headerInfo':
        setHeaderInfoPos((prev) => ({ ...prev, scale: adjustScale(prev.scale, delta) }));
        break;
      case 'introText':
        setIntroTextPos((prev) => ({ ...prev, scale: adjustScale(prev.scale, delta) }));
        break;
      case 'table':
        setTablePos((prev) => ({ ...prev, scale: adjustScale(prev.scale, delta) }));
        break;
      case 'closingText':
        setClosingTextPos((prev) => ({ ...prev, scale: adjustScale(prev.scale, delta) }));
        break;
      case 'printDate':
        setPrintDatePos((prev) => ({ ...prev, scale: adjustScale(prev.scale, delta) }));
        break;
      case 'signature':
        setSignatures((prev) =>
          prev.map((s) => (s.id === id ? { ...s, scale: adjustScale(s.scale, delta) } : s))
        );
        break;
      case 'text':
        setTextBlocks((prev) =>
          prev.map((t) => (t.id === id ? { ...t, scale: adjustScale(t.scale, delta) } : t))
        );
        break;
      case 'image':
        setImageBlocks((prev) =>
          prev.map((img) => (img.id === id ? { ...img, scale: adjustScale(img.scale, delta) } : img))
        );
        break;
    }
  };

  const handleResetSectionZoom = (
    type: 'headerInfo' | 'introText' | 'table' | 'closingText' | 'printDate' | 'signature' | 'text' | 'image',
    id: string
  ) => {
    switch (type) {
      case 'headerInfo':
        setHeaderInfoPos((prev) => ({ ...prev, scale: 1 }));
        break;
      case 'introText':
        setIntroTextPos((prev) => ({ ...prev, scale: 1 }));
        break;
      case 'table':
        setTablePos((prev) => ({ ...prev, scale: 1 }));
        break;
      case 'closingText':
        setClosingTextPos((prev) => ({ ...prev, scale: 1 }));
        break;
      case 'printDate':
        setPrintDatePos((prev) => ({ ...prev, scale: 1 }));
        break;
      case 'signature':
        setSignatures((prev) => prev.map((s) => (s.id === id ? { ...s, scale: 1 } : s)));
        break;
      case 'text':
        setTextBlocks((prev) => prev.map((t) => (t.id === id ? { ...t, scale: 1 } : t)));
        break;
      case 'image':
        setImageBlocks((prev) => prev.map((img) => (img.id === id ? { ...img, scale: 1 } : img)));
        break;
    }
  };

  // Reset positions and zoom to standard A4 layout
  const handleResetAllPositions = () => {
    setHeaderInfoPos({ ...DEFAULT_CANVAS_POSITIONS.headerInfo, scale: 1 });
    setIntroTextPos({ ...DEFAULT_CANVAS_POSITIONS.introText, scale: 1 });
    setTablePos({ ...DEFAULT_CANVAS_POSITIONS.table, scale: 1 });
    setClosingTextPos({ ...DEFAULT_CANVAS_POSITIONS.closingText, scale: 1 });
    setPrintDatePos({ ...DEFAULT_CANVAS_POSITIONS.printDate, scale: 1 });
    setShowHeaderSection(true);
    setShowFooterSection(true);
    setShowHeaderInfo(true);
    setShowPrintDate(true);
    setSignatures((prev) =>
      prev.map((s, idx) => ({
        ...s,
        x: idx === 0 ? 520 : 80 + idx * 210,
        y: 920,
        scale: 1,
      }))
    );
    setTextBlocks((prev) => prev.map((t) => ({ ...t, scale: 1 })));
    setImageBlocks((prev) => prev.map((img) => ({ ...img, scale: 1 })));
    toast.success('Tata letak dan ukuran template dirapikan ke posisi standar');
  };

  // Signature Block Management
  const handleAddSignature = () => {
    const newSig: EditorSignatureBlock = {
      id: `sig-${Date.now()}`,
      signerType: 'verify' as SignerType,
      label: getSignerTypeLabel('verify'),
      signerName: 'Nama Penandatangan Tambahan',
      signatureUrl: null,
      signatureFile: null,
      x: 80,
      y: 920,
      width: 190,
      scale: 1,
    };
    setSignatures((prev) => [...prev, newSig]);
    setActiveTab('media');
    toast.success('Blok tanda tangan baru ditambahkan. Geser di pratinjau untuk mengatur posisinya.');
  };

  const handleDeleteSignature = (id: string) => {
    if (signatures.length <= 1) {
      toast.error('Minimal harus ada 1 penandatangan');
      return;
    }
    setSignatures((prev) => prev.filter((s) => s.id !== id));
    toast.info('Blok tanda tangan dihapus');
  };

  const handleTriggerUploadSignature = (sigId: string) => {
    setActiveSigIdForUpload(sigId);
    if (signatureInputRef.current) {
      signatureInputRef.current.value = '';
      signatureInputRef.current.click();
    }
  };

  const handleSigFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeSigIdForUpload) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setSignatures((prev) =>
        prev.map((s) => (s.id === activeSigIdForUpload ? { ...s, signatureUrl: result, signatureFile: file } : s))
      );
      if (activeSigIdForUpload === 'sig-primary' || activeSigIdForUpload === signatures[0]?.id) {
        setValue('personSignature', file, { shouldValidate: true });
        setSignaturePreview(result);
      }
      toast.success('Berkas tanda tangan berhasil dimuat');
    };
    reader.readAsDataURL(file);
  };

  // Custom Text Block Management
  const handleAddTextBlock = () => {
    const newBlock: ScaledCustomTextBlock = {
      id: `text-${Date.now()}`,
      text: 'Catatan tambahan template baru di sini...',
      x: 60,
      y: 380,
      width: 300,
      scale: 1,
      fontSize: 9,
      fontWeight: 'normal',
      fontStyle: 'normal',
      color: '#334155',
      textAlign: 'left',
      border: false,
    };
    setTextBlocks((prev) => [...prev, newBlock]);
    setActiveTab('text');
    toast.success('Blok teks baru ditambahkan. Anda dapat menggesernya di canvas.');
  };

  const handleDeleteTextBlock = (id: string) => {
    setTextBlocks((prev) => prev.filter((t) => t.id !== id));
    toast.info('Blok teks dihapus');
  };

  const handleUpdateTextBlock = (id: string, patch: Partial<CustomTextBlock>) => {
    setTextBlocks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  // Custom Image Block Management (Stamps, Watermarks, Logos)
  const handleTriggerUploadImage = () => {
    if (imageBlockInputRef.current) {
      imageBlockInputRef.current.value = '';
      imageBlockInputRef.current.click();
    }
  };

  const handleImageFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const newImg: ScaledCustomImageBlock = {
        id: `img-${Date.now()}`,
        name: file.name.slice(0, 18),
        url: result,
        x: 430,
        y: 890,
        width: 130,
        scale: 1,
        opacity: 0.95,
      };
      setImageBlocks((prev) => [...prev, newImg]);
      setActiveTab('media');
      toast.success('Komponen stempel/gambar berhasil ditambahkan');
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteImageBlock = (id: string) => {
    setImageBlocks((prev) => prev.filter((img) => img.id !== id));
    toast.info('Komponen gambar dihapus');
  };

  const handleUpdateImageBlock = (id: string, patch: Partial<CustomImageBlock>) => {
    setImageBlocks((prev) => prev.map((img) => (img.id === id ? { ...img, ...patch } : img)));
  };

  // Direct PDF Download
  const handleDownloadPdf = async () => {
    if (!previewRef.current) return;
    setIsExportingPdf(true);
    const prevZoom = zoom;
    setZoom(1);
    await new Promise((resolve) => setTimeout(resolve, 80));

    try {
      const pdfFile = await generatePdfFromHtmlElement(
        previewRef.current,
        `${(watch('name') || 'template_dokumen').replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`
      );
      if (pdfFile) {
        const url = URL.createObjectURL(pdfFile);
        const a = document.createElement('a');
        a.href = url;
        a.download = pdfFile.name;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Berkas PDF template berhasil diunduh');
      }
    } finally {
      setZoom(prevZoom);
      setIsExportingPdf(false);
    }
  };

  // Trigger browser print of the template preview
  const handlePrint = () => {
    window.print();
  };

  // Form submission with multilingual smart-merge
  const submit = (values: DocumentTemplateFormValues) => {
    const curHeader = headerEditor?.getHTML() || '';
    const curFooter = footerEditor?.getHTML() || '';
    const activeHeaderMap = { ...headerMap, [editingLang]: curHeader };
    const activeFooterMap = { ...footerMap, [editingLang]: curFooter };

    const finalHeader: Record<string, string> = {};
    Object.entries(activeHeaderMap).forEach(([l, bodyHtml]) => {
      const salutation =
        typeof salutationMap[l] !== 'undefined'
          ? salutationMap[l]
          : (translations[l as DocumentTemplateLanguageCode]?.salutation || '');
      const cleanBody = extractSalutation(bodyHtml).body;
      if (salutation.trim()) {
        finalHeader[l] = `<p data-type="salutation" class="salutation-text font-medium text-slate-800 mb-1">${salutation.trim()}</p>${cleanBody}`;
      } else {
        finalHeader[l] = cleanBody;
      }
    });

    const finalFooter: Record<string, string> = {};
    Object.entries(activeFooterMap).forEach(([l, bodyHtml]) => {
      const title =
        typeof paymentTitleMap[l] !== 'undefined'
          ? paymentTitleMap[l]
          : (translations[l as DocumentTemplateLanguageCode]?.paymentInfo || '');
      const cleanBody = extractPaymentTitle(bodyHtml).body;
      if (title.trim()) {
        finalFooter[l] = `<div data-type="payment-title" class="payment-title-text font-semibold text-slate-800 mb-1">${title.trim()}</div>${cleanBody}`;
      } else {
        finalFooter[l] = cleanBody;
      }
    });

    const finalSubject = { ...subjectMap };

    // Pastikan fallback 'id' tidak kosong
    if (!finalSubject['id']) {
      finalSubject['id'] = translations.id?.defaultSubject || 'Invoice';
    }
    if (!finalHeader['id']) {
      finalHeader['id'] = `<p>${translations.id?.intro || ''}</p>`;
    }
    if (!finalFooter['id']) {
      finalFooter['id'] = translations.id?.defaultFooterInfo || '';
    }

    const cleanMap = (m: Record<string, string>) => {
      const res: Record<string, string> = {};
      Object.entries(m).forEach(([k, v]) => {
        if (typeof v === 'string' && v.trim()) res[k] = v;
      });
      return res;
    };

    const primarySigner = signatures[0]?.signerName || values.personSigner || 'Zaifudin Yukhri';

    const signersPayload = signatures.map((sig, idx) => ({
      ...(sig.signerDbId ? { id: sig.signerDbId } : {}),
      signer_name: sig.signerName,
      signer_type: sig.signerType ?? getSignerType(undefined, sig.label),
      signer_order: idx + 1,
      signature: sig.signatureFile ?? null,
      location: {
        x: sig.x,
        y: sig.y,
        width: sig.width,
        scale: sig.scale ?? 1,
      },
    }));

    const additionalContentsPayload = [
      ...textBlocks.map((tb) => ({
        type: 'text',
        content: tb.text,
        location: {
          x: tb.x,
          y: tb.y,
          width: tb.width,
          scale: tb.scale ?? 1,
          fontSize: tb.fontSize,
          fontWeight: tb.fontWeight,
          fontStyle: tb.fontStyle,
          color: tb.color,
          textAlign: tb.textAlign,
          border: tb.border,
        },
      })),
      ...imageBlocks.map((img) => ({
        type: 'image',
        content: img.url,
        location: {
          x: img.x,
          y: img.y,
          width: img.width,
          scale: img.scale ?? 1,
          opacity: img.opacity,
        },
      })),
      {
        type: 'layout_config',
        content: 'layout_positions',
        location: {
          headerInfo: headerInfoPos,
          introText: introTextPos,
          table: tablePos,
          closingText: closingTextPos,
          printDate: printDatePos,
          showHeaderSection,
          showFooterSection,
          showHeaderInfo,
          showPrintDate,
        },
      },
    ];

    onSubmit({
      ...values,
      personSigner: primarySigner,
      personSignature: signatures[0]?.signatureFile || null,
      subject: cleanMap(finalSubject),
      headerInformation: showHeaderSection ? cleanMap(finalHeader) : { id: '' },
      footerInformation: showFooterSection ? cleanMap(finalFooter) : { id: '' },
      signers: signersPayload,
      additional_contents: JSON.stringify(additionalContentsPayload),
    });
  };

  // Live rendering variables for active preview
  const activeSubject =
    subjectMap[editingLang] ||
    translations[editingLang]?.defaultSubject ||
    translations.id?.defaultSubject ||
    '';
  const activeSalutation =
    typeof salutationMap[editingLang] !== 'undefined'
      ? salutationMap[editingLang]
      : (translations[editingLang]?.salutation ?? 'Dengan hormat,');
  const activePaymentTitle =
    typeof paymentTitleMap[editingLang] !== 'undefined'
      ? paymentTitleMap[editingLang]
      : (translations[editingLang]?.paymentInfo ?? 'Informasi Pembayaran');
  const headerHtml =
    editingLang === previewLang && headerEditor
      ? headerEditor.getHTML()
      : (headerMap[previewLang] || `<p>${translations[previewLang]?.intro || ''}</p>`);
  const footerHtml =
    editingLang === previewLang && footerEditor
      ? footerEditor.getHTML()
      : (footerMap[previewLang] || translations[previewLang]?.defaultFooterInfo || '');

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-6">
      {/* Hidden file inputs for canvas components */}
      <input
        ref={imageBlockInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageFileSelected}
      />
      <input
        ref={signatureInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleSigFileSelected}
      />

      {/* Main Two-Column Layout */}
      <div className="grid gap-6 xl:grid-cols-[460px_minmax(0,1fr)]">
        {/* Left Column: Tabbed Customization Panel */}
        <div className="flex flex-col space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <Tabs
            value={activeTab}
            onValueChange={(val) => setActiveTab(val as 'info' | 'text' | 'media')}
            className="w-full flex-1 flex flex-col"
          >
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="info" className="text-xs">
                {UI_TEXT.tabInfo}
              </TabsTrigger>
              <TabsTrigger value="text" className="text-xs">
                {UI_TEXT.tabText}
              </TabsTrigger>
              <TabsTrigger value="media" className="text-xs">
                {UI_TEXT.tabMedia}
              </TabsTrigger>
            </TabsList>

            {/* TAB 1: INFORMASI & DESAIN */}
            <TabsContent value="info" className="space-y-4 focus-visible:outline-none">
              <div>
                <Label htmlFor="name">{UI_TEXT.nameLabel}</Label>
                <Input
                  id="name"
                  {...register('name')}
                  placeholder={UI_TEXT.namePlaceholder}
                  className="mt-1"
                />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
              </div>

              <div>
                <Label htmlFor="table-color">{UI_TEXT.tableColorLabel}</Label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    id="table-color"
                    type="color"
                    {...register('tableColor')}
                    className="h-10 w-14 cursor-pointer rounded border border-slate-200 bg-white p-1"
                  />
                  <Input
                    value={tableColor}
                    onChange={(event) =>
                      setValue('tableColor', event.target.value, {
                        shouldDirty: true,
                        shouldValidate: true,
                      })
                    }
                    className="font-mono uppercase"
                  />
                </div>
                {errors.tableColor && (
                  <p className="mt-1 text-xs text-red-600">{errors.tableColor.message}</p>
                )}
              </div>

              <div>
                <Label>{UI_TEXT.documentLabel}</Label>
                <FileInput
                  id="document-template"
                  accept="image/png,image/jpeg"
                  value={watch('documentTemplate')}
                  onFileChange={(file) => {
                    setValue('documentTemplate', file, { shouldValidate: true });
                    fileUrl(file, setDocumentPreview);
                  }}
                  className="mt-1"
                />
                <p className="mt-1 text-xs text-slate-500">{UI_TEXT.documentHint}</p>
              </div>

              {/* Kop & Judul Dokumen Zoom & Toggle */}
              {showHeaderInfo ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-slate-800">Kop & Judul Dokumen</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setShowHeaderInfo(false);
                        toast.info('Bagian Kop & Judul disembunyikan');
                      }}
                      className="h-6 px-1.5 text-xs text-rose-500 hover:text-rose-700 hover:bg-rose-50 gap-1"
                      title="Sembunyikan / Hapus Bagian Kop & Judul"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </Button>
                  </div>
                  <SidebarSectionZoomRow
                    label="Skala / Zoom Kop & Judul"
                    scale={headerInfoPos.scale ?? 1}
                    onChange={(val) => setHeaderInfoPos((prev) => ({ ...prev, scale: val }))}
                    onZoomIn={() => handleZoomSection('headerInfo', 'headerInfo', 0.05)}
                    onZoomOut={() => handleZoomSection('headerInfo', 'headerInfo', -0.05)}
                    onReset={() => handleResetSectionZoom('headerInfo', 'headerInfo')}
                  />
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-blue-300 bg-blue-50/70 p-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-xs text-blue-900 block">Kop & Judul Dokumen Dihapus</span>
                    <span className="text-[10px] text-blue-700">Bagian ini disembunyikan dari lembar dokumen.</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setShowHeaderInfo(true);
                      toast.success('Kop & Judul Dokumen diaktifkan kembali');
                    }}
                    className="h-6 text-xs border-blue-400 text-blue-900 bg-white hover:bg-blue-100 gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Aktifkan
                  </Button>
                </div>
              )}

              {/* Table Scale / Zoom Control */}
              <SidebarSectionZoomRow
                label="Skala / Zoom Tabel Data"
                scale={tablePos.scale ?? 1}
                onChange={(val) => setTablePos((prev) => ({ ...prev, scale: val }))}
                onZoomIn={() => handleZoomSection('table', 'table', 0.05)}
                onZoomOut={() => handleZoomSection('table', 'table', -0.05)}
                onReset={() => handleResetSectionZoom('table', 'table')}
              />

              {/* Tanggal Cetak Zoom & Toggle */}
              {showPrintDate ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-slate-800">Tanggal Cetak</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setShowPrintDate(false);
                        toast.info('Bagian Tanggal Cetak disembunyikan');
                      }}
                      className="h-6 px-1.5 text-xs text-rose-500 hover:text-rose-700 hover:bg-rose-50 gap-1"
                      title="Sembunyikan Tanggal Cetak"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </Button>
                  </div>
                  <SidebarSectionZoomRow
                    label="Skala / Zoom Tanggal Cetak"
                    scale={printDatePos.scale ?? 1}
                    onChange={(val) => setPrintDatePos((prev) => ({ ...prev, scale: val }))}
                    onZoomIn={() => handleZoomSection('printDate', 'printDate', 0.05)}
                    onZoomOut={() => handleZoomSection('printDate', 'printDate', -0.05)}
                    onReset={() => handleResetSectionZoom('printDate', 'printDate')}
                  />
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2.5 flex items-center justify-between text-xs">
                  <div>
                    <span className="font-semibold text-xs text-slate-800 block">Tanggal Cetak Dihapus</span>
                    <span className="text-[10px] text-slate-500">Footer tanggal cetak tidak ditampilkan.</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setShowPrintDate(true);
                      toast.success('Tanggal Cetak diaktifkan kembali');
                    }}
                    className="h-6 text-xs border-slate-400 text-slate-800 bg-white hover:bg-slate-100 gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Aktifkan
                  </Button>
                </div>
              )}

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleResetAllPositions}
                  className="gap-1.5 text-xs text-slate-600 w-full"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {UI_TEXT.resetLayout}
                </Button>
              </div>
            </TabsContent>

            {/* TAB 2: KONTEN TEKS MULTILINGUAL */}
            <TabsContent value="text" className="space-y-4 focus-visible:outline-none">
              {/* Multilingual Language Tabs */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    {UI_TEXT.selectLangLabel}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {UI_TEXT.activeLangLabel} <strong className="text-blue-700 uppercase font-mono">{editingLang}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const isFilled = Boolean(
                      subjectMap[opt.code]?.trim() ||
                      salutationMap[opt.code]?.trim() ||
                      paymentTitleMap[opt.code]?.trim() ||
                      (headerMap[opt.code] && headerMap[opt.code] !== '<p></p>') ||
                      (footerMap[opt.code] && footerMap[opt.code] !== '<p></p>')
                    );
                    const isSelected = editingLang === opt.code;

                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => handleSwitchEditingLang(opt.code)}
                        className={cn(
                          'flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border font-medium transition-all whitespace-nowrap cursor-pointer',
                          isSelected
                            ? 'bg-[#1e3a5f] text-white border-[#1e3a5f] shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        )}
                      >
                        <span>{opt.flag}</span>
                        <span>{opt.code.toUpperCase()}</span>
                        {isFilled && (
                          <span
                            className={cn(
                              'h-1.5 w-1.5 rounded-full',
                              isSelected ? 'bg-emerald-300' : 'bg-emerald-500'
                            )}
                            title="Konten terisi"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label htmlFor="multilingual-subject">
                    {UI_TEXT.subjectFieldLabel} ({LANGUAGE_OPTIONS.find((l) => l.code === editingLang)?.flag}{' '}
                    {LANGUAGE_OPTIONS.find((l) => l.code === editingLang)?.nativeName})
                  </Label>
                  <span className="text-[10px] text-slate-400">{UI_TEXT.subjectFieldHelp}</span>
                </div>
                <Input
                  id="multilingual-subject"
                  value={subjectMap[editingLang] ?? ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSubjectMap((prev) => ({ ...prev, [editingLang]: val }));
                    setValue('subject', val, { shouldValidate: true });
                  }}
                  placeholder={docPreview.defaultSubject}
                  className="mt-1"
                />
              </div>

              {/* Bagian Paragraf Pengantar (Header Section) */}
              {showHeaderSection ? (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 shadow-2xs">
                  <div className="flex items-center justify-between mb-1">
                    <Label className="font-semibold text-slate-800">
                      {UI_TEXT.headerInformationLabel} ({LANGUAGE_OPTIONS.find((l) => l.code === editingLang)?.flag}{' '}
                      {LANGUAGE_OPTIONS.find((l) => l.code === editingLang)?.nativeName})
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400">{UI_TEXT.headerInformationHelp}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setShowHeaderSection(false);
                          toast.info('Bagian Header dinonaktifkan / dihapus dari dokumen');
                        }}
                        className="h-6 px-1.5 text-xs text-rose-500 hover:text-rose-700 hover:bg-rose-50 gap-1"
                        title="Hapus Bagian Header dari dokumen"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus Bagian
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mb-1">{UI_TEXT.headerInformationHint}</p>

                  <SidebarSectionZoomRow
                    label="Skala / Zoom Konten Header"
                    scale={introTextPos.scale ?? 1}
                    onChange={(val) => setIntroTextPos((prev) => ({ ...prev, scale: val }))}
                    onZoomIn={() => handleZoomSection('introText', 'introText', 0.05)}
                    onZoomOut={() => handleZoomSection('introText', 'introText', -0.05)}
                    onReset={() => handleResetSectionZoom('introText', 'introText')}
                  />

                  <div>
                    <Label htmlFor="multilingual-salutation" className="text-[11px] text-slate-600 font-medium">
                      {UI_TEXT.salutationFieldLabel}
                    </Label>
                    <Input
                      id="multilingual-salutation"
                      value={salutationMap[editingLang] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSalutationMap((prev) => ({ ...prev, [editingLang]: val }));
                      }}
                      placeholder={docPreview.salutation || 'Dengan hormat,'}
                      className="mt-1 h-8 text-xs"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] text-slate-600 font-medium mb-1 block">
                      Isi Paragraf Pengantar
                    </Label>
                    <EditorToolbar editor={headerEditor} />
                    <div className="mt-1.5 min-h-[90px] rounded-md border border-slate-200 bg-white p-2.5 text-xs">
                      <EditorContent editor={headerEditor} className="prose prose-xs max-w-none" />
                    </div>
                    {errors.headerInformation && (
                      <p className="mt-1 text-xs text-red-600">{errors.headerInformation.message as string}</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-amber-300 bg-amber-50/70 p-3 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-xs text-amber-900 block">
                      Bagian Paragraf Pengantar (Header) Dihapus
                    </span>
                    <span className="text-[11px] text-amber-700">
                      Bagian ini disembunyikan dan tidak akan dicetak di dokumen template.
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setShowHeaderSection(true);
                      toast.success('Bagian Header diaktifkan kembali');
                    }}
                    className="h-7 text-xs border-amber-400 text-amber-900 bg-white hover:bg-amber-100 gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Aktifkan Kembali
                  </Button>
                </div>
              )}

              {/* Bagian Informasi Pembayaran (Footer Section) */}
              {showFooterSection ? (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 shadow-2xs">
                  <div className="flex items-center justify-between mb-1">
                    <Label className="font-semibold text-slate-800">
                      {UI_TEXT.paymentInfoLabel} ({LANGUAGE_OPTIONS.find((l) => l.code === editingLang)?.flag}{' '}
                      {LANGUAGE_OPTIONS.find((l) => l.code === editingLang)?.nativeName})
                    </Label>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400">{UI_TEXT.paymentInfoHelp}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setShowFooterSection(false);
                          toast.info('Bagian Footer dinonaktifkan / dihapus dari dokumen');
                        }}
                        className="h-6 px-1.5 text-xs text-rose-500 hover:text-rose-700 hover:bg-rose-50 gap-1"
                        title="Hapus Bagian Footer dari dokumen"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus Bagian
                      </Button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mb-1">{UI_TEXT.paymentInfoHint}</p>

                  <SidebarSectionZoomRow
                    label="Skala / Zoom Konten Footer"
                    scale={closingTextPos.scale ?? 1}
                    onChange={(val) => setClosingTextPos((prev) => ({ ...prev, scale: val }))}
                    onZoomIn={() => handleZoomSection('closingText', 'closingText', 0.05)}
                    onZoomOut={() => handleZoomSection('closingText', 'closingText', -0.05)}
                    onReset={() => handleResetSectionZoom('closingText', 'closingText')}
                  />

                  <div>
                    <Label htmlFor="multilingual-payment-title" className="text-[11px] text-slate-600 font-medium">
                      {UI_TEXT.paymentTitleFieldLabel}
                    </Label>
                    <Input
                      id="multilingual-payment-title"
                      value={paymentTitleMap[editingLang] ?? ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPaymentTitleMap((prev) => ({ ...prev, [editingLang]: val }));
                      }}
                      placeholder={docPreview.paymentInfo || 'Informasi Pembayaran'}
                      className="mt-1 h-8 text-xs"
                    />
                  </div>

                  <div>
                    <Label className="text-[11px] text-slate-600 font-medium mb-1 block">
                      Detail / Instruksi Rekening Pembayaran
                    </Label>
                    <EditorToolbar editor={footerEditor} />
                    <div className="mt-1.5 min-h-[90px] rounded-md border border-slate-200 bg-white p-2.5 text-xs">
                      <EditorContent editor={footerEditor} className="prose prose-xs max-w-none" />
                    </div>
                    {errors.footerInformation && (
                      <p className="mt-1 text-xs text-red-600">{errors.footerInformation.message as string}</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-indigo-300 bg-indigo-50/70 p-3 flex items-center justify-between">
                  <div>
                    <span className="font-semibold text-xs text-indigo-900 block">
                      Bagian Informasi Pembayaran (Footer) Dihapus
                    </span>
                    <span className="text-[11px] text-indigo-700">
                      Bagian ini disembunyikan dan tidak akan dicetak di dokumen template.
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setShowFooterSection(true);
                      toast.success('Bagian Footer diaktifkan kembali');
                    }}
                    className="h-7 text-xs border-indigo-400 text-indigo-900 bg-white hover:bg-indigo-100 gap-1"
                  >
                    <Plus className="h-3 w-3" />
                    Aktifkan Kembali
                  </Button>
                </div>
              )}

              {/* Custom Text Blocks Manager */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <Type className="h-4 w-4 text-blue-600" />
                    {UI_TEXT.textBlocksLabel} ({textBlocks.length})
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddTextBlock}
                    className="h-7 text-xs gap-1 border-blue-200 text-blue-700 hover:bg-blue-50"
                  >
                    <Plus className="h-3 w-3" />
                    {UI_TEXT.addTextBlock}
                  </Button>
                </div>

                {textBlocks.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">
                    Belum ada blok teks tambahan. Tambahkan untuk menaruh catatan/paragraf bebas di canvas.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                    {textBlocks.map((tb, idx) => (
                      <div
                        key={tb.id}
                        className="rounded-md border border-slate-200 bg-white p-2.5 space-y-2 text-xs shadow-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-700 flex items-center gap-1">
                            <Move className="h-3 w-3 text-slate-400" />
                            Teks #{idx + 1}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-400 font-mono">
                              X:{tb.x} Y:{tb.y}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteTextBlock(tb.id)}
                              className="h-6 w-6 p-0 text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>

                        <Textarea
                          value={tb.text}
                          onChange={(e) => handleUpdateTextBlock(tb.id, { text: e.target.value })}
                          placeholder="Isi teks..."
                          rows={2}
                          className="text-xs"
                        />

                        <div className="grid grid-cols-3 gap-1.5">
                          <div>
                            <Label className="text-[10px] text-slate-500">Ukuran</Label>
                            <Select
                              value={String(tb.fontSize)}
                              onValueChange={(val) =>
                                handleUpdateTextBlock(tb.id, { fontSize: Number(val) })
                              }
                            >
                              <SelectTrigger className="h-7 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {[7, 8, 9, 10, 11, 12, 14, 16].map((s) => (
                                  <SelectItem key={s} value={String(s)} className="text-xs">
                                    {s} pt
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div>
                            <Label className="text-[10px] text-slate-500">Gaya</Label>
                            <Select
                              value={tb.fontWeight}
                              onValueChange={(val) =>
                                handleUpdateTextBlock(tb.id, {
                                  fontWeight: val as 'normal' | 'semibold' | 'bold',
                                })
                              }
                            >
                              <SelectTrigger className="h-7 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="normal" className="text-xs">Normal</SelectItem>
                                <SelectItem value="semibold" className="text-xs">Semibold</SelectItem>
                                <SelectItem value="bold" className="text-xs">Bold</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>

                          <div>
                            <Label className="text-[10px] text-slate-500">Rata</Label>
                            <Select
                              value={tb.textAlign}
                              onValueChange={(val) =>
                                handleUpdateTextBlock(tb.id, {
                                  textAlign: val as 'left' | 'center' | 'right',
                                })
                              }
                            >
                              <SelectTrigger className="h-7 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="left" className="text-xs">Kiri</SelectItem>
                                <SelectItem value="center" className="text-xs">Tengah</SelectItem>
                                <SelectItem value="right" className="text-xs">Kanan</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                          <label className="flex items-center gap-1.5 cursor-pointer text-[11px] text-slate-600">
                            <input
                              type="checkbox"
                              checked={tb.border}
                              onChange={(e) =>
                                handleUpdateTextBlock(tb.id, { border: e.target.checked })
                              }
                              className="rounded text-blue-600 h-3.5 w-3.5"
                            />
                            Beri Bingkai / Kotak
                          </label>
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-400">Warna:</span>
                            <input
                              type="color"
                              value={tb.color}
                              onChange={(e) =>
                                handleUpdateTextBlock(tb.id, { color: e.target.value })
                              }
                              className="h-5 w-7 cursor-pointer rounded border p-0"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                          <div className="flex items-center gap-1">
                            <Label className="text-[10px] text-slate-500">Zoom:</Label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleZoomSection('text', tb.id, -0.05)}
                              className="h-5 w-5 p-0 text-slate-600 hover:text-slate-900"
                              title="Perkecil Teks"
                            >
                              <ZoomOut className="h-3 w-3" />
                            </Button>
                            <span className="text-[10px] font-mono font-semibold text-slate-700 w-8 text-center">
                              {Math.round((tb.scale ?? 1) * 100)}%
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleZoomSection('text', tb.id, 0.05)}
                              className="h-5 w-5 p-0 text-slate-600 hover:text-slate-900"
                              title="Perbesar Teks"
                            >
                              <ZoomIn className="h-3 w-3" />
                            </Button>
                            {(tb.scale ?? 1) !== 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-5 px-1 text-[9px] text-blue-600 hover:text-blue-800"
                                onClick={() => handleResetSectionZoom('text', tb.id)}
                              >
                                Reset
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            {/* TAB 3: MEDIA & TANDA TANGAN */}
            <TabsContent value="media" className="space-y-4 focus-visible:outline-none">
              {/* Tanda Tangan Section */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    {UI_TEXT.signaturesLabel} ({signatures.length})
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddSignature}
                    className="h-7 text-xs gap-1 border-blue-200 text-blue-700 hover:bg-blue-50"
                  >
                    <Plus className="h-3 w-3" />
                    {UI_TEXT.addSignature}
                  </Button>
                </div>

                <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                  {signatures.map((sig, idx) => (
                    <div
                      key={sig.id}
                      className="rounded-md border border-slate-200 bg-white p-2.5 space-y-2 text-xs shadow-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-slate-700 flex items-center gap-1">
                          <Move className="h-3.5 w-3.5 text-blue-600" />
                          Penandatangan #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <span className="text-[10px] text-slate-400 font-mono">
                            X:{sig.x} Y:{sig.y}
                          </span>
                          {signatures.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteSignature(sig.id)}
                              className="h-6 w-6 p-0 text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-0.5">
                          <Label className="text-[10px] text-slate-500">Jenis Jabatan</Label>
                          <Select
                            value={sig.signerType ?? getSignerType(undefined, sig.label)}
                            onValueChange={(value) => {
                              const signerType = value as SignerType;
                              setSignatures((prev) =>
                                prev.map((s) =>
                                  s.id === sig.id
                                    ? { ...s, signerType, label: getSignerTypeLabel(signerType) }
                                    : s
                                )
                              );
                            }}
                          >
                            <SelectTrigger size="sm" className="text-xs">
                              <SelectValue placeholder="Pilih jenis jabatan" />
                            </SelectTrigger>
                            <SelectContent>
                              {SIGNER_TYPE_OPTIONS.map((option) => (
                                <SelectItem key={option.value} value={option.value}>
                                  {option.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-0.5">
                          <Label className="text-[10px] text-slate-500">Nama Penandatangan</Label>
                          <Input
                            value={sig.signerName}
                            onChange={(e) => {
                              const newName = e.target.value;
                              setSignatures((prev) =>
                                prev.map((s) => (s.id === sig.id ? { ...s, signerName: newName } : s))
                              );
                              if (idx === 0) {
                                setValue('personSigner', newName, { shouldValidate: true });
                              }
                            }}
                            placeholder="Nama lengkap"
                            className="text-xs h-7"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                        <div className="flex items-center gap-1">
                          <Label className="text-[10px] text-slate-500">Zoom:</Label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleZoomSection('signature', sig.id, -0.05)}
                            className="h-5 w-5 p-0 text-slate-600 hover:text-slate-900"
                            title="Perkecil TTD"
                          >
                            <ZoomOut className="h-3 w-3" />
                          </Button>
                          <span className="text-[10px] font-mono font-semibold text-slate-700 w-8 text-center">
                            {Math.round((sig.scale ?? 1) * 100)}%
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => handleZoomSection('signature', sig.id, 0.05)}
                            className="h-5 w-5 p-0 text-slate-600 hover:text-slate-900"
                            title="Perbesar TTD"
                          >
                            <ZoomIn className="h-3 w-3" />
                          </Button>
                          {(sig.scale ?? 1) !== 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-5 px-1 text-[9px] text-blue-600 hover:text-blue-800"
                              onClick={() => handleResetSectionZoom('signature', sig.id)}
                            >
                              Reset
                            </Button>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleTriggerUploadSignature(sig.id)}
                            className="h-6 text-[10px] gap-1"
                          >
                            <Upload className="h-3 w-3" />
                            {sig.signatureUrl ? 'Ganti TTD' : 'Upload TTD'}
                          </Button>
                          {sig.signatureUrl && (
                            <span className="text-[10px] text-emerald-600 font-medium">
                              ✓ Terpasang
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Komponen Gambar / Stempel */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="h-4 w-4 text-emerald-600" />
                    {UI_TEXT.imagesLabel} ({imageBlocks.length})
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleTriggerUploadImage}
                    className="h-7 text-xs gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                  >
                    <Plus className="h-3 w-3" />
                    {UI_TEXT.addImage}
                  </Button>
                </div>

                {imageBlocks.length === 0 ? (
                  <p className="text-[11px] text-slate-400 italic">
                    Belum ada stempel atau logo tambahan. Upload untuk menempatkannya di atas dokumen.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-[240px] overflow-y-auto pr-1">
                    {imageBlocks.map((img) => (
                      <div
                        key={img.id}
                        className="rounded-md border border-slate-200 bg-white p-2.5 space-y-2 text-xs shadow-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-700 truncate max-w-[150px]">
                            {img.name}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-slate-400 font-mono">
                              X:{img.x} Y:{img.y}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteImageBlock(img.id)}
                              className="h-6 w-6 p-0 text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <Label className="text-[10px] text-slate-500">Lebar: {img.width}px</Label>
                            <input
                              type="range"
                              min="50"
                              max="300"
                              step="5"
                              value={img.width}
                              onChange={(e) =>
                                handleUpdateImageBlock(img.id, { width: Number(e.target.value) })
                              }
                              className="w-full h-1 bg-slate-200 rounded cursor-pointer"
                            />
                          </div>
                          <div>
                            <Label className="text-[10px] text-slate-500">
                              Transparansi: {Math.round(img.opacity * 100)}%
                            </Label>
                            <input
                              type="range"
                              min="0.1"
                              max="1"
                              step="0.05"
                              value={img.opacity}
                              onChange={(e) =>
                                handleUpdateImageBlock(img.id, { opacity: Number(e.target.value) })
                              }
                              className="w-full h-1 bg-slate-200 rounded cursor-pointer"
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                          <div className="flex items-center gap-1">
                            <Label className="text-[10px] text-slate-500">Zoom:</Label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleZoomSection('image', img.id, -0.05)}
                              className="h-5 w-5 p-0 text-slate-600 hover:text-slate-900"
                              title="Perkecil Gambar"
                            >
                              <ZoomOut className="h-3 w-3" />
                            </Button>
                            <span className="text-[10px] font-mono font-semibold text-slate-700 w-8 text-center">
                              {Math.round((img.scale ?? 1) * 100)}%
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => handleZoomSection('image', img.id, 0.05)}
                              className="h-5 w-5 p-0 text-slate-600 hover:text-slate-900"
                              title="Perbesar Gambar"
                            >
                              <ZoomIn className="h-3 w-3" />
                            </Button>
                            {(img.scale ?? 1) !== 1 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="h-5 px-1 text-[9px] text-blue-600 hover:text-blue-800"
                                onClick={() => handleResetSectionZoom('image', img.id)}
                              >
                                Reset
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>

          {/* Action Buttons in Left Panel Footer */}
          <div className="pt-4 border-t border-slate-200 flex flex-col gap-2">
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
                {UI_TEXT.cancel}
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 bg-[#1e3a5f] hover:bg-[#152e4d] text-white"
              >
                {isSubmitting ? UI_TEXT.saving : UI_TEXT.save}
              </Button>
            </div>
          </div>
        </div>

        {/* Right Column: Scaled Drag-and-Drop WYSIWYG Canvas */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-slate-100 p-4 shadow-sm overflow-hidden min-h-[850px]">
          {/* Top Canvas Bar: Toolbar Controls */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-4 rounded-lg border border-slate-200 bg-white px-4 py-2 shadow-xs">
            {/* Drag Handles Toggle */}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowDragHandles((v) => !v)}
                className={cn(
                  'h-7 text-[11px] gap-1 border-slate-300',
                  showDragHandles ? 'bg-blue-50 text-blue-700 border-blue-300 font-medium' : 'text-slate-600'
                )}
                title="Tampilkan / sembunyikan bar pegangan geser"
              >
                {showDragHandles ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                {showDragHandles ? 'Handle Geser (ON)' : 'Pratinjau Polos'}
              </Button>
            </div>

            {/* Zoom Controls */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500 font-medium">Zoom:</span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 text-slate-600"
                onClick={() => setZoom((z) => Math.max(0.6, Number((z - 0.1).toFixed(1))))}
                title="Perkecil"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </Button>
              <span className="tabular-nums font-mono text-xs w-9 text-center font-semibold text-slate-800">
                {Math.round(zoom * 100)}%
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 text-slate-600"
                onClick={() => setZoom((z) => Math.min(1.3, Number((z + 0.1).toFixed(1))))}
                title="Perbesar"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </Button>
              {zoom !== 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-1.5 text-[10px] text-blue-600 hover:text-blue-800"
                  onClick={() => setZoom(1)}
                >
                  100%
                </Button>
              )}
            </div>

            {/* Quick Export / Print Tools */}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrint}
                className="gap-1.5 text-xs h-7"
              >
                <Printer className="h-3.5 w-3.5" />
                Cetak
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleDownloadPdf}
                disabled={isExportingPdf}
                className="gap-1.5 text-xs h-7"
              >
                <Download className="h-3.5 w-3.5" />
                {isExportingPdf ? 'Memproses...' : 'Unduh PDF'}
              </Button>
            </div>
          </div>

          {/* Scaled Canvas Container */}
          <div className="flex-1 overflow-auto flex justify-center py-2">
            <div
              style={{
                transform: zoom !== 1 ? `scale(${zoom})` : undefined,
                transformOrigin: 'top center',
                transition: 'transform 0.1s ease-out',
              }}
            >
              <div
                ref={previewRef}
                className="relative w-[794px] min-h-[1123px] bg-white shadow-2xl overflow-hidden text-slate-900 border border-slate-300"
                style={{
                  backgroundImage: documentPreview
                    ? `url(${getObjectStorageUrl(documentPreview)})`
                    : undefined,
                  backgroundSize: '100% 100%',
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat',
                }}
              >
                {/* CENTER ALIGNMENT GUIDE LINE & POINTER (Hanya aktif saat sedang drag geser) */}
                {activeDragId && (
                  <div
                    data-html2canvas-ignore="true"
                    className="pointer-events-none absolute inset-y-0 left-1/2 z-40 -translate-x-1/2"
                  >
                    {/* Garis Vertikal Tengah */}
                    <div
                      className={cn(
                        'h-full w-[2px] transition-all duration-150',
                        isCentered
                          ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.9)] opacity-100 ring-2 ring-emerald-300'
                          : 'border-l border-dashed border-blue-400 opacity-60'
                      )}
                    />

                    {/* Pointer Badge Tengah Dokumen */}
                    {isCentered && (
                      <div
                        className="absolute -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-[10px] font-bold text-white shadow-xl pointer-events-none transition-all duration-100 whitespace-nowrap"
                        style={{
                          top: `${Math.max(25, Math.min(1070, dragPointerY))}px`,
                        }}
                      >
                        <span className="relative flex h-2 w-2">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                          <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                        </span>
                        <span>Tepat di Tengah Dokumen (50%)</span>
                      </div>
                    )}
                  </div>
                )}

                {/* 1. RELOCATABLE KOP & HEADER INFO */}
                {showHeaderInfo && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${headerInfoPos.x}px`,
                      top: `${headerInfoPos.y}px`,
                      width: `${headerInfoPos.width}px`,
                    }}
                    onPointerDown={(e) =>
                      handleDragStart(e, 'headerInfo', 'headerInfo', headerInfoPos.x, headerInfoPos.y)
                    }
                    className={cn(
                      'group select-none rounded border transition-all cursor-move',
                      activeDragId === 'headerInfo'
                        ? 'border-blue-500 ring-2 ring-blue-400 shadow-lg z-40 bg-blue-50/70'
                        : 'border-transparent hover:border-blue-400 hover:bg-blue-50/40'
                    )}
                  >
                    <DragCenterNotch isVisible={activeDragId === 'headerInfo' && isCentered} />

                    {showDragHandles && (
                      <div
                        data-html2canvas-ignore="true"
                        className="flex items-center justify-between rounded-t bg-blue-700 px-2 py-0.5 text-[9px] font-medium text-white shadow-xs cursor-move touch-none select-none opacity-90 group-hover:opacity-100"
                      >
                        <div className="flex items-center gap-1">
                          <GripVertical className="h-3 w-3" />
                          <span>Kop & Judul Dokumen (Geser)</span>
                          {activeDragId === 'headerInfo' && isCentered && (
                            <span className="rounded bg-emerald-500 px-1 py-0.2 text-[8px] font-bold text-white shadow-xs">
                              ✓ Tengah
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCenterSection('headerInfo', 'headerInfo');
                            }}
                            className="rounded px-1 text-slate-200 hover:bg-white/20 hover:text-white cursor-pointer text-[8px]"
                            title="Posisikan tepat di tengah dokumen"
                          >
                            Tengah
                          </button>
                          <SectionZoomControl
                            scale={headerInfoPos.scale ?? 1}
                            onZoomIn={() => handleZoomSection('headerInfo', 'headerInfo', 0.05)}
                            onZoomOut={() => handleZoomSection('headerInfo', 'headerInfo', -0.05)}
                            onReset={() => handleResetSectionZoom('headerInfo', 'headerInfo')}
                          />
                          <span className="font-mono text-[8px] opacity-80">
                            X:{headerInfoPos.x} Y:{headerInfoPos.y}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowHeaderInfo(false);
                              toast.info('Bagian Kop & Judul disembunyikan');
                            }}
                            className="ml-1 text-white hover:text-rose-200 cursor-pointer p-0.5 rounded"
                            title="Hapus / Sembunyikan Bagian Kop"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <header
                      className="border-b-2 p-2"
                      style={{
                        borderColor: tableColor,
                        transform: headerInfoPos.scale && headerInfoPos.scale !== 1 ? `scale(${headerInfoPos.scale})` : undefined,
                        transformOrigin: 'top left',
                      }}
                    >
                      <div className="flex items-start justify-between gap-4 text-xs">
                        <div>
                          <p>{t.invoiceNumber}: <strong>INV/2026/0001</strong></p>
                          <p>{t.subjectLabel}: <strong>{activeSubject || '-'}</strong></p>
                          <p>{t.toLabel}: {t.customerDummy || 'Customer Dummy'}</p>
                          <p>{t.sheetLabel || 'Lembar'}: <strong>1</strong></p>
                        </div>
                        <p className="text-slate-600">{t.dateLabel}</p>
                      </div>
                      <h1
                        className="mt-4 text-center text-lg font-bold tracking-widest uppercase"
                        style={{ color: tableColor }}
                      >
                        {activeSubject || t.fallbackSubject}
                      </h1>
                    </header>
                  </div>
                )}

                {/* 2. RELOCATABLE KONTEN HEADER / INTRO TEXT */}
                {showHeaderSection && (activeSalutation || headerHtml) && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${introTextPos.x}px`,
                      top: `${introTextPos.y}px`,
                      width: `${introTextPos.width}px`,
                    }}
                    onPointerDown={(e) =>
                      handleDragStart(e, 'introText', 'introText', introTextPos.x, introTextPos.y)
                    }
                    className={cn(
                      'group select-none rounded border transition-all cursor-move',
                      activeDragId === 'introText'
                        ? 'border-amber-500 ring-2 ring-amber-400 shadow-lg z-40 bg-amber-50/70'
                        : 'border-transparent hover:border-amber-400 hover:bg-amber-50/40'
                    )}
                  >
                    <DragCenterNotch isVisible={activeDragId === 'introText' && isCentered} />

                    {showDragHandles && (
                      <div
                        data-html2canvas-ignore="true"
                        className="flex items-center justify-between rounded-t bg-amber-700 px-2 py-0.5 text-[9px] font-medium text-white shadow-xs cursor-move touch-none select-none opacity-90 group-hover:opacity-100"
                      >
                        <div className="flex items-center gap-1">
                          <GripVertical className="h-3 w-3" />
                          <span>Paragraf Pengantar (Geser)</span>
                          {activeDragId === 'introText' && isCentered && (
                            <span className="rounded bg-emerald-500 px-1 py-0.2 text-[8px] font-bold text-white shadow-xs">
                              ✓ Tengah
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCenterSection('introText', 'introText');
                            }}
                            className="rounded px-1 text-slate-200 hover:bg-white/20 hover:text-white cursor-pointer text-[8px]"
                            title="Posisikan tepat di tengah dokumen"
                          >
                            Tengah
                          </button>
                          <SectionZoomControl
                            scale={introTextPos.scale ?? 1}
                            onZoomIn={() => handleZoomSection('introText', 'introText', 0.05)}
                            onZoomOut={() => handleZoomSection('introText', 'introText', -0.05)}
                            onReset={() => handleResetSectionZoom('introText', 'introText')}
                          />
                          <span className="font-mono text-[8px] opacity-80">
                            X:{introTextPos.x} Y:{introTextPos.y}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowHeaderSection(false);
                              toast.info('Bagian Header dinonaktifkan / dihapus');
                            }}
                            className="ml-1 text-white hover:text-rose-200 cursor-pointer p-0.5 rounded"
                            title="Hapus Bagian Header"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div
                      className="p-2 text-xs"
                      style={{
                        transform: introTextPos.scale && introTextPos.scale !== 1 ? `scale(${introTextPos.scale})` : undefined,
                        transformOrigin: 'top left',
                      }}
                    >
                      {activeSalutation ? (
                        <p className="font-medium text-slate-800 mb-1">{activeSalutation}</p>
                      ) : null}
                      <div
                        className="text-slate-700 leading-relaxed prose prose-xs max-w-none"
                        dangerouslySetInnerHTML={{ __html: headerHtml }}
                      />
                    </div>
                  </div>
                )}

                {/* 3. RELOCATABLE TABLE DATA */}
                <div
                  style={{
                    position: 'absolute',
                    left: `${tablePos.x}px`,
                    top: `${tablePos.y}px`,
                    width: `${tablePos.width}px`,
                  }}
                  onPointerDown={(e) =>
                    handleDragStart(e, 'table', 'table', tablePos.x, tablePos.y)
                  }
                  className={cn(
                    'group select-none rounded border transition-all cursor-move',
                    activeDragId === 'table'
                      ? 'border-cyan-500 ring-2 ring-cyan-400 shadow-lg z-40 bg-cyan-50/20'
                      : 'border-transparent hover:border-cyan-400'
                  )}
                >
                  <DragCenterNotch isVisible={activeDragId === 'table' && isCentered} />

                  {showDragHandles && (
                    <div
                      data-html2canvas-ignore="true"
                      className="flex items-center justify-between rounded-t bg-cyan-700 px-2 py-0.5 text-[9px] font-medium text-white shadow-xs cursor-move touch-none select-none opacity-90 group-hover:opacity-100"
                    >
                      <div className="flex items-center gap-1">
                        <GripVertical className="h-3 w-3" />
                        <span>Tabel Data Transaksi (Geser)</span>
                        {activeDragId === 'table' && isCentered && (
                          <span className="rounded bg-emerald-500 px-1 py-0.2 text-[8px] font-bold text-white shadow-xs">
                            ✓ Tengah
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCenterSection('table', 'table');
                          }}
                          className="rounded px-1 text-slate-200 hover:bg-white/20 hover:text-white cursor-pointer text-[8px]"
                          title="Posisikan tepat di tengah dokumen"
                        >
                          Tengah
                        </button>
                        <SectionZoomControl
                          scale={tablePos.scale ?? 1}
                          onZoomIn={() => handleZoomSection('table', 'table', 0.05)}
                          onZoomOut={() => handleZoomSection('table', 'table', -0.05)}
                          onReset={() => handleResetSectionZoom('table', 'table')}
                        />
                        <span className="font-mono text-[8px] opacity-80">
                          X:{tablePos.x} Y:{tablePos.y}
                        </span>
                      </div>
                    </div>
                  )}

                  <div
                    className="overflow-hidden border border-slate-300 bg-white"
                    style={{
                      transform: tablePos.scale && tablePos.scale !== 1 ? `scale(${tablePos.scale})` : undefined,
                      transformOrigin: 'top left',
                    }}
                  >
                    <table className="w-full table-fixed border-collapse text-xs">
                      <thead>
                        <tr style={{ backgroundColor: tableColor }} className="text-white">
                          {t.tableHeaders.map((head, idx) => (
                            <th
                              key={head}
                              className={cn(
                                'border border-white/20 px-2 py-1.5 text-left font-semibold uppercase',
                                idx === 0 && 'w-[8%] text-center',
                                idx === 5 && 'text-right w-[24%]'
                              )}
                            >
                              {head}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {dummyRows.map((row) => (
                          <tr key={row[0]} className="hover:bg-slate-50/80">
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={cn(
                                  'border border-slate-200 px-2 py-1.5 text-slate-800',
                                  cIdx === 0 && 'text-center font-mono',
                                  cIdx === 3 && 'font-mono text-[10px]',
                                  cIdx === 4 && 'font-mono text-[10px]',
                                  cIdx === 5 && 'text-right font-semibold tabular-nums'
                                )}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                        <tr className="font-bold" style={{ backgroundColor: `${tableColor}14` }}>
                          <td
                            colSpan={5}
                            className="border border-slate-300 px-2 py-1.5 text-right uppercase tracking-wider text-slate-900"
                          >
                            {t.total}
                          </td>
                          <td className="border border-slate-300 px-2 py-1.5 text-right tabular-nums text-slate-950 font-bold">
                            Rp 78.550.000
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* 4. RELOCATABLE INFORMASI PEMBAYARAN / FOOTER INFO */}
                {showFooterSection && (activePaymentTitle || footerHtml) && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${closingTextPos.x}px`,
                      top: `${closingTextPos.y}px`,
                      width: `${closingTextPos.width}px`,
                    }}
                    onPointerDown={(e) =>
                      handleDragStart(
                        e,
                        'closingText',
                        'closingText',
                        closingTextPos.x,
                        closingTextPos.y
                      )
                    }
                    className={cn(
                      'group select-none rounded border transition-all cursor-move',
                      activeDragId === 'closingText'
                        ? 'border-indigo-500 ring-2 ring-indigo-400 shadow-lg z-40 bg-indigo-50/70'
                        : 'border-transparent hover:border-indigo-400 hover:bg-indigo-50/40'
                    )}
                  >
                    <DragCenterNotch isVisible={activeDragId === 'closingText' && isCentered} />

                    {showDragHandles && (
                      <div
                        data-html2canvas-ignore="true"
                        className="flex items-center justify-between rounded-t bg-indigo-700 px-2 py-0.5 text-[9px] font-medium text-white shadow-xs cursor-move touch-none select-none opacity-90 group-hover:opacity-100"
                      >
                        <div className="flex items-center gap-1">
                          <GripVertical className="h-3 w-3" />
                          <span>Informasi Pembayaran / Footer (Geser)</span>
                          {activeDragId === 'closingText' && isCentered && (
                            <span className="rounded bg-emerald-500 px-1 py-0.2 text-[8px] font-bold text-white shadow-xs">
                              ✓ Tengah
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCenterSection('closingText', 'closingText');
                            }}
                            className="rounded px-1 text-slate-200 hover:bg-white/20 hover:text-white cursor-pointer text-[8px]"
                            title="Posisikan tepat di tengah dokumen"
                          >
                            Tengah
                          </button>
                          <SectionZoomControl
                            scale={closingTextPos.scale ?? 1}
                            onZoomIn={() => handleZoomSection('closingText', 'closingText', 0.05)}
                            onZoomOut={() => handleZoomSection('closingText', 'closingText', -0.05)}
                            onReset={() => handleResetSectionZoom('closingText', 'closingText')}
                          />
                          <span className="font-mono text-[8px] opacity-80">
                            X:{closingTextPos.x} Y:{closingTextPos.y}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowFooterSection(false);
                              toast.info('Bagian Footer dinonaktifkan / dihapus');
                            }}
                            className="ml-1 text-white hover:text-rose-200 cursor-pointer p-0.5 rounded"
                            title="Hapus Bagian Footer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div
                      className="rounded border border-slate-300 bg-white/90 p-2.5 text-xs"
                      style={{
                        transform: closingTextPos.scale && closingTextPos.scale !== 1 ? `scale(${closingTextPos.scale})` : undefined,
                        transformOrigin: 'top left',
                      }}
                    >
                      {activePaymentTitle ? (
                        <div className="font-semibold text-slate-800 mb-1">{activePaymentTitle}</div>
                      ) : null}
                      <div
                        className="text-slate-700 leading-relaxed whitespace-pre-line prose prose-xs max-w-none"
                        dangerouslySetInnerHTML={{ __html: footerHtml }}
                      />
                    </div>
                  </div>
                )}

                {/* 5. RELOCATABLE SIGNATURE BLOCKS */}
                {signatures.map((sig, idx) => (
                  <div
                    key={sig.id}
                    style={{
                      position: 'absolute',
                      left: `${sig.x}px`,
                      top: `${sig.y}px`,
                      width: `${sig.width}px`,
                    }}
                    onPointerDown={(e) =>
                      handleDragStart(e, sig.id, 'signature', sig.x, sig.y)
                    }
                    className={cn(
                      'group select-none rounded border transition-all cursor-move',
                      activeDragId === sig.id
                        ? 'border-emerald-500 ring-2 ring-emerald-400 shadow-lg z-40 bg-emerald-50/70'
                        : 'border-transparent hover:border-emerald-400 hover:bg-emerald-50/30'
                    )}
                  >
                    {showDragHandles && (
                      <div
                        data-html2canvas-ignore="true"
                        className="flex items-center justify-between rounded-t bg-emerald-700 px-2 py-0.5 text-[9px] font-medium text-white shadow-xs cursor-move touch-none select-none opacity-90 group-hover:opacity-100"
                      >
                        <div className="flex items-center gap-1">
                          <GripVertical className="h-3 w-3" />
                          <span>TTD #{idx + 1} (Geser)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <SectionZoomControl
                            scale={sig.scale ?? 1}
                            onZoomIn={() => handleZoomSection('signature', sig.id, 0.05)}
                            onZoomOut={() => handleZoomSection('signature', sig.id, -0.05)}
                            onReset={() => handleResetSectionZoom('signature', sig.id)}
                          />
                          <span className="font-mono text-[8px] opacity-80">
                            X:{sig.x} Y:{sig.y}
                          </span>
                          {signatures.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteSignature(sig.id);
                              }}
                              className="ml-1 text-white hover:text-rose-200 cursor-pointer p-0.5 rounded"
                              title="Hapus Penandatangan Ini"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div
                      className="p-2 text-center text-xs text-slate-800"
                      style={{
                        transform: sig.scale && sig.scale !== 1 ? `scale(${sig.scale})` : undefined,
                        transformOrigin: 'top center',
                      }}
                    >
                      <p className="text-slate-600 mb-1">{sig.label || t.closing}</p>
                      <div className="flex h-[18mm] items-center justify-center">
                        {sig.signatureUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={sig.signatureUrl}
                            alt="Tanda Tangan"
                            className="max-h-[18mm] max-w-[38mm] object-contain pointer-events-none"
                          />
                        ) : (
                          <div className="h-[14mm] w-[32mm] border border-dashed border-slate-300 rounded flex items-center justify-center text-[10px] text-slate-400">
                            (Area Tanda Tangan)
                          </div>
                        )}
                      </div>
                      <p className="border-t border-slate-700 pt-1 font-semibold underline text-slate-900">
                        {sig.signerName || '-'}
                      </p>
                    </div>
                  </div>
                ))}

                {/* 6. RELOCATABLE CUSTOM TEXT BLOCKS */}
                {textBlocks.map((tb, idx) => (
                  <div
                    key={tb.id}
                    style={{
                      position: 'absolute',
                      left: `${tb.x}px`,
                      top: `${tb.y}px`,
                      width: `${tb.width}px`,
                    }}
                    onPointerDown={(e) => handleDragStart(e, tb.id, 'text', tb.x, tb.y)}
                    className={cn(
                      'group select-none rounded transition-all cursor-move',
                      activeDragId === tb.id
                        ? 'border-violet-500 ring-2 ring-violet-400 shadow-lg z-40 bg-violet-50/70'
                        : 'border-transparent hover:border-violet-400 hover:bg-violet-50/30'
                    )}
                  >
                    {showDragHandles && (
                      <div
                        data-html2canvas-ignore="true"
                        className="flex items-center justify-between rounded-t bg-violet-700 px-2 py-0.5 text-[9px] font-medium text-white shadow-xs cursor-move touch-none select-none opacity-90 group-hover:opacity-100"
                      >
                        <div className="flex items-center gap-1">
                          <GripVertical className="h-3 w-3" />
                          <span>Teks #{idx + 1} (Geser)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <SectionZoomControl
                            scale={tb.scale ?? 1}
                            onZoomIn={() => handleZoomSection('text', tb.id, 0.05)}
                            onZoomOut={() => handleZoomSection('text', tb.id, -0.05)}
                            onReset={() => handleResetSectionZoom('text', tb.id)}
                          />
                          <span className="font-mono text-[8px] opacity-80">
                            X:{tb.x} Y:{tb.y}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTextBlock(tb.id);
                            }}
                            className="ml-1 text-white hover:text-rose-200 cursor-pointer p-0.5 rounded"
                            title="Hapus Blok Teks"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div
                      style={{
                        transform: tb.scale && tb.scale !== 1 ? `scale(${tb.scale})` : undefined,
                        transformOrigin: 'top left',
                        fontSize: `${tb.fontSize}pt`,
                        fontWeight: tb.fontWeight,
                        fontStyle: tb.fontStyle,
                        color: tb.color,
                        textAlign: tb.textAlign,
                        border: tb.border ? `1px solid ${tb.color}` : 'none',
                        padding: tb.border ? '4px 6px' : '2px',
                        whiteSpace: 'pre-line',
                        lineHeight: '1.3',
                      }}
                    >
                      {tb.text}
                    </div>
                  </div>
                ))}

                {/* 7. RELOCATABLE CUSTOM IMAGE BLOCKS (STEMPEL / WATERMARK) */}
                {imageBlocks.map((img, idx) => (
                  <div
                    key={img.id}
                    style={{
                      position: 'absolute',
                      left: `${img.x}px`,
                      top: `${img.y}px`,
                      width: `${img.width}px`,
                    }}
                    onPointerDown={(e) => handleDragStart(e, img.id, 'image', img.x, img.y)}
                    className={cn(
                      'group select-none rounded transition-all cursor-move',
                      activeDragId === img.id
                        ? 'border-rose-500 ring-2 ring-rose-400 shadow-lg z-40'
                        : 'border-transparent hover:border-rose-400'
                    )}
                  >
                    {showDragHandles && (
                      <div
                        data-html2canvas-ignore="true"
                        className="flex items-center justify-between rounded-t bg-rose-700 px-2 py-0.5 text-[9px] font-medium text-white shadow-xs cursor-move touch-none select-none opacity-90 group-hover:opacity-100"
                      >
                        <div className="flex items-center gap-1">
                          <GripVertical className="h-3 w-3" />
                          <span>Gambar #{idx + 1}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <SectionZoomControl
                            scale={img.scale ?? 1}
                            onZoomIn={() => handleZoomSection('image', img.id, 0.05)}
                            onZoomOut={() => handleZoomSection('image', img.id, -0.05)}
                            onReset={() => handleResetSectionZoom('image', img.id)}
                          />
                          <span className="font-mono text-[8px] opacity-80">
                            X:{img.x} Y:{img.y}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteImageBlock(img.id);
                            }}
                            className="ml-1 text-white hover:text-rose-200 cursor-pointer p-0.5 rounded"
                            title="Hapus Gambar"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div
                      style={{
                        transform: img.scale && img.scale !== 1 ? `scale(${img.scale})` : undefined,
                        transformOrigin: 'top left',
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={img.url}
                        alt={img.name}
                        style={{ width: `${img.width}px`, opacity: img.opacity }}
                        className="pointer-events-none object-contain select-none"
                      />
                    </div>
                  </div>
                ))}

                {/* 8. RELOCATABLE PRINT DATE */}
                {showPrintDate && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${printDatePos.x}px`,
                      top: `${printDatePos.y}px`,
                      width: `${printDatePos.width}px`,
                    }}
                    onPointerDown={(e) =>
                      handleDragStart(e, 'printDate', 'printDate', printDatePos.x, printDatePos.y)
                    }
                    className={cn(
                      'group select-none rounded border transition-all cursor-move',
                      activeDragId === 'printDate'
                        ? 'border-slate-500 ring-2 ring-slate-400 shadow-lg z-40 bg-slate-50'
                        : 'border-transparent hover:border-slate-400 hover:bg-slate-50/40'
                    )}
                  >
                    {showDragHandles && (
                      <div
                        data-html2canvas-ignore="true"
                        className="flex items-center justify-between rounded-t bg-slate-700 px-2 py-0.5 text-[9px] font-medium text-white shadow-xs cursor-move touch-none select-none opacity-90 group-hover:opacity-100"
                      >
                        <div className="flex items-center gap-1">
                          <GripVertical className="h-3 w-3" />
                          <span>Tanggal Cetak (Geser)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <SectionZoomControl
                            scale={printDatePos.scale ?? 1}
                            onZoomIn={() => handleZoomSection('printDate', 'printDate', 0.05)}
                            onZoomOut={() => handleZoomSection('printDate', 'printDate', -0.05)}
                            onReset={() => handleResetSectionZoom('printDate', 'printDate')}
                          />
                          <span className="font-mono text-[8px] opacity-80">
                            X:{printDatePos.x} Y:{printDatePos.y}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowPrintDate(false);
                              toast.info('Bagian Tanggal Cetak disembunyikan');
                            }}
                            className="ml-1 text-white hover:text-rose-200 cursor-pointer p-0.5 rounded"
                            title="Hapus Tanggal Cetak"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <p
                      className="p-1 text-[7pt] text-slate-500 font-mono"
                      style={{
                        transform: printDatePos.scale && printDatePos.scale !== 1 ? `scale(${printDatePos.scale})` : undefined,
                        transformOrigin: 'top left',
                      }}
                    >
                      Dicetak otomatis oleh Sistem Wajira Panel · {new Date().toLocaleString('id-ID')}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}
