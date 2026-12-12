import { Link } from "@/i18n/navigation";
import { Button } from "@ecommerce/ui";

export default function AdminNotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <h2 className="text-2xl font-bold text-gray-900 mb-2">404 — Not Found</h2>
      <p className="text-sm text-gray-600 mb-6">The requested admin page does not exist.</p>
      <Link href="/admin/dashboard">
        <Button>Go to Dashboard</Button>
      </Link>
    </div>
  );
}
