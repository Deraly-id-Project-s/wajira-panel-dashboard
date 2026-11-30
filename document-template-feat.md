# Dokumentasi Penyesuaian Fitur Document Template Multiple Signers

Dokumentasi ini menjelaskan perubahan arsitektur skema database, model relasi, controller, serta daftar endpoint API terkait implementasi dukungan **Multiple Signers** pada Document Template.

---

## 1. Perubahan Skema Database

### 1.1 Modifikasi Tabel `document_templates`
File migrasi lama dimodifikasi langsung:
`database/migrations/2026_08_23_202749_create_document_templates_table.php`

Kolom yang dihapus:
- `person_signer` (string)
- `person_signature` (string)

Struktur tabel `document_templates` saat ini:
- `id` (bigIncrements)
- `uuid` (uuid)
- `code` (string)
- `title` (string)
- `category` (enum: `surat_jalan`, `invoice`, `kwitansi`, `bast`, `po`, `spk`, `kontrak`, `lainnya`)
- `language` (enum: `id`, `en`)
- `header_content` (longText, nullable)
- `body_content` (longText)
- `footer_content` (longText, nullable)
- `variables` (json, nullable)
- `is_default` (boolean, default: false)
- `is_active` (boolean, default: true)
- `created_at`, `updated_at` (timestamps)

---

### 1.2 Skema Tabel `document_template_signers`
File migrasi:
`database/migrations/2026_11_30_093108_create_document_template_signers_table.php`

Struktur kolom:
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | bigIncrements | Primary key |
| `document_template_id` | foreignId | Foreign key ke `document_templates.id` (`cascadeOnDelete`) |
| `signer_name` | string | Nama lengkap penandatangan |
| `signer_type` | string | Jabatan / role penandatangan (contoh: `Direktur`, `Finance`, `Customer`, dsb.) |
| `signature` | string (nullable) | Path file tanda tangan / stempel digital di RFS storage |
| `signer_order` | integer (default: 1) | Urutan posisi penandatangan |
| `created_at`, `updated_at` | timestamps | Timestamp standar Laravel |

---

## 2. Perubahan Model

### 2.1 Model `App\Models\DocumentTemplate`
Menambahkan relasi `signers()`:
```php
public function signers(): HasMany
{
    return $this->hasMany(DocumentTemplateSigner::class, 'document_template_id')->orderBy('signer_order', 'asc');
}
```

### 2.2 Model `App\Models\DocumentTemplateSigner`
- Properti `$table = 'document_template_signers'`
- Properti `$fillable`:
  `['document_template_id', 'signer_name', 'signer_type', 'signature', 'signer_order']`
- Properti `$casts`:
  `['signer_order' => 'integer']`
- Relasi `documentTemplate()`:
```php
public function documentTemplate(): BelongsTo
{
    return $this->belongsTo(DocumentTemplate::class, 'document_template_id');
}
```

---

## 3. Rute API (`routes/api.php`)

Seluruh pengelolaan signer berada di dalam satu controller: `App\Http\Controllers\Other\DocumentTemplateController`.

Rute yang tersedia di prefix `other`:
| Method | URI | Action | Name |
|---|---|---|---|
| `GET` | `/api/other/document-template/languages` | `DocumentTemplateController@languages` | `other.document-template.languages` |
| `PUT` | `/api/other/document-template/{id}/set-default` | `DocumentTemplateController@setDefault` | `other.document-template.set-default` |
| `POST` | `/api/other/document-template/{id}/signer` | `DocumentTemplateController@addSigner` | `other.document-template.add-signer` |
| `PUT` / `POST` | `/api/other/document-template/{id}/signer/{signerId}` | `DocumentTemplateController@updateSigner` | `other.document-template.update-signer` |
| `DELETE` | `/api/other/document-template/{id}/signer/{signerId}` | `DocumentTemplateController@destroySigner` | `other.document-template.destroy-signer` |
| `GET` | `/api/other/document-template` | `DocumentTemplateController@index` | `other.document-template.index` |
| `POST` | `/api/other/document-template` | `DocumentTemplateController@store` | `other.document-template.store` |
| `GET` | `/api/other/document-template/{id}` | `DocumentTemplateController@show` | `other.document-template.show` |
| `PUT` / `POST` | `/api/other/document-template/{id}` | `DocumentTemplateController@update` | `other.document-template.update` |
| `DELETE` | `/api/other/document-template/{id}` | `DocumentTemplateController@destroy` | `other.document-template.destroy` |

