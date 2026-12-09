import type { LucideIcon } from "lucide-react"

/** Petit libellé au-dessus du titre d'une section de l'accueil. */
export function Eyebrow({
  icon: Icon,
  children,
}: {
  icon: LucideIcon
  children: React.ReactNode
}) {
  return (
    <p className="flex items-center gap-2 font-mono text-xs tracking-widest text-chart-3 uppercase dark:text-chart-1">
      <Icon aria-hidden className="size-3.5" />
      {children}
    </p>
  )
}
