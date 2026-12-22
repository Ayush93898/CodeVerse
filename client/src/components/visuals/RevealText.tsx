import React from 'react';
import { motion } from 'framer-motion';

interface RevealTextProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const RevealText: React.FC<RevealTextProps> = ({
  children,
  className = '',
  delay = 0,
}) => (
  <span className={`inline-block overflow-hidden align-bottom pb-2 pr-3 -mb-2 -mr-3 ${className}`}>
    <motion.span
      initial={{ y: '108%', opacity: 0 }}
      whileInView={{ y: '0%', opacity: 1 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.7, delay, ease: EASE }}
      className="inline-block"
    >
      {children}
    </motion.span>
  </span>
);
