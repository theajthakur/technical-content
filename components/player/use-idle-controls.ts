"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const HIDE_AFTER_MS = 2800;

/** Shows the controls on activity and hides them again after a pause. */
export function useIdleControls() {
  const [active, setActive] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setActive(false);
  }, []);
  const wake = useCallback(() => {
    clearTimeout(timer.current);
    setActive(true);
    timer.current = setTimeout(() => setActive(false), HIDE_AFTER_MS);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  return { active, wake, hide };
}
