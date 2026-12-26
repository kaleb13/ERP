import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { createMemoryHistory, createRouter } from 'vue-router';
import { nextTick } from 'vue';

/** Required line values that once sat only in a row popup, and the row that makes each one appear. */
const forms: Array<[file: string, columns: string, rows: string, row: Record<string, unknown>, keys: string[]]> = [
  ['../d1/InitiativeCreate', 'responsibilityCols', 'responsibilityRows', { holder_type: 'party' }, ['holder', 'party_name']],
  ['../d1/MeasureCreate', 'accountabilityCols', 'accountabilityRows', { holder_type: 'employee' }, ['holder']],
  ['../d1/PerformanceFrameworkCreate', 'scorecardLevelColumns', 'scorecardLevelsList', { requires_agreement: true, agreement_counterparty_rule_lookup_value_id: 'ancestor_level_head' }, ['order', 'agreement_counterparty_scorecard_level_code']],
  ['../../procurement/GoodsInspectionCreate', 'checklistColumns', 'checklistRows', { requires_measurement: true }, ['measured_value']],
  ['../../procurement/GoodsInspectionCreate', 'dispositionColumns', 'dispositionRows', { failed_quantity: 1, disposition: 'accept_with_concession' }, ['inspector_comment', 'concession_percent']],
  ['../../procurement/GoodsInspectionCreate', 'attendanceColumns', 'attendanceRows', { employee_id: 'external' }, ['attendee_name']],
  ['../../procurement/GoodsReceiptCreate', 'lineColumns', 'linesList', { rejected_quantity: 1, quarantined_quantity: 1 }, ['rejection_reason_lookup_value_id', 'quarantine_location_id']],
  ['../../procurement/InspectionChecklistCreate', 'itemColumns', 'itemsList', { check_mode: 'measured' }, ['measurement_id']],
  ['../../procurement/ProcurementMethodCreate', 'bandTableColumns', '', {}, ['entity_id', 'currency_code', 'effective_from']],
  ['../../procurement/ProcurementPlanCreate', 'lineColumns', '', {}, ['entity_id', 'description']],
  ['../../procurement/ProcurementUnitCreate', 'memberTableColumns', '', {}, ['valid_from']],
  ['../../procurement/PurchaseRequisitionCreate', 'lineColumns', '', {}, ['description']],
  ['../../procurement/ServiceAcceptanceCreate', 'lineTableColumns', 'linesList', { deduction_amount: 1 }, ['deduction_reason']],
  ['../../procurement/SupplierInvoiceCreate', 'lineColumns', '', {}, ['measurement_id']]
];
const pages = import.meta.glob(['../d1/*Create.vue', '../../procurement/*Create.vue']);

describe('required line values are columns', () => {
  it.each(forms)('%s %s', async (file, columns, rows, row, keys) => {
    const page = (await pages[`${file}.vue`]()) as { default: any };
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:rest(.*)*', component: { template: '<div />' } }]
    });
    await router.push('/new');
    const wrapper = mount(page.default, { global: { plugins: [router] } });
    const form = (wrapper.vm.$ as any).setupState;
    if (rows) {
      form[rows] = [{ id: 1, description: '', name: '', code: '', inspector_comment: '', attendee_name: '', ...row }];
      await nextTick();
      Object.assign(form[rows][0], row);
      await nextTick();
    }
    const shown = form[columns].map((c: { key: string }) => c.key);
    expect(shown).toEqual(expect.arrayContaining(keys));
    wrapper.unmount();
  }, 20000);
});
