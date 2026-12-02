// IndexedDB commits can be interrupted when a tab closes. Only the demo keeps these small
// reader edits until its next transaction commits. Each account and endpoint has its own slot.
const prefix = "mb_demo_reader_pending:";
const readerPath = /^\/reader\/(?:settings|[1-9]\d*\/progress)\/$/;

export function rememberReaderEdit(owner, path, body) {
  if (!owner || !readerPath.test(path)) return false;
  try {
    localStorage.setItem(prefix + owner + ":" + path, JSON.stringify({ revision: crypto.randomUUID(), body }));
    return true;
  } catch {
    return false;
  }
}

export function hasReaderEdits() {
  return Object.keys(localStorage).some((key) => key.startsWith(prefix));
}

export function readerEdits(owner) {
  const ownerPrefix = prefix + owner + ":";
  const entries = [];
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(ownerPrefix)) continue;
    const path = key.slice(ownerPrefix.length);
    if (!readerPath.test(path)) continue;
    const raw = localStorage.getItem(key);
    try {
      const value = JSON.parse(raw);
      if (value?.body && value.revision) entries.push({ key, raw, path, body: value.body });
    } catch { /* A damaged marker cannot describe a valid reader edit. */ }
  }
  return entries;
}

export function acknowledgeReaderEdits(entries) {
  for (const { key, raw } of entries) {
    if (localStorage.getItem(key) === raw) localStorage.removeItem(key);
  }
}
