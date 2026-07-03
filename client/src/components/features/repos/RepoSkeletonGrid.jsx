import RepoGrid from './RepoGrid.jsx';
import Skeleton from '../../ui/Skeleton.jsx';

export default function RepoSkeletonGrid({ count = 3 }) {
  return (
    <RepoGrid>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="rounded-xl border border-slate-200 bg-white p-5">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="mt-3 h-4 w-1/3" />
          <Skeleton className="mt-4 h-6 w-20" />
          <Skeleton className="mt-5 h-10 w-full" />
        </div>
      ))}
    </RepoGrid>
  );
}