---

## 4. Panduan Integrasi Frontend (Payload & Request)

### 4.1 Create Document Template dengan Nested Signers
- **Endpoint**: `POST /api/other/document-template`
- **Content-Type**: `multipart/form-data`

**Form Data Parameters**:
- `title`: `Surat Perjanjian Kerjasama`
- `category`: `kontrak`
- `language`: `id`
- `body_content`: `<p>Konten template...</p>`
- `header_content`: (opsional)
- `footer_content`: (opsional)
- `variables`: (opsional, string JSON)
- `signers[0][signer_name]`: `Budi Santoso`
- `signers[0][signer_type]`: `Pihak Pertama`
- `signers[0][signer_order]`: `1`
- `signers[0][signature]`: (File: binary gambar png/jpg)
- `signers[1][signer_name]`: `Agus Wijaya`
- `signers[1][signer_type]`: `Pihak Kedua`
- `signers[1][signer_order]`: `2`
- `signers[1][signature]`: (File: binary gambar png/jpg)

---

### 4.2 Update Document Template dengan Sinkronisasi Signers
- **Endpoint**: `POST /api/other/document-template/{id}` (dengan `_method: PUT` pada multipart/form-data) atau `PUT /api/other/document-template/{id}`
- **Content-Type**: `multipart/form-data`

**Form Data Parameters**:
- `title`: `Surat Perjanjian Kerjasama (Rev 1)`
- `signers[0][id]`: `1` *(jika update signer yang sudah ada)*
- `signers[0][signer_name]`: `Budi Santoso, M.Kom.`
- `signers[0][signer_type]`: `Direktur Utama`
- `signers[0][signer_order]`: `1`
- `signers[0][signature]`: *(opsional, lampirkan jika ingin mengganti file tanda tangan)*
- `signers[1][signer_name]`: `Siti Nurhaliza` *(jika baru, tanpa field id)*
- `signers[1][signer_type]`: `Finance Manager`
- `signers[1][signer_order]`: `2`
- `signers[1][signature]`: (File binary)

> Catatan: Setiap signer lama yang tidak disertakan dalam array `signers` saat update template akan otomatis dihapus beserta file tanda tangannya dari storage.

---

### 4.3 Menambah Signer Baru Secara Mandiri
- **Endpoint**: `POST /api/other/document-template/{id}/signer`
- **Content-Type**: `multipart/form-data`

**Body**:
- `signer_name`: `Rudi Hartono` (required)
- `signer_type`: `Saksi` (required)
- `signer_order`: `3` (optional, default: 1)
- `signature`: (File image: jpeg, png, jpg, gif, svg, max 2048 KB, optional)

---

### 4.4 Mengupdate Signer Tertentu
- **Endpoint**: `POST /api/other/document-template/{id}/signer/{signerId}` (disarankan gunakan POST saat ada upload file)
- **Content-Type**: `multipart/form-data`

**Body**:
- `signer_name`: `Rudi Hartono, S.H.` (optional)
- `signer_type`: `Saksi Utama` (optional)
- `signer_order`: `2` (optional)
- `signature`: (File image baru, optional)

---

### 4.5 Menghapus Signer
- **Endpoint**: `DELETE /api/other/document-template/{id}/signer/{signerId}`
- Menghapus record signer dan sekaligus membersihkan file tanda tangan dari storage jika ada.

---

