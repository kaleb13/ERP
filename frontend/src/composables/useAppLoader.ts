import { ref } from 'vue';

const isAppLoading = ref(true);
const loadingLabel = ref('');
let hideTimer: number | null = null;

export const useAppLoader = () => {
  const showLoader = (label = '') => {
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    loadingLabel.value = label;
    isAppLoading.value = true;
  };

  const hideLoader = (delayMs = 0) => {
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
    if (delayMs <= 0) {
      isAppLoading.value = false;
      loadingLabel.value = '';
      return;
    }
    hideTimer = window.setTimeout(() => {
      hideTimer = null;
      isAppLoading.value = false;
      loadingLabel.value = '';
    }, delayMs);
  };

  return {
    isAppLoading,
    loadingLabel,
    showLoader,
    hideLoader
  };
};
