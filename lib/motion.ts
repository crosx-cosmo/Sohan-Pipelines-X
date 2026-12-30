import type { Transition, Variants, ViewportOptions } from 'motion/react';

/**
 * Sohan Pipelines — Calibrated Compositor-Only Motion System
 * Every transition operates strictly on GPU-composited properties (transform, opacity).
 */
export const luxuryEasing = [0.16, 1, 0.3, 1] as const;
export const exitEasing = [0.32, 0, 0.67, 0] as const;

export const snappySpring: Transition = {
  type: 'spring',
  stiffness: 460,
  damping: 32,
  mass: 0.85,
};

export const smoothSpring: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 30,
  mass: 0.9,
};

export const gentleSpring: Transition = {
  type: 'spring',
  stiffness: 240,
  damping: 26,
  mass: 1,
};

export const tactileSpring: Transition = {
  type: 'spring',
  stiffness: 520,
  damping: 28,
  mass: 0.7,
};

export const viewportOnce: ViewportOptions = {
  once: true,
  amount: 'some',
};

export const tapPress = { scale: 0.975 };
export const subtleLift = { y: -3, transition: snappySpring };

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.38, ease: luxuryEasing },
  },
};

export const scalePopVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.32, ease: luxuryEasing },
  },
};

export const staggerContainerVariants: Variants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.045,
      delayChildren: 0.03,
    },
  },
};

export const staggerItemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.3, ease: luxuryEasing },
  },
};

export const drawerSlideVariants: Variants = {
  hidden: {
    x: '100%',
    transition: {
      duration: 0.24,
      ease: exitEasing,
    },
  },
  visible: {
    x: 0,
    transition: {
      duration: 0.32,
      ease: luxuryEasing,
    },
  },
};

export const drawerBackdropVariants: Variants = {
  hidden: {
    opacity: 0,
    transition: { duration: 0.2, ease: 'easeOut' },
  },
  visible: {
    opacity: 1,
    transition: { duration: 0.24, ease: 'easeOut' },
  },
};

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0, transition: { duration: 0.18, ease: 'easeOut' } },
  visible: { opacity: 1, transition: { duration: 0.22, ease: 'easeOut' } },
};

export const modalPanelVariants: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.96,
    y: 10,
    transition: { duration: 0.18, ease: exitEasing },
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { duration: 0.28, ease: luxuryEasing },
  },
};

export const tabPanelVariants: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.22, ease: luxuryEasing },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: 0.14, ease: exitEasing },
  },
};
