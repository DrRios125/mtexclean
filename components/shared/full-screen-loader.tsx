import { Card, CardContent } from "@/components/ui/card";

export function FullScreenLoader({
  title = "Loading workspace",
  description = "Preparing the local field app for this device.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md border-white/70 bg-white/90 backdrop-blur-xl">
        <CardContent className="flex flex-col items-center gap-6 px-8 py-10 text-center">
          <div className="flex size-16 items-center justify-center rounded-[1.75rem] bg-primary text-primary-foreground shadow-lg shadow-primary/20">
            <span className="font-heading text-xl">M</span>
          </div>
          <div className="space-y-2">
            <h1 className="font-heading text-2xl text-foreground">{title}</h1>
            <p className="text-sm leading-6 text-muted-foreground">{description}</p>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
