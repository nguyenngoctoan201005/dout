"use client";

import { Button } from "@ecommerce/ui";

export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <h2 className="text-xl font-bold text-gray-900 mb-2">Something went wrong</h2>
      <p className="text-sm text-gray-600 mb-6">An unexpected error occurred while rendering this page.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
}
