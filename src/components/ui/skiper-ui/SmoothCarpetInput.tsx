"use client";

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { cn } from "@/lib/utils";

const inputWrapperClassName = cn(
  "bg-foreground/10 has-[:focus-visible]:outline-foreground/30 relative w-full max-w-[420px] rounded-2xl p-4",
  "has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
);

const inputClassName =
  "w-full bg-transparent outline-none placeholder:text-foreground/40";

type InputFieldProps = ComponentPropsWithoutRef<"input"> & {
  wrapperClassName?: string;
};

export type SmoothInputType =
  | "text"
  | "password"
  | "email"
  | "search"
  | "url"
  | "tel";

export type SmoothInputProps = Omit<InputFieldProps, "type"> & {
  type?: SmoothInputType;
  caretClassName?: string;
};

const Input = forwardRef<HTMLInputElement, InputFieldProps>(
  ({ className, wrapperClassName, ...props }, ref) => {
    return (
      <div className={cn(inputWrapperClassName, wrapperClassName)}>
        <input ref={ref} className={cn(inputClassName, className)} {...props} />
      </div>
    );
  },
);
Input.displayName = "Input";

const PASSWORD_CHAR =
  typeof navigator !== "undefined" &&
  navigator.userAgent.match(/firefox|fxios/i)
    ? "\u25CF"
    : "\u2022";

