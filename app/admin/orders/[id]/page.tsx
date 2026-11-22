import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/AdminStateFeedback";
import { OrdersManagement } from "@/components/admin/orders/OrdersManagement";

async function OrderDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OrdersManagement detailId={id} />;
}

export default function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<AdminPageSkeleton variant="detail" />}>
      <OrderDetailContent params={params} />
    </Suspense>
  );
}
