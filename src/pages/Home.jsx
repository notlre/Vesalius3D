import Button from '../components/ui/Button'

// Placeholder until Phase 2 (landing page).
export default function Home() {
  return (
    <main id="main" className="flex-1">
      <section className="gutter py-24">
        <p className="m-0 font-sans text-sm uppercase text-mut">Interactive 3D anatomy</p>
        <h1 className="m-0 mt-2 mb-6 font-sans text-5xl font-extrabold tracking-tight">VESALIUS3D</h1>
        <Button to="/explore">Start exploring</Button>
      </section>
      <section id="features" className="gutter bg-band py-24 text-band-ink">
        <h2 className="m-0 font-sans text-3xl font-bold uppercase">Features</h2>
      </section>
    </main>
  )
}
