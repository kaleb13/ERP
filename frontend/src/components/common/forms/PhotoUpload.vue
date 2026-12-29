<!--
  PhotoUpload: the one block for a person's photo or a record's logo.
  Round preview ("No Media" until chosen), upload button, Remove, and a size hint.
-->
<script setup lang="ts">
import { ref } from 'vue';
import { Image as ImageIcon } from 'lucide-vue-next';
import AppButton from '../ui/AppButton.vue';
import { useToast } from '../../../composables/useToast';

withDefaults(defineProps<{ modelValue?: string; buttonLabel?: string; alt?: string }>(), {
  modelValue: '',
  buttonLabel: 'Upload New Photo',
  alt: 'Photo'
});

const emit = defineEmits<{
  'update:modelValue': [dataUrl: string];
  selected: [fileName: string];
}>();

const { toast } = useToast();
const input = ref<HTMLInputElement | null>(null);

const onChange = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  target.value = '';
  if (!['image/jpeg', 'image/png'].includes(file.type)) {
    toast.error('Only JPG or PNG images are allowed.');
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    toast.error('The image must be smaller than 10MB.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    emit('update:modelValue', String(reader.result || ''));
    emit('selected', file.name);
  };
  reader.readAsDataURL(file);
};

const remove = () => {
  emit('update:modelValue', '');
  emit('selected', '');
};
</script>

<template>
  <div class="photo-upload">
    <div class="photo-upload-circle">
      <img v-if="modelValue" :src="modelValue" :alt="alt" class="photo-upload-img" />
      <template v-else>
        <ImageIcon :size="24" />
        <span class="photo-upload-empty">No Media</span>
      </template>
    </div>
    <div class="photo-upload-meta">
      <input ref="input" type="file" accept="image/png,image/jpeg" hidden @change="onChange" />
      <div class="photo-upload-actions">
        <AppButton variant="outline" size="md" @click="input?.click()">{{ buttonLabel }}</AppButton>
        <AppButton v-if="modelValue" variant="tertiary-gray" size="md" @click="remove">Remove</AppButton>
      </div>
      <span class="photo-upload-hint">JPG or PNG under 10MB, at least 800×800 px recommended.</span>
    </div>
  </div>
</template>

<style scoped>
.photo-upload {
  display: flex;
  align-items: center;
  gap: 12px;
}

.photo-upload-circle {
  width: 80px;
  height: 80px;
  flex-shrink: 0;
  overflow: hidden;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-tertiary, #737373);
}

.photo-upload-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo-upload-empty {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  line-height: 14px;
}

.photo-upload-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
}

.photo-upload-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.photo-upload-hint {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 14px;
  color: var(--alias-color-text-tertiary, #737373);
}
</style>
