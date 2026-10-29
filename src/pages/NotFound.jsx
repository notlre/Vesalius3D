import Button from '../components/ui/Button'

export default function NotFound() {
  return (
    <main id="main" className="gutter flex flex-1 flex-col items-start justify-center gap-6 py-24">
      <h1 className="m-0 font-sans text-4xl font-extrabold uppercase tracking-tight">Page not found</h1>
      <p className="m-0 text-mut">That page does not exist.</p>
      <Button to="/">Back home</Button>
    </main>
  )
}
