import BlitzShell from '@/features/blitz/components/BlitzShell'
import RouteLoadingSkeleton, { Skeleton, SkeletonText } from '@/components/ui/RouteLoadingSkeleton'

export default function Loading() {
  return (
    <BlitzShell>
      <RouteLoadingSkeleton label="Carregando Blitz">
        <div className="blitz-overview" aria-hidden="true">
          <div className="space-y-4">
            <Skeleton className="h-4 w-28 rounded-control" />
            <Skeleton className="h-14 w-72 rounded-control" />
            <SkeletonText className="max-w-sm" lines={1} />
          </div>
          <div className="space-y-4">
            <Skeleton className="h-10 w-48 rounded-control" />
            <Skeleton className="h-12 w-44 rounded-full" />
          </div>
        </div>
      </RouteLoadingSkeleton>
    </BlitzShell>
  )
}
