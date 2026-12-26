<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { X, Save, MapPin, Navigation } from 'lucide-vue-next';
import ProblemChecklist from '../../components/common/feedback/ProblemChecklist.vue';
import AppBreadcrumb from '../../components/common/navigation/AppBreadcrumb.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import SaveStateBadge from '../../components/common/ui/SaveStateBadge.vue';
import FormInput from '../../components/common/forms/FormInput.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import { fieldProblems, useProblemChecklist } from '../../composables/useProblemChecklist';
import { useToast } from '../../composables/useToast';

const router = useRouter();
const { toast } = useToast();

// ─── Breadcrumb Navigation Standard (AGENTS.md Rule 3 & 4) ───
const breadcrumbItems = [
  { label: 'Biometric Devices', to: '/hr/attendance-devices' },
  { label: 'Create Device' }
];

const isSaved = ref(false);

// ─── Toast (Strict useToast Standard) ───
const showToast = (msg: string) => {
  toast.success('Device Registration', msg);
};

// ─── Branch Entity Preset Coordinates ───
const branchLocations: Record<number, { name: string; lat: number; lng: number; defaultRadius: number }> = {
  3: { name: 'Haleta Addis Ababa HQ', lat: 9.0105, lng: 38.7615, defaultRadius: 100 },
  7: { name: 'Bole Commercial Branch', lat: 8.9950, lng: 38.7885, defaultRadius: 150 },
  9: { name: 'Hawassa Industrial Plant', lat: 7.0504, lng: 38.4955, defaultRadius: 300 },
  12: { name: 'Piazza Web Portal Kiosk', lat: 9.0350, lng: 38.7510, defaultRadius: 50 }
};

const entityOptions = [
  { value: '3', label: 'Haleta Addis Ababa HQ' },
  { value: '7', label: 'Bole Commercial Branch' },
  { value: '9', label: 'Hawassa Industrial Plant' },
  { value: '12', label: 'Piazza Web Portal Kiosk' }
];

const deviceTypeOptions = [
  { value: 'biometric_fingerprint', label: 'Biometric Fingerprint Scanner' },
  { value: 'biometric_face', label: 'Facial Biometric Recognition Station' },
  { value: 'rfid_card', label: 'RFID Proximity Smart Card Reader' },
  { value: 'mobile_gps', label: 'Mobile GPS & Geo-Fence Gateway' },
  { value: 'web_portal', label: 'Web Kiosk Punch Terminal' }
];

// ─── Form State Strictly Conforming to AttendanceDevice Schema (Lines 1828–1842) ───
const form = ref({
  code: '',
  name: '',
  entity_id: '',
  device_type: 'biometric_fingerprint',
  serial_number: '',
  ip_address: '',
  // geo_fence jsonb: { lat, lng, radius_m }
  geo_lat: '' as number | '',
  geo_lng: '' as number | '',
  geo_radius: '' as number | ''
});

const isMobileGps = computed(() => form.value.device_type === 'mobile_gps');

// ─── 1-Click Location Autofill ───
const handleCopyFromBranch = () => {
  const preset = branchLocations[Number(form.value.entity_id)];
  if (preset) {
    form.value.geo_lat = preset.lat;
    form.value.geo_lng = preset.lng;
    form.value.geo_radius = preset.defaultRadius;
    showToast(`Loaded GPS coordinates for ${preset.name}`);
  }
};

const isFetchingGps = ref(false);
const handleUseCurrentLocation = () => {
  if (!navigator.geolocation) {
    toast.warning('Geolocation is not supported by your browser.');
    return;
  }
  isFetchingGps.value = true;
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      form.value.geo_lat = Number(pos.coords.latitude.toFixed(6));
      form.value.geo_lng = Number(pos.coords.longitude.toFixed(6));
      isFetchingGps.value = false;
      showToast('Detected current GPS location.');
    },
    () => {
      isFetchingGps.value = false;
      toast.warning('Unable to retrieve location. Please check browser permissions.');
    },
    { enableHighAccuracy: true, timeout: 8000 }
  );
};

