import { motion, type HTMLMotionProps } from 'motion/react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'sage'

const STYLES: Record<Variant, string> = {
  primary: 'bg-blush text-ink font-bold shadow-soft hover:bg-[#f4a98d]',
  secondary: 'bg-white text-ink font-semibold border border-ink/10 shadow-soft',
  sage: 'bg-sage text-ink font-semibold shadow-soft',
  ghost: 'text-blush-deep font-semibold underline-offset-4 hover:underline',
}

/** Every button lifts on hover and squishes on tap (Motion turns this off for reduced motion). */
export function Button({ variant = 'primary', className = '', disabled, ...rest }:
  HTMLMotionProps<'button'> & { variant?: Variant }) {
  return (
    <motion.button
      whileHover={disabled ? undefined : { y: -2, scale: 1.02 }}
      whileTap={disabled ? undefined : { scale: 0.96 }}
      transition={{ type: 'spring', stiffness: 400, damping: 20 }}
      disabled={disabled}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 py-3 text-base
        disabled:cursor-not-allowed disabled:opacity-50 ${STYLES[variant]} ${className}`}
      {...rest}
    />
  )
}