### 4.6 Format Response Data
Pada endpoint `index`, `show`, `store`, dan `update`, objek document template mengembalikan relasi `signers`:

```json
{
  "code": 200,
  "status": "success",
  "message": "Detail Data Template Dokumen",
  "data": {
    "id": 1,
    "uuid": "49557008-0bf1-4be5-9f56-6513364f34a1",
    "code": "TPL-001",
    "title": "Surat Jalan Standar",
    "category": "surat_jalan",
    "language": "id",
    "header_content": "<p>Header</p>",
    "body_content": "<p>Isi Template</p>",
    "footer_content": "<p>Footer</p>",
    "variables": ["nomor_surat", "tanggal"],
    "is_default": true,
    "is_active": true,
    "created_at": "2026-11-30T09:30:00.000000Z",
    "updated_at": "2026-11-30T09:35:00.000000Z",
    "signers": [
      {
        "id": 1,
        "document_template_id": 1,
        "signer_name": "John Doe",
        "signer_type": "Supervisor",
        "signature": "document-template-signers/signature-1.png",
        "signer_order": 1,
        "created_at": "2026-11-30T09:30:00.000000Z",
        "updated_at": "2026-11-30T09:30:00.000000Z"
      },
      {
        "id": 2,
        "document_template_id": 1,
        "signer_name": "Jane Doe",
        "signer_type": "Penerima",
        "signature": null,
        "signer_order": 2,
        "created_at": "2026-11-30T09:30:00.000000Z",
        "updated_at": "2026-11-30T09:30:00.000000Z"
      }
    ]
  }
}
```

---

## 5. Dokumentasi Kolom `additional_contents` (Konten Tambahan Dinamis)

### 5.1 Skema & Migrasi Kolom
File migrasi:
`database/migrations/2026_11_30_095748_modify_table_document_templates_add_additional_contents_column.php`

Kolom baru:
- `additional_contents` (tipe: `json`, nullable) setelah kolom `footer_information`.
- Pada Model `App\Models\DocumentTemplate`:
  - Ditambahkan ke `$fillable`
  - Ditambahkan ke `$casts`: `'additional_contents' => 'array'`
  - Dilengkapi Accessor & Mutator cerdas untuk menangani konversi otomatis antara array dan string JSON.

### 5.2 Spesifikasi Format Objek JSON
Kolom `additional_contents` dirancang untuk menampung konten dinamis ekstra (seperti blok teks bebas, stempel, logo, atau watermark tambahan) dalam bentuk array of objects:

```json
[
  {
    "type": "text",
    "content": "Catatan tambahan template baru...",
    "location": {
      "x": 60,
      "y": 380,
      "width": 300,
      "scale": 1.0,
      "fontSize": 9,
      "fontWeight": "normal",
      "fontStyle": "normal",
      "color": "#334155",
      "textAlign": "left",
      "border": false
    }
  },
  {
    "type": "image",
    "content": "document-templates/additional/stamp.png",
    "location": {
      "x": 430,
      "y": 890,
      "width": 130,
      "scale": 1.0,
      "opacity": 0.95
    }
  }
]
```

#### Rincian Properti:
1. `type` (string, required): Format/jenis konten (contoh: `"text"`, `"image"`).
2. `content` (string, required): Nilai konten berupa string teks (untuk tipe teks) atau path/URL file gambar / data URL (untuk tipe gambar).
3. `location` (object, required): Informasi tata letak dan koordinat pada canvas cetak (`x`, `y`, `width`, `scale`, dsb.).

### 5.3 Payload Request & Integrasi API
Pada endpoint `store` (`POST /api/other/document-template`) dan `update` (`POST/PUT /api/other/document-template/{id}`):
- Pada request berformat `multipart/form-data`: Kirimkan `additional_contents` sebagai JSON string yang di-serialize (`JSON.stringify(additionalContents)`).
- Backend akan otomatis memvalidasi dan menyimpan struktur array JSON tersebut ke dalam tabel `document_templates`.
