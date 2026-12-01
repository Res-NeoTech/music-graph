import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { cache } from "react"

import { findByMbid, findGroups, findMembers } from "@/lib/data/artists"
import { findByArtist } from "@/lib/data/releases"
import { ArtistFacts } from "@/components/artists/artist-facts"
import { ArtistHeader } from "@/components/artists/artist-header"
import { ArtistReleases } from "@/components/artists/artist-releases"
import { MembershipList } from "@/components/artists/membership-list"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { isMbid } from "@/lib/mbid"
import type { Artist, ArtistType } from "@/lib/types"

// Types qui ont des membres : la carte « Members » s'affiche même vide
const GROUP_TYPES = new Set<ArtistType | null>(["group", "orchestra", "choir"])

type ArtistPageProps = {
  // Next.js 16 : `params` est une promesse
  params: Promise<{ mbid: string }>
}

// `cache` (React) : generateMetadata et la page demandent le même artiste ;
// la fonction n'est exécutée qu'une fois par requête, donc une seule lecture
// en base une fois branchée.
const getArtist = cache(async (mbid: string): Promise<Artist | null> => {
  if (!isMbid(mbid)) return null

  const artist = findByMbid(mbid)

  return artist
})

export async function generateMetadata({
  params,
}: ArtistPageProps): Promise<Metadata> {
  const { mbid } = await params
  const artist = await getArtist(mbid)

  if (!artist) return {}

  return {
    title: artist.name,
    description: artist.disambiguation
      ? `${artist.name} (${artist.disambiguation}) on Music Graph.`
      : `${artist.name} on Music Graph.`,
  }
}

export default async function ArtistPage({ params }: ArtistPageProps) {
  const { mbid } = await params
  const artist = await getArtist(mbid)

  if (!artist) notFound()

  // lectures indépendantes : en parallèle plutôt qu'à la suite
  const [releases, members, groups] = await Promise.all([
    findByArtist(mbid),
    findMembers(mbid),
    findGroups(mbid),
  ])

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/artists" />}>
              Artists
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{artist.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <ArtistHeader artist={artist} />
      <ArtistFacts artist={artist} />
      {(GROUP_TYPES.has(artist.type) || members.length > 0) && (
        <MembershipList
          title="Members"
          memberships={members}
          emptyText="No members listed on MusicBrainz for this group."
        />
      )}
      {/* pas de texte vide : la plupart des personnes ne sont dans aucun groupe */}
      <MembershipList title="Member of" memberships={groups} />
      <ArtistReleases releases={releases} />
    </div>
  )
}
