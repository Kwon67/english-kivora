import BlitzShell from '@/features/blitz/components/BlitzShell'
import RouteLoadingSkeleton, { Skeleton, SkeletonText } from '@/components/ui/RouteLoadingSkeleton'

export default function Loading() {
  return (
    <BlitzShell>
      <RouteLoadingSkeleton label="Carregando Blitz">
        <div className="blitz-overview" aria-hidden="true">
          <div className="g-head">
            <p className="g-sticker">Blitz</p>
            <Skeleton className="h-14 w-64 rounded-control" />
            <SkeletonText className="max-w-sm" lines={2} />
          </div>
          <div className="g-stage" data-tone="lime">
            <div className="blitz-ranking-sheet space-y-4 pt-6">
              <Skeleton className="h-8 w-40 rounded-control" />
              <Skeleton className="h-11 w-56 rounded-control" />
              <Skeleton className="h-12 rounded-control" />
            </div>
          </div>
        </div>
      </RouteLoadingSkeleton>
    </BlitzShell>
  )
}
