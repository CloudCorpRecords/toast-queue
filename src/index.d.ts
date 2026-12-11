export interface ToastInput { id?: string | number; key?: string; title: string; description?: string; variant?: string; priority?: number; duration?: number | null; data?: unknown; }
export interface Toast { id: string; key?: string; title: string; description?: string; variant: string; priority: number; duration: number | null; occurrences: number; createdAt: number; shownAt: number | null; expiresAt: number | null; paused: boolean; data?: unknown; }
export interface ToastState { visible: readonly Toast[]; waiting: readonly Toast[]; maxVisible: number; }
export interface ToastQueueOptions { maxVisible?: number; defaultDuration?: number | null; now?: () => number; }
export interface ToastQueue {
  push(input: ToastInput | string): string; toast(input: ToastInput | string): string;
  dismiss(id: string): boolean; tick(): string[]; pause(id: string): boolean; resume(id: string): boolean;
  pauseAll(): number; resumeAll(): number; clear(): void; remainingMs(id: string): number | null;
  getState(): ToastState; getSnapshot(): ToastState; subscribe(fn: () => void): () => void;
}
export declare function createToastQueue(options?: ToastQueueOptions): ToastQueue;
export default createToastQueue;
