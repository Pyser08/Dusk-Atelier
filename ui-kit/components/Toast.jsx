/** @jsxRuntime automatic */
import { Toaster as T, toast } from "sonner";
// 알림. Shadow DOM 안에 직접 그리므로 따로 붙일 곳이 필요 없다. 모양(CSS)은 build-css.mjs가 그림자 안 CSS에 함께 싣는다(12-20).
export const Toaster = ({ theme }) => (
  <T theme={theme} position="bottom-center" offset={16} mobileOffset={12} gap={8}
    toastOptions={{ classNames: { toast: "!bg-[var(--d-solid)] !text-text !border-line !shadow-pop !rounded-lg !font-sans", description: "!text-sub",
      actionButton: "!h-7 !rounded-full !bg-accent !px-3 !font-semibold !text-accent-ink", cancelButton: "!h-7 !rounded-full !bg-raised !px-3 !text-sub" } }} />
);
export { toast };
