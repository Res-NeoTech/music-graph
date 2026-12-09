import { NetworkIcon, RouteIcon, SearchIcon } from "lucide-react"

import { AtlasHero } from "@/components/landing/atlas-hero"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getAtlas } from "@/lib/data/atlas"

const steps = [
  {
    icon: SearchIcon,
    title: "Search",
    description:
      "Look up any artist, album or track in the catalogue and open its page.",
  },
  {
    icon: NetworkIcon,
    title: "Explore",
    description:
      "See who an artist played, produced or collaborated with, one or two levels deep, and hop from node to node.",
  },
  {
    icon: RouteIcon,
    title: "Connect",
    description:
      "Pick two artists and find the shortest chain of collaborations between them, up to four steps apart.",
  },
]

// Exemple de l'accueil, choisi à la main. Toujours par MBID : deux artistes
// peuvent porter le même nom (il y a deux « Future » dans le catalogue).
// Le chemin et ses morceaux sont recalculés depuis le graphe : si un import
// change les données, la page affiche le nouveau plus court chemin.
const FEATURED = {
  center: "a0723a3c-4135-438e-85c5-012712144ede", // Don Toliver
  target: "f27ec8db-af05-4f36-916e-3d57f91ecf5e", // Michael Jackson
  // Morceaux affichés en priorité quand ils sont sur le chemin.
  recordings: [
    "1d568376-977d-44c9-830a-4241d1b72ca2", // Too Many Nights
    "03365c43-b4d2-4a8d-9ba9-96440afb4d66", // Life Is Good
    "5b4e4136-b739-4771-825d-7ec39558fc09", // Don’t Matter to Me
  ],
}

// Page régénérée au plus une fois par jour : le graphe ne change qu'à l'import.
export const revalidate = 86400

export default async function HomePage() {
  // Base indisponible : l'accueil s'affiche quand même, sans le graphe.
  const atlas = await getAtlas(
    FEATURED.center,
    FEATURED.target,
    FEATURED.recordings
  ).catch((error: unknown) => {
    console.error("Atlas de l'accueil indisponible", error)
    return null
  })

  return (
    <>
      <AtlasHero atlas={atlas} />

      <section
        aria-labelledby="how-title"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20"
      >
        <h2
          id="how-title"
          className="text-center text-2xl font-semibold tracking-tight sm:text-3xl"
        >
          How it works
        </h2>

        <ol className="mt-10 grid gap-4 sm:grid-cols-3">
          {steps.map(({ icon: Icon, title, description }, index) => (
            <li key={title} className="flex">
              <Card className="w-full">
                <CardHeader className="gap-3">
                  <div className="flex items-center justify-between">
                    <span className="flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary dark:bg-primary/30 dark:text-primary-foreground">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span
                      aria-hidden
                      className="font-mono text-sm text-muted-foreground"
                    >
                      0{index + 1}
                    </span>
                  </div>
                  <CardTitle>
                    <h3>{title}</h3>
                  </CardTitle>
                  <CardDescription className="leading-relaxed">
                    {description}
                  </CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