const SmoothInput = forwardRef<HTMLInputElement, SmoothInputProps>(
  (
    {
      className,
      wrapperClassName,
      caretClassName,
      value,
      defaultValue,
      onChange,
      onFocus,
      onBlur,
      type = "text",
      inputMode,
      placeholder,
      style,
      ...props
    },
    forwardedRef,
  ) => {
    const [internalValue, setInternalValue] = useState(
      defaultValue !== undefined ? String(defaultValue) : "",
    );
    const caretX = useMotionValue(0);
    const caretOpacity = useMotionValue(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const measureRef = useRef<HTMLSpanElement>(null);
    const caretRef = useRef<HTMLDivElement>(null);
    const prefersReducedMotion = useReducedMotion();

    const isControlled = value !== undefined;
    const inputValue = isControlled ? String(value ?? "") : internalValue;
    const renderedType = type === "email" ? "text" : type;
    const resolvedInputMode = inputMode ?? (type === "email" ? "email" : undefined);

    const springCaretX = useSpring(
      caretX,
      prefersReducedMotion
        ? { stiffness: 10000, damping: 100, mass: 0.1 }
        : { stiffness: 500, damping: 30, mass: 0.5 },
    );

    const setRefs = useCallback(
      (node: HTMLInputElement | null) => {
        inputRef.current = node;
        if (typeof forwardedRef === "function") {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );

    const syncMeasureAndCaretStyle = useCallback(() => {
      const input = inputRef.current;
      const measureSpan = measureRef.current;
      if (!input || !measureSpan) return;

      const styles = window.getComputedStyle(input);
      const isPassword = input.type === "password";

      let fontSize = styles.fontSize;
      if (
        PASSWORD_CHAR === "\u2022" &&
        isPassword &&
        typeof navigator !== "undefined" &&
        !navigator.userAgent.match(/chrome|chromium|crios/i)
      ) {
        fontSize = `${parseFloat(fontSize) + 6.25}px`;
      }

      measureSpan.style.font = `${styles.fontStyle} ${styles.fontWeight} ${fontSize} ${styles.fontFamily}`;
      measureSpan.style.letterSpacing = styles.letterSpacing;
      measureSpan.style.fontFeatureSettings = styles.fontFeatureSettings;
      measureSpan.style.fontVariationSettings = styles.fontVariationSettings;

      const caretEl = caretRef.current;
      if (caretEl) {
        caretEl.style.backgroundColor = styles.color;
        const numericFontSize = parseFloat(styles.fontSize) || 14;
        caretEl.style.height = `${Math.max(12, Math.round(numericFontSize * 1.15))}px`;
      }
    }, []);

    const measurePrefixWidth = useCallback(
      (text: string) => {
        const input = inputRef.current;
        const measureSpan = measureRef.current;
        if (!input || !measureSpan) return null;

        syncMeasureAndCaretStyle();
        measureSpan.textContent = text;

        const styles = window.getComputedStyle(input);
        const paddingLeft =
          (parseFloat(styles.paddingLeft) || 0) +
          (parseFloat(styles.borderLeftWidth) || 0);

        return text.length > 0
          ? measureSpan.offsetWidth + paddingLeft
          : paddingLeft - 1;
      },
      [syncMeasureAndCaretStyle],
    );

    const scrollCaretIntoView = useCallback(
      (target: HTMLInputElement, absoluteWidth: number) => {
        const styles = window.getComputedStyle(target);
        const paddingLeft =
          (parseFloat(styles.paddingLeft) || 0) +
          (parseFloat(styles.borderLeftWidth) || 0);
        const paddingRight =
          (parseFloat(styles.paddingRight) || 0) +
          (parseFloat(styles.borderRightWidth) || 0);
        const maxScroll = Math.max(0, target.scrollWidth - target.clientWidth);
        const visibleRight =
          target.scrollLeft + target.clientWidth - paddingRight;
        const visibleLeft = target.scrollLeft + paddingLeft;

        if (absoluteWidth > visibleRight) {
          target.scrollLeft = Math.min(
            absoluteWidth - target.clientWidth + paddingRight,
            maxScroll,
          );
          return;
        }

        if (absoluteWidth < visibleLeft) {
          target.scrollLeft = Math.max(0, absoluteWidth - paddingLeft);
        }
      },
      [],
    );

    const getCaretIndex = (target: HTMLInputElement) => {
      const selectionStart = target.selectionStart ?? 0;
      const selectionEnd = target.selectionEnd ?? 0;

      if (selectionStart === selectionEnd) {
        return selectionStart;
      }

      return target.selectionDirection === "backward"
        ? selectionStart
        : selectionEnd;
    };

    const updateCaretFromInput = useCallback(
      (target: HTMLInputElement) => {
        const selectionStart = target.selectionStart ?? 0;
        const selectionEnd = target.selectionEnd ?? 0;
        const hasSelection = selectionStart !== selectionEnd;
        const caretIndex = getCaretIndex(target);
        const isPassword = target.type === "password";
        const textBeforeCaret = isPassword
          ? PASSWORD_CHAR.repeat(caretIndex)
          : target.value.slice(0, caretIndex);

        const absoluteWidth = measurePrefixWidth(textBeforeCaret);
        if (absoluteWidth === null) return;

        scrollCaretIntoView(target, absoluteWidth);

        const styles = window.getComputedStyle(target);
        const paddingLeft =
          (parseFloat(styles.paddingLeft) || 0) +
          (parseFloat(styles.borderLeftWidth) || 0);
        const paddingRight =
          (parseFloat(styles.paddingRight) || 0) +
          (parseFloat(styles.borderRightWidth) || 0);
        const caretPosition = absoluteWidth - target.scrollLeft;
        const minX = paddingLeft - 1;
        const maxX = target.clientWidth - paddingRight;
        const isCaretVisible =
          caretPosition >= minX && caretPosition <= maxX + 1;

        caretX.set(Math.min(caretPosition, maxX));

        if (!isCaretVisible || hasSelection) {
          caretOpacity.set(0);
          return;
        }

        caretOpacity.set(1);
      },
      [caretOpacity, caretX, measurePrefixWidth, scrollCaretIntoView],
    );

    useEffect(() => {
      const input = inputRef.current;
      if (input && document.activeElement === input) {
        updateCaretFromInput(input);
      }
    }, [inputValue, renderedType, updateCaretFromInput]);

    useEffect(() => {
      const input = inputRef.current;
      const container = containerRef.current;
      if (!input || !container) return;

      const updateCaretIfFocused = () => {
        if (document.activeElement === input) {
          updateCaretFromInput(input);
        }
      };

      const handleSelectionChange = () => {
        if (document.activeElement !== input) return;
        requestAnimationFrame(() => {
          if (document.activeElement === input) {
            updateCaretFromInput(input);
          }
        });
      };

      document.addEventListener("selectionchange", handleSelectionChange);
      document.fonts?.addEventListener("loadingdone", updateCaretIfFocused);
      void document.fonts?.ready.then(updateCaretIfFocused);
      input.addEventListener("scroll", updateCaretIfFocused);

      const resizeObserver = new ResizeObserver(updateCaretIfFocused);
      resizeObserver.observe(container);

      updateCaretIfFocused();

      return () => {
        document.removeEventListener("selectionchange", handleSelectionChange);
        document.fonts?.removeEventListener("loadingdone", updateCaretIfFocused);
        input.removeEventListener("scroll", updateCaretIfFocused);
        resizeObserver.disconnect();
      };
    }, [updateCaretFromInput]);

    return (
      <div
        ref={containerRef}
        className={cn(
          "relative grid grid-cols-1 items-center p-0",
          wrapperClassName ?? "w-full",
        )}
        style={{ caretColor: "transparent" }}
      >
        <input
          {...props}
          ref={setRefs}
          type={renderedType}
          inputMode={resolvedInputMode}
          placeholder={placeholder}
          className={cn(
            "col-start-1 col-end-2 row-start-1 row-end-2 w-full bg-transparent outline-none",
            className,
          )}
          style={style}
          value={inputValue}
          onFocus={(e) => {
            onFocus?.(e);
            const target = e.currentTarget;
            requestAnimationFrame(() => {
              if (document.activeElement === target) {
                updateCaretFromInput(target);
              }
            });
          }}
          onChange={(e) => {
            if (!isControlled) setInternalValue(e.target.value);
            onChange?.(e);
            const target = e.currentTarget;
            requestAnimationFrame(() => {
              updateCaretFromInput(target);
            });
          }}
          onBlur={(e) => {
            caretOpacity.set(0);
            onBlur?.(e);
          }}
        />
        <span
          ref={measureRef}
          aria-hidden="true"
          className="pointer-events-none invisible absolute top-0 left-0 whitespace-pre"
        />
        <motion.div
          ref={caretRef}
          aria-hidden="true"
          className={cn(
            "pointer-events-none col-start-1 col-end-2 row-start-1 row-end-2 w-0.5 self-center rounded-full bg-foreground",
            caretClassName,
          )}
          style={{ x: springCaretX, opacity: caretOpacity }}
        />
      </div>
    );
  },
);
SmoothInput.displayName = "SmoothInput";

const SmoothCarpetInput = () => {
  return (
    <div className="bg-background text-foreground flex h-full w-full flex-col items-center justify-center">
      <div className="-mt-10 mb-20 grid content-start justify-items-center gap-6 text-center">
        <span className="after:bg-linear-to-b after:to-foreground relative max-w-[12ch] text-xs uppercase leading-tight opacity-40 after:absolute after:left-1/2 after:top-full after:h-16 after:w-px after:from-transparent after:content-['']">
          Try typing below
        </span>
      </div>
      <div className="flex w-full flex-col items-center space-y-4">
        <SmoothInput aria-label="Smooth caret input" />
        <Input
          placeholder="normal input"
          className="text-2xl"
          wrapperClassName="max-w-[420px] p-4"
          aria-label="Normal input"
        />
      </div>
    </div>
  );
};

export { Input, SmoothCarpetInput, SmoothInput };
