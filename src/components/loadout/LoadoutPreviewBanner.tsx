import { Eye } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface LoadoutPreviewBannerProps {
  savedItemCount: number;
  onReplace: () => void;
  onKeep: () => void;
}

/** Shown while a linked loadout is on screen and the user's own is untouched. */
export default function LoadoutPreviewBanner({
  savedItemCount,
  onReplace,
  onKeep,
}: LoadoutPreviewBannerProps) {
  return (
    <Alert
      role="region"
      aria-label="Loadout preview"
      className="mb-6 max-w-2xl border-cyan-700/50 bg-slate-900/90 text-slate-100"
    >
      <Eye className="h-4 w-4" />
      <AlertTitle>You're previewing a linked loadout</AlertTitle>
      <AlertDescription className="text-slate-300">
        <p>
          Your saved loadout ({savedItemCount} {savedItemCount === 1 ? "item" : "items"}) hasn't
          changed. Nothing here is saved unless you replace it.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" className="min-h-11" onClick={onReplace}>
            Replace mine
          </Button>
          <Button size="sm" variant="outline" className="min-h-11" onClick={onKeep}>
            Keep mine
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
