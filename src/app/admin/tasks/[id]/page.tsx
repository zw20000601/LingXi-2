import { AdminTaskDetailClient } from "@/components/admin/admin-api-pages";

export default function AdminTaskDetailPage({ params }: { params: { id: string } }) {
  return <AdminTaskDetailClient taskId={params.id} />;
}
