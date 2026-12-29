<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  RotateCw,
  Trash2,
  Upload,
  X
} from 'lucide-vue-next';

export interface UploadedDocumentFile {
  id: number;
  document_id?: number | null;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_by: string;
  uploaded_at: string;
  data_url?: string | null;
  status?: 'selected' | 'uploading' | 'success' | 'error';
  progress?: number;
  error_message?: string;
}

export interface SelectedSingleFilePayload {
  file: File;
  fileName: string;
  fileSize: number;
  mimeType: string;
  dataUrl: string | null;
}

const props = withDefaults(
  defineProps<{
    /** Multi-file list mode (v-model) */
    modelValue?: UploadedDocumentFile[];
    /** Single-file reference string mode (v-model:file-ref) */
    fileRef?: string;
    /** Optional preview data URL for image uploads (logo / signature) in single mode */
    previewUrl?: string;
    /** Optional field label rendered above the dropzone (Figma 3345:4137) */
    label?: string;
    /** Show required red asterisk beside label */
    required?: boolean;
    /** Show muted (Optional) tag beside label */
    optional?: boolean;
    optionalText?: string;
    /** Dropzone layout density: md = stacked vertical, sm = compact one-row horizontal */
    size?: 'md' | 'sm';
    /** Primary clickable link phrase inside dropzone */
    actionText?: string;
    /** Secondary drag instruction beside actionText */
    instruction?: string;
    /** Formats & max size line inside dropzone (overrides legacy helperText) */
    formats?: string;
    showFormats?: boolean;
    /** Legacy props preserved for backwards compatibility across existing callers */
    title?: string;
    helperText?: string;
    /** Helper hint rendered below dropzone */
    hint?: string;
    /** Validation error rendered in red below dropzone & triggers error border */
    error?: string;
    /** Accepted extensions or MIME wildcards */
    accept?: string;
    /** Max file size in megabytes (client-side validation) */
    maxSizeMb?: number;
    /** Single-file mode (auto-enabled when fileRef prop is bound) */
    single?: boolean;
    /** Render a caller-provided trigger instead of the standard dropzone */
    triggerOnly?: boolean;
    /** Multi-file native picker toggle (ignored when single is true) */
    multiple?: boolean;
    /** Hide dropzone once a file is selected in single mode (click trash to replace) */
    hideDropzoneWhenFilled?: boolean;
    /** Render thumbnail preview inside File upload item for images */
    showImagePreview?: boolean;
    /** Show View / Download action icons on uploaded File upload items */
    showView?: boolean;
    showDownload?: boolean;
    /** Hide rendered File upload item rows when caller renders its own file table */
    hideFileList?: boolean;
    disabled?: boolean;
    uploadedBy?: string;
  }>(),
  {
    modelValue: undefined,
    fileRef: undefined,
    previewUrl: '',
    label: '',
    required: false,
    optional: false,
    optionalText: '(Optional)',
    size: 'md',
    actionText: 'Click to upload',
    instruction: 'or drag and drop',
    formats: '',
    showFormats: true,
    title: '',
    helperText: '',
    hint: '',
    error: '',
    accept: '.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.xlsx',
    maxSizeMb: 10,
    single: false,
    triggerOnly: false,
    multiple: true,
    hideDropzoneWhenFilled: true,
    showImagePreview: false,
    showView: true,
    showDownload: true,
    hideFileList: false,
    disabled: false,
    uploadedBy: 'Procurement Staff'
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', files: UploadedDocumentFile[]): void;
  (e: 'update:fileRef', fileRef: string): void;
  (e: 'file-selected', payload: SelectedSingleFilePayload): void;
  (e: 'remove-file', fileName: string): void;
  (e: 'view', file: UploadedDocumentFile): void;
  (e: 'download', file: UploadedDocumentFile): void;
  (e: 'retry', file: UploadedDocumentFile): void;
}>();

const fileInputRef = ref<HTMLInputElement | null>(null);
const isDragging = ref(false);
const localError = ref('');

// Local metadata cache for single-file mode so freshly picked files show exact size & preview
const singleMeta = ref<{
  file_name: string;
  file_size: number;
  mime_type: string;
  data_url: string | null;
} | null>(null);

const isSingleMode = computed(() => props.single || props.fileRef !== undefined);

const allowMultiple = computed(() => !isSingleMode.value && props.multiple);

const resolvedFormats = computed(() => {
  if (props.formats) return props.formats;
  if (props.helperText) return props.helperText;
  const exts = parseAcceptedLabels(props.accept);
  return exts
    ? `${exts} up to ${props.maxSizeMb} MB`
    : `Files up to ${props.maxSizeMb} MB`;
});

const resolvedError = computed(() => props.error || localError.value);
const hasError = computed(() => Boolean(resolvedError.value));

const dragOverText = computed(() =>
  isSingleMode.value ? 'Drop file to upload' : 'Drop files to upload'
);

const singleDisplayFile = computed<UploadedDocumentFile | null>(() => {
  if (!isSingleMode.value) return null;
  const name = (props.fileRef || '').trim();
  if (!name) return null;
  const matchedMeta = singleMeta.value && singleMeta.value.file_name === name ? singleMeta.value : null;
  return {
    id: 0,
    file_name: name,
    file_size: matchedMeta?.file_size ?? 0,
    mime_type: matchedMeta?.mime_type ?? inferMimeType(name),
    uploaded_by: props.uploadedBy,
    uploaded_at: '',
    data_url: matchedMeta?.data_url ?? (props.previewUrl || null),
    status: 'success'
  };
});

const displayItems = computed<UploadedDocumentFile[]>(() => {
  if (isSingleMode.value) {
    return singleDisplayFile.value ? [singleDisplayFile.value] : [];
  }
  return props.modelValue ?? [];
});

const showDropzone = computed(() => {
  if (isSingleMode.value && props.hideDropzoneWhenFilled && displayItems.value.length > 0) {
    return false;
  }
  return true;
});

function parseAcceptedLabels(acceptStr: string): string {
  if (!acceptStr || acceptStr.trim() === '*') return '';
  const tokens = acceptStr
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => {
      if (t === 'image/*') return 'PNG, JPG, SVG';
      if (t.startsWith('.')) return t.slice(1).toUpperCase();
      if (t.includes('/')) return t.split('/')[1].toUpperCase();
      return t.toUpperCase();
    });
  const unique = Array.from(new Set(tokens));
  if (unique.length <= 4) return unique.join(', ');
  return `${unique.slice(0, 4).join(', ')}`;
}

