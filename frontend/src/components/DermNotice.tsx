export function DermNotice() {
  return (
    <div role="alert" className="rounded-2xl border-2 border-blush-deep bg-blush-light px-4 py-4 text-ink shadow-soft">
      <p className="font-bold">🩺 Please see a dermatologist</p>
      <p className="mt-1">
        What you described sounds like it needs a doctor's eye. Below is only a gentle, basic routine.
        Please don't start new actives until a dermatologist has checked your skin.
      </p>
    </div>
  )
}
