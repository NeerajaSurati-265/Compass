import { motion, type HTMLMotionProps } from 'motion/react'

type Variant = 'primary' | 'secondary' | 'ghost'

const STYLES: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent font-semibold shadow-glow hover:brightness-105',
  secondary: 'border border-line bg-surface text-paper font-semibold hover:border-accent/60',
  ghost: 'text-accent-ink font-semibold underline-offset-4 hover:underline',
}

/** Every button lifts on hover and squishes on tap (Motion turns this off for reduced motion). */
export function Button({ variant = 'primary', className = '', disabled, ...rest }:
  HTMLMotionProps<'button'> & { variant?: Variant }) {
  return (
    <motion.button
      whileHover={disabled ? undefined : { y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
      disabled={disabled}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-3 text-base
        transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${STYLES[variant]} ${className}`}
      {...rest}
    />
  )
}
