<script setup lang="ts">
import { Undo2, X } from 'lucide-vue-next';
import AppButton from '../ui/AppButton.vue';
import type { ButtonSize } from '../ui/BaseButton.vue';

interface Props {
  isUndo?: boolean;
  size?: ButtonSize;
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isUndo: false,
  size: 'sm',
  disabled: false
});

const emit = defineEmits<{
  (e: 'clear'): void;
  (e: 'undo'): void;
}>();

const handleClick = () => {
  if (props.isUndo) {
    emit('undo');
  } else {
    emit('clear');
  }
};
</script>

<template>
  <AppButton
    variant="secondary-gray"
    :size="props.size"
    :disabled="props.disabled"
    :title="props.isUndo ? 'Undo unsaved changes and restore saved record' : 'Clear all form fields'"
    @click="handleClick"
  >
    <template #icon-left>
      <Undo2 v-if="props.isUndo" :size="props.size === 'md' ? 15 : 14" />
      <X v-else :size="props.size === 'md' ? 15 : 14" />
    </template>
    {{ props.isUndo ? 'Undo Change' : 'Clear Form' }}
  </AppButton>
</template>
