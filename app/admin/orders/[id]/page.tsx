import { Suspense } from "react";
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
    <Suspense
      fallback={
        <div className="p-6 text-sm text-on-surface-variant">
          جاري تحميل تفاصيل الطلب...
        </div>
      }
    >
      <OrderDetailContent params={params} />
    </Suspense>
  );
}
