import {
  type AtlasLayout,
  LABEL_SIZE,
  pathLabelBox,
  RING_AXIS_ANGLE,
  RING_RADII,
  ringLegendBox,
  SONG_SIZE,
  SONG_TRACKING,
} from "@/lib/atlas"
import { formatNumber } from "@/lib/format"

type AtlasGraphProps = {
  layout: AtlasLayout
  /** Nombre d'artistes par anneau (index = morceaux de distance). */
  rings: number[]
}

/** Opacité des points : les anneaux lointains s'effacent. */
const RING_OPACITY = [1, 0.8, 0.6, 0.42, 0.3]

// Chronologie de l'apparition (ms) : anneaux, points, puis le chemin.
const NODES_START = 300
const RING_DELAY = 180
const PATH_START = 1500
const PATH_DURATION = 1100

/** Le chemin balaie le cercle : délai selon l'angle (0 à 1 tour). */
const sweep = (angle: number) =>
  (((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI)

const delay = (ms: number) => ({ animationDelay: `${Math.round(ms)}ms` })

/**
 * Atlas en SVG, rendu sur le serveur : aucun JavaScript côté client, les
 * animations sont en CSS (globals.css, classes atlas-*).
 *
 * Décoratif pour les lecteurs d'écran (aria-hidden) : le titre et la liste
 * du chemin, sous le graphe, disent la même chose. Les liens restent
 * cliquables à la souris mais sortent de l'ordre de tabulation (150 arrêts
 * au clavier rendraient la page pénible à parcourir).
 */
export function AtlasGraph({ layout, rings }: AtlasGraphProps) {
  const others = layout.nodes.filter((node) => node.step < 0)
  const onPath = layout.nodes
    .filter((node) => node.step >= 0)
    .sort((a, b) => a.step - b.step)
  const stepDelay = (step: number) =>
    PATH_START + (PATH_DURATION * step) / Math.max(1, onPath.length - 1)
  const cos = Math.cos(RING_AXIS_ANGLE)
  const sin = Math.sin(RING_AXIS_ANGLE)

  return (
    <svg
      viewBox="-600 -600 1200 1200"
      aria-hidden="true"
      focusable="false"
      className="size-full overflow-visible select-none"
    >
      <defs>
        {/* Halo : copie floue du tracé, sous le tracé net. */}
        <filter id="atlas-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g className="fill-none stroke-foreground">
        {RING_RADII.slice(1, rings.length).map((radius, i) => (
          <circle
            key={radius}
            r={radius}
            strokeOpacity={i >= 3 ? 0.08 : 0.12}
            strokeDasharray={i >= 3 ? "2 6" : undefined}
            className="atlas-ring"
            style={delay(i * 120)}
          />
        ))}
      </g>

      <g
        className="fill-none stroke-foreground"
        strokeOpacity={0.12}
        strokeWidth={0.75}
      >
        {layout.edges.map(
          (d, ring) =>
            d && (
              <path
                key={ring}
                d={d}
                className="atlas-fade"
                style={delay(NODES_START + ring * RING_DELAY)}
              />
            )
        )}
      </g>

      <g className="fill-foreground">
        {others.map((node) => (
          <a
            key={node.mbid}
            href={`/artists/${node.mbid}`}
            tabIndex={-1}
            className="group atlas-fade"
            style={delay(
              NODES_START + node.ring * RING_DELAY + sweep(node.angle) * 400
            )}
          >
            <title>{node.name}</title>
            {/* Zone de clic plus large que le point. */}
            <circle
              cx={node.x}
              cy={node.y}
              r={node.size + 5}
              fill="transparent"
            />
            <circle
              cx={node.x}
              cy={node.y}
              r={node.size}
              fillOpacity={RING_OPACITY[node.ring]}
              className="transition-[fill,fill-opacity] group-hover:fill-chart-2 group-hover:[fill-opacity:1]"
            />
          </a>
        ))}
      </g>

      <g className="font-mono max-lg:hidden" fontSize={LABEL_SIZE}>
        {layout.labels.map((label) => {
          const node = layout.nodes.find((n) => n.mbid === label.mbid)
          return (
            <a
              key={label.mbid}
              href={`/artists/${label.mbid}`}
              tabIndex={-1}
              className="atlas-fade fill-foreground/55 transition-colors hover:fill-foreground"
              style={delay(NODES_START + (node?.ring ?? 1) * RING_DELAY + 500)}
            >
              <text x={label.x} y={label.y + 9.5}>
                {label.text}
              </text>
            </a>
          )
        })}
      </g>

      {layout.path && (
        <g
          className="fill-none stroke-chart-3 dark:stroke-chart-2"
          strokeLinecap="round"
        >
          <path
            d={layout.path}
            pathLength={1}
            strokeWidth={2.5}
            filter="url(#atlas-glow)"
            className="atlas-draw"
          />
          {/* Impulsion qui parcourt le chemin en boucle. */}
          <path
            d={layout.path}
            pathLength={1}
            strokeWidth={4}
            strokeDasharray="0.04 2"
            className="atlas-pulse stroke-chart-1"
          />
        </g>
      )}

      {onPath[0] && (
        <circle
          r={13}
          className="atlas-breathe fill-none stroke-chart-2"
          strokeWidth={1.5}
        />
      )}

      {onPath.map((node, i) => {
        const last = i === onPath.length - 1
        const box = pathLabelBox(node, last, node.name)
        const size = node.step === 0 ? 17 : 15
        return (
          <a
            key={node.mbid}
            href={`/artists/${node.mbid}`}
            tabIndex={-1}
            className="atlas-fade"
            style={delay(node.step === 0 ? 0 : stepDelay(node.step))}
          >
            <circle
              cx={node.x}
              cy={node.y}
              r={node.step === 0 ? 13 : 7}
              strokeWidth={2}
              filter="url(#atlas-glow)"
              className="fill-primary stroke-chart-2"
            />
            <text
              x={node.step === 0 ? node.x : last ? node.x - 14 : node.x + 14}
              y={box.y + size}
              textAnchor={node.step === 0 ? "middle" : last ? "end" : "start"}
              fontSize={size}
              className="fill-foreground font-sans font-semibold"
            >
              {node.name}
            </text>
          </a>
        )
      })}

      <g className="font-mono max-lg:hidden" fontSize={SONG_SIZE}>
        {layout.songs.map((song, i) => (
          <a
            key={song.mbid}
            href={`/recordings/${song.mbid}`}
            tabIndex={-1}
            className="atlas-fade"
            style={delay(stepDelay(i + 1))}
          >
            <rect
              x={song.x - 5}
              y={song.y - 2}
              width={song.width + 8}
              height={16}
              rx={3}
              className="fill-background/80"
            />
            <text
              x={song.x}
              y={song.y + 10}
              letterSpacing={SONG_TRACKING}
              className="fill-primary dark:fill-chart-1"
            >
              {song.text}
            </text>
          </a>
        ))}
      </g>

      {/* Légende des anneaux, sur un axe en bas à gauche. */}
      <g className="font-mono max-lg:hidden">
        <path
          d={`M${18 * cos} ${18 * sin}L${600 * cos} ${600 * sin}`}
          className="atlas-fade stroke-foreground/20"
        />
        {rings.slice(1).map((count, i) => {
          const ring = i + 1
          const box = ringLegendBox(ring)
          const radius = RING_RADII[ring]
          return (
            <g key={ring} className="atlas-fade" style={delay(i * 120 + 200)}>
              <circle
                cx={radius * cos}
                cy={radius * sin}
                r={3.5}
                strokeWidth={1.5}
                className="fill-background stroke-chart-3 dark:stroke-chart-1"
              />
              <rect
                x={box.x}
                y={box.y}
                width={box.width}
                height={box.height}
                rx={4}
                className="fill-background/85"
              />
              <text
                x={box.x + 6}
                y={box.y + 14}
                fontSize={10.5}
                className="fill-primary dark:fill-chart-1"
              >
                {ring} {ring === 1 ? "SONG" : "SONGS"}
              </text>
              <text
                x={box.x + 6}
                y={box.y + 27}
                fontSize={10}
                className="fill-foreground/55"
              >
                {formatNumber(count)} artists
              </text>
            </g>
          )
        })}
      </g>
    </svg>
  )
}
