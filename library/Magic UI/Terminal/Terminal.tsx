"use client";

import {
  Children, createContext, useContext, useEffect, useMemo, useRef, useState,
  type ComponentType, type RefAttributes, type ReactNode,
} from "react";
import { motion, useInView, type DOMMotionComponents, type HTMLMotionProps, type MotionProps } from "motion/react";
import "./terminal.css";

interface SequenceContextValue {
  completeItem: (index: number) => void;
  activeIndex: number;
  sequenceStarted: boolean;
}
const SequenceContext = createContext<SequenceContextValue | null>(null);
const ItemIndexContext = createContext<number | null>(null);
const useSequence = () => useContext(SequenceContext);
const useItemIndex = () => useContext(ItemIndexContext);

const motionElements = {
  article: motion.article, div: motion.div, h1: motion.h1, h2: motion.h2,
  h3: motion.h3, h4: motion.h4, h5: motion.h5, h6: motion.h6,
  li: motion.li, p: motion.p, section: motion.section, span: motion.span,
} as const;
type MotionElementType = Extract<keyof DOMMotionComponents, keyof typeof motionElements>;
type TypingMotionComponent = ComponentType<Omit<HTMLMotionProps<"span">, "ref"> & RefAttributes<HTMLElement>>;

export interface AnimatedSpanProps extends MotionProps {
  children: ReactNode;
  delay?: number;
  className?: string;
  startOnView?: boolean;
}
export function AnimatedSpan({ children, delay = 0, className, startOnView = false, onAnimationComplete, ...props }: AnimatedSpanProps) {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(elementRef as React.RefObject<Element>, { amount: 0.3, once: true });
  const sequence = useSequence();
  const itemIndex = useItemIndex();
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    if (!sequence || itemIndex === null || !sequence.sequenceStarted || hasStarted) return;
    if (sequence.activeIndex === itemIndex) setHasStarted(true);
  }, [sequence, itemIndex, hasStarted]);

  const shouldAnimate = sequence ? hasStarted : startOnView ? isInView : true;
  return (
    <motion.div ref={elementRef} initial={{ opacity: 0, y: -5 }}
      animate={shouldAnimate ? { opacity: 1, y: 0 } : { opacity: 0, y: -5 }}
      transition={{ duration: 0.3, delay: sequence ? 0 : delay / 1000 }}
      className={["mt-terminal-line", className].filter(Boolean).join(" ")}
      onAnimationComplete={(definition) => {
        onAnimationComplete?.(definition);
        if (sequence && itemIndex !== null) sequence.completeItem(itemIndex);
      }} {...props}>
      {children}
    </motion.div>
  );
}

export interface TypingAnimationProps extends Omit<MotionProps, "children"> {
  children: string;
  className?: string;
  duration?: number;
  delay?: number;
  as?: MotionElementType;
  startOnView?: boolean;
}
export function TypingAnimation({ children, className, duration = 60, delay = 0, as: Element = "span", startOnView = true, ...props }: TypingAnimationProps) {
  if (typeof children !== "string") throw new Error("TypingAnimation: children must be a string.");
  const MotionElement = motionElements[Element] as TypingMotionComponent;
  const [displayedText, setDisplayedText] = useState("");
  const [started, setStarted] = useState(false);
  const elementRef = useRef<HTMLElement | null>(null);
  const isInView = useInView(elementRef as React.RefObject<Element>, { amount: 0.3, once: true });
  const sequence = useSequence();
  const itemIndex = useItemIndex();
  const completeRef = useRef<SequenceContextValue["completeItem"] | null>(null);
  const indexRef = useRef<number | null>(null);

  useEffect(() => {
    completeRef.current = sequence?.completeItem ?? null;
    indexRef.current = itemIndex;
  }, [sequence?.completeItem, itemIndex]);

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    if (sequence && itemIndex !== null) {
      if (sequence.sequenceStarted && !started && sequence.activeIndex === itemIndex) setStarted(true);
    } else if (!startOnView || isInView) {
      timeout = setTimeout(() => setStarted(true), Math.max(0, delay));
    }
    return () => { if (timeout) clearTimeout(timeout); };
  }, [delay, startOnView, isInView, started, sequence, itemIndex]);

  useEffect(() => {
    if (!started) return;
    let index = 0;
    const interval = setInterval(() => {
      if (index < children.length) {
        setDisplayedText(children.slice(0, index + 1));
        index += 1;
      } else {
        clearInterval(interval);
        if (completeRef.current && indexRef.current !== null) completeRef.current(indexRef.current);
      }
    }, Math.max(1, duration));
    return () => clearInterval(interval);
  }, [children, duration, started]);

  return <MotionElement ref={elementRef} className={["mt-terminal-typing", className].filter(Boolean).join(" ")} {...props}>{displayedText}</MotionElement>;
}

export interface TerminalProps {
  children: ReactNode;
  className?: string;
  sequence?: boolean;
  startOnView?: boolean;
}
export function Terminal({ children, className, sequence = true, startOnView = true }: TerminalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isInView = useInView(containerRef as React.RefObject<Element>, { amount: 0.3, once: true });
  const [activeIndex, setActiveIndex] = useState(0);
  const sequenceStarted = sequence && (!startOnView || isInView);

  const contextValue = useMemo<SequenceContextValue | null>(() => sequence ? ({
    completeItem: (index) => setActiveIndex((current) => index === current ? current + 1 : current),
    activeIndex, sequenceStarted,
  }) : null, [sequence, activeIndex, sequenceStarted]);

  const wrappedChildren = useMemo(() => {
    if (!sequence) return children;
    return Children.toArray(children).map((child, index) => (
      <ItemIndexContext.Provider key={index} value={index}>{child}</ItemIndexContext.Provider>
    ));
  }, [children, sequence]);

  const terminal = (
    <div ref={containerRef} className={["mt-terminal", className].filter(Boolean).join(" ")}>
      <div className="mt-terminal-chrome" aria-hidden="true">
        <span className="mt-terminal-dot mt-terminal-dot-red" />
        <span className="mt-terminal-dot mt-terminal-dot-yellow" />
        <span className="mt-terminal-dot mt-terminal-dot-green" />
      </div>
      <pre className="mt-terminal-pre"><code className="mt-terminal-code">{wrappedChildren}</code></pre>
    </div>
  );
  return sequence ? <SequenceContext.Provider value={contextValue}>{terminal}</SequenceContext.Provider> : terminal;
}
