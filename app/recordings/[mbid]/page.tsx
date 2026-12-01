import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { cache } from "react"

import {
  findAppearances,
  findArtistCredit,
  findByMbid,
  findCredits,
} from "@/lib/data/recordings"
import { Appearances } from "@/components/recordings/appearances"
import { CreditList } from "@/components/recordings/credit-list"
import { RecordingFacts } from "@/components/recordings/recording-facts"
import { RecordingHeader } from "@/components/recordings/recording-header"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { isMbid } from "@/lib/mbid"
import type { Recording } from "@/lib/types"

type RecordingPageProps = {
  // Next.js 16 : `params` est une promesse
  params: Promise<{ mbid: string }>
}

// `cache` (React) : generateMetadata et la page demandent le même morceau ;
// une seule lecture en base par requête.
const getRecording = cache(async (mbid: string): Promise<Recording | null> => {
  if (!isMbid(mbid)) return null

  return findByMbid(mbid)
})

export async function generateMetadata({
  params,
}: RecordingPageProps): Promise<Metadata> {
  const { mbid } = await params
  const recording = await getRecording(mbid)

  if (!recording) return {}

  return {
    title: recording.title,
    description: `Credits of ${recording.title} on Music Graph.`,
  }
}

export default async function RecordingPage({ params }: RecordingPageProps) {
  const { mbid } = await params
  const recording = await getRecording(mbid)

  if (!recording) notFound()

  // lectures indépendantes : en parallèle plutôt qu'à la suite
  const [artists, credits, appearances] = await Promise.all([
    findArtistCredit(mbid),
    findCredits(mbid),
    findAppearances(mbid),
  ])

  // pas de liste de tous les morceaux : le fil d'Ariane passe par la
  // première release (la plus ancienne) qui contient le morceau
  const firstRelease = appearances[0]?.release

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 sm:py-14">
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/releases" />}>
              Releases
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          {firstRelease && (
            <>
              <BreadcrumbItem>
                <BreadcrumbLink
                  render={<Link href={`/releases/${firstRelease.mbid}`} />}
                >
                  {firstRelease.title}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
            </>
          )}
          <BreadcrumbItem>
            <BreadcrumbPage>{recording.title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <RecordingHeader recording={recording} artists={artists} />
      <RecordingFacts
        recording={recording}
        credits={credits}
        appearances={appearances}
      />
      <CreditList credits={credits} />
      <Appearances appearances={appearances} />
    </div>
  )
}
