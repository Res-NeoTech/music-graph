"use client"

import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type Variants,
} from "motion/react"
import Link from "next/link"
import { useEffect, useRef } from "react"

import { ArtistAvatar } from "@/components/artists/artist-avatar"
import { CARD_DELAY, EASE_OUT } from "@/components/landing/reveal"
import { ReleaseCover } from "@/components/releases/release-cover"
import { formatNumber } from "@/lib/format"
import type { Artist, ArtistCredit, ReleaseWithCredit } from "@/lib/types"
import { cn } from "@/lib/utils"

// Illustrations animées des cartes de la section « graphe ». Composants
// client (Motion) ; le texte des cartes reste rendu par le serveur.

const creditText = (credits: readonly ArtistCredit[]) =>
  credits.map((credit) => credit.creditedName + credit.joinPhrase).join("")

// ------------------------------------------------------------ rôles

/**
 * Barres horizontales, une seule série : une seule couleur (pas de couleur
 * par rang), valeur écrite à côté de chaque libellé, pas de légende. À
 * l'entrée à l'écran, les barres se remplissent et les nombres défilent.
 */
export function RoleBars({
  roles,
}: {
  roles: { code: string; label: string; count: number }[]
}) {
  const ref = useRef<HTMLUListElement>(null)
  const inView = useInView(ref, { once: true, amount: 0.6 })
  const max = Math.max(1, ...roles.map((role) => role.count))

  return (
    <ul
      ref={ref}
      aria-label="Most credited roles"
      className="grid gap-3.5 p-6 pb-4"
    >
      {roles.map((role, index) => (
        <li key={role.code} className="grid gap-1.5">
          <span className="flex items-baseline justify-between gap-4 text-sm">
            {role.label}
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              {/* Valeur fixe pour les lecteurs d'écran, qui ne doivent pas lire le défilement. */}
              <span className="sr-only">{formatNumber(role.count)}</span>
              <CountUp
                value={role.count}
                start={inView}
                delay={CARD_DELAY + index * 0.08}
              />
            </span>
          </span>
          <span
            aria-hidden
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            {/* Largeur animée plutôt qu'une échelle : le bout arrondi garde sa forme. */}
            <motion.span
              className="block h-full rounded-full bg-primary dark:bg-chart-2"
              initial={{ width: "0%" }}
              animate={inView ? { width: `${(role.count / max) * 100}%` } : {}}
              transition={{
                delay: CARD_DELAY + index * 0.08,
                duration: 0.9,
                ease: EASE_OUT,
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Nombre qui défile de 0 à `value`. Le HTML du serveur contient la valeur
 * finale ; elle passe à 0 au chargement, hors de l'écran, puis défile.
 */
function CountUp({
  value,
  start,
  delay,
}: {
  value: number
  start: boolean
  delay: number
}) {
  const reduce = useReducedMotion()
  const current = useMotionValue(value)
  const text = useTransform(current, (v) => formatNumber(Math.round(v)))

  useEffect(() => {
    if (reduce) return
    if (!start) {
      current.set(0)
      return
    }
    const controls = animate(current, value, {
      delay,
      duration: 1.1,
      ease: EASE_OUT,
    })
    return () => controls.stop()
  }, [current, delay, reduce, start, value])

  return <motion.span aria-hidden>{text}</motion.span>
}

// --------------------------------------------------------- pochettes

// Positions de l'éventail, dans l'ordre des releases : à gauche, au milieu
// (au-dessus des deux autres), à droite. La plus créditée n'est pas au
// milieu : celle de Donda, par exemple, est un carré noir qui passerait
// pour une image cassée.
const FAN_SPRING = { type: "spring", stiffness: 260, damping: 24 } as const

// Le délai ne vaut que pour l'ouverture : le survol réagit tout de suite.
const fan = (fanned: object, spread: object): Variants => ({
  stacked: { x: 0, y: 0, rotate: 0, transition: FAN_SPRING },
  fanned: { ...fanned, transition: { ...FAN_SPRING, delay: CARD_DELAY } },
  spread: { ...spread, transition: FAN_SPRING },
})

const FAN = [
  fan({ x: "-70%", rotate: -10 }, { x: "-88%", rotate: -15 }),
  fan({ y: -4 }, { y: -14 }),
  fan({ x: "70%", rotate: 10 }, { x: "88%", rotate: 15 }),
]

/**
 * Trois pochettes empilées qui s'ouvrent en éventail à l'entrée à l'écran,
 * et s'écartent encore au survol.
 */
export function CoverFan({
  releases,
}: {
  releases: { release: ReleaseWithCredit }[]
}) {
  return (
    <motion.div
      className="relative flex h-56 items-center justify-center"
      initial="stacked"
      whileInView="fanned"
      whileHover="spread"
      viewport={{ once: true, amount: 0.6 }}
    >
      <div
        aria-hidden
        className="absolute inset-0 bg-radial from-primary/10 to-transparent to-60% dark:from-primary/25"
      />
      {releases.slice(0, FAN.length).map(({ release }, index) => (
        <motion.div
          key={release.release.mbid}
          className={cn("absolute size-32", index === 1 && "z-10")}
          variants={FAN[index]}
        >
          <Link
            href={`/releases/${release.release.mbid}`}
            className="block size-full overflow-hidden rounded-2xl shadow-lg ring-1 ring-foreground/10 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:ring-foreground/20"
          >
            <ReleaseCover release={release.release} className="size-full" />
            <span className="sr-only">
              {release.release.title}, {creditText(release.artistCredit)}
            </span>
          </Link>
        </motion.div>
      ))}
    </motion.div>
  )
}

// ------------------------------------------------------------ groupe

// Membres autour du groupe, sur une ellipse, en % de la zone de dessin.
// Le premier en haut à gauche, puis dans le sens des aiguilles d'une montre.
// Arrondi au centième : Math.cos/sin peuvent différer au dernier chiffre
// entre Node (rendu serveur) et le navigateur, et React signalerait que le
// HTML ne correspond pas (erreur d'hydratation).
const hundredth = (value: number) => Math.round(value * 100) / 100

function memberPosition(index: number, count: number) {
  const angle = (-3 * Math.PI) / 4 + (index * 2 * Math.PI) / count
  return {
    x: hundredth(50 + 34 * Math.cos(angle)),
    y: hundredth(50 + 32 * Math.sin(angle)),
  }
}

const SPRING = { type: "spring", stiffness: 220, damping: 20 } as const

/**
 * Un groupe au centre et ses membres autour. À l'entrée à l'écran, chaque
 * membre sort du groupe en grandissant, avec son trait.
 *
 * Chaque membre a son propre calque, de la taille de la zone, qui contient
 * le trait et l'avatar à sa place définitive. Le calque est agrandi depuis
 * le centre (échelle 0,15 → 1) : le membre part du groupe et glisse le long
 * de son trait. C'est une transformation : si le système demande moins
 * d'animations, MotionConfig la supprime et ne garde que le fondu.
 */
export function BandDiagram({
  group,
  members,
}: {
  group: Artist
  members: Artist[]
}) {
  const shown = members.slice(0, 6)

  return (
    <motion.div
      className="relative h-60"
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.6 }}
    >
      {shown.map((artist, index) => {
        const { x, y } = memberPosition(index, shown.length)
        return (
          <motion.div
            key={artist.mbid}
            // Calques superposés : seuls les liens reçoivent les clics.
            className="pointer-events-none absolute inset-0"
            variants={{
              hidden: { scale: 0.15, opacity: 0 },
              show: {
                scale: 1,
                opacity: 1,
                transition: {
                  ...SPRING,
                  delay: CARD_DELAY + 0.15 + index * 0.08,
                },
              },
            }}
          >
            <svg
              aria-hidden
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 size-full"
            >
              <line
                x1={50}
                y1={50}
                x2={x}
                y2={y}
                vectorEffect="non-scaling-stroke"
                className="stroke-chart-3/45 dark:stroke-chart-2/55"
              />
            </svg>
            <div
              className="pointer-events-auto absolute"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              <BandMember artist={artist} />
            </div>
          </motion.div>
        )
      })}

      <motion.div
        className="absolute top-1/2 left-1/2 z-10"
        variants={{
          hidden: { scale: 0.6, opacity: 0 },
          show: {
            scale: 1,
            opacity: 1,
            transition: { ...SPRING, delay: CARD_DELAY },
          },
        }}
      >
        <BandMember artist={group} main />
      </motion.div>
    </motion.div>
  )
}

function BandMember({
  artist,
  main = false,
}: {
  artist: Artist
  main?: boolean
}) {
  return (
    <Link
      href={`/artists/${artist.mbid}`}
      // Décalé de la moitié de l'avatar : c'est son centre qui est au point.
      className={cn(
        "group/member flex w-24 -translate-x-1/2 flex-col items-center gap-1 text-center outline-none",
        main ? "-translate-y-7" : "-translate-y-5"
      )}
    >
      {/* Disque de la couleur de la carte sous l'avatar : la pastille par
          défaut est translucide, les traits passeraient au travers. */}
      <span className="flex rounded-full bg-card">
        <ArtistAvatar
          type={artist.type}
          image={artist.image}
          className={cn(
            "size-10 rounded-full ring-2 ring-card transition-shadow group-hover/member:ring-chart-2 group-focus-visible/member:ring-ring",
            main && "size-14 ring-chart-2/60 ring-offset-2 ring-offset-card"
          )}
        />
      </span>
      <span
        className={cn(
          "w-full truncate text-xs text-muted-foreground group-hover/member:text-foreground",
          // Fond de la carte derrière le nom du groupe : les traits passent dessous.
          main &&
            "w-auto max-w-full rounded-sm bg-card px-1 font-mono font-medium text-foreground uppercase"
        )}
      >
        {artist.name}
      </span>
    </Link>
  )
}