// ─── Clear Form ───
const handleClearForm = () => {
  form.value = {
    code: '',
    name: '',
    entity_id: '',
    device_type: 'biometric_fingerprint',
    serial_number: '',
    ip_address: '',
    geo_lat: '',
    geo_lng: '',
    geo_radius: ''
  };
  fieldErrors.value = {};
  clearProblems();
  showToast('Form cleared.');
};

// ─── Problems to fix before saving ───
const fieldErrors = ref<Record<string, string>>({});

const collectErrors = (): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (!form.value.entity_id) errors.entity_id = 'Assigned Location is required.';
  if (!form.value.code) errors.code = 'Device Code is required.';
  if (!form.value.name) errors.name = 'Terminal Name is required.';
  if (!form.value.device_type) errors.device_type = 'Device Type is required.';
  if (isMobileGps.value) {
    if (form.value.geo_lat === '') errors.geo_lat = 'Latitude is required.';
    if (form.value.geo_lng === '') errors.geo_lng = 'Longitude is required.';
    if (!form.value.geo_radius) errors.geo_radius = 'Allowed Distance is required.';
  }
  return errors;
};

const {
  items: problemItems,
  isOpen: hasProblems,
  check: checkProblems,
  clear: clearProblems,
  goTo: goToProblem
} = useProblemChecklist(() => fieldProblems(collectErrors()));

const validateForm = (): boolean => {
  fieldErrors.value = collectErrors();
  return checkProblems();
};

// An inline error goes away as soon as its input is fixed
watch(
  form,
  () => {
    const current = collectErrors();
    Object.keys(fieldErrors.value).forEach((key) => {
      if (current[key]) fieldErrors.value[key] = current[key];
      else delete fieldErrors.value[key];
    });
  },
  { deep: true }
);

// ─── Save Device (Rule 4 Standard) ───
const executeSave = () => {
  if (!validateForm()) return;

  isSaved.value = true;
  showToast(`Terminal ${form.value.code} registered.`);

  setTimeout(() => {
    router.push('/hr/attendance-devices');
  }, 800);
};

const radiusOptions = [50, 100, 150, 250, 500, 1000];
</script>

