import { LoadingSkeleton } from "@ecommerce/ui";

export default function ProductsLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <LoadingSkeleton rows={6} />
    </div>
  );
}
