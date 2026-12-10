<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    size?: 'sm' | 'md' | 'lg';
    label?: string;
  }>(),
  {
    size: 'md',
    label: ''
  }
);

const dimensions = computed(() => {
  if (props.size === 'sm') return { width: 162, height: 30 };
  if (props.size === 'lg') return { width: 324, height: 60 };
  return { width: 238, height: 44 };
});
</script>

<template>
  <div class="haleta-loader" role="status" :aria-label="label || 'Loading Haleta ERP'">
    <svg
      class="haleta-loader-svg"
      :width="dimensions.width"
      :height="dimensions.height"
      viewBox="0 0 2590 480"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <!-- 1: Solid Blue Diamond (11859:45994) -->
      <g transform="translate(105, 240)">
        <g class="hl-node hl-node-1">
          <g transform="rotate(-45)">
            <rect x="-74" y="-74" width="148" height="148" rx="20" fill="#1D5E91" />
          </g>
        </g>
      </g>

      <!-- 2: Concentric Blue + Amber Diamond (11859:46006) -->
      <g transform="translate(501, 240)">
        <g class="hl-node hl-node-2">
          <g transform="rotate(-45)">
            <rect
              x="-146"
              y="-146"
              width="292"
              height="292"
              rx="18"
              stroke="#1D5E91"
              stroke-width="47"
            />
            <rect
              x="-50.5"
              y="-50.5"
              width="101"
              height="101"
              rx="6"
              stroke="#F19116"
              stroke-width="47"
            />
          </g>
        </g>
      </g>

      <!-- 3: Solid Blue Diamond (11859:45996) -->
      <g transform="translate(898, 240)">
        <g class="hl-node hl-node-3">
          <g transform="rotate(-45)">
            <rect x="-74" y="-74" width="148" height="148" rx="20" fill="#1D5E91" />
          </g>
        </g>
      </g>

      <!-- 4: Concentric Blue + Amber Diamond (11859:46004) -->
      <g transform="translate(1295, 240)">
        <g class="hl-node hl-node-4">
          <g transform="rotate(-45)">
            <rect
              x="-146"
              y="-146"
              width="292"
              height="292"
              rx="18"
              stroke="#1D5E91"
              stroke-width="47"
            />
            <rect
              x="-50.5"
              y="-50.5"
              width="101"
              height="101"
              rx="6"
              stroke="#F19116"
              stroke-width="47"
            />
          </g>
        </g>
      </g>

      <!-- 5: Solid Blue Diamond (11859:45998) -->
      <g transform="translate(1691, 240)">
        <g class="hl-node hl-node-5">
          <g transform="rotate(-45)">
            <rect x="-74" y="-74" width="148" height="148" rx="20" fill="#1D5E91" />
          </g>
        </g>
      </g>

      <!-- 6: Concentric Blue + Amber Diamond (11859:46005) -->
      <g transform="translate(2088, 240)">
        <g class="hl-node hl-node-6">
          <g transform="rotate(-45)">
            <rect
              x="-146"
              y="-146"
              width="292"
              height="292"
              rx="18"
              stroke="#1D5E91"
              stroke-width="47"
            />
            <rect
              x="-50.5"
              y="-50.5"
              width="101"
              height="101"
              rx="6"
              stroke="#F19116"
              stroke-width="47"
            />
          </g>
        </g>
      </g>

      <!-- 7: Solid Blue Diamond (11859:46000) -->
      <g transform="translate(2485, 240)">
        <g class="hl-node hl-node-7">
          <g transform="rotate(-45)">
            <rect x="-74" y="-74" width="148" height="148" rx="20" fill="#1D5E91" />
          </g>
        </g>
      </g>
    </svg>

    <span v-if="label" class="haleta-loader-label">{{ label }}</span>
  </div>
</template>

<style scoped>
.haleta-loader {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
}

.haleta-loader-svg {
  display: block;
  overflow: visible;
}

.hl-node {
  transform-origin: 0 0;
  opacity: 0.45;
  transform: scale(0.92);
  will-change: transform, opacity;
}

.hl-node-1 {
  animation: hl-wave-1 2s ease-in-out infinite;
}

.hl-node-2 {
  animation: hl-wave-2 2s ease-in-out infinite;
}

.hl-node-3 {
  animation: hl-wave-3 2s ease-in-out infinite;
}

.hl-node-4 {
  animation: hl-wave-4 2s ease-in-out infinite;
}

.hl-node-5 {
  animation: hl-wave-5 2s ease-in-out infinite;
}

.hl-node-6 {
  animation: hl-wave-6 2s ease-in-out infinite;
}

.hl-node-7 {
  animation: hl-wave-7 2s ease-in-out infinite;
}

@keyframes hl-wave-1 {
  0% {
    opacity: 0.45;
    transform: scale(0.92);
  }
  10% {
    opacity: 1;
    transform: scale(1);
  }
  30%,
  100% {
    opacity: 0.45;
    transform: scale(0.92);
  }
}

@keyframes hl-wave-2 {
  0%,
  9% {
    opacity: 0.45;
    transform: scale(0.92);
  }
  19% {
    opacity: 1;
    transform: scale(1);
  }
  39%,
  100% {
    opacity: 0.45;
    transform: scale(0.92);
  }
}

@keyframes hl-wave-3 {
  0%,
  18% {
    opacity: 0.45;
    transform: scale(0.92);
  }
  28% {
    opacity: 1;
    transform: scale(1);
  }
  48%,
  100% {
    opacity: 0.45;
    transform: scale(0.92);
  }
}

@keyframes hl-wave-4 {
  0%,
  27% {
    opacity: 0.45;
    transform: scale(0.92);
  }
  37% {
    opacity: 1;
    transform: scale(1);
  }
  57%,
  100% {
    opacity: 0.45;
    transform: scale(0.92);
  }
}

@keyframes hl-wave-5 {
  0%,
  36% {
    opacity: 0.45;
    transform: scale(0.92);
  }
  46% {
    opacity: 1;
    transform: scale(1);
  }
  66%,
  100% {
    opacity: 0.45;
    transform: scale(0.92);
  }
}

@keyframes hl-wave-6 {
  0%,
  45% {
    opacity: 0.45;
    transform: scale(0.92);
  }
  55% {
    opacity: 1;
    transform: scale(1);
  }
  75%,
  100% {
    opacity: 0.45;
    transform: scale(0.92);
  }
}

@keyframes hl-wave-7 {
  0%,
  54% {
    opacity: 0.45;
    transform: scale(0.92);
  }
  64% {
    opacity: 1;
    transform: scale(1);
  }
  84%,
  100% {
    opacity: 0.45;
    transform: scale(0.92);
  }
}

.haleta-loader-label {
  font-family: var(--qmt-font-family-sans, 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif);
  font-size: 13px;
  font-weight: 500;
  color: var(--alias-color-text-tertiary, #737373);
}

@media (prefers-reduced-motion: reduce) {
  .hl-node {
    animation: none;
    opacity: 0.9;
    transform: scale(1);
  }
}
</style>
