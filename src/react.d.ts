import type { ReactElement, ReactNode } from "react";
import type { Toast, ToastQueue, ToastState } from "./index.js";
export declare function useToasts(queue: ToastQueue): ToastState;
export declare function useToastTicker(queue: ToastQueue, intervalMs?: number): void;
export interface ToastViewportProps { queue: ToastQueue; intervalMs?: number; pauseOnHover?: boolean; children?: ((visible: readonly Toast[], queue: ToastQueue) => ReactNode) | ReactNode; [key: string]: unknown; }
export declare function ToastViewport(props: ToastViewportProps): ReactElement | ReactNode;
export default ToastViewport;
