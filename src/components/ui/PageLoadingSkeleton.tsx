import { Skeleton, SkeletonSurface } from '@/components/ui/RouteLoadingSkeleton'

/**
 * O carregamento da administração: a silhueta de cabeçalho, números e lista. O espaço do aluno tem o dele em
 * components/loading/PageLoading.tsx, com o personagem esperando.
 */
export default function PageLoadingSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Carregando administração</span>
      <div className="space-y-4 py-3">
        <Skeleton className="h-3 w-28 rounded-full" />
        <Skeleton className="h-9 w-48 rounded-control" />
        <Skeleton className="h-4 w-80 max-w-full rounded-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, i) => <SkeletonSurface key={i} className="p-5"><Skeleton className="h-3 w-16 rounded-full" /><Skeleton className="mt-4 h-6 w-12 rounded-control" /></SkeletonSurface>)}
      </div>
      <SkeletonSurface className="space-y-5 p-5 sm:p-7">
        <Skeleton className="h-6 w-44 rounded-control" />
        <Skeleton className="h-11 w-full rounded-control" />
        {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14 w-full rounded-control" />)}
      </SkeletonSurface>
    </div>
  )
}
