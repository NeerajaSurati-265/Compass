export function DermNotice() {
  return (
    <div role="alert" className="rounded-2xl border-2 border-accent bg-accent-soft px-5 py-4 text-paper">
      <p className="font-semibold text-accent-ink">🩺 Please see a dermatologist</p>
      <p className="mt-1">
        What you described sounds like it needs a doctor's eye. Below is only a gentle, basic routine.
        Please don't start new actives until a dermatologist has checked your skin.
      </p>
    </div>
  )
}
