<!-- The logged-in employee's own activities, as a board by status or a table. A scorecard's whole plan is the Action Plan tab of its page. -->
<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ArrowDown, ArrowUp, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeftRight, ChevronsRightLeft, ClipboardList, Flag, Lock, MoreVertical, Palette, Plus, RectangleHorizontal } from 'lucide-vue-next';
import AppBreadcrumb, { type BreadcrumbItem } from '../../components/common/navigation/AppBreadcrumb.vue';
import BaseTabs from '../../components/common/navigation/BaseTabs.vue';
import AppDataTable, { type ColumnDef, type SortOption } from '../../components/common/tables/AppDataTable.vue';
import AvatarGroup from '../../components/common/ui/AvatarGroup.vue';
import AppButton from '../../components/common/ui/AppButton.vue';
import BaseAvatar from '../../components/common/ui/BaseAvatar.vue';
import BaseBadge from '../../components/common/ui/BaseBadge.vue';
import BaseTooltip from '../../components/common/ui/BaseTooltip.vue';
import BaseDropdownMenu from '../../components/common/overlays/BaseDropdownMenu.vue';
import FormSelect from '../../components/common/forms/FormSelect.vue';
import { useAvailableHeight } from '../../composables/useAvailableHeight';
import { placeAt, useDragCard } from '../../composables/useDragCard';
import { useTouchDrag } from '../../composables/useTouchDrag';
import { formatDisplayDate, formatDisplayDateRange } from '../../utils/dateFormat';
import ActivityPopups from './ActivityPopups.vue';
import { pmsEntitiesCatalog } from './performancePeriodData';
import { getEmployeeRefById, getPeriodRefById, SIGNED_IN_EMPLOYEE_ID, scorecardsStore, type ScorecardRecord } from './scorecardData';
import { activityMetText, dueText, resultText, scorecardPlanPath } from './useActivityActions';
import {
  activityStateOptions,
  possibleActivityStates,
  boardOrderStore,
  computeActivityProgressPercent,
  addDays,
  addMonths,
  dueTarget,
  endOfWeek,
  nextDue,
  todayIso,
  getActivityAssignments,
  getActivityRoleLabel,
  getActivityStateColor,
  getActivityStateLabel,
  isLateActivity,
  isOpenActivity,
  isEnteredByOthers,
  LOCKED_MOVE,
  lockedText,
  myRoleOn,
  resolveActivityAnchorDisplay,
  resolveActivityOwnerLabel,
  resolveAssignmentPartyDisplay,
  scorecardActivitiesStore,
  type MyRole,
  type ActivityState,
  type ScorecardActivityRecord
} from './actionPlanData';

const breadcrumbItems: BreadcrumbItem[] = [{ label: 'Action Plans' }];

// Everything about an activity happens in popups over the board, so people never lose their place
const popups = ref<InstanceType<typeof ActivityPopups> | null>(null);
const openActivity = (a: ScorecardActivityRecord) => popups.value?.open(a);
const report = (a: ScorecardActivityRecord) => popups.value?.report(a);
const changeStatus = (a: ScorecardActivityRecord, to?: ActivityState, anchorEl?: HTMLElement | null) =>
  popups.value?.changeStatus(a, to, anchorEl);

/** Links from elsewhere name the activity in the address. */
const route = useRoute();
const router = useRouter();
function openLinked() {
  const linked = scorecardActivitiesStore.value.find((a) => String(a.id) === route.query.activity);
  if (!linked || route.path !== '/pms/action-plans') return;
  openActivity(linked);
  // The address is used once, so the same notification opens it again after it is closed
  void router.replace({ path: route.path });
}
onMounted(openLinked);
watch(() => route.query.activity, openLinked, { flush: 'post' });

interface ActivityRow {
  activity: ScorecardActivityRecord;
  card: ScorecardRecord | undefined;
  objective: string;
  owner: string;
  entity: string;
  period: string;
  stepOf: string;
  myRole: MyRole;
  /** The user supports or checks this work, someone else does it. */
  notMine: boolean;
  ownerPhoto?: string;
  /** Who locked the results and when; such a card stays in Done. */
  locked: string;
}

const me = getEmployeeRefById(SIGNED_IN_EMPLOYEE_ID)?.name ?? '';

const rows = computed<ActivityRow[]>(() =>
  scorecardActivitiesStore.value.filter((a) => myRoleOn(a, SIGNED_IN_EMPLOYEE_ID)).map((activity) => {
    const card = scorecardsStore.value.find((s) => s.id === activity.scorecard_id);
    return {
      activity,
      card,
      objective: resolveActivityAnchorDisplay(activity).title,
      owner: resolveActivityOwnerLabel(activity),
      entity: pmsEntitiesCatalog.find((e) => e.id === activity.entity_id)?.name ?? '—',
      period: getPeriodRefById(card?.performance_period_id ?? 0)?.name ?? '—',
      stepOf: scorecardActivitiesStore.value.find((a) => a.id === activity.parent_id)?.name ?? '',
      myRole: myRoleOn(activity, SIGNED_IN_EMPLOYEE_ID) ?? 'doing',
      notMine: isEnteredByOthers(activity, SIGNED_IN_EMPLOYEE_ID),
      locked: lockedText(activity),
      ownerPhoto: getEmployeeRefById(activity.responsible_employee_id ?? (activity.job_position_id ? 0 : card?.employee_id ?? 0))?.avatar
    };
  })
);

// Quick picks in the filter panel
type AttentionView = 'reports' | 'late';
const inView: Record<AttentionView, (a: ScorecardActivityRecord) => boolean> = {
  reports: (a) => Boolean(dueTarget(a)),
  late: isLateActivity
};
const activityView = ref<AttentionView | ''>('');
const attentionOptions = [
  { value: '', label: 'All Activities' },
  { value: 'reports', label: 'Report Due' },
  { value: 'late', label: 'Late' }
];

