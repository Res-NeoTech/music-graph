import { Disc3Icon, RouteIcon, SearchIcon, UsersIcon } from "lucide-react"
import Link from "next/link"

import { HeaderSearch } from "@/components/layout/header-search"
import { ThemeToggle } from "@/components/layout/theme-toggle"
import { MusicGraphIcon, MusicGraphLogo } from "@/components/music-graph-logo"
import { Button } from "@/components/ui/button"

const navItems = [
  { href: "/artists", label: "Artists", icon: UsersIcon },
  { href: "/releases", label: "Releases", icon: Disc3Icon },
  { href: "/path", label: "Path", icon: RouteIcon },
]

/**
 * Mises en page selon la largeur :
 * - < sm : logo réduit, lien-icône vers /search, liens en icône seule
 *   (avec les libellés, il faut ~410 px : le bouton de thème sortait de
 *   l'écran sur un téléphone de 390 px) ;
 * - sm à md : logo complet, lien-icône vers /search, liens avec libellé ;
 * - md à lg : champ de recherche, liens en icône seule ;
 * - ≥ lg : champ de recherche et liens avec libellé.
 * Un libellé masqué reste lu par les lecteurs d'écran (sr-only).
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:px-6 md:gap-4">
        <Link
          href="/"
          aria-label="Music Graph, home"
          className="mr-auto shrink-0 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/30 md:mr-0"
        >
          <MusicGraphLogo aria-hidden className="hidden h-7 sm:block" />
          <MusicGraphIcon aria-hidden className="sm:hidden" />
        </Link>

        <HeaderSearch className="max-w-sm flex-1 max-md:hidden md:mr-auto" />

        <nav aria-label="Main">
          <ul className="flex items-center gap-1">
            <li className="md:hidden">
              <Button
                variant="ghost"
                size="icon"
                aria-label="Search"
                render={<Link href="/search" />}
                nativeButton={false}
              >
                <SearchIcon />
              </Button>
            </li>
            {navItems.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Button
                  variant="ghost"
                  render={<Link href={href} />}
                  nativeButton={false}
                >
                  <Icon data-icon="inline-start" />
                  <span className="max-sm:sr-only md:max-lg:sr-only">
                    {label}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </nav>

        <ThemeToggle />
      </div>
    </header>
  )
}
