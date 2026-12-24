<script setup lang="ts">
import { computed } from 'vue';
import { MoreVertical, Edit2, Plus, Trash2 } from 'lucide-vue-next';
import BaseDropdownMenu from '../../../components/common/overlays/BaseDropdownMenu.vue';
import BaseButton from '../../../components/common/ui/BaseButton.vue';
import BaseAvatar from '../../../components/common/ui/BaseAvatar.vue';

interface StructureTreeNode {
  id: number;
  code: string;
  name: string;
  type: string;
  head_name: string;
  head_avatar: string;
  head_title: string;
  order: number;
  path: string;
  is_visible: boolean;
  children?: StructureTreeNode[];
}


const props = defineProps<{ node: StructureTreeNode; depth?: number; selectedId: number | null }>();
const emit = defineEmits<{
  (e: 'select', id: number): void;
  (e: 'edit', node: StructureTreeNode): void;
  (e: 'add', node: StructureTreeNode): void;
  (e: 'remove', id: number): void;
}>();

const level = computed(() => props.depth ?? 0);
const menu = computed(() => [
  { key: 'edit', label: 'Edit', icon: Edit2, onClick: () => emit('edit', props.node) },
  { key: 'add', label: 'Create Division', icon: Plus, onClick: () => emit('add', props.node) },
  { key: 'delete', label: 'Delete', icon: Trash2, destructive: true, onClick: () => emit('remove', props.node.id) }
]);
</script>

<template>
  <div class="tree-node-wrapper">
    <div
      class="org-unit-node-card cursor-pointer"
      :class="{ 'node-active': selectedId === node.id }"
      @click="emit('select', node.id)"
    >
      <div class="node-card-header">
        <span class="node-unit-name">{{ node.name }}</span>
        <div @click.stop>
          <BaseDropdownMenu :items="menu" align="right" minWidth="176px">
            <template #trigger="{ toggle }">
              <BaseButton variant="tertiary-gray" size="sm" icon-only title="Unit Options" @click.stop="toggle">
                <MoreVertical :size="14" />
              </BaseButton>
            </template>
          </BaseDropdownMenu>
        </div>
      </div>
      <div class="node-unit-type-subtext">Type: {{ node.type }}</div>
      <div class="node-card-divider"></div>
      <div class="node-profile-row">
        <BaseAvatar :src="node.head_avatar" size="sm" />
        <div class="node-profile-meta">
          <span class="node-profile-name">{{ node.head_name }}</span>
          <span class="node-profile-title">{{ node.head_title }}</span>
        </div>
      </div>
    </div>

    <template v-if="node.children?.length">
      <div :class="level === 0 ? 'connector-stem-vertical' : 'connector-stem-vertical-sm'"></div>
      <div :class="level === 0 ? 'tree-children-branches-row' : 'sub-children-stack'">
        <div v-for="child in node.children" :key="child.id" :class="level === 0 ? 'tree-branch-column' : 'sub-node-branch-item'">
          <OrgUnitNode
            :node="child"
            :depth="level + 1"
            :selected-id="selectedId"
            @select="(id: number) => emit('select', id)"
            @edit="(n: StructureTreeNode) => emit('edit', n)"
            @add="(n: StructureTreeNode) => emit('add', n)"
            @remove="(id: number) => emit('remove', id)"
          />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.btn-card-dots,
.btn-node-dots {
  width: 26px;
  height: 26px;
  border-radius: 6px;
  border: none;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.btn-card-dots:hover,
.btn-node-dots:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
  color: var(--alias-color-text-secondary, #404040);
}

.tree-node-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.org-unit-node-card {
  width: 280px;
  background-color: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  transition: all 0.15s ease;
  position: relative;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.03);
}

.org-unit-node-card:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.06);
}

.org-unit-node-card.node-active {
  border: 1.5px solid var(--alias-color-background-brand-blue, #0b529c);
  box-shadow: 0 0 0 2px rgba(11, 82, 156, 0.1);
}

.node-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.node-unit-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.node-unit-type-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-top: 2px;
}

.node-card-divider {
  height: 1px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  margin: 10px 0 12px;
  width: 100%;
}

.node-profile-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.node-profile-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  object-fit: cover;
  flex-shrink: 0;
}

.node-profile-meta {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.node-profile-name {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.node-profile-title {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.connector-stem-vertical {
  width: 2px;
  height: 32px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.connector-stem-vertical-sm {
  width: 2px;
  height: 24px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.tree-children-branches-row {
  display: flex;
  gap: 40px;
  position: relative;
  padding-top: 24px;
}

.tree-children-branches-row::before {
  content: '';
  position: absolute;
  top: 0;
  left: 140px;
  right: 140px;
  height: 2px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
}

.tree-branch-column {
  display: flex;
  flex-direction: column;
  align-items: center;
  position: relative;
}

.tree-branch-column::before {
  content: '';
  position: absolute;
  top: -24px;
  left: 50%;
  width: 2px;
  height: 24px;
  background-color: var(--alias-color-background-tertiary, #e5e5e5);
  transform: translateX(-50%);
}

.sub-children-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.sub-node-branch-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
</style>