/** The days on the board: one date and how much around it. */
type DueView = 'all' | 'day' | 'week' | 'month';
const dueView = ref<DueView>('week');
const dueDate = ref(todayIso());
const dueRange = computed<{ start: string; end: string }>(() => {
  const at = dueDate.value;
  if (dueView.value === 'day') return { start: at, end: at };
  if (dueView.value === 'week') return { start: addDays(endOfWeek(at), -6), end: endOfWeek(at) };
  const start = `${at.slice(0, 8)}01`;
  return { start, end: addDays(addMonths(start, 1), -1) };
});
const isNow = computed(() => dueRange.value.start <= todayIso() && todayIso() <= dueRange.value.end);
/** Late work stays in view now; other days show only their own work. */
const isDueIn = (a: ScorecardActivityRecord): boolean => {
  if (dueView.value === 'all') return true;
  const due = nextDue(a);
  const { start, end } = dueRange.value;
  return due !== '' && due <= end && (isNow.value || due >= start);
};
/** Work closed in the same days stays in view, so a card moved to Done does not vanish. */
const isClosedIn = (a: ScorecardActivityRecord): boolean => {
  const closed = (a.logs[0]?.changed_at ?? '').slice(0, 10);
  return !isOpenActivity(a) && closed >= dueRange.value.start && closed <= dueRange.value.end;
};
const stepDue = (by: 1 | -1) => {
  const days = dueView.value === 'week' ? 7 : 1;
  dueDate.value = dueView.value === 'month' ? addMonths(dueDate.value, by) : addDays(dueDate.value, by * days);
};
const rangeText = computed(() => {
  const { start, end } = dueRange.value;
  if (dueView.value === 'all') return 'All Dates';
  if (dueView.value === 'day') return formatDisplayDate(start);
  if (dueView.value === 'week') return formatDisplayDateRange(start, end);
  return new Date(`${start}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
});
const dueTabs: { id: DueView; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' }
];
const dueUnit = computed(() => dueTabs.find((t) => t.id === dueView.value)!.label);
const emptyText = computed(() =>
  !isNow.value ? 'Nothing is due then' : dueView.value === 'day' ? 'Nothing is due today' : `Nothing is due this ${dueView.value}`
);

const filterRole = ref('');
const roleOptions = [
  { value: '', label: 'All Roles' },
  { value: 'doing', label: 'My Work' },
  { value: 'support', label: 'Support' },
  { value: 'accountable', label: 'Accountable' }
];
/** Whose task it is and what is asked of the user, for the badge on work that is not their own. */
const roleTip = (row: { myRole: MyRole; owner: string }): string =>
  row.myRole === 'support'
    ? `${row.owner}'s task. You help with it.`
    : `${row.owner}'s task. You answer for its result.`;
const roleLabel = (role: MyRole) => roleOptions.find((o) => o.value === role)?.label ?? '';

const searchQuery = ref('');
const filterScorecard = ref('');
const filterStatus = ref('');
const filterPeriod = ref('');
const filterEntity = ref('');
// Inactive activities stay out of the way until someone asks for them
const filterState = ref('active');
const sortKey = ref('due_date');
const sortOrder = ref<'asc' | 'desc'>('asc');
const currentPage = ref(1);
const perPage = ref(10);

watch(
  [activityView, dueView, dueDate, filterRole, searchQuery, filterScorecard, filterStatus, filterPeriod, filterEntity, filterState],
  () => {
    currentPage.value = 1;
  }
);

const columns = ref<ColumnDef[]>([
  { key: 'name', label: 'Activity', visible: true, hideable: false },
  { key: 'scorecard', label: 'Scorecard', visible: true },
  { key: 'owner', label: 'Owner', visible: false },
  { key: 'role', label: 'My Role', visible: true },
  { key: 'due_date', label: 'Due Date', visible: true },
  { key: 'status', label: 'Status', visible: true },
  { key: 'progress', label: 'Result', visible: true },
  { key: 'objective', label: 'Objective', visible: false },
  { key: 'start_date', label: 'Start Date', visible: false },
  { key: 'period', label: 'Period', visible: false },
  { key: 'entity', label: 'Entity', visible: false },
  { key: 'state', label: 'State', visible: false },
  { key: 'actions', label: 'Actions', visible: true, hideable: false }
]);

const sortOptions: SortOption[] = [
  { key: 'due_date', label: 'Due Date' },
  { key: 'name', label: 'Name' },
  { key: 'progress', label: 'Result' }
];

const toggleColumnSort = (key: string) => {
  sortOrder.value = sortKey.value === key && sortOrder.value === 'asc' ? 'desc' : 'asc';
  sortKey.value = key;
};

const optionsOf = (pick: (r: ActivityRow) => string) =>
  [...new Set(rows.value.map(pick))].sort().map((name) => ({ value: name, label: name }));
const periodOptions = computed(() => optionsOf((r) => r.period));
const entityOptions = computed(() => optionsOf((r) => r.entity));
const scorecardOptions = computed(() =>
  scorecardsStore.value
    .filter((s) => rows.value.some((r) => r.card?.id === s.id))
    .map((s) => ({ value: String(s.id), label: s.name }))
);
const stateOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

const activeFilterCount = computed(
  () =>
    [activityView, filterRole, filterScorecard, filterStatus, filterPeriod, filterEntity].filter((f) => f.value).length +
    (filterState.value === 'active' ? 0 : 1)
);
const resetFilters = () => {
  [activityView, filterRole, filterScorecard, filterStatus, filterPeriod, filterEntity].forEach((f) => (f.value = ''));
  filterState.value = 'active';
};

// What is filtered stays readable, and removable, with the panel closed

const filteredRows = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const dir = sortOrder.value === 'asc' ? 1 : -1;
  return rows.value
    .filter(
      ({ activity, card, objective, owner, period, entity, myRole }) =>
        (!activityView.value || inView[activityView.value](activity)) &&
        (isDueIn(activity) || isClosedIn(activity)) &&
        (!filterRole.value || myRole === filterRole.value) &&
        (!q || [activity.name, objective, owner, card?.name ?? '', card?.code ?? ''].some((t) => t.toLowerCase().includes(q))) &&
        (!filterScorecard.value || String(card?.id) === filterScorecard.value) &&
        (!filterStatus.value || activity.activity_state === filterStatus.value) &&
        (!filterPeriod.value || period === filterPeriod.value) &&
        (!filterEntity.value || entity === filterEntity.value) &&
        (!filterState.value || activity.state === filterState.value)
    )
    .sort((a, b) => {
      if (sortKey.value === 'name') return a.activity.name.localeCompare(b.activity.name) * dir;
      if (sortKey.value === 'progress') {
        return ((computeActivityProgressPercent(a.activity) ?? -1) - (computeActivityProgressPercent(b.activity) ?? -1)) * dir;
      }
      // Work still open comes before closed work, whichever way the dates run
      const open = Number(isOpenActivity(b.activity)) - Number(isOpenActivity(a.activity));
      return open || (a.activity.due_date || '9999').localeCompare(b.activity.due_date || '9999') * dir;
    });
});

const pagedRows = computed(() =>
  filteredRows.value.slice((currentPage.value - 1) * perPage.value, currentPage.value * perPage.value)
);

// ─── Board: activities by status ─────────────────────────────────────────────

type ViewMode = 'table' | 'cards';
const VIEW_KEY = 'view:action-plans';
const viewMode = ref<ViewMode>(globalThis.localStorage?.getItem(VIEW_KEY) === 'table' ? 'table' : 'cards');
watch(viewMode, (mode) => {
  if (mode === 'table') return;
  // Search and filters stay the same in both views; only these three have no meaning on a board of active work by status
  filterStatus.value = '';
  filterState.value = 'active';
  sortKey.value = 'due_date';
  sortOrder.value = 'asc';
});

// Phones always get the board
const phoneQuery = globalThis.matchMedia?.('(max-width: 768px)');
const isPhone = ref(Boolean(phoneQuery?.matches));
// Something new that is due later would be hidden right after it is made
watch(
  () => rows.value.length,
  (now, before) => {
    if (now > before && !isDueIn(scorecardActivitiesStore.value[0])) dueView.value = 'all';
  }
);

// The page is measured, not the window, because the sidebar takes room too.
const page = ref<HTMLElement | null>(null);
/** Too small for the tools and a worded Create button on one line. */
const isTiny = ref(false);
let pageObserver: ResizeObserver | null = null;
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !page.value) return;
  pageObserver = new ResizeObserver(([entry]) => {
    isTiny.value = entry.contentRect.width < 360;
  });
  pageObserver.observe(page.value);
});
onUnmounted(() => pageObserver?.disconnect());

