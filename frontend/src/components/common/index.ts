/**
 * Canonical barrel export for Haleta ERP shared components.
 * See COMPONENT_CATALOG.md for selection rules, aliases, and Figma <-> Web scale mapping.
 *
 * Note: `AppButton` is preserved as an alias wrapper around `BaseButton`. Prefer `BaseButton` in new code.
 */

// Charts
export { default as BarChart } from './charts/BarChart.vue';
export { default as ChartLegend } from './charts/ChartLegend.vue';
export { default as ChartTooltip } from './charts/ChartTooltip.vue';
export { default as LineChart } from './charts/LineChart.vue';
export { default as PieChart } from './charts/PieChart.vue';

// Feedback
export { default as AppLoadingOverlay } from './feedback/AppLoadingOverlay.vue';
export { default as BaseToast } from './feedback/BaseToast.vue';
export { default as BaseToaster } from './feedback/BaseToaster.vue';
export { default as FloatingHelpButton } from './feedback/FloatingHelpButton.vue';
export { default as HaletaLoader } from './feedback/HaletaLoader.vue';
export { default as NewFeatureHint } from './feedback/NewFeatureHint.vue';
export { default as ProblemChecklist } from './feedback/ProblemChecklist.vue';
export { default as RouteErrorBoundary } from './feedback/RouteErrorBoundary.vue';

// Help
export { default as HelpBottomDrawer } from './help/HelpBottomDrawer.vue';
export { default as HelpCenterContent } from './help/HelpCenterContent.vue';

// Forms
export { default as CalendarPopover } from './forms/CalendarPopover.vue';
export { default as FormCheckbox } from './forms/FormCheckbox.vue';
export { default as FormCheckboxCard } from './forms/FormCheckboxCard.vue';
export { default as FormClearUndoButton } from './forms/FormClearUndoButton.vue';
export { default as FormColorPicker } from './forms/FormColorPicker.vue';
export { default as FormCombobox } from './forms/FormCombobox.vue';
export { default as FormEntitySelect } from './forms/FormEntitySelect.vue';
export { default as FormFileUpload } from './forms/FormFileUpload.vue';
export { default as PhotoUpload } from './forms/PhotoUpload.vue';
export { default as FormInput } from './forms/FormInput.vue';
export { default as FormRadio } from './forms/FormRadio.vue';
export { default as FormRichText } from './forms/FormRichText.vue';
export { default as FormSelect } from './forms/FormSelect.vue';
export { default as FormSlider } from './forms/FormSlider.vue';
export { default as FormTextarea } from './forms/FormTextarea.vue';
export { default as FormToggle } from './forms/FormToggle.vue';
export { default as FormTreeSelect } from './forms/FormTreeSelect.vue';
export { default as SliderBar } from './forms/SliderBar.vue';
export { default as UserEmailLookup } from './forms/UserEmailLookup.vue';

// Navigation
export { default as AppBreadcrumb } from './navigation/AppBreadcrumb.vue';
export { default as AppSidebar } from './navigation/AppSidebar.vue';
export { default as BaseNavItem } from './navigation/BaseNavItem.vue';
export { default as BaseTabs } from './navigation/BaseTabs.vue';
export { default as GlobalSearchPopover } from './navigation/GlobalSearchPopover.vue';
export { default as TopbarNotificationMenu } from './navigation/TopbarNotificationMenu.vue';
export { default as TopbarProfileMenu } from './navigation/TopbarProfileMenu.vue';
export { default as UnderlineTabs } from './navigation/UnderlineTabs.vue';

// Overlays
export { default as BaseDrawer } from './overlays/BaseDrawer.vue';
export { default as BaseDropdownMenu } from './overlays/BaseDropdownMenu.vue';
export { default as BaseModal } from './overlays/BaseModal.vue';
export { default as DeleteConfirmModal } from './overlays/DeleteConfirmModal.vue';
export { default as PrintPreviewDrawer } from './overlays/PrintPreviewDrawer.vue';
export { default as QuickCreateModal } from './overlays/QuickCreateModal.vue';
export { default as StatusTransitionModal } from './overlays/StatusTransitionModal.vue';
export { default as UnsavedChangesModal } from './overlays/UnsavedChangesModal.vue';

// Tables
export { default as AppDataTable } from './tables/AppDataTable.vue';
export { default as BasePagination } from './tables/BasePagination.vue';
export { default as BaseTable } from './tables/BaseTable.vue';
export { default as DynamicSubTable } from './tables/DynamicSubTable.vue';
export { default as DynamicTableModal } from './tables/DynamicTableModal.vue';
export { default as HierarchyLeadCell } from './tables/HierarchyLeadCell.vue';
export { default as TableFloatingBar } from './tables/TableFloatingBar.vue';

// UI
export { default as ActivityLogSection } from './ui/ActivityLogSection.vue';
export { default as AppButton } from './ui/AppButton.vue';
export { default as AvatarGroup } from './ui/AvatarGroup.vue';
export { default as BadgeGroup } from './ui/BadgeGroup.vue';
export { default as BaseAlert } from './ui/BaseAlert.vue';
export { default as BaseAvatar } from './ui/BaseAvatar.vue';
export { default as BaseBadge } from './ui/BaseBadge.vue';
export { default as BaseButton } from './ui/BaseButton.vue';
export { default as BaseCollapsible } from './ui/BaseCollapsible.vue';
export { default as BaseTooltip } from './ui/BaseTooltip.vue';
export { default as IconColumnSolid } from './ui/IconColumnSolid.vue';
export { default as InsightsCarouselCard } from './ui/InsightsCarouselCard.vue';
export { default as ProgressBar } from './ui/ProgressBar.vue';
export { default as MetricCard } from './ui/MetricCard.vue';
export { default as MoneyValue } from './ui/MoneyValue.vue';
export { default as ParkedDraftBanner } from './ui/ParkedDraftBanner.vue';
export { default as SaveStateBadge } from './ui/SaveStateBadge.vue';
export { default as StarRating } from './ui/StarRating.vue';
export { default as WeightAllocationBar } from './ui/WeightAllocationBar.vue';

// Workflow
export { default as ApprovalWorkflowRail } from './workflow/ApprovalWorkflowRail.vue';
export { default as BaseStepper } from './workflow/BaseStepper.vue';
