<!--
  Everything people do with an activity, in popups over the page they are on: create, open, edit, report,
  change status, carry over and pass down. Activities have no page of their own.
-->
<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { GitBranch } from 'lucide-vue-next';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import BaseModal from '../../components/common/overlays/BaseModal.vue';
import ActionPlanCreate from './ActionPlanCreate.vue';
import ActivityCopyModal from './ActivityCopyModal.vue';
import ActivityModal from './ActivityModal.vue';
import ActivityQuickCreate from './ActivityQuickCreate.vue';
import ActivityReportModal from './ActivityReportModal.vue';
import { useActivityActions } from './useActivityActions';
import { isOpenActivity, scorecardsBelow, type ActivityPrefill, type ScorecardActivityRecord } from './actionPlanData';

const route = useRoute();
const router = useRouter();
const reportModal = ref<InstanceType<typeof ActivityReportModal> | null>(null);
const copyModal = ref<InstanceType<typeof ActivityCopyModal> | null>(null);
const editForm = ref<InstanceType<typeof ActionPlanCreate> | null>(null);

const openId = ref<number | null>(null);
const editing = ref<{ id: number; tab?: string } | null>(null);
const askDiscard = ref(false);
const open = (a: ScorecardActivityRecord) => (openId.value = a.id);

const activityModal = ref<InstanceType<typeof ActivityModal> | null>(null);
async function attachEvidence(a: ScorecardActivityRecord) {
  open(a);
  await nextTick();
  activityModal.value?.showEvidence();
}

const quickCreate = ref<InstanceType<typeof ActivityQuickCreate> | null>(null);
function create(prefill?: ActivityPrefill) {
  openId.value = null;
  quickCreate.value?.open(prefill);
}

const { report, changeStatus, rowMenu } = useActivityActions({
  view: open,
  create,
  report: (a, target) => reportModal.value?.open(a, target),
  attachEvidence,
  askResult: (a, target, then) => reportModal.value?.open(a, target, then),
  edit: (a, tab) => {
    openId.value = null;
    // The full form is a normal page on Action Plans; over another page it is a drawer, so nobody loses their place
    if (route.path.startsWith('/pms/action-plans')) router.push({ path: `/pms/action-plans/${a.id}/edit`, query: tab ? { tab } : {} });
    else editing.value = { id: a.id, tab };
  },
  carry: (a) => copyModal.value?.open(a, 'carry')
});
const modalMenu = (a: ScorecardActivityRecord) =>
  rowMenu(a, { scorecardLink: true, status: true }).flatMap((item) => {
    if (item.key === 'view') return [];
    if (item.key !== 'carry' || !isOpenActivity(a) || !scorecardsBelow(a).length) return [item];
    return [item, { key: 'pass-down', label: 'Pass Down', icon: GitBranch, onClick: () => copyModal.value?.open(a, 'pass') }];
  });

/** Back to the activity the form was opened for. */
function closeEdit() {
  askDiscard.value = false;
  openId.value = editing.value?.id ?? null;
  editing.value = null;
}
function leaveEdit() {
  if (editForm.value?.isSaved === false) askDiscard.value = true;
  else closeEdit();
}

// A link inside a popup leaves the page, so nothing stays open over the next one
watch(
  () => route.path,
  () => {
    openId.value = null;
    editing.value = null;
    askDiscard.value = false;
  }
);

defineExpose({ open, create, report, changeStatus, rowMenu });
</script>

<template>
  <ActivityModal
    ref="activityModal"
    v-model:activityId="openId"
    :menu="modalMenu"
    @status="(a, anchorEl) => changeStatus(a, undefined, anchorEl)"
    @report="(a, target) => reportModal?.open(a, target)"
  />

  <BaseDrawer
    :show="Boolean(editing)"
    position="bottom"
    height="92vh"
    title="Edit Activity"
    :closeOnBackdrop="false"
    :closeOnEsc="false"
    :zIndex="9990"
    @close="leaveEdit"
  >
    <ActionPlanCreate v-if="editing" ref="editForm" :activityId="editing.id" :tab="editing.tab" @saved="closeEdit" />
  </BaseDrawer>
  <BaseModal v-model:show="askDiscard" size="sm" title="Discard Changes">
    <p class="discard-text">Your changes to this activity are not saved.</p>
    <template #footer>
      <AppButton variant="secondary-gray" size="sm" @click="askDiscard = false">Keep Editing</AppButton>
      <AppButton variant="destructive" size="sm" @click="closeEdit">Discard</AppButton>
    </template>
  </BaseModal>

  <ActivityQuickCreate ref="quickCreate" />
  <ActivityCopyModal ref="copyModal" />
  <ActivityReportModal ref="reportModal" />
</template>

<style scoped>
.discard-text {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  line-height: 20px;
  color: var(--alias-color-text-tertiary, #737373);
}
</style>