const syncPhone = () => (isPhone.value = Boolean(phoneQuery?.matches));
onMounted(() => phoneQuery?.addEventListener?.('change', syncPhone));
onUnmounted(() => phoneQuery?.removeEventListener?.('change', syncPhone));
/** Optional: each status gives its cards the soft colour of its badge. Remembered on this device. */
const COLORFUL_KEY = 'pms-action-plans-colorful';
const isColorful = ref(globalThis.localStorage?.getItem(COLORFUL_KEY) === '1');
watch(isColorful, (on) => globalThis.localStorage?.setItem(COLORFUL_KEY, on ? '1' : '0'));
const cardTint = (state: ActivityState) => {
  const color = getActivityStateColor(state);
  const token = `--qmt-badge-${color === 'primary' ? 'brand' : color}`;
  return { '--card-tint': `var(${token}-bg)`, '--card-edge': `var(${token}-icon)` };
};
const showBoard = computed(() => isPhone.value || viewMode.value === 'cards');

// A phone shows one column at a time, so nothing is folded there
const isFolded = (state: ActivityState) => !isPhone.value && folded.value.includes(state);

/** Everyone with a role, others first; empty unless someone besides the logged-in employee has one. */
function rolesOn(activity: ScorecardActivityRecord) {
  const mine = (a: { employee_id: number | null }) => a.employee_id === SIGNED_IN_EMPLOYEE_ID;
  const all = getActivityAssignments(activity.id);
  const others = all.filter((a) => !mine(a));
  if (!others.length) return { others: 0, items: [] };
  return {
    others: others.length,
    items: [...others, ...all.filter(mine)].map((a) => {
      const party = resolveAssignmentPartyDisplay(a);
      return {
        id: a.id,
        name: mine(a) ? 'You' : party.name,
        src: party.avatar,
        role: getActivityRoleLabel(a.role),
        note: a.note ?? undefined
      };
    })
  };
}

// Folded columns stay folded the next time the page opens
const FOLDED_KEY = 'board:action-plans:folded';
const folded = ref<ActivityState[]>(
  activityStateOptions
    .map((s) => s.value)
    .filter((s) => (globalThis.localStorage?.getItem(FOLDED_KEY) ?? '').split(',').includes(s))
);
// A folded column keeps the height its cards had while open, so the board does not jump.
// Kept as frame + height per card, so it still fits after cards are added, moved or filtered.
const FOLD_SIZE_KEY = 'board:action-plans:fold-sizes';
type FoldSize = { frame: number; card: number };
const readFoldSizes = (): Partial<Record<ActivityState, FoldSize>> => {
  try {
    return JSON.parse(globalThis.localStorage?.getItem(FOLD_SIZE_KEY) ?? '') ?? {};
  } catch {
    return {};
  }
};
const foldSizes = ref(readFoldSizes());
function rememberSize(state: ActivityState) {
  const column = board.value?.querySelector<HTMLElement>(`[data-state="${state}"]`);
  const list = column?.querySelector<HTMLElement>('.board-list');
  const cards = list?.querySelectorAll<HTMLElement>('.board-card');
  if (!column || !list || !cards?.length) return;
  const last = cards[cards.length - 1];
  const content = last.offsetTop + last.offsetHeight - cards[0].offsetTop;
  // The dashed card after the last one belongs to the open height too
  const plan = list.querySelector<HTMLElement>('.board-plan');
  const extra = plan ? plan.offsetTop + plan.offsetHeight - (last.offsetTop + last.offsetHeight) : 0;
  const { paddingTop, paddingBottom } = getComputedStyle(list);
  const padding = (parseFloat(paddingTop) || 0) + (parseFloat(paddingBottom) || 0);
  foldSizes.value[state] = { frame: column.offsetHeight - list.offsetHeight + padding + extra, card: content / cards.length };
  globalThis.localStorage?.setItem(FOLD_SIZE_KEY, JSON.stringify(foldSizes.value));
}
function foldedHeight(state: ActivityState, count: number) {
  // An empty one gets the smallest height, from the styles
  if (!isFolded(state) || !count) return {};
  const size = foldSizes.value[state] ?? { frame: 60, card: 150 };
  const open = `${Math.round(size.frame + size.card * count)}px`;
  // Never taller than the board, less its sideways scroll bar
  const bar = board.value ? board.value.offsetHeight - board.value.clientHeight : 0;
  return { minHeight: boardHeight.value ? `max(160px, min(${open}, ${boardHeight.value} - ${bar}px))` : `max(160px, ${open})` };
}
function toggleFold(state: ActivityState) {
  if (!folded.value.includes(state)) rememberSize(state);
  folded.value = folded.value.includes(state) ? folded.value.filter((s) => s !== state) : [...folded.value, state];
  globalThis.localStorage?.setItem(FOLDED_KEY, folded.value.join(','));
}

// Dragging a card to another status follows the same rules as the status popup
const dragged = ref<ScorecardActivityRecord | null>(null);
const dropTarget = ref<ActivityState | ''>('');
const board = ref<HTMLElement | null>(null);
const boardHeight = useAvailableHeight(board);
const { lift, pickUp, carryTo, release } = useDragCard();
/** The column a locked card is held over: it turns red and says why the card stays. */
const blockedOver = ref<ActivityState | ''>('');
const isBlockedOn = (state: ActivityState) =>
  dragged.value !== null && dragged.value.activity_state !== state && Boolean(lockedText(dragged.value));
const canLift = (activity: ScorecardActivityRecord) =>
  !asDays.value &&
  (possibleActivityStates(activity).length > 0 || (activity.state === 'active' && Boolean(lockedText(activity))));
const canDropOn = (state: ActivityState) => dragged.value !== null && possibleActivityStates(dragged.value).includes(state);

/** A card can also be put higher or lower in its own column. */
const canPlace = (state: ActivityState) =>
  canDropOn(state) || (dragged.value?.activity_state === state && !lockedText(dragged.value));

/** The place the held card would take in the column under it; -1 on a folded one, which has no places. */
const dropAt = ref(-1);
const CARD_GAP = 12;
function holdAt(column: HTMLElement | null, y: number) {
  const list = column?.querySelector<HTMLElement>('.board-list');
  if (!list) return (dropAt.value = -1);
  const heights = [...list.querySelectorAll<HTMLElement>('.board-card')].map((card) => card.offsetHeight);
  const start = parseFloat(getComputedStyle(list).paddingTop) || 0;
  return (dropAt.value = placeAt(heights, y - list.getBoundingClientRect().top + list.scrollTop - start, CARD_GAP));
}
/** Beside its own place nothing would change, so no space opens there. */
const roomStyle = (column: { value: ActivityState; rows: ActivityRow[] }, at: number) => {
  const own = column.rows.findIndex((r) => r.activity.id === dragged.value?.id);
  const opens = dropTarget.value === column.value && dropAt.value === at && (own < 0 || (at !== own && at !== own + 1));
  return opens ? { height: `${liftedHeight.value}px`, marginTop: '0', opacity: 1 } : undefined;
};
/** The other cards keep the order they are seen in; ones hidden by a filter follow. */
function putCard(id: number, state: ActivityState, at: number) {
  const seen = boardColumns.value.find((column) => column.value === state)?.rows.map((r) => r.activity.id) ?? [];
  if (at < 0) return;
  const placed = [...seen.slice(0, at).filter((x) => x !== id), id, ...seen.slice(at).filter((x) => x !== id)];
  const rest = (boardOrderStore.value[state] ?? []).filter((x) => !placed.includes(x));
  boardOrderStore.value = { ...boardOrderStore.value, [state]: [...placed, ...rest] };
}
// Choosing a sort puts every card back in that order
watch([sortKey, sortOrder], () => (boardOrderStore.value = {}));

