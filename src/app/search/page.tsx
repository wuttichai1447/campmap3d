import { Suspense } from "react";
import SearchPage from "./search-client";

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-paper-100 text-stone-600">
          กำลังโหลด…
        </div>
      }
    >
      <SearchPage />
    </Suspense>
  );
}
