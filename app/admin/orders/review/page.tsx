import { OrdersManagement } from "@/components/admin/orders/OrdersManagement";

export default function AdminOrdersReviewPage() {
  return (
    <OrdersManagement
      initialStatus="pending_review"
      title="بانتظار المراجعة"
      description="طلبات تحتاج إلى مراجعة واعتماد صريح من فريق الإدارة قبل بدء التنفيذ."
    />
  );
}
