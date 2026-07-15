export function SectionHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-5 max-w-2xl">
      <h2 className="section-title">{title}</h2>
      {description ? <p className="mt-1 text-[13px] leading-5 text-muted">{description}</p> : null}
    </div>
  );
}
