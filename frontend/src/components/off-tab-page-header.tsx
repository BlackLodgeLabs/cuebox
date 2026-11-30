import Link from "next/link";
import { Icon } from "@/components/icon";

interface OffTabPageHeaderProps {
  title: string;
  subtitle?: string;
}

export function OffTabPageHeader({ title, subtitle }: OffTabPageHeaderProps) {
  return (
    <div className="space-y-3">
      <Link
        href="/more"
        className="inline-flex min-h-11 items-center gap-1 font-ui text-cb-body text-cb-teal hover:underline"
      >
        <Icon name="arrow_back" size={18} />
        More
      </Link>
      <div>
        <h1 className="text-h1">{title}</h1>
        {subtitle ? (
          <p className="mt-1 font-ui text-cb-body text-cb-muted">{subtitle}</p>
        ) : null}
      </div>
    </div>
  );
}