// A finger holds a card to lift it, then the same columns take it
const columnAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('.board-column') ?? null;
const touch = useTouchDrag({
  board,
  lift: (card, x, y) =>
    board.value && pickUp(card, x, y, board.value, Boolean(dragged.value && lockedText(dragged.value))),
  move: (x, y) => {
    carryTo(x, y);
    const state = columnAt(x, y)?.dataset.state as ActivityState | undefined;
    dropTarget.value = state && canPlace(state) ? state : '';
    if (state) holdAt(columnAt(x, y), y);
    blockedOver.value = state && isBlockedOn(state) ? state : '';
  },
  drop: (card, dropped) => {
    const state = dropTarget.value;
    if (dropped && state) moveTo(state, board.value?.querySelector<HTMLElement>(`[data-state="${state}"]`));
    else endDrag(card);
  }
});

/** The space that opens in a column is as tall as the card held over it. */
const liftedHeight = ref(0);
const measureLifted = (event: Event) => (liftedHeight.value = (event.currentTarget as HTMLElement).offsetHeight);

function startTouch(event: TouchEvent, activity: ScorecardActivityRecord) {
  measureLifted(event);
  if (canLift(activity)) touch.start(event, () => (dragged.value = activity));
}

function startDrag(event: DragEvent, activity: ScorecardActivityRecord) {
  if (touch.isTouching()) return event.preventDefault();
  measureLifted(event);
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', activity.name);
  }
  if (board.value) lift(event, board.value, Boolean(lockedText(activity)));
  // Changing the columns while the drag is starting would cancel it
  setTimeout(() => (dragged.value = activity));
}

function dragOver(event: DragEvent, state: ActivityState) {
  blockedOver.value = isBlockedOn(state) ? state : '';
  if (!canPlace(state)) return;
  event.preventDefault();
  dropTarget.value = state;
  holdAt(event.currentTarget as HTMLElement, event.clientY);
}

function leaveColumn(event: DragEvent, state: ActivityState) {
  const inside = (event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null);
  if (inside) return;
  if (dropTarget.value === state) dropTarget.value = '';
  if (blockedOver.value === state) blockedOver.value = '';
}

function endDrag(card?: HTMLElement) {
  // Without a drop the card goes back to its place
  release(card);
  dragged.value = null;
  dropTarget.value = '';
  blockedOver.value = '';
}

function moveTo(state: ActivityState, column?: HTMLElement | null) {
  const activity = dragged.value;
  if (!activity || !canPlace(state)) return endDrag();
  putCard(activity.id, state, dropAt.value);
  if (activity.activity_state === state) return endDrag();
  const head = column?.querySelector<HTMLElement>('.board-head, .board-fold');
  endDrag();
  changeStatus(activity, state, head);
}

function dropOn(event: DragEvent, state: ActivityState) {
  if (!canPlace(state)) return;
  event.preventDefault();
  moveTo(state, event.currentTarget as HTMLElement);
}

/** Dropped and Carried Over show only when they hold something, or when the dragged card can go there. */
const rareStates: ActivityState[] = ['dropped', 'carried_over'];
const toCard = (r: ActivityRow) => ({ ...r, roles: rolesOn(r.activity), reportDue: Boolean(dueTarget(r.activity)) });

/** On a phone, a day, week or month is a plain list by day instead of columns to swipe through. */
const asDays = computed(() => isPhone.value && dueView.value !== 'all');
const dayLabel = (iso: string) => {
  if (iso < todayIso()) return 'Late';
  if (iso === todayIso()) return 'Today';
  if (iso === addDays(todayIso(), 1)) return 'Tomorrow';
  const weekday = new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  return `${weekday}, ${formatDisplayDate(iso)}`;
};
const dayGroups = computed(() => {
  // Closed work has nothing due, so it comes last
  const day = (r: ActivityRow) => nextDue(r.activity) || '9999';
  const labelOf = (r: ActivityRow) => (isOpenActivity(r.activity) ? dayLabel(day(r)) : 'Finished');
  const sorted = [...filteredRows.value].sort((a, b) => day(a).localeCompare(day(b)));
  return [...new Set(sorted.map(labelOf))].map((label) => {
    const cards = sorted.filter((r) => labelOf(r) === label).map(toCard);
    // A day is no status, so nothing can be dropped on it
    return { value: '' as ActivityState, label, rows: cards, due: 0 };
  });
});
/** The flag means the same on a card and on a folded column. */
const dueCountText = (count: number): string => (count === 1 ? '1 report due' : `${count} reports due`);
const dueTip = (row: { notMine: boolean; owner: string }): string =>
  row.notMine ? `Waiting for ${row.owner} to enter the result` : 'The result is due. Click to enter it.';

const boardGroups = computed(() => (asDays.value ? dayGroups.value : boardColumns.value));

const boardColumns = computed(() =>
  activityStateOptions
    .map((s) => {
      const placed = boardOrderStore.value[s.value] ?? [];
      const place = (r: ActivityRow) => (placed.includes(r.activity.id) ? placed.indexOf(r.activity.id) : placed.length);
      const inColumn = filteredRows.value
        .filter((r) => r.activity.activity_state === s.value)
        .map(toCard)
        // Cards put somewhere by hand stay there, then work waiting for a report, then the chosen order
        .sort((a, b) => place(a) - place(b) || Number(b.reportDue) - Number(a.reportDue));
      return { ...s, rows: inColumn, due: inColumn.filter((r) => r.reportDue).length };
    })
    .filter((column) => column.rows.length > 0 || !rareStates.includes(column.value) || canDropOn(column.value))
);

const isColVisible = (key: string) => columns.value.find((c) => c.key === key)?.visible !== false;
const visibleColCount = computed(() => columns.value.filter((c) => c.visible !== false).length);
const handleToggleColumn = (key: string) => {
  const column = columns.value.find((c) => c.key === key);
  if (column && column.hideable !== false) column.visible = column.visible === false;
};

</script>

