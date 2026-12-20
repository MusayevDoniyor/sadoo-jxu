import { Shell } from '../../../components/shell';
import { SkeletonCard, SkeletonHeader } from '../../../components/ui';

export default function Loading() {
  return (
    <Shell>
      <SkeletonHeader />
      <div className="grid g-2">
        <SkeletonCard lines={6} height={360} />
        <SkeletonCard lines={3} height={360} />
      </div>
    </Shell>
  );
}
