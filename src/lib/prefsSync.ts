// Shared state for layout-pref saves (profiles.ui_prefs): how many saves are in flight and a version that bumps on each local write.
// A profile fetch that started before (or overlaps) a local write keeps the local ui_prefs, so the layout never snaps back.
export const prefsSync = { pending: 0, version: 0 };