<template>
  <div ref="page" class="list-page">
    <AppBreadcrumb :items="breadcrumbItems" :noMargin="true" />

    <!-- The same section tops both views; the board sits directly on the page below it -->
    <AppDataTable
      v-model:view="viewMode"
      :viewStorageKey="VIEW_KEY"
      subtitle="Your own activities, the ones you support, and the ones you are accountable for."
      :cardsOnPage="true"
      title="Action Plans"
      v-model:searchQuery="searchQuery"
      searchPlaceholder="Search activity..."
      :showFilter="true"
      :filterCount="activeFilterCount"
      :showSort="!showBoard"
      :sortOptions="sortOptions"
      v-model:currentSort="sortKey"
      v-model:sortOrder="sortOrder"
      :showColumns="true"
      :columns="columns"
      :showFullscreen="!showBoard"
      :showRefresh="false"
      cellDensity="compact"
      headerColor="gray"
      :totalEntries="filteredRows.length"
      v-model:currentPage="currentPage"
      v-model:perPage="perPage"
      :showPagination="!showBoard"
      @toggleColumn="handleToggleColumn"
      @resetFilter="resetFilters"
    >
      <template #toolbar-right>
        <!-- One click changes the mode; the icon shows the mode the cards are in -->
        <BaseTooltip v-if="showBoard" :text="isColorful ? 'Switch to Plain Cards' : 'Switch to Colorful Cards'">
          <AppButton
            variant="secondary-gray"
            size="sm"
            :iconOnly="true"
            class="board-color-btn"
            :aria-label="isColorful ? 'Switch to plain cards' : 'Switch to colorful cards'"
            @click="isColorful = !isColorful"
          >
            <Palette v-if="isColorful" :size="16" class="palette-dots" />
            <RectangleHorizontal v-else :size="16" />
          </AppButton>
        </BaseTooltip>
      </template>

      <!-- The dates shown; the arrows work like the ones on the calendar page -->
      <template #below-title>
        <div class="dates-row">
          <div class="due-stepper" role="group" aria-label="Dates shown">
            <BaseTooltip v-if="dueView !== 'all'" :text="`Previous ${dueUnit}`">
              <AppButton variant="secondary-gray-circle" size="sm" :iconOnly="true" :aria-label="`Previous ${dueUnit}`" @click="stepDue(-1)">
                <ChevronLeft :size="16" />
              </AppButton>
            </BaseTooltip>
            <span class="due-range tabular-nums" aria-live="polite">{{ rangeText }}</span>
            <BaseTooltip v-if="dueView !== 'all'" :text="`Next ${dueUnit}`">
              <AppButton variant="secondary-gray-circle" size="sm" :iconOnly="true" :aria-label="`Next ${dueUnit}`" @click="stepDue(1)">
                <ChevronRight :size="16" />
              </AppButton>
            </BaseTooltip>
            <AppButton v-if="dueView !== 'all' && !isNow" variant="secondary-gray" size="sm" @click="dueDate = todayIso()">Today</AppButton>
          </div>
          <BaseTabs v-model="dueView" :tabs="dueTabs" size="sm" :full-width="isPhone" aria-label="Due" />
        </div>
      </template>

      <template #actions>
        <AppButton
          v-if="isPhone && isTiny"
          variant="primary"
          size="md"
          :iconOnly="true"
          aria-label="Create Activity"
          title="Create Activity"
          @click="popups?.create()"
        >
          <Plus :size="16" />
        </AppButton>
        <AppButton v-else variant="primary" size="md" @click="popups?.create()">
          <template #icon-left><Plus :size="15" /></template>
          Create Activity
        </AppButton>
      </template>

      <template #filter-panel>
        <div class="filter-panel-grid">
          <FormSelect
            v-model="activityView"
            label="Show"
            placeholder="Select Activities"
            :options="attentionOptions"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterRole"
            label="My Role"
            placeholder="Select Role"
            :options="roleOptions"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterScorecard"
            label="Scorecard"
            placeholder="Select Scorecard"
            :options="[{ value: '', label: 'All Scorecards' }, ...scorecardOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterPeriod"
            label="Period"
            placeholder="Select Period"
            :options="[{ value: '', label: 'All Periods' }, ...periodOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterEntity"
            v-if="entityOptions.length > 1"
            label="Entity"
            placeholder="Select Entity"
            :options="[{ value: '', label: 'All Entities' }, ...entityOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterStatus"
            v-if="!showBoard"
            label="Status"
            placeholder="Select Status"
            :options="[{ value: '', label: 'All Statuses' }, ...activityStateOptions]"
            :teleport="true"
            clearable
          />
          <FormSelect
            v-model="filterState"
            v-if="!showBoard"
            label="State"
            placeholder="Select State"
            :options="[{ value: '', label: 'All States' }, ...stateOptions]"
            :teleport="true"
            clearable
          />
        </div>
        <div v-if="activeFilterCount > 0" class="filter-panel-footer">
          <AppButton variant="outline" size="md" @click="resetFilters">Reset Filters</AppButton>
        </div>
      </template>

      <template #cards>
        <div ref="board" class="board" :class="{ 'is-carrying': dragged, 'is-colorful': isColorful, 'is-days': asDays }" :style="asDays ? { maxHeight: boardHeight } : { height: boardHeight }">
          <p v-if="asDays && !boardGroups.length" class="board-empty">
            {{ emptyText }}
          </p>
          <section
            v-for="column in boardGroups"
            :key="column.value || column.label"
            class="board-column"
            :class="{
              'is-drop-target': dropTarget !== '' && dropTarget === column.value,
              'is-folded': isFolded(column.value),
              'is-blocked': blockedOver !== '' && blockedOver === column.value,
              'is-off': dragged && blockedOver !== column.value && dragged.activity_state !== column.value && !canDropOn(column.value)
            }"
            :aria-label="column.label"
            :data-state="column.value"
            :style="asDays ? undefined : { ...cardTint(column.value), ...foldedHeight(column.value, column.rows.length) }"
            @dragover="dragOver($event, column.value)"
            @dragleave="leaveColumn($event, column.value)"
            @drop="dropOn($event, column.value)"
          >
            <BaseTooltip v-if="!asDays" class="board-block-tip" block placement="bottom" :open="blockedOver === column.value" :text="LOCKED_MOVE" />
            <button
              v-if="isFolded(column.value)"
              type="button"
              class="board-fold"
              aria-expanded="false"
              :aria-label="`Expand ${column.label}`"
              @click="toggleFold(column.value)"
            >
              <BaseTooltip text="Expand"><ChevronsLeftRight :size="16" /></BaseTooltip>
              <span class="board-title board-fold-text">{{ column.label }}</span>
              <span class="cell-subtext board-fold-text tabular-nums">{{ column.rows.length }}</span>
              <BaseTooltip v-if="column.due" :text="dueCountText(column.due)">
                <Flag :size="14" class="board-flag-icon" role="img" :aria-label="dueCountText(column.due)" />
              </BaseTooltip>
            </button>
            <template v-else>
              <header class="board-head">
                <h3 class="board-title">{{ column.label }}</h3>
                <span class="board-head-end">
                  <span class="cell-subtext tabular-nums">{{ column.rows.length }}</span>
                  <BaseTooltip v-if="!isPhone" text="Collapse">
                    <button
                      type="button"
                      class="btn-action-dots"
                      aria-expanded="true"
                      :aria-label="`Collapse ${column.label}`"
                      @click="toggleFold(column.value)"
                    >
                      <ChevronsRightLeft :size="16" />
                    </button>
                  </BaseTooltip>
                </span>
              </header>
              <div class="board-list">
                <p v-if="column.rows.length === 0 && column.value !== 'planned' && dropTarget !== column.value" class="board-empty">Nothing here</p>
                <template v-for="(row, at) in column.rows" :key="row.activity.id">
                  <!-- Opens up where a card is held, to show the place it will take -->
                  <div v-if="!asDays" class="board-drop-room" :style="roomStyle(column, at)" aria-hidden="true" />
                  <article
                    class="board-card"
                    :style="asDays ? cardTint(row.activity.activity_state) : undefined"
                    :class="{ 'is-dragged': dragged?.id === row.activity.id }"
                    :draggable="canLift(row.activity)"
                    @dragstart="startDrag($event, row.activity)"
                    @dragend="endDrag($event.currentTarget as HTMLElement)"
                    @touchstart="startTouch($event, row.activity)"
                    @touchmove="touch.follow"
                    @touchend="touch.end"
                    @touchcancel="touch.end"
                    @contextmenu="touch.isTouching() && $event.preventDefault()"
                    tabindex="0"
                    @click="openActivity(row.activity)"
                    @keydown.enter.self="openActivity(row.activity)"
                  >
                    <!-- The user's own part, above the name so it never reads as the owner's -->
                    <BaseTooltip v-if="row.notMine" class="board-my-role" :text="roleTip(row)">
                      <BaseBadge :color="row.myRole === 'support' ? 'blue' : 'indigo'" size="sm">
                        {{ roleLabel(row.myRole) }}
                      </BaseBadge>
                    </BaseTooltip>

                    <div class="lead-text-stack">
                      <div class="board-card-top">
                        <span
                          class="cell-primary-title"
                          :class="{ 'is-cut': row.reportDue }"
                          :title="row.reportDue ? row.activity.name : undefined"
                        >{{ row.activity.name }}</span>
                        <BaseTooltip v-if="row.reportDue" class="board-due" :text="dueTip(row)">
                          <BaseBadge
                            color="warning"
                            size="sm"
                            :clickable="!row.notMine"
                            @click="(e: MouseEvent) => row.notMine || (e.stopPropagation(), report(row.activity))"
                          >
                            <template #icon-left><Flag :size="12" /></template>
                            Report Due
                          </BaseBadge>
                        </BaseTooltip>
                        <BaseTooltip v-if="row.locked" :text="row.locked" class="board-lock">
                          <Lock :size="14" role="img" :aria-label="row.locked" />
                        </BaseTooltip>
                      </div>
                      <span class="cell-subtext">{{ row.objective }}</span>
                    </div>

                    <span v-if="row.activity.target_value !== null" class="tertiary-plain-text tabular-nums">
                      Result: <span class="board-result">{{ resultText(row.activity) }}</span>
                      <!-- Only on finished work; a percentage on work still going reads as its status -->
                      <span v-if="row.activity.activity_state === 'done' && activityMetText(row.activity)" class="board-met">{{ activityMetText(row.activity) }}</span>
                    </span>

                    <div class="board-card-line">
                      <span class="tertiary-plain-text tabular-nums" :class="{ 'is-late': isLateActivity(row.activity) }">
                        {{ row.activity.is_continuous || !row.activity.due_date ? dueText(row.activity) : `Due ${dueText(row.activity)}` }}
                      </span>
                      <!-- A list by day has no status columns, so the card says its status -->
                      <BaseBadge
                        v-if="asDays"
                        :color="getActivityStateColor(row.activity.activity_state)"
                        size="sm"
                        :clickable="possibleActivityStates(row.activity).length > 0"
                        title="Click to change status"
                        @click.stop="changeStatus(row.activity)"
                      >
                        {{ getActivityStateLabel(row.activity.activity_state) }}
                      </BaseBadge>
                    </div>

                    <!-- Whose work it is, when it is not the user's -->
                    <div v-if="row.owner !== me" class="board-owner">
                      <BaseAvatar :src="row.ownerPhoto" :name="row.owner" size="xs" shape="circle" />
                      <span class="board-result is-cut" :title="row.owner">{{ row.owner }}</span>
                      <span class="tertiary-plain-text board-owner-label">Owner</span>
                    </div>

                    <!-- Only on cards that other people, units or committees have a role on -->
                    <AvatarGroup
                      v-if="row.roles.others"
                      class="board-roles"
                      :items="row.roles.items"
                      :max="3"
                      size="xs"
                      :showRosterMenu="true"
                      rosterTitle="Linked Roles"
                      :aria-label="`Linked roles on ${row.activity.name}`"
                    >
                      <template #label>
                        <span class="board-roles-label">Linked Roles</span>
                        <ChevronDown :size="16" class="board-roles-chevron" />
                      </template>
                    </AvatarGroup>
                  </article>
                </template>
                <div v-if="!asDays" class="board-drop-room" :style="roomStyle(column, column.rows.length)" aria-hidden="true" />
                <!-- New work always starts as Planned, so only this column has it; it is also its empty state -->
                <button v-if="column.value === 'planned'" type="button" class="board-plan" @click="popups?.create()">
                  <Plus :size="18" />
                  Plan a New Activity
                </button>
              </div>
            </template>
          </section>
        </div>
      </template>

      <table class="erp-table">
        <thead>
          <tr>
            <th class="th-lead">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('name')">
                <span>Activity</span>
                <ArrowUp v-if="sortKey === 'name' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'name'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('scorecard')">Scorecard</th>
            <th v-if="isColVisible('owner')">Owner</th>
            <th v-if="isColVisible('role')">My Role</th>
            <th v-if="isColVisible('due_date')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('due_date')">
                <span>Due Date</span>
                <ArrowUp v-if="sortKey === 'due_date' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'due_date'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('status')">Status</th>
            <th v-if="isColVisible('progress')">
              <button type="button" class="th-sort-btn" @click="toggleColumnSort('progress')">
                <span>Result</span>
                <ArrowUp v-if="sortKey === 'progress' && sortOrder === 'asc'" :size="16" class="th-sort-icon" />
                <ArrowDown v-else-if="sortKey === 'progress'" :size="16" class="th-sort-icon" />
              </button>
            </th>
            <th v-if="isColVisible('objective')">Objective</th>
            <th v-if="isColVisible('start_date')">Start Date</th>
            <th v-if="isColVisible('period')">Period</th>
            <th v-if="isColVisible('entity')">Entity</th>
            <th v-if="isColVisible('state')">State</th>
            <th class="th-actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="pagedRows.length === 0">
            <td :colspan="visibleColCount" class="empty-row-cell">
              <div class="empty-state-box">
                <ClipboardList :size="30" class="empty-state-icon" />
                <p class="empty-state-title">No activities found</p>
                <p class="empty-state-sub">Adjust your search or filters, or create an activity.</p>
              </div>
            </td>
          </tr>
          <tr v-for="row in pagedRows" :key="row.activity.id" class="erp-row" @click="openActivity(row.activity)">
            <td class="td-lead">
              <div class="lead-text-stack">
                <span class="cell-primary-title">{{ row.activity.name }}</span>
                <span v-if="row.stepOf" class="cell-subtext">Step of {{ row.stepOf }}</span>
              </div>
            </td>
            <td v-if="isColVisible('scorecard')">
              <router-link v-if="row.card" :to="scorecardPlanPath(row.card.id)" class="inline-entity-link" @click.stop>
                {{ row.card.name }}
              </router-link>
              <span v-else class="tertiary-plain-text">—</span>
            </td>
            <td v-if="isColVisible('owner')"><span class="tertiary-plain-text">{{ row.owner }}</span></td>
            <td v-if="isColVisible('role')"><span class="tertiary-plain-text">{{ roleLabel(row.myRole) }}</span></td>
            <td v-if="isColVisible('due_date')">
              <span class="tertiary-plain-text tabular-nums" :class="{ 'is-late': isLateActivity(row.activity) }">
                {{ dueText(row.activity) }}
              </span>
            </td>
            <td v-if="isColVisible('status')">
              <BaseBadge
                :clickable="possibleActivityStates(row.activity).length > 0"
                :color="getActivityStateColor(row.activity.activity_state)"
                size="sm"
                :title="possibleActivityStates(row.activity).length ? 'Click to change status' : undefined"
                @click.stop="changeStatus(row.activity)"
              >
                {{ getActivityStateLabel(row.activity.activity_state) }}
              </BaseBadge>
            </td>
            <td v-if="isColVisible('progress')">
              <span class="tertiary-plain-text tabular-nums">{{ resultText(row.activity) }}</span>
            </td>
            <td v-if="isColVisible('objective')"><span class="tertiary-plain-text">{{ row.objective }}</span></td>
            <td v-if="isColVisible('start_date')"><span class="tertiary-plain-text tabular-nums">{{ row.activity.start_date ? formatDisplayDate(row.activity.start_date) : '—' }}</span></td>
            <td v-if="isColVisible('period')"><span class="tertiary-plain-text">{{ row.period }}</span></td>
            <td v-if="isColVisible('entity')"><span class="tertiary-plain-text">{{ row.entity }}</span></td>
            <td v-if="isColVisible('state')">
              <BaseBadge :color="row.activity.state === 'active' ? 'success' : 'gray'" size="sm">
                {{ row.activity.state === 'active' ? 'Active' : 'Inactive' }}
              </BaseBadge>
            </td>
            <td class="td-actions" @click.stop>
              <div class="row-actions">
                <AppButton v-if="dueTarget(row.activity) && !row.notMine" variant="secondary-gray" size="sm" @click="report(row.activity)">
                  Report
                </AppButton>
                <BaseDropdownMenu :items="popups?.rowMenu(row.activity, { scorecardLink: true }) ?? []" align="right" minWidth="184px">
                  <template #trigger="{ toggle }">
                    <button
                      type="button"
                      class="btn-action-dots"
                      :aria-label="`Actions for ${row.activity.name}`"
                      @click.stop="toggle"
                    >
                      <MoreVertical :size="18" />
                    </button>
                  </template>
                </BaseDropdownMenu>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </AppDataTable>

    <ActivityPopups ref="popups" />
  </div>
