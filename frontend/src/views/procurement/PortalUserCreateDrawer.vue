<!--
  Reusable Bottom Drawer: Create Core User (Party -> UserDetail -> User)
  =====================================================================
  Matches the Policy Exception bottom drawer pattern (92vh sheet, centered 720px stack,
  neutral summary card, crisp 2-column form grid, compact unified footer).
  Triggered from UserEmailLookup's "+ Create new user for <email>" action so officers
  can create a missing Common Module User record in place and auto-link it to SupplierUser.
-->
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import PhotoUpload from '../../components/common/forms/PhotoUpload.vue';
import BaseDrawer from '../../components/common/overlays/BaseDrawer.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import { useToast } from '../../composables/useToast';
import {
  composeFullName,
  coreUserGenderOptions,
  createCoreUser,
  findCoreUserByEmail,
  findCoreUserByPhone,
  formatCoreUserCode,
  type CoreUserGender,
  type CoreUserRecord
} from '../../utils/coreUsersData';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface Props {
  show: boolean;
  initialEmail?: string;
  supplierName?: string;
}

const props = withDefaults(defineProps<Props>(), {
  initialEmail: '',
  supplierName: ''
});

const emit = defineEmits<{
  close: [];
  created: [user: CoreUserRecord];
}>();

const { toast } = useToast();

const form = ref({
  first_name: '',
  middle_name: '',
  last_name: '',
  email: '',
  phone: '',
  gender: '' as CoreUserGender,
  birth_date: '',
  national_id: '',
  photo_ref: '',
  photo_url: ''
});

const errors = ref<Record<string, string>>({});

const composedName = computed(() =>
  composeFullName(form.value.first_name, form.value.middle_name, form.value.last_name)
);

watch(
  () => props.show,
  (open) => {
    if (!open) return;
    errors.value = {};
    form.value = {
      first_name: '',
      middle_name: '',
      last_name: '',
      email: (props.initialEmail || '').trim(),
      phone: '',
      gender: '',
      birth_date: '',
      national_id: '',
      photo_ref: '',
      photo_url: ''
    };
  }
);

const clearError = (key: string) => {
  if (errors.value[key]) {
    errors.value = { ...errors.value, [key]: '' };
  }
};

const validate = (): boolean => {
  const next: Record<string, string> = {};
  const firstName = form.value.first_name.trim();
  const lastName = form.value.last_name.trim();
  const email = form.value.email.trim();
  const phone = form.value.phone.trim();

  if (!firstName) next.first_name = 'First name is required.';
  if (!lastName) next.last_name = 'Last name is required.';

  if (!email) {
    next.email = 'Email is required.';
  } else if (!EMAIL_PATTERN.test(email)) {
    next.email = 'Enter a valid email address.';
  } else {
    const existingByEmail = findCoreUserByEmail(email);
    if (existingByEmail) {
      next.email = `Email already belongs to ${formatCoreUserCode(existingByEmail.id)}.`;
    }
  }

  if (!phone) {
    next.phone = 'Phone is required.';
  } else {
    const existingByPhone = findCoreUserByPhone(phone);
    if (existingByPhone) {
      next.phone = `Phone already belongs to ${formatCoreUserCode(existingByPhone.id)}.`;
    }
  }

  errors.value = next;
  return Object.keys(next).length === 0;
};

const handleSave = () => {
  if (!validate()) return;

  const created = createCoreUser({
    first_name: form.value.first_name,
    middle_name: form.value.middle_name,
    last_name: form.value.last_name,
    email: form.value.email,
    phone: form.value.phone,
    gender: form.value.gender,
    birth_date: form.value.birth_date,
    national_id: form.value.national_id,
    avatar: form.value.photo_url || undefined
  });

  toast.success(`User ${formatCoreUserCode(created.id)} (${created.full_name}) created and linked.`);
  emit('created', created);
  emit('close');
};
</script>

<template>
  <BaseDrawer
    :show="show"
    position="bottom"
    height="92vh"
    max-height="92vh"
    title="Create User"
    :subtitle="
      supplierName
        ? `Creates a core User account and links it to ${supplierName}.`
        : 'Creates a core User & UserDetail account and links it to this portal user row.'
    "
    close-label="Close create user drawer"
    :body-padding="false"
    @close="emit('close')"
  >
    <div class="user-drawer-scroll">
      <div class="user-drawer-stack">
        <PhotoUpload v-model="form.photo_url" @selected="form.photo_ref = $event" />
        <p class="user-summary-note">
          Login credentials and password setup are sent to the user's email after onboarding approval.
        </p>

        <!-- Core UserDetail Identity Fields -->
        <div class="user-form-grid">
          <FormInput
            v-model="form.first_name"
            label="First Name"
            required
            :error="errors.first_name"
            @update:model-value="clearError('first_name')"
          />
          <FormInput
            v-model="form.middle_name"
            label="Middle Name"
          />
        </div>

        <div class="user-form-grid">
          <FormInput
            v-model="form.last_name"
            label="Last Name"
            required
            :error="errors.last_name"
            @update:model-value="clearError('last_name')"
          />
          <FormInput
            v-model="form.email"
            type="email"
            label="Email"
            required
            :error="errors.email"
            @update:model-value="clearError('email')"
          />
        </div>

        <div class="user-form-grid">
          <FormInput
            v-model="form.phone"
            type="tel"
            label="Phone"
            required
            :error="errors.phone"
            @update:model-value="clearError('phone')"
          />
          <FormSelect
            v-model="form.gender"
            label="Gender"
            :options="coreUserGenderOptions"
            placeholder="Select Gender"
            :clearable="true"
          />
        </div>

        <div class="user-form-grid">
          <FormInput
            v-model="form.birth_date"
            type="date"
            label="Birth Date"
          />
          <FormInput
            v-model="form.national_id"
            label="National ID"
          />
        </div>

      </div>
    </div>

    <template #footer>
      <AppButton variant="secondary-gray" size="sm" @click="emit('close')">
        Cancel
      </AppButton>
      <AppButton variant="primary" size="sm" @click="handleSave">
        Save
      </AppButton>
    </template>
  </BaseDrawer>
</template>

<style scoped>
.user-drawer-scroll {
  flex: 1;
  overflow-y: auto;
  width: 100%;
  padding: 24px 28px 36px;
}

.user-drawer-stack {
  width: 100%;
  max-width: 720px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.user-summary-note {
  margin: 0;
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 16px;
  color: var(--alias-color-text-tertiary, #737373);
}

.user-form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 720px) {
  .user-drawer-scroll {
    padding: 18px 16px 28px;
  }

  .user-form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