function inferMimeType(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.doc') || lower.endsWith('.docx')) return 'application/msword';
  if (lower.endsWith('.xls') || lower.endsWith('.xlsx')) return 'application/vnd.ms-excel';
  return 'application/octet-stream';
}

function isFileAccepted(file: File, acceptStr: string): boolean {
  if (!acceptStr || acceptStr.trim() === '*' || acceptStr.trim() === '*/*') return true;
  const rules = acceptStr
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);
  const fileName = file.name.toLowerCase();
  const fileType = (file.type || '').toLowerCase();
  return rules.some((rule) => {
    if (rule.startsWith('.')) return fileName.endsWith(rule);
    if (rule.endsWith('/*')) {
      const prefix = rule.slice(0, -1);
      if (fileType.startsWith(prefix)) return true;
      if (prefix === 'image/') {
        return /\.(png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(fileName);
      }
      return false;
    }
    return fileType === rule;
  });
}

const formatFileSize = (bytes: number): string => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const isImageFile = (file: UploadedDocumentFile): boolean => {
  return (
    Boolean(file.data_url) &&
    (file.mime_type.startsWith('image/') ||
      /\.(png|jpe?g|gif|webp|svg)$/i.test(file.file_name) ||
      file.data_url!.startsWith('data:image/'))
  );
};

const triggerUpload = () => {
  if (props.disabled) return;
  fileInputRef.value?.click();
};

