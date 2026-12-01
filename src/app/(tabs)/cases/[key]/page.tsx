import { Suspense } from "react";
import CaseFile from "@/games/finding-glinda/ui/CaseFile";

export default function CasePage({ params }: PageProps<"/cases/[key]">) {
  return (
    <Suspense fallback={<p className="p-8 text-muted">Opening the case file…</p>}>
      <CaseFile params={params} />
    </Suspense>
  );
}
