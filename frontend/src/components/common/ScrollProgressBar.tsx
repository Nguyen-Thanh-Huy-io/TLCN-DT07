'use client';

import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';

/**
 * Thanh tiến độ cuộn trang mảnh màu vàng đồng chạy sát mép dưới Header.
 * Chỉ animate `scaleX` (GPU composite) và tự ẩn khi người dùng bật reduced motion.
 */
export function ScrollProgressBar() {
  const shouldReduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 32,
    restDelta: 0.001,
  });

  if (shouldReduceMotion) {
    return null;
  }

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] origin-left bg-gradient-to-r from-[#D4AE67] via-[#F3DEAB] to-[#B8893F]"
    />
  );
}
