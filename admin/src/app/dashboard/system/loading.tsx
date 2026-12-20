import { Shell } from '../../../components/shell';
import { SkeletonCard, SkeletonHeader } from '../../../components/ui';

export default function Loading() {
  return (
    <Shell>
      <SkeletonHeader />
      <div className="grid g-3">
        {[0, 1, 2].map(i => (
          <SkeletonCard key={i} lines={6} height={320} />
        ))}
      </div>
    </Shell>
  );
}
