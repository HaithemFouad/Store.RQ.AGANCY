import { OrdersManagement } from "@/components/admin/orders/OrdersManagement";

export default function AdminOrdersCompletedPage() {
  return (
    <OrdersManagement
      initialStatus="completed"
      title="الطلبات المكتملة"
      description="طلبات تم تنفيذها وتسليمها للعملاء بنجاح مع الاحتفاظ بسجلها التاريخي."
    />
  );
}
