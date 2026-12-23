/** Clickable State / Status badge actions shared by the Framework & Setup tables. */
import { useStatusTransitionModal } from '../../../composables/useStatusTransitionModal';
import {
  getLookupStatusColor,
  lookupValueStatusOptions,
  type LookupValueStatus,
  type RecordState
} from './pmsFrameworkData';

export function useRecordStatusActions() {
  const { openStateModal, openStatusModal } = useStatusTransitionModal();

  const openRecordState = (entityType: string, record: { name: string; state: RecordState }) =>
    openStateModal({
      entityType,
      entityName: record.name,
      current: record.state === 1 ? 'active' : 'inactive',
      onApply: (next) => {
        record.state = next === 'active' ? 1 : 0;
      }
    });

  const openRecordStatus = (
    entityType: string,
    record: { name: string; status_lookup_value_id: LookupValueStatus }
  ) =>
    openStatusModal({
      entityType,
      entityName: record.name,
      current: record.status_lookup_value_id,
      options: lookupValueStatusOptions.map((o) => ({
        value: o.value,
        label: o.label,
        color: getLookupStatusColor(o.value),
        requiresReason: o.value === 'REJECT',
        reasonLabel: 'Rejection Reason'
      })),
      onApply: (next) => {
        record.status_lookup_value_id = next as LookupValueStatus;
      }
    });

  return { openStateModal, openStatusModal, openRecordState, openRecordStatus };
}