</template>

<style scoped>
.list-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  font-family: var(--qmt-font-family-sans);
}

/* Only this part changes with the view, so it fades in while the top row stays */
.board,
.erp-table {
  animation: view-in 0.18s ease-out;
}

@keyframes view-in {
  from {
    opacity: 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .board,
  .erp-table {
    animation: none;
  }
}

.erp-table {
  width: 100%;
  border-collapse: collapse;
}

.erp-table thead th {
  height: 36px;
  padding: 8px 12px;
  background-color: var(--alias-color-background-primary, #fafafa);
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-xs, 11px);
  font-weight: 600;
  line-height: 18px;
  color: var(--alias-color-text-secondary, #404040);
  text-align: left;
  white-space: nowrap;
}

.erp-table thead th.th-lead {
  padding-left: 24px;
  min-width: 260px;
}

.erp-table thead th.th-actions {
  text-align: center;
  padding-right: 24px;
  width: 150px;
}

.th-sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 0;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
}

.th-sort-icon {
  color: var(--alias-color-icon-secondary, #404040);
  flex-shrink: 0;
}

.erp-row {
  border-bottom: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.erp-row:hover {
  background-color: var(--alias-color-background-primary, #fafafa);
}

.erp-table tbody td {
  padding: 12px;
  vertical-align: middle;
  text-align: left;
}

.erp-table tbody td.td-lead {
  padding-left: 24px;
}

.erp-table tbody td.td-actions {
  text-align: center;
  padding-right: 24px;
}

.lead-text-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  cursor: pointer;
}

.cell-primary-title {
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
}

.cell-subtext {
  font-size: var(--qmt-font-size-xs, 11px);
  line-height: 18px;
  color: var(--alias-color-text-tertiary, #737373);
}

.tertiary-plain-text {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-secondary, #404040);
  white-space: nowrap;
}

.tabular-nums {
  font-variant-numeric: tabular-nums;
}

.tertiary-plain-text.is-late {
  color: var(--alias-color-text-error, #c10007);
}

.btn-action-dots {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: var(--alias-color-icon-tertiary, #737373);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none !important;
  box-shadow: none !important;
  -webkit-tap-highlight-color: transparent !important;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.btn-action-dots:hover {
  background-color: var(--alias-color-background-hover, #f5f5f5);
  color: var(--alias-color-icon-secondary, #404040);
}

.row-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.inline-entity-link {
  font-size: var(--qmt-font-size-sm, 13px);
  line-height: 20px;
  color: var(--alias-color-text-brand, #0b529c);
  text-decoration: none;
  white-space: nowrap;
}

.inline-entity-link:hover {
  text-decoration: underline;
}

.board-card:focus-visible {
  outline: 2px solid var(--alias-color-background-brand-blue, #0b529c);
  outline-offset: 2px;
}

/* Columns share the width and scroll sideways once they get too narrow. Each is as tall as its own cards. */
.board {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  overflow: auto hidden;
}

.board-column {
  position: relative;
  display: flex;
  flex: 1 0 272px;
  flex-direction: column;
  gap: 12px;
  box-sizing: border-box;
  min-width: 0;
  min-height: 160px;
  max-height: 100%;
  padding: 8px;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 12px;
  background: var(--alias-color-background-primary, #fafafa);
}

/* A short column still takes a card dropped in the empty space below it */
.board.is-carrying:not(.is-days) .board-column::after {
  content: '';
  position: absolute;
  top: 100%;
  right: 0;
  left: 0;
  height: 100vh;
}

/* The place the card will take: as tall as the card, and dashed like the place it came from */
.board-drop-room {
  box-sizing: border-box;
  flex-shrink: 0;
  height: 0;
  margin-top: -12px;
  outline: 1px dashed var(--alias-color-border-primary, #d4d4d4);
  outline-offset: -1px;
  border-radius: 14px;
  opacity: 0;
}

/* Only while carrying: after the drop the card stands there at once */
.is-carrying .board-drop-room {
  transition: height 0.2s ease-out, margin-top 0.2s ease-out, opacity 0.2s ease-out;
}

@media (prefers-reduced-motion: reduce) {
  .is-carrying .board-drop-room {
    transition: none;
  }
}

/* Cards scroll inside their column; the title stays */
.board-list {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  margin: 0 -8px -8px;
  padding: 2px 8px 8px;
  overflow-y: auto;
  scrollbar-width: thin;
}

.board-card {
  flex-shrink: 0;
  border: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 14px;
  background: var(--alias-color-background-surface-elevated, #ffffff);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.board-card:hover {
  border-color: var(--alias-color-border-brand-subtle, #bddbfa);
  box-shadow: 0 4px 14px rgba(10, 13, 18, 0.06);
}

.board-column.is-folded {
  box-sizing: border-box;
  flex: 0 0 44px;
  padding: 0;
}

/* The whole strip opens the column again, and still takes a dropped card */
.board-fold {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px 0;
  border: none;
  border-radius: 11px;
  background: transparent;
  font: inherit;
  color: var(--alias-color-text-secondary, #404040);
  cursor: pointer;
}

.board-fold:hover {
  background: var(--alias-color-background-surface-elevated, #ffffff);
}

.board-fold:focus-visible {
  outline: 2px solid var(--alias-color-background-brand-blue, #0b529c);
  outline-offset: -2px;
}

.board-fold-text {
  writing-mode: vertical-rl;
  white-space: nowrap;
}

.board-head {
  padding-left: 8px;
}

.board-head-end {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.board-column.is-drop-target {
  outline: 2px dashed var(--alias-color-background-brand-blue, #0b529c);
  outline-offset: -2px;
}

.board-column.is-blocked {
  outline: 2px solid var(--alias-color-border-error-strong, #fb2c36);
  outline-offset: -2px;
}

/* Marks where the reason appears: the top of the column */
.board-block-tip {
  position: absolute;
  inset: 0 0 auto;
  height: 1px;
  pointer-events: none;
}

.board-column.is-off {
  opacity: 0.5;
}

/* The place the lifted card came from */
.board .board-column .board-card.is-dragged {
  border-style: dashed;
  background: transparent;
  box-shadow: none;
}

.board-card.is-dragged > * {
  visibility: hidden;
}

.board-card[draggable='true'] {
  cursor: grab;
}

.board-head,
.board-card-top,
.board-card-line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.board-card-line {
  justify-content: space-between;
}

.board-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

/* The name gives way, so the badge always shows whole */
.board-my-role {
  align-self: flex-start;
}

/* Its own section, ruled off from the activity like the roles strip */
.board-owner {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  margin: 0 -16px;
  padding: 12px 16px 0;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  font-size: var(--qmt-font-size-sm, 13px);
}

.board-owner-label {
  margin-left: auto;
}

.board-owner .is-cut,
.board-card-top .is-cut {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Top right corner of the card */
.board-lock {
  flex-shrink: 0;
  margin-left: auto;
  color: var(--alias-color-text-tertiary, #737373);
}

.board-due {
  flex-shrink: 0;
}

.board-flag-icon {
  color: var(--qmt-badge-warning-icon, #e17100);
}

/* The palette's dots carry the card colours */
.palette-dots :deep(circle) {
  fill: currentColor;
  stroke: currentColor;
  stroke-width: 2.5;
}

.palette-dots :deep(circle:nth-of-type(1)) {
  color: var(--qmt-badge-purple-icon, #ad46ff);
}

.palette-dots :deep(circle:nth-of-type(2)) {
  color: var(--qmt-badge-success-icon, #009966);
}

.palette-dots :deep(circle:nth-of-type(3)) {
  color: var(--qmt-badge-blue-icon, #0084d1);
}

.palette-dots :deep(circle:nth-of-type(4)) {
  color: var(--qmt-badge-error-icon, #e7000b);
}

/* The dates shown, with an arrow on each side */
.due-stepper {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Outlined circles, like the arrows on the calendar page */
.due-stepper :deep(.qmt-btn--secondary-gray-circle) {
  border: 1px solid var(--alias-color-border-primary, #d4d4d4);
  color: var(--alias-color-text-secondary, #404040);
}

.due-range {
  color: var(--alias-color-text-secondary, #404040);
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  text-align: center;
  white-space: nowrap;
}

/* The empty third part keeps the tabs in the centre */
.dates-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 10px 24px;
}

/* On phones Filter shrinks to 34px, and so do these */
@media (max-width: 768px) {
  .board-color-btn.board-color-btn {
    width: 34px;
    height: 34px;
  }

  /* The tabs come first, with the dates below them */
  .dates-row {
    display: flex;
    flex-direction: column-reverse;
    align-items: stretch;
  }
}

/* Colorful: a soft fill with darker text so it stays readable */
/* Plain white cards need the grey column behind them; tinted cards look best on white */
.is-colorful .board-column {
  background: var(--alias-color-background-surface-elevated, #ffffff);
}

.is-colorful .board-fold:hover,
.is-colorful .board-plan:hover {
  background: var(--alias-color-background-hover, #f5f5f5);
}

.is-colorful .board-card {
  border-color: color-mix(in srgb, var(--card-edge) 30%, transparent);
  background: var(--card-tint);
}

/* A see-through layer of the badge's own colour, so it keeps its colour and still shows on a card of the same one */
.is-colorful .board-card .qmt-badge {
  background: color-mix(in srgb, currentColor 16%, transparent);
}

.is-colorful .board-card .cell-subtext,
.is-colorful .board-card .tertiary-plain-text:not(.is-late) {
  color: var(--alias-color-text-secondary, #404040);
}

.board-result {
  color: var(--alias-color-text-secondary, #404040);
}

/* Its own line, so it never wraps halfway */
.board-met {
  display: block;
}

/* Shorter than a real card and dashed, so it never reads as an activity */
.board-plan {
  display: flex;
  flex-shrink: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 72px;
  padding: 12px;
  border: 1.5px dashed var(--alias-color-border-primary, #d4d4d4);
  border-radius: 14px;
  background: transparent;
  color: var(--alias-color-text-tertiary, #737373);
  font-family: var(--qmt-font-family-sans);
  font-size: var(--qmt-font-size-sm, 13px);
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
}

.board-plan:hover {
  border-color: var(--alias-color-background-brand-blue, #0b529c);
  background: var(--alias-color-background-surface-elevated, #ffffff);
  color: var(--alias-color-text-secondary, #404040);
}

.board-plan:focus-visible {
  outline: 2px solid var(--alias-color-background-brand-blue, #0b529c);
  outline-offset: 2px;
}

.board-empty {
  margin: 0;
  padding: 12px 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
  text-align: center;
}

.board-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  cursor: pointer;
}

/* The whole strip at the bottom of the card opens the roles menu */
.board .board-roles {
  display: flex;
  align-items: center;
  line-height: 20px;
  margin: 0 -16px -16px;
  padding: 10px 16px;
  border-top: 1px solid var(--alias-color-border-subtle, #e5e5e5);
  border-radius: 0 0 13px 13px;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

.board-roles:focus-visible {
  outline: 2px solid var(--alias-color-background-brand-blue, #0b529c);
  outline-offset: -2px;
}

.board-roles-label {
  margin-left: 8px;
  white-space: nowrap;
}

.board-roles-chevron {
  flex-shrink: 0;
  margin-left: auto;
}

.empty-row-cell {
  padding: 48px 24px !important;
  text-align: center !important;
}

.empty-state-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.empty-state-icon {
  color: var(--alias-color-icon-tertiary, #737373);
  margin-bottom: 4px;
}

.empty-state-title {
  margin: 0;
  font-size: var(--qmt-font-size-md, 14px);
  font-weight: 600;
  color: var(--alias-color-text-secondary, #404040);
}

.empty-state-sub {
  margin: 0;
  font-size: var(--qmt-font-size-sm, 13px);
  color: var(--alias-color-text-tertiary, #737373);
}

/* Phones: one column at a time with the next one showing at the edge; a swipe stops at each column */
@media (max-width: 768px) {
  .list-page {
    gap: 12px;
  }

  .board {
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    overscroll-behavior-x: contain;
  }

  .board.is-carrying {
    scroll-snap-type: none;
  }

  .board-column {
    flex: 0 0 86%;
    scroll-snap-align: center;
  }

  .board-column:only-child {
    flex-basis: 100%;
  }

  /* Today and This Week: one list down the page, a heading for each day */
  .board.is-days {
    flex-direction: column;
    align-items: stretch;
    overflow: hidden auto;
    scroll-snap-type: none;
  }

  .is-days .board-column {
    flex: 0 0 auto;
    min-height: 0;
    max-height: none;
  }

  .is-days .board-list {
    overflow: visible;
  }
}

/* Fingers: holding a card lifts it instead of selecting its text, and small buttons are easier to hit */
@media (pointer: coarse) {
  .board-card {
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
  }

}
</style>
