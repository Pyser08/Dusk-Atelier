/** @jsxRuntime automatic */
import { Toaster as T, toast } from "sonner";
// 알림. Shadow DOM 안에 직접 그리므로 따로 붙일 곳이 필요 없다.
export const Toaster = ({ theme }) => (
  <T theme={theme} position="bottom-center" offset={16} mobileOffset={12} gap={8}
    toastOptions={{ classNames: { toast: "!bg-[var(--d-solid)] !text-text !border-line !shadow-pop !rounded-lg !font-sans", description: "!text-sub" } }} />
);
export { toast };
