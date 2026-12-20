import { Shell } from '../../../components/shell';
import { Card, SkeletonHeader, SkeletonTable } from '../../../components/ui';

export default function Loading() {
  return (
    <Shell>
      <SkeletonHeader />
      <Card flush>
        <SkeletonTable rows={6} cols={5} avatar />
      </Card>
    </Shell>
  );
}
