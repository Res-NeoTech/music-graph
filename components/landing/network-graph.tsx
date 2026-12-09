import { layoutNetwork, NETWORK_VIEW, type NetworkNode } from "@/lib/network"

/**
 * Voisinage d'un artiste sur deux niveaux, en SVG rendu côté serveur (aucun
 * JavaScript envoyé au navigateur). Décoratif : la carte qui l'entoure
 * nomme les principaux collaborateurs en texte. Chaque point mène quand
 * même à la page de l'artiste pour qui clique dessus.
 */
export function NetworkGraph({ nodes }: { nodes: NetworkNode[] }) {
  const layout = layoutNetwork(nodes)
  const center = layout.nodes.find((node) => node.level === 0)
  const labels = new Map(layout.labels.map((label) => [label.mbid, label]))
  const { width, height } = NETWORK_VIEW

  return (
    <svg
      aria-hidden
      viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}
      className="size-full overflow-visible"
    >
      <g fill="none" strokeLinecap="round">
        {layout.edges.map((edge) => (
          <path
            key={edge.id}
            d={edge.d}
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
              <circle
                cx={node.x}
                cy={node.y}
                r={node.r}
                className={
                  node.level === 1
                    ? "fill-foreground/80 transition-colors group-hover:fill-chart-2"
                    : "fill-foreground/30 transition-colors group-hover:fill-chart-2"
                }
              />
              {label && (
                <text
                  x={label.x}
                  y={label.y}
                  textAnchor={label.anchor}
                  fontSize={12}
                  // Trop petit sur téléphone (le SVG y est réduit de moitié) :
                  // la carte cite les principaux noms dans son texte.
                  className="fill-foreground/60 transition-colors group-hover:fill-foreground max-sm:hidden"
                >
                  {label.text}
                </text>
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
          <circle
            r={center.r}
            strokeWidth={2}
            className="fill-primary stroke-chart-2"
          />
          <text
            y={center.r + 22}
            textAnchor="middle"
            fontSize={15}
            className="fill-foreground font-semibold max-sm:hidden"
          >
            {center.name}
          </text>
        </a>
      )}
    </svg>
  )
}
