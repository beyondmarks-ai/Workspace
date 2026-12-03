export function needsSharedSidebar(pathname) {
  return /^\/dashboard(?:\/|$)/.test(pathname || '');
}
