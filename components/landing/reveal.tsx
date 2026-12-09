"use client"

import { MotionConfig, motion, stagger, type Variants } from "motion/react"

// Animations d'apparition de l'accueil (Motion, ex-Framer Motion).
// Composants client : les variantes contiennent des fonctions (stagger,
// custom), qu'un composant serveur ne peut pas transmettre en props. Les
// sections restent des composants serveur et n'envoient que du texte.

/** Courbe commune : départ rapide, arrivée douce (proche d'easeOutQuint). */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const

/**
 * Délai (s) des illustrations animées à l'intérieur d'une carte : la carte
 * apparaît d'abord (StaggerItem), puis son contenu s'anime. Sans lui, le
 * contenu jouerait pendant que la carte est encore transparente.
 */
export const CARD_DELAY = 0.35

/**
 * `reducedMotion="user"` : si le système demande moins d'animations, Motion
 * supprime les déplacements et agrandissements, et garde les fondus.
 */
export function LandingMotion({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}

const rise: Variants = {
  hidden: { opacity: 0, y: 24 },
  show: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: EASE_OUT, delay },
  }),
}

/** Monte et apparaît la première fois que le bloc entre à l'écran. */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode
  className?: string
  /** En secondes, après l'entrée à l'écran. */
  delay?: number
}) {
  return (
    <motion.div
      className={className}
      variants={rise}
      custom={delay}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.3 }}
    >
      {children}
    </motion.div>
  )
}

type ListTag = "div" | "ul" | "ol"

const ELEMENTS = {
  div: motion.div,
  ul: motion.ul,
  ol: motion.ol,
  li: motion.li,
}

/**
 * Conteneur dont les enfants <StaggerItem> apparaissent l'un après l'autre
 * quand il entre à l'écran. Les enfants héritent de son état (« hidden »
 * puis « show ») : pas besoin de leur donner un déclencheur chacun.
 */
export function Stagger({
  as = "div",
  interval = 0.08,
  amount = 0.2,
  className,
  children,
  "aria-label": ariaLabel,
}: {
  as?: ListTag
  /** Écart entre deux enfants, en secondes. */
  interval?: number
  /** Part du conteneur qui doit être visible pour démarrer (0 à 1). */
  amount?: number
  className?: string
  children: React.ReactNode
  "aria-label"?: string
}) {
  // Même composant pour les quatre balises : on garde le type de motion.div.
  const Element = ELEMENTS[as] as typeof motion.div
  return (
    <Element
      className={className}
      aria-label={ariaLabel}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount }}
      variants={{
        hidden: {},
        show: { transition: { delayChildren: stagger(interval) } },
      }}
    >
      {children}
    </Element>
  )
}

export function StaggerItem({
  as = "div",
  distance = 16,
  className,
  children,
}: {
  as?: ListTag | "li"
  /** Déplacement vertical de départ, en pixels. */
  distance?: number
  className?: string
  children: React.ReactNode
}) {
  const Element = ELEMENTS[as] as typeof motion.div
  return (
    <Element
      className={className}
      variants={{
        hidden: { opacity: 0, y: distance },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.6, ease: EASE_OUT },
        },
      }}
    >
      {children}
    </Element>
  )
}
