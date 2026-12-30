const CATEGORY_CHANGED = 'hisgo:categories-changed';
const listeners = new Set<() => void>();
let channel: BroadcastChannel | undefined;

function refreshSubscribers(): void {
  listeners.forEach((refresh) => refresh());
}

export function notifyCategoryChange(): void {
  refreshSubscribers();
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  const sender = channel ?? new BroadcastChannel(CATEGORY_CHANGED);
  sender.postMessage(CATEGORY_CHANGED);
  if (!channel) sender.close();
}

export function subscribeCategoryChanges(refresh: () => void): () => void {
  listeners.add(refresh);
  if (!channel && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(CATEGORY_CHANGED);
    channel.onmessage = refreshSubscribers;
  }
  return () => {
    listeners.delete(refresh);
    if (listeners.size === 0) {
      channel?.close();
      channel = undefined;
    }
  };
}
