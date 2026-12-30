'use client';

import * as React from 'react';
import { MotionConfig } from 'motion/react';
import { luxuryEasing } from '@/lib/motion';

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.28, ease: luxuryEasing }}
    >
      {children}
    </MotionConfig>
  );
}
