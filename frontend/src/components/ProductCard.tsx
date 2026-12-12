import { STEP_LABEL, rupees, thumb } from '../lib/steps'
import type { StepOut } from '../types'
import { Modal } from './Modal'

export function ProductCard({ step, onClose }: { step: StepOut | null; onClose: () => void }) {
  return (
    <Modal open={step !== null} onClose={onClose} label={step?.name ?? 'Product'}>
      {step && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-4 pr-10">
            {step.image && (
              <img src={thumb(step.image, 400)} alt={step.name} width={96} height={96}
                className="size-24 shrink-0 rounded-2xl bg-tile object-cover" />
            )}
            <div>
              <p className="label-num">{STEP_LABEL[step.category]}</p>
              <h2 className="display mt-1 text-2xl leading-tight">{step.name}</h2>
              <p className="mt-1 text-lg font-semibold text-accent-ink">{rupees(step.price_inr)}</p>
            </div>
          </div>
          <div className="rounded-2xl border border-accent/40 bg-accent-soft p-4">
            <h3 className="font-semibold text-accent-ink">Why this is for you</h3>
            <p className="mt-1">{step.reason}</p>
          </div>
          <div className="rounded-2xl border border-line bg-raised p-4">
            <h3 className="font-semibold text-sage-ink">How to use</h3>
            <p className="mt-1">{step.how_to_use}</p>
          </div>
          <a href={step.url} target="_blank" rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-5 py-3 font-semibold text-on-accent shadow-glow transition hover:-translate-y-0.5">
            View on Pilgrim ↗
          </a>
          <p className="text-center text-xs text-muted">Opens Pilgrim's product page in a new tab. Patch-test first.</p>
        </div>
      )}
    </Modal>
  )
}
