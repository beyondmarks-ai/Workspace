export function needsPhoneName(account) {
  return Boolean(account?.verifiedPhone && (!account.name?.trim() || account.name.trim() === 'Student'));
}
