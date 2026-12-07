import { useReducedMotion as useOsReducedMotion } from 'motion/react';
import { createContext, useContext } from 'react';

/**
 * True while a screen is rendered off-screen for an export: everything is drawn
 * at its final state at once, with no entrance animation and no ambient motion.
 */
export const StillContext = createContext(false);

export const useStill = () => useContext(StillContext);

/** Reduced motion from the system setting, or always while exporting. */
export function useReducedMotion() {
  const os = useOsReducedMotion();
  const still = useContext(StillContext);
  return still || !!os;
}
