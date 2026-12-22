/**
 * Shared cross-tool persistence keys stored via GDPR-aware `storage` / `useLocalStorage`.
 * Tool-private state keys follow the `<tool_id>_<setting>` convention.
 */
export const STORAGE_KEYS = {
  GDPR_CONSENT: 'gdprConsent',
  SETTINGS: 'teacherToolsSettings',
  CURRENT_TOOL: 'app_current_tool',
  ACTIVE_TAB: 'app_active_tab',
  SIDEBAR_MODE: 'layout_sidebar_mode',
  WORD_LISTS: 'word_manager_lists',
  USAGE_STATS: 'app_usage_stats',
} as const;
