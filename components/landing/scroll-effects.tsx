"use client"

import { motion, useScroll, useTransform } from "motion/react"
import { useRef } from "react"

import { cn } from "@/lib/utils"

const NO_MOTION = "motion-reduce:transform-none!"

/**
 * Atlas de l'accueil : tourne comme un disque quand on fait défiler la
 * page vers le bas, jusqu'à 18° une fois le haut de page dépassé.
 * (Le centrage par `-translate-1/2` utilise la propriété CSS `translate`,
 * distincte de `transform` : il reste appliqué.)
 */
export function AtlasSpin({
  className,
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  const { scrollY } = useScroll()
  const rotate = useTransform(scrollY, [0, 900], [0, 18])
  const scale = useTransform(scrollY, [0, 900], [1, 1.06])

  return (
    <motion.div
      className={cn("will-change-transform", NO_MOTION, className)}
      style={{ rotate, scale }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Trait du chemin (section « Shortest path ») : se dessine de haut en bas
 * pendant que la liste traverse l'écran, de son entrée par le bas (75 % de
 * la hauteur) jusqu'à ce que sa fin dépasse le milieu.
 */
export function ScrollRail({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 75%", "end 55%"],
  })

  return (
    <motion.span
      ref={ref}
      aria-hidden
      className={cn("origin-top", NO_MOTION, className)}
      style={{ scaleY: scrollYProgress }}
    />
  )
}
