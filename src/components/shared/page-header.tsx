export function PageHeader({
  label,
  title,
  description,
}: {
  label?: string;
  title: string;
  description: string;
}) {
  return (
    <header className="max-w-4xl">
      {label ? <p className="mb-3 text-sm font-semibold text-accent">{label}</p> : null}
      <h1 className="text-3xl font-bold leading-tight tracking-tight text-ink md:text-5xl">{title}</h1>
      <p className="mt-4 max-w-3xl text-base leading-7 text-muted">{description}</p>
    </header>
  );
}
