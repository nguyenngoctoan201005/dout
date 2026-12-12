import { Link } from "@/i18n/navigation";
import { Button } from "@ecommerce/ui";

export default function StorefrontNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <h2 className="text-2xl font-bold text-gray-900 mb-2">404 — Page Not Found</h2>
      <p className="text-sm text-gray-600 mb-6">The page or product you requested could not be found.</p>
      <Link href="/products">
        <Button>Browse Laptops</Button>
      </Link>
    </div>
  );
}
