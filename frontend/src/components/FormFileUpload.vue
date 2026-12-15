<script setup lang="ts">
import { ref } from 'vue';
import { Paperclip, Trash2, Upload } from 'lucide-vue-next';
import AppButton from './AppButton.vue';

export interface UploadedDocumentFile {
  id: number;
  document_id?: number | null;
  file_name: string;
  file_size: number;
  mime_type: string;
  uploaded_by: string;
  uploaded_at: string;
  data_url?: string | null;
}

const props = withDefaults(
  defineProps<{
    modelValue: UploadedDocumentFile[];
    title?: string;
    helperText?: string;
    accept?: string;
    disabled?: boolean;
    uploadedBy?: string;
  }>(),
  {
    modelValue: () => [],
    title: 'Upload Supporting Files',
    helperText: 'PDF, PNG, JPG, DOCX, XLSX · Attached automatically to the core document',
    accept: '.pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx',
    disabled: false,
    uploadedBy: 'Procurement Staff'
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', files: UploadedDocumentFile[]): void;
}>();

const fileInputRef = ref<HTMLInputElement | null>(null);
const isDragging = ref(false);

const formatFileSize = (bytes: number): string => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const triggerUpload = () => {
  if (props.disabled) return;
  fileInputRef.value?.click();
};

const ingestFileList = (fileList: FileList | null) => {
  if (!fileList || fileList.length === 0 || props.disabled) return;
  const incoming = Array.from(fileList);
  const nowStamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const baseId = Date.now();

  const nextFiles: UploadedDocumentFile[] = [...props.modelValue];
  incoming.forEach((file, idx) => {
    const entry: UploadedDocumentFile = {
      id: baseId + idx,
      document_id: null,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.type || 'application/octet-stream',
      uploaded_by: props.uploadedBy,
      uploaded_at: nowStamp,
      data_url: null
    };
    nextFiles.push(entry);

    if (typeof FileReader !== 'undefined' && file.size <= 5 * 1024 * 1024) {
      const reader = new FileReader();
      reader.onload = () => {
        const updated = props.modelValue.map((f) =>
          f.id === entry.id
            ? { ...f, data_url: typeof reader.result === 'string' ? reader.result : null }
            : f
        );
        emit('update:modelValue', updated);
      };
      reader.readAsDataURL(file);
    }
  });

  emit('update:modelValue', nextFiles);
};

const handleInputChange = (e: Event) => {
  const input = e.target as HTMLInputElement;
  ingestFileList(input.files);
  input.value = '';
};

const handleDrop = (e: DragEvent) => {
  isDragging.value = false;
  if (props.disabled) return;
  ingestFileList(e.dataTransfer?.files ?? null);
};

const removeFile = (id: number) => {
  if (props.disabled) return;
  emit(
    'update:modelValue',
    props.modelValue.filter((f) => f.id !== id)
  );
};
</script>

<template>
  <div class="qmt-file-upload">
    <input
      ref="fileInputRef"
      type="file"
      multiple
      :accept="accept"
      class="hidden-file-input"
      @change="handleInputChange"
    />
    <button
      type="button"
      class="upload-dropzone"
      :class="{ 'is-dragging': isDragging, 'is-disabled': disabled }"
      :disabled="disabled"
      @click="triggerUpload"
      @dragover.prevent="isDragging = !disabled"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <Upload :size="20" class="icon-tertiary" />
      <span class="upload-title">{{ title }}</span>
      <span class="upload-sub">{{ helperText }}</span>
    </button>

    <div v-if="modelValue.length > 0" class="attached-doc-list">
      <div v-for="file in modelValue" :key="file.id" class="attached-doc-row">
        <div class="attached-doc-info">
          <Paperclip :size="15" class="icon-brand" />
          <div class="attached-doc-meta">
            <span class="attached-doc-name">{{ file.file_name }}</span>
            <span class="attached-doc-size">
              {{ formatFileSize(file.file_size) }} · {{ file.mime_type }}
            </span>
          </div>
        </div>
        <AppButton
          variant="secondary-gray"
          size="sm"
          :disabled="disabled"
          @click="removeFile(file.id)"
        >
          <template #icon-left>
            <Trash2 :size="13" class="icon-error" />
          </template>
          Remove
        </AppButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.qmt-file-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}

.hidden-file-input {
  display: none;
}

.upload-dropzone {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 20px 16px;
  border: 1.5px dashed var(--alias-color-border-primary, #d4d4d4);
  border-radius: 10px;
  background-color: var(--alias-color-background-primary, #fafafa);
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease;
}

.upload-dropzone:hover:not(:disabled),
.upload-dropzone.is-dragging {
  border-color: var(--alias-color-border-brand, #0b529c);
  background-color: var(--alias-color-background-brand-blue-surface, #f1f7fe);
}

.upload-dropzone.is-disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.upload-title {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.upload-sub {
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

.attached-doc-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.attached-doc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 10px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
}

.attached-doc-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.attached-doc-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.attached-doc-name {
  font-size: var(--qmt-font-size-sm, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.attached-doc-size {
  font-size: 12px;
  color: var(--alias-color-text-tertiary, #737373);
}

.icon-brand {
  color: var(--alias-color-icon-brand, #0b529c);
  flex-shrink: 0;
}

.icon-tertiary {
  color: var(--alias-color-icon-tertiary, #737373);
  flex-shrink: 0;
}

.icon-error {
  color: var(--alias-color-icon-error, #e7000b);
}
</style>
