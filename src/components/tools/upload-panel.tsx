import { UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";

export function UploadPanel({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-xl border border-dashed border-accent/40 bg-accent-soft/55 p-5">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-accent shadow-soft">
            <UploadCloud className="h-6 w-6" />
          </span>
          <div>
            <h3 className="font-bold text-ink">{title}</h3>
            <p className="mt-1 text-sm leading-6 text-muted">{description}</p>
          </div>
        </div>
        <Button variant="secondary">选择文件</Button>
      </div>
    </div>
  );
}
