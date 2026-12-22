import { createContext, useContext } from "react";
// Radix 팝업을 body가 아니라 Dusk Shadow DOM 안 자리에 붙인다.
export const PortalCtx = createContext(null);
export const usePortal = () => useContext(PortalCtx);
