import { createApp } from 'vue';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/600.css';
import './style.css';
import App from './App.vue';
import router from './router';
import { installCellTitles } from './utils/cellTitles';
import AppButton from './components/common/ui/AppButton.vue';
import BaseButton from './components/common/ui/BaseButton.vue';
import MoneyValue from './components/common/ui/MoneyValue.vue';
import FormTreeSelect from './components/common/forms/FormTreeSelect.vue';
import FormEntitySelect from './components/common/forms/FormEntitySelect.vue';

const app = createApp(App);
app.config.errorHandler = (err, _instance, info) => {
  console.error('[Haleta ERP Runtime Error]', info, err);
};
app.component('AppButton', AppButton);
app.component('BaseButton', BaseButton);
app.component('MoneyValue', MoneyValue);
app.component('FormTreeSelect', FormTreeSelect);
app.component('FormEntitySelect', FormEntitySelect);
app.use(router).mount('#app');
installCellTitles();