const readDataUrl = (file: File): Promise<string | null> =>
  new Promise((resolve) => {
    if (typeof FileReader === 'undefined' || file.size > 10 * 1024 * 1024) {
      resolve(null);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });

const ingestFileList = async (fileList: FileList | null) => {
  if (!fileList || fileList.length === 0 || props.disabled) return;
  localError.value = '';
  const incoming = isSingleMode.value ? [fileList[0]] : Array.from(fileList);

  const validFiles: File[] = [];
  const acceptSummary = parseAcceptedLabels(props.accept) || 'accepted formats';
  const maxBytes = props.maxSizeMb * 1024 * 1024;

  for (const file of incoming) {
    if (!isFileAccepted(file, props.accept)) {
      localError.value = `${file.name} is not an accepted file type (${acceptSummary}).`;
      continue;
    }
    if (props.maxSizeMb > 0 && file.size > maxBytes) {
      localError.value = `${file.name} exceeds the ${props.maxSizeMb} MB size limit.`;
      continue;
    }
    validFiles.push(file);
  }

  if (validFiles.length === 0) return;

  if (isSingleMode.value) {
    const file = validFiles[0];
    const dataUrl = await readDataUrl(file);
    singleMeta.value = {
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || inferMimeType(file.name),
      data_url: dataUrl
    };
    emit('update:fileRef', file.name);
    emit('file-selected', {
      file,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || inferMimeType(file.name),
      dataUrl
    });
    return;
  }

  const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const baseId = Date.now();
  const nextFiles: UploadedDocumentFile[] = [...(props.modelValue ?? [])];

  const addedEntries: { entry: UploadedDocumentFile; file: File }[] = [];
  validFiles.forEach((file, idx) => {
    const entry: UploadedDocumentFile = {
      id: baseId + idx,
      document_id: null,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || inferMimeType(file.name),
      uploaded_by: props.uploadedBy,
      uploaded_at: nowStamp,
      data_url: null,
      status: 'success'
    };
    nextFiles.push(entry);
    addedEntries.push({ entry, file });
  });

  emit('update:modelValue', nextFiles);

  // Hydrate data_url asynchronously for preview & download
  for (const { entry, file } of addedEntries) {
    const dataUrl = await readDataUrl(file);
    if (dataUrl) {
      const currentList = props.modelValue ?? nextFiles;
      const updated = currentList.map((f) =>
        f.id === entry.id ? { ...f, data_url: dataUrl } : f
      );
      emit('update:modelValue', updated);
    }
  }
};

const handleInputChange = (e: Event) => {
  const input = e.target as HTMLInputElement;
  void ingestFileList(input.files);
  input.value = '';
};

const handleDrop = (e: DragEvent) => {
  isDragging.value = false;
  if (props.disabled) return;
  void ingestFileList(e.dataTransfer?.files ?? null);
};

const handleRemove = (item: UploadedDocumentFile) => {
  if (props.disabled) return;
  localError.value = '';
  if (isSingleMode.value) {
    singleMeta.value = null;
    emit('update:fileRef', '');
    emit('remove-file', item.file_name);
    return;
  }
  emit(
    'update:modelValue',
    (props.modelValue ?? []).filter((f) => f.id !== item.id)
  );
  emit('remove-file', item.file_name);
};

const handleView = (item: UploadedDocumentFile) => {
  emit('view', item);
  if (item.data_url && typeof window !== 'undefined') {
    const win = window.open();
    if (win) {
      if (isImageFile(item)) {
        win.document.write(
          `<body style="margin:0;display:flex;align-items:center;justify-content:center;background:#111;min-height:100vh;"><img src="${item.data_url}" style="max-width:100%;max-height:100vh;object-fit:contain;" /></body>`
        );
      } else {
        win.location.href = item.data_url;
      }
    }
  }
};

const handleDownload = (item: UploadedDocumentFile) => {
  emit('download', item);
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  if (item.data_url) {
    link.href = item.data_url;
    link.download = item.file_name;
    link.click();
    return;
  }
  const blob = new Blob([`Haleta ERP Document\nFile: ${item.file_name}`], {
    type: 'text/plain;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = item.file_name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
</script>

<template>
  <div
    class="qmt-file-upload"
    :class="[`qmt-file-upload--${size}`, { 'qmt-file-upload--trigger-only': triggerOnly }]"
  >
    <!-- QMT Label Row (Figma 3345:4137: Default | Asterisk | Optional) -->
    <div v-if="label && !triggerOnly" class="qmt-dropzone-label-row">
      <label class="qmt-dropzone-label" @click="triggerUpload">{{ label }}</label>
      <span v-if="required" class="qmt-dropzone-required" aria-hidden="true">*</span>
      <span v-else-if="optional" class="qmt-dropzone-optional">{{ optionalText }}</span>
    </div>

    <input
      ref="fileInputRef"
      type="file"
      :multiple="allowMultiple"
      :accept="accept"
      class="hidden-file-input"
      @change="handleInputChange"
    />

    <!-- QMT Dropzone Target (Figma 3345:4137) -->
    <slot
      v-if="triggerOnly"
      name="trigger"
      :open="triggerUpload"
      :disabled="disabled"
    />

    <button
      v-else-if="showDropzone"
      type="button"
      class="qmt-dropzone"
      :class="[
        `qmt-dropzone--${size}`,
        {
          'is-dragging': isDragging,
          'is-disabled': disabled,
          'is-error': hasError
        }
      ]"
      :disabled="disabled"
      @click="triggerUpload"
      @dragenter.prevent="isDragging = !disabled"
      @dragover.prevent="isDragging = !disabled"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <span class="qmt-dropzone-icon-wrap" aria-hidden="true">
        <Upload :size="20" class="qmt-dropzone-icon" />
      </span>

      <span class="qmt-dropzone-copy">
        <span class="qmt-dropzone-instruction-row">
          <template v-if="isDragging">
            <span class="qmt-dropzone-action">{{ dragOverText }}</span>
          </template>
          <template v-else>
            <span class="qmt-dropzone-action">{{ actionText }}</span>
            <span v-if="instruction" class="qmt-dropzone-instruction">{{ instruction }}</span>
          </template>
        </span>
        <span v-if="showFormats && resolvedFormats" class="qmt-dropzone-formats">
          {{ resolvedFormats }}
        </span>
      </span>
    </button>

    <!-- QMT File Upload Items (Figma 4102:11054) -->
    <div v-if="!triggerOnly && !hideFileList && displayItems.length > 0" class="qmt-file-list">
      <div
        v-for="item in displayItems"
        :key="item.id || item.file_name"
        class="qmt-file-item"
        :class="[
          `qmt-file-item--${size}`,
          `qmt-file-item--${item.status || 'success'}`
        ]"
        @dragover.prevent="!disabled && isSingleMode ? (isDragging = true) : undefined"
        @dragleave.prevent="isDragging = false"
        @drop.prevent="isSingleMode ? handleDrop($event) : undefined"
      >
        <!-- Thumbnail preview when showImagePreview && image -->
        <div
          v-if="showImagePreview && isImageFile(item)"
          class="qmt-file-thumb"
        >
          <img :src="item.data_url!" :alt="item.file_name" class="qmt-file-thumb-img" />
        </div>
        <!-- Leading File / Status Icon (24px slot per Figma 4102:11054) -->
        <span v-else class="qmt-file-icon" aria-hidden="true">
          <CheckCircle2
            v-if="(item.status || 'success') === 'success'"
            :size="22"
            class="qmt-file-icon--success"
          />
          <FileText
            v-else-if="item.status === 'error'"
            :size="22"
            class="qmt-file-icon--error"
          />
          <FileText v-else :size="22" class="qmt-file-icon--default" />
        </span>

        <!-- Center File Details -->
        <div class="qmt-file-details">
          <span class="qmt-file-name" :title="item.file_name">{{ item.file_name }}</span>

          <div class="qmt-file-meta">
            <template v-if="item.status === 'error'">
              <span class="qmt-file-meta-error">
                {{ item.error_message || 'Upload failed. Try again.' }}
              </span>
            </template>
            <template v-else-if="item.status === 'uploading'">
              <span v-if="formatFileSize(item.file_size)" class="qmt-file-meta-size tabular-nums">
                {{ formatFileSize(item.file_size) }}
              </span>
              <span class="qmt-file-meta-size">· Uploading…</span>
            </template>
            <template v-else-if="item.status === 'selected'">
              <span class="qmt-file-meta-size tabular-nums">
                {{ formatFileSize(item.file_size) || 'Ready to upload' }}
              </span>
            </template>
            <template v-else>
              <span v-if="formatFileSize(item.file_size)" class="qmt-file-meta-size tabular-nums">
                {{ formatFileSize(item.file_size) }}
              </span>
              <span class="qmt-file-meta-success">
                {{ formatFileSize(item.file_size) ? '· Uploaded' : 'Uploaded' }}
              </span>
            </template>
          </div>

          <!-- Progress Track for Uploading state -->
          <div v-if="item.status === 'uploading'" class="qmt-file-progress">
            <div class="qmt-file-progress-track">
              <div
                class="qmt-file-progress-fill"
                :style="{ width: `${Math.min(100, Math.max(0, item.progress ?? 0))}%` }"
              />
            </div>
            <span class="qmt-file-progress-label tabular-nums">{{ item.progress ?? 0 }}%</span>
          </div>
        </div>

        <!-- Trailing Icon Actions (Figma 4102:11054) -->
        <div class="qmt-file-actions">
          <template v-if="item.status === 'uploading'">
            <button
              type="button"
              class="qmt-file-action-btn"
              title="Cancel upload"
              aria-label="Cancel upload"
              :disabled="disabled"
              @click="handleRemove(item)"
            >
              <X :size="18" />
            </button>
          </template>
          <template v-else-if="item.status === 'error'">
            <button
              type="button"
              class="qmt-file-action-btn"
              title="Retry upload"
              aria-label="Retry upload"
              :disabled="disabled"
              @click="emit('retry', item)"
            >
              <RotateCw :size="18" />
            </button>
            <button
              type="button"
              class="qmt-file-action-btn qmt-file-action-btn--danger"
              title="Remove file"
              aria-label="Remove file"
              :disabled="disabled"
              @click="handleRemove(item)"
            >
              <Trash2 :size="18" />
            </button>
          </template>
          <template v-else>
            <button
              v-if="showView && item.data_url"
              type="button"
              class="qmt-file-action-btn"
              title="View file"
              aria-label="View file"
              @click="handleView(item)"
            >
              <Eye :size="18" />
            </button>
            <button
              v-if="showDownload"
              type="button"
              class="qmt-file-action-btn"
              title="Download file"
              aria-label="Download file"
              @click="handleDownload(item)"
            >
              <Download :size="18" />
            </button>
            <button
              type="button"
              class="qmt-file-action-btn qmt-file-action-btn--danger"
              title="Remove file"
              aria-label="Remove file"
              :disabled="disabled"
              @click="handleRemove(item)"
            >
              <Trash2 :size="18" />
            </button>
          </template>
        </div>
      </div>
    </div>

    <!-- Hint or Validation Error Text (Figma 3345:4137) -->
    <p v-if="resolvedError" class="qmt-dropzone-hint qmt-dropzone-hint--error" role="alert">
      {{ resolvedError }}
    </p>
    <p v-else-if="hint" class="qmt-dropzone-hint">
      {{ hint }}
    </p>
  </div>
</template>

<style scoped>
.qmt-file-upload {
  display: flex;
  flex-direction: column;
  gap: var(--qmt-input-field-gap, 6px);
  width: 100%;
  font-family: var(--qmt-font-family-sans);
}

.qmt-file-upload--trigger-only {
  width: auto;
  min-width: 120px;
  align-items: center;
}

.qmt-file-upload--trigger-only .qmt-dropzone-hint {
  max-width: 180px;
  text-align: center;
}

.hidden-file-input {
  display: none;
}

/* ─── Label Row (Figma 3345:4137) ─── */
.qmt-dropzone-label-row {
  display: flex;
  align-items: center;
  gap: var(--qmt-input-label-gap, 2px);
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-font-line-height-sm, 20px);
}

.qmt-dropzone-label {
  font-weight: var(--qmt-font-weight-semibold, 600);
  color: var(--qmt-input-label, #404040);
  cursor: pointer;
}

.qmt-dropzone-required {
  font-weight: var(--qmt-font-weight-semibold, 600);
  color: var(--qmt-input-required, #c10007);
}

.qmt-dropzone-optional {
  font-weight: var(--qmt-font-weight-regular, 400);
  color: var(--qmt-input-optional-fg, #737373);
  margin-left: 2px;
}

/* ─── Dropzone Surface (Figma 3345:4137) ─── */
.qmt-dropzone {
  width: 100%;
  display: flex;
  align-items: center;
  gap: var(--qmt-input-dropzone-gap, 12px);
  border: var(--qmt-input-border-width, 1px) dashed var(--qmt-input-dropzone-border, #d4d4d4);
  border-radius: var(--qmt-input-dropzone-radius, 12px);
  background-color: var(--qmt-input-dropzone-bg, #fafafa);
  cursor: pointer;
  outline: none;
  font-family: var(--qmt-font-family-sans);
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    box-shadow 0.15s ease;
}

.qmt-dropzone--md {
  flex-direction: column;
  justify-content: center;
  padding: var(--qmt-input-dropzone-padding-md, 24px);
  text-align: center;
}

.qmt-dropzone--sm {
  flex-direction: row;
  justify-content: flex-start;
  padding: var(--qmt-input-dropzone-padding-sm, 16px);
  text-align: left;
}

.qmt-dropzone:hover:not(:disabled):not(.is-dragging):not(.is-error) {
  background-color: var(--qmt-input-dropzone-bg-hover, #f5f5f5);
  border-color: var(--qmt-input-dropzone-border-hover, #bddbfa);
}

.qmt-dropzone:focus-visible:not(:disabled) {
  border-color: var(--qmt-input-border-focus, #83bff6);
  box-shadow:
    0 1px 2px 0 var(--qmt-color-shadow-faint, rgba(10, 13, 18, 0.05)),
    0 0 0 var(--qmt-focus-ring-width, 4px) var(--qmt-color-focus-ring-brand, #e1eefd);
}

.qmt-dropzone.is-dragging:not(:disabled) {
  background-color: var(--qmt-input-dropzone-bg-drag, #f1f7fe);
  border-color: var(--qmt-input-dropzone-border-drag, #0b529c);
}

.qmt-dropzone.is-error:not(:disabled):not(.is-dragging) {
  border-color: var(--qmt-input-dropzone-border-error, #ffa2a2);
}

.qmt-dropzone.is-disabled {
  background-color: var(--qmt-input-dropzone-bg-disabled, #fafafa);
  border-color: var(--qmt-input-dropzone-border-disabled, #e5e5e5);
  cursor: not-allowed;
}

/* ─── Dropzone Icon Circle ─── */
.qmt-dropzone-icon-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: var(--qmt-input-dropzone-icon-padding, 10px);
  border-radius: var(--qmt-input-dropzone-icon-radius, 9999px);
  background-color: var(--qmt-input-dropzone-icon-bg, #f5f5f5);
  color: var(--qmt-input-dropzone-icon-fg, #404040);
  flex-shrink: 0;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.qmt-dropzone.is-dragging .qmt-dropzone-icon-wrap {
  background-color: var(--qmt-input-dropzone-icon-bg-drag, #e1eefd);
  color: var(--qmt-input-dropzone-icon-fg-drag, #0b529c);
}

.qmt-dropzone.is-disabled .qmt-dropzone-icon-wrap {
  color: var(--qmt-input-dropzone-icon-fg-disabled, #a1a1a1);
}

.qmt-dropzone-icon {
  display: block;
}

/* ─── Dropzone Copy ─── */
.qmt-dropzone-copy {
  display: flex;
  flex-direction: column;
  gap: var(--qmt-input-dropzone-text-gap, 4px);
  min-width: 0;
}

.qmt-dropzone--md .qmt-dropzone-copy {
  align-items: center;
}

.qmt-dropzone--sm .qmt-dropzone-copy {
  flex: 1 1 0;
  align-items: flex-start;
}

.qmt-dropzone-instruction-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px;
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-font-line-height-sm, 20px);
}

.qmt-dropzone--md .qmt-dropzone-instruction-row {
  justify-content: center;
}

.qmt-dropzone-action {
  font-weight: var(--qmt-font-weight-semibold, 600);
  color: var(--qmt-input-dropzone-link-fg, #0b529c);
}

.qmt-dropzone-instruction {
  font-weight: var(--qmt-font-weight-regular, 400);
  color: var(--qmt-input-dropzone-text-fg, #404040);
}

.qmt-dropzone-formats {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: var(--qmt-font-line-height-xs, 18px);
  font-weight: var(--qmt-font-weight-regular, 400);
  color: var(--qmt-input-dropzone-formats-fg, #404040);
}

.qmt-dropzone.is-disabled .qmt-dropzone-action,
.qmt-dropzone.is-disabled .qmt-dropzone-instruction,
.qmt-dropzone.is-disabled .qmt-dropzone-formats {
  color: var(--qmt-input-dropzone-fg-disabled, #a1a1a1);
}

/* ─── Hint / Error Text Below Dropzone ─── */
.qmt-dropzone-hint {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: var(--qmt-font-line-height-xs, 18px);
  font-weight: var(--qmt-font-weight-regular, 400);
  color: var(--qmt-input-hint, #737373);
}

.qmt-dropzone-hint--error {
  color: var(--qmt-input-hint-error, #c10007);
}

/* ─── File Upload Items (Figma 4102:11054) ─── */
.qmt-file-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.qmt-dropzone + .qmt-file-list {
  margin-top: 4px;
}

.qmt-file-item {
  display: flex;
  align-items: center;
  gap: var(--qmt-input-file-gap, 12px);
  border: var(--qmt-input-border-width, 1px) solid var(--qmt-input-file-border, #e5e5e5);
  border-radius: var(--qmt-input-file-radius, 12px);
  background-color: var(--qmt-input-file-bg, #fafafa);
  width: 100%;
  box-sizing: border-box;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.qmt-file-item--md {
  padding: var(--qmt-input-file-padding-md, 16px);
}

.qmt-file-item--sm {
  padding: var(--qmt-input-file-padding-sm, 12px);
}

.qmt-file-item--uploading {
  align-items: flex-start;
}

.qmt-file-item--error {
  background-color: var(--qmt-input-file-bg-error, #fef2f2);
  border-color: var(--qmt-input-file-border-error, #ffa2a2);
}

.qmt-file-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  flex-shrink: 0;
}

.qmt-file-icon--default {
  color: var(--alias-color-icon-tertiary, #737373);
}

.qmt-file-icon--success {
  color: var(--alias-color-icon-success, #009966);
}

.qmt-file-icon--error {
  color: var(--alias-color-icon-error, #e7000b);
}

.qmt-file-thumb {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
  padding: 2px;
}

.qmt-file-thumb-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.qmt-file-details {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--qmt-input-file-details-gap, 2px);
}

.qmt-file-name {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: var(--qmt-font-line-height-sm, 20px);
  font-weight: var(--qmt-font-weight-medium, 500);
  color: var(--qmt-input-file-name-fg, #404040);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.qmt-file-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: var(--qmt-font-line-height-xs, 18px);
  font-weight: var(--qmt-font-weight-regular, 400);
}

.qmt-file-meta-size {
  color: var(--qmt-input-file-meta-fg, #737373);
}

.qmt-file-meta-success {
  color: var(--qmt-input-file-meta-fg-success, #007a55);
}

.qmt-file-meta-error {
  color: var(--qmt-input-file-meta-fg-error, #c10007);
}

/* ─── Uploading Progress Bar ─── */
.qmt-file-progress {
  display: flex;
  align-items: center;
  gap: var(--qmt-input-file-progress-gap, 12px);
  width: 100%;
  margin-top: 4px;
}

.qmt-file-progress-track {
  flex: 1 1 0;
  height: 8px;
  border-radius: var(--qmt-input-file-progress-radius, 9999px);
  background-color: var(--qmt-input-file-progress-track, #e5e5e5);
  overflow: hidden;
}

.qmt-file-progress-fill {
  height: 100%;
  border-radius: var(--qmt-input-file-progress-radius, 9999px);
  background-color: var(--qmt-input-file-progress-fill, #0b529c);
  transition: width 0.2s ease;
}

.qmt-file-progress-label {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: var(--qmt-font-line-height-xs, 18px);
  font-weight: var(--qmt-font-weight-semibold, 600);
  color: var(--qmt-input-file-progress-label-fg, #404040);
  flex-shrink: 0;
}

/* ─── Trailing Icon Actions (Figma 4102:11054) ─── */
.qmt-file-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.qmt-file-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.qmt-file-action-btn:hover:not(:disabled) {
  background-color: var(--alias-color-background-secondary, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.qmt-file-action-btn--danger:hover:not(:disabled) {
  background-color: var(--alias-color-background-error-surface, #fef2f2);
  color: var(--alias-color-icon-error, #e7000b);
}

.qmt-file-action-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