<template>
  <div class="device-create-page">
    <!-- ═══ TOP BAR NAVIGATION (AGENTS.md Rule 4 Standard) ═══ -->
    <div class="top-nav-bar">
      <AppBreadcrumb :items="breadcrumbItems">
        <template #badge>
          <SaveStateBadge :isSaved="isSaved" />
        </template>
      </AppBreadcrumb>

      <div class="top-actions-cluster">
        <AppButton variant="outline" size="md" @click="handleClearForm">
          <template #icon-left><X :size="14" /></template>
          Clear Form
        </AppButton>

        <AppButton variant="primary" size="md" @click="executeSave">
          Save
        </AppButton>
      </div>
    </div>

    <ProblemChecklist
      v-if="hasProblems"
      :items="problemItems"
      action-label="Save"
      @select="goToProblem"
      @action="executeSave"
      @close="clearProblems"
    />

    <div class="form-layout-container">
      <!-- ═══ CARD 1: GENERAL DEVICE IDENTIFIERS ═══ -->
      <div class="clean-card">
        <div class="card-header-bar">
          <div class="header-titles">
            <h2 class="card-title">Device Specification</h2>
            <p class="card-subtitle">
              Register physical biometric timeclocks, RFID badge terminals, or mobile GPS gateways.
            </p>
          </div>
        </div>

        <div class="card-body-grid">
          <!-- Row 1: Location + Code -->
          <div class="form-2col-row">
            <FormEntitySelect
              v-model="form.entity_id"
              :error="fieldErrors.entity_id"
              data-problem="entity_id"
              label="Assigned Location"
              :options="entityOptions"
              placeholder="Select"
              required
            />

            <FormInput
              v-model="form.code"
              :error="fieldErrors.code"
              data-problem="code"
              label="Device Code"
              required
            />
          </div>

          <!-- Row 2: Name + Hardware Protocol -->
          <div class="form-2col-row">
            <FormInput
              v-model="form.name"
              :error="fieldErrors.name"
              data-problem="name"
              label="Terminal Name"
              required
            />

            <FormSelect
              v-model="form.device_type"
              :error="fieldErrors.device_type"
              data-problem="device_type"
              label="Device Type"
              :options="deviceTypeOptions"
              placeholder="Select"
              required
            />
          </div>
        </div>
      </div>

      <!-- ═══ CARD 2: NETWORK OR GEOFENCE CONFIGURATION ═══ -->
      
      <!-- MODE A: PHYSICAL TERMINAL (ip_address & serial_number) -->
      <div v-if="!isMobileGps" class="clean-card">
        <div class="card-header-bar">
          <div class="header-titles">
            <h2 class="card-title">Hardware &amp; Network Identification</h2>
            <p class="card-subtitle">
              Hardware identification for cloud sync workers and device logs.
            </p>
          </div>
        </div>

        <div class="card-body-grid">
          <div class="form-2col-row">
            <FormInput
              v-model="form.ip_address"
              label="IP Address"
            />

            <FormInput
              v-model="form.serial_number"
              label="Serial Number"
            />
          </div>
        </div>
      </div>

      <!-- MODE B: MOBILE GPS (geo_fence: { lat, lng, radius_m }) -->
      <div v-else class="clean-card geofence-card">
        <div class="card-header-bar">
          <div class="header-titles">
            <h2 class="card-title">Geographic Work Boundary</h2>
            <p class="card-subtitle">
              Define the branch location and maximum allowed distance for staff clocking in from their smartphones.
            </p>
          </div>
        </div>

        <div class="card-body-grid">
          <!-- Quick Autofill Shortcuts Bar -->
          <div class="quick-autofill-strip">
            <span class="strip-label">Quick Location:</span>
            <div class="strip-buttons">
              <button
                type="button"
                class="btn-quick-fill"
                @click="handleCopyFromBranch"
              >
                <MapPin :size="13" />
                <span>Copy from Selected Branch</span>
              </button>

              <button
                type="button"
                class="btn-quick-fill"
                :disabled="isFetchingGps"
                @click="handleUseCurrentLocation"
              >
                <Navigation :size="13" :class="{ 'spin-icon': isFetchingGps }" />
                <span>{{ isFetchingGps ? 'Locating...' : 'Use Current GPS' }}</span>
              </button>
            </div>
          </div>

          <!-- Coordinates & Radius Inputs -->
          <div class="form-3col-row">
            <FormInput
              v-model.number="form.geo_lat"
              :error="fieldErrors.geo_lat"
              data-problem="geo_lat"
              type="number"
              step="0.000001"
              label="Latitude"
              required
            />

            <FormInput
              v-model.number="form.geo_lng"
              :error="fieldErrors.geo_lng"
              data-problem="geo_lng"
              type="number"
              step="0.000001"
              label="Longitude"
              required
            />

            <div data-problem="geo_radius">
              <label class="form-custom-label">Allowed Distance: {{ form.geo_radius || '—' }} meters</label>
              <div class="radius-chips-row">
                <button
                  v-for="r in radiusOptions"
                  :key="r"
                  type="button"
                  class="radius-chip"
                  :class="{ 'chip-active': form.geo_radius === r }"
                  @click="form.geo_radius = r"
                >
                  {{ r >= 1000 ? `${r / 1000}km` : `${r}m` }}
                </button>
              </div>
            </div>
          </div>

          <!-- Visual Geofence Map -->
          <div class="map-visualizer-container">
            <div class="map-radar-viewport">
              <iframe
                v-if="form.geo_lat !== '' && form.geo_lng !== ''"
                class="osm-map-frame"
                :src="`https://www.openstreetmap.org/export/embed.html?bbox=${Number(form.geo_lng) - 0.008}%2C${Number(form.geo_lat) - 0.005}%2C${Number(form.geo_lng) + 0.008}%2C${Number(form.geo_lat) + 0.005}&layer=mapnik&marker=${form.geo_lat}%2C${form.geo_lng}`"
                loading="lazy"
                title="Geofence Map"
              ></iframe>

              <div class="geofence-radar-circle">
                <div class="radar-center-pin">
                  <MapPin :size="20" class="pin-svg" />
                </div>
                <div class="radar-distance-tag">
                  {{ form.geo_radius || '—' }}m Allowed Distance
                </div>
              </div>
            </div>

            <div class="map-footer-caption">
              <span class="caption-dot"></span>
              <span>Employees within <strong>{{ form.geo_radius || '—' }} meters</strong> of this location can clock in using the mobile app.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.device-create-page {
  display: flex;
  flex-direction: column;
  gap: var(--alias-spacing-3xl, 24px);
  padding: 0;
  min-height: 100vh;
}

