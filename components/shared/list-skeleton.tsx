import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function ListSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4">
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index} className="border-white/80 bg-white/70">
          <CardContent className="space-y-4 px-5 py-5">
            <Skeleton className="h-6 w-1/3 rounded-full" />
            <Skeleton className="h-4 w-full rounded-full" />
            <Skeleton className="h-4 w-2/3 rounded-full" />
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
