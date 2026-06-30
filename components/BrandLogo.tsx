import Image from "next/image";
import clsx from "clsx";

export function BrandLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return (
    <div className={clsx("flex items-center gap-3", className)}>
      <Image
        src="/logoDelBosque.jpg"
        alt="Del Bosque"
        width={compact ? 54 : 88}
        height={compact ? 54 : 88}
        priority
        className="rounded-2xl object-cover"
      />
      <div className="leading-tight">
        <p className={clsx("font-black text-white", compact ? "text-xl" : "text-3xl")}>Del Bosque</p>
        <p className="text-xs font-extrabold uppercase tracking-[0.32em] text-dorado">Tienda Boliviana</p>
      </div>
    </div>
  );
}
