"use client"

import { motion, type Variants } from "motion/react"

import { CARD_DELAY, EASE_OUT } from "@/components/landing/reveal"
import { layoutNetwork, NETWORK_VIEW, type NetworkNode } from "@/lib/network"

// Chaque élément reçoit son délai par `custom` : le graphe pousse depuis le
// centre, arête puis point, niveau 1 puis niveau 2.
const draw: Variants = {
  hidden: { pathLength: 0, opacity: 0 },
  show: (delay: number) => ({
    pathLength: 1,
    opacity: 1,
    transition: {
      pathLength: { delay, duration: 0.7, ease: EASE_OUT },
      opacity: { delay, duration: 0.01 },
    },
  }),
}

const pop: Variants = {
  hidden: { scale: 0, opacity: 0 },
  show: (delay: number) => ({
    scale: 1,
    opacity: 1,
    transition: { delay, type: "spring", stiffness: 420, damping: 22 },
  }),
}

const fade: Variants = {
  hidden: { opacity: 0 },
  show: (delay: number) => ({
    opacity: 1,
    transition: { delay, duration: 0.5 },
  }),
}

/** Secondes : début des arêtes du niveau 1, écart entre elles, durée d'une arête. */
const FIRST_EDGES = CARD_DELAY + 0.15
const STEP = 0.05
const EDGE = 0.45

/**
 * Voisinage d'un artiste sur deux niveaux, en SVG. Rendu côté serveur
 * comme le reste de la page (composant client à cause de l'animation).
 * Décoratif : la carte qui l'entoure nomme les principaux collaborateurs
 * en texte. Chaque point mène quand même à la page de l'artiste.
 */
export function NetworkGraph({ nodes }: { nodes: NetworkNode[] }) {
  const layout = layoutNetwork(nodes)
  const center = layout.nodes.find((node) => node.level === 0)
  const labels = new Map(layout.labels.map((label) => [label.mbid, label]))
  const { width, height } = NETWORK_VIEW

  // Délai d'apparition de chaque point : son arête se dessine d'abord.
  const delays = new Map<string, number>()
  const firsts = layout.nodes.filter((node) => node.level === 1)
  firsts.forEach((node, index) =>
    delays.set(node.mbid, FIRST_EDGES + index * STEP + EDGE)
  )
  const siblings = new Map<string, number>()
  for (const node of layout.nodes) {
    if (node.level !== 2 || !node.parent) continue
    const index = siblings.get(node.parent) ?? 0
    siblings.set(node.parent, index + 1)
    delays.set(node.mbid, delays.get(node.parent)! + 0.1 + index * STEP + EDGE)
  }
  const nodeDelay = (mbid: string) => delays.get(mbid) ?? 0
  const edgeDelay = (mbid: string) => nodeDelay(mbid) - EDGE

  return (
    <motion.svg
      aria-hidden
      viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}
      className="size-full overflow-visible"
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.4 }}
    >
      <g fill="none" strokeLinecap="round">
        {layout.edges.map((edge) => (
          <motion.path
            key={edge.id}
            d={edge.d}
            variants={draw}
            custom={edgeDelay(edge.id)}
            strokeWidth={edge.level === 1 ? 1.25 : 0.75}
            className={
              edge.level === 1
                ? "stroke-chart-3/45 dark:stroke-chart-2/55"
                : "stroke-foreground/15"
            }
          />
        ))}
      </g>

      {layout.nodes
        .filter((node) => node.level > 0)
        .map((node) => {
          const label = labels.get(node.mbid)
          return (
            <a
              key={node.mbid}
              href={`/artists/${node.mbid}`}
              tabIndex={-1}
              className="group"
            >
              {/* Zone de clic plus large que le point. */}
              <circle
                cx={node.x}
                cy={node.y}
                r={node.r + 6}
                fill="transparent"
              />
              <motion.circle
                cx={node.x}
                cy={node.y}
                r={node.r}
                variants={pop}
                custom={nodeDelay(node.mbid)}
                className={
                  node.level === 1
                    ? "fill-foreground/80 transition-colors group-hover:fill-chart-2"
                    : "fill-foreground/30 transition-colors group-hover:fill-chart-2"
                }
              />
              {label && (
                <motion.text
                  x={label.x}
                  y={label.y}
                  textAnchor={label.anchor}
                  fontSize={12}
                  variants={fade}
                  custom={nodeDelay(node.mbid) + 0.1}
                  // Trop petit sur téléphone (le SVG y est réduit de moitié) :
                  // la carte cite les principaux noms dans son texte.
                  className="fill-foreground/60 transition-colors group-hover:fill-foreground max-sm:hidden"
                >
                  {label.text}
                </motion.text>
              )}
            </a>
          )
        })}

      {center && (
        <a href={`/artists/${center.mbid}`} tabIndex={-1}>
          <circle
            r={center.r + 5}
            className="atlas-breathe fill-none stroke-chart-2"
            strokeWidth={1.5}
          />
          <motion.circle
            r={center.r}
            strokeWidth={2}
            variants={pop}
            custom={CARD_DELAY}
            className="fill-primary stroke-chart-2"
          />
          <motion.text
            y={center.r + 22}
            textAnchor="middle"
            fontSize={15}
            variants={fade}
            custom={CARD_DELAY + 0.1}
            className="fill-foreground font-semibold max-sm:hidden"
          >
            {center.name}
          </motion.text>
        </a>
      )}
    </motion.svg>
  )
}