/* ─── Top Bar Navigation ─── */
.top-nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.top-actions-cluster {
  display: flex;
  align-items: center;
  gap: 10px;
}



.pill-not-saved {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-text-tertiary, #737373);
}

.pill-saved {
  background-color: var(--alias-color-background-success-surface, #ecfdf5);
  color: var(--alias-color-text-success, #007a55);
}

.btn-secondary-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-secondary-action:hover {
  background: var(--alias-color-background-primary, #fafafa);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.btn-primary-action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 38px;
  padding: 0 16px;
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  color: #ffffff;
  background: var(--alias-color-background-brand-blue, #0b529c);
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s ease;
}

.btn-primary-action:hover {
  background: var(--alias-color-background-brand-blue-hover, #0d457f);
}

/* ─── Form Container & Clean Cards ─── */
.form-layout-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  max-width: 900px;
}

.clean-card {
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: var(--alias-radius-2xl, 16px);
  overflow: hidden;
}

.card-header-bar {
  padding: 16px 20px;
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
}

.card-title {
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
  margin: 0;
}

.card-subtitle {
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
  margin-top: 3px;
}

.card-body-grid {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-2col-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.form-3col-row {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 16px;
}

.form-custom-label {
  display: block;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  margin-bottom: 4px;
}

/* ─── Geofence Quick Strip ─── */
.quick-autofill-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding: 10px 14px;
  background: var(--alias-color-background-primary, #fafafa);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 8px;
}

.strip-label {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
}

.strip-buttons {
  display: flex;
  gap: 8px;
}

.btn-quick-fill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-brand-primary, #0b529c);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-quick-fill:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

/* ─── Radius Chips ─── */
.radius-chips-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.radius-chip {
  height: 36px;
  padding: 0 10px;
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 500;
  color: var(--alias-color-text-secondary, #404040);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.radius-chip:hover {
  border-color: var(--alias-color-border-primary, #d4d4d4);
}

.chip-active {
  background: var(--alias-color-background-brand-blue, #0b529c) !important;
  color: #ffffff !important;
  border-color: var(--alias-color-background-brand-blue, #0b529c) !important;
}

/* ─── Map Visualizer ─── */
.map-visualizer-container {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.map-radar-viewport {
  position: relative;
  width: 100%;
  height: 260px;
  background: var(--alias-color-background-tertiary, #e5e5e5);
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
}

.osm-map-frame {
  width: 100%;
  height: 100%;
  border: none;
}

.geofence-radar-circle {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 140px;
  height: 140px;
  border-radius: 50%;
  background: rgba(11, 82, 156, 0.15);
  border: 2px dashed var(--alias-color-background-brand-blue, #0b529c);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

.radar-center-pin {
  color: var(--alias-color-text-error, #c10007);
  filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));
}

.radar-distance-tag {
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  color: var(--alias-color-text-brand-primary, #0b529c);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  padding: 2px 6px;
  border-radius: 4px;
  margin-top: 4px;
  white-space: nowrap;
}

.map-footer-caption {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--qmt-font-size-xs, 11px);
  color: var(--alias-color-text-tertiary, #737373);
}

.caption-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--alias-color-background-brand-blue, #0b529c);
}

.spin-icon {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

@media (max-width: 768px) {
  .form-2col-row, .form-3col-row {
    grid-template-columns: 1fr;
  }
}
</style>
