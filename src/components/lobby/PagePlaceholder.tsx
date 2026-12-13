export function PagePlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-3 max-w-xl text-secondary-foreground">{description}</p>
      <div className="mt-8 rounded-2xl border border-border bg-card p-6 text-muted-foreground">
        Coming soon.
      </div>
    </section>
  );
}
