import { onMounted, onUnmounted } from 'vue'

/** Calls `close` when Escape is pressed while `isOpen()` is true (for modals and overlays). */
export function useEscapeKey(isOpen: () => boolean, close: () => void): void {
  const onKeydown = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && isOpen()) close()
  }
  onMounted(() => window.addEventListener('keydown', onKeydown))
  onUnmounted(() => window.removeEventListener('keydown', onKeydown))
}
