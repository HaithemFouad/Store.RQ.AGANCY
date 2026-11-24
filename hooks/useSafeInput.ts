"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  filterSafeTextInput,
  SAFE_TEXT_HINT_MSG,
} from "@/lib/validation/safe-input.constants";

interface UseSafeInputOptions {
  value: string;
  onChange: (nextValue: string) => void;
  allow?: string;
  maxLength?: number;
}

export function useSafeInput({
  value,
  onChange,
  allow = "",
  maxLength = 60,
}: UseSafeInputOptions) {
  const [hint, setHint] = useState<string | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const isComposingRef = useRef(false);

  const showHintBriefly = useCallback(() => {
    setHint(SAFE_TEXT_HINT_MSG);
    if (hintTimerRef.current) {
      window.clearTimeout(hintTimerRef.current);
    }
    hintTimerRef.current = window.setTimeout(() => {
      setHint(null);
    }, 2500);
  }, []);

  useEffect(() => {
    return () => {
      if (hintTimerRef.current) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, []);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const inputEl = e.target;
      const raw = inputEl.value;

      // Do not interrupt IME composition (Arabic / multi-keystroke input)
      if (isComposingRef.current) {
        onChange(raw);
        return;
      }

      const prevCaret = inputEl.selectionStart ?? raw.length;
      const { value: filtered, rejected } = filterSafeTextInput(raw, {
        allow,
        maxLength,
      });

      if (rejected) {
        showHintBriefly();
        const delta = raw.length - filtered.length;
        const nextCaret = Math.max(0, prevCaret - delta);
        onChange(filtered);
        window.requestAnimationFrame(() => {
          try {
            inputEl.setSelectionRange(nextCaret, nextCaret);
          } catch {
            // Ignore for unsupported input types
          }
        });
        return;
      }

      onChange(filtered);
    },
    [allow, maxLength, onChange, showHintBriefly]
  );

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
  }, []);

  const handleCompositionEnd = useCallback(
    (e: React.CompositionEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      isComposingRef.current = false;
      const inputEl = e.currentTarget;
      const { value: filtered, rejected } = filterSafeTextInput(
        inputEl.value,
        { allow, maxLength }
      );
      if (rejected) {
        showHintBriefly();
      }
      if (filtered !== inputEl.value) {
        onChange(filtered);
      }
    },
    [allow, maxLength, onChange, showHintBriefly]
  );

  return {
    value,
    hint,
    inputProps: {
      value,
      onChange: handleChange,
      onCompositionStart: handleCompositionStart,
      onCompositionEnd: handleCompositionEnd,
      maxLength,
    },
  };
}
