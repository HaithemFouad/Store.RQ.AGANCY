# إعداد واختبار الويب هوك (Webhook Setup Guide)

## صيغة رابط الويب هوك
لكل مزود رابط خاص ومستقل في وضع الاكتشاف (Discovery Mode):

```
https://<YOUR_DOMAIN>/api/v1/webhooks/providers/<providerSlug>/<secret>
```

- يتم مقارنة `secret` باستخدام `crypto.timingSafeEqual`.
- أي خطأ في `providerSlug` أو `secret` أو عند تعطيل الويب هوك يعيد `404` متطابق تماماً.
- **ملاحظة أمنية:** لا نثق أبداً في حالة الطلب المرسلة داخل الويب هوك؛ عند استلام أي إشعار يحتوي على رقم طلب مطابق لطلباتنا، يقوم الخادم باستدعاء واجهة الفحص الرسمية للمزود (`/client/api/check`) كمصدر الحقيقة الوحيد.

---

## التشغيل والاختبار محلياً (Public URL لـ localhost)

### الخيار 1: Cloudflare Tunnel (`cloudflared`)
```bash
cloudflared tunnel --url http://localhost:4000
```
سيعطيك رابطاً عاماً مثل `https://random-name.trycloudflare.com`.
استبدل `<YOUR_DOMAIN>` في رابط الويب هوك ليصبح:
```
https://random-name.trycloudflare.com/api/v1/webhooks/providers/top1store/<SECRET>
```

### الخيار 2: ngrok
```bash
ngrok http 4000
```
ثم استخدم رابط `https://<id>.ngrok-free.app/api/v1/webhooks/providers/<providerSlug>/<secret>`.

### الخيار 3: الفحص المبدئي عبر `webhook.site`
1. افتح `https://webhook.site` وانسخ الرابط المؤقت.
2. ألصقه مؤقتاً في لوحة المزود (إن وجد) لمعاينة شكل الطلب (Headers + Body + Method) التي يرسلها المزود.
3. بعد التأكد، ألصق رابط منصتك الفعلي من صفحة تفاصيل المزود في لوحة الأدمن.

---

## أمثلة اختبار عبر `curl`

### POST (JSON)
```bash
curl -i -X POST "http://localhost:4000/api/v1/webhooks/providers/top1store/<SECRET>" \
  -H "Content-Type: application/json" \
  -d '{"order_id":"ID_12345","status":"accept"}'
```

### GET (Query params)
```bash
curl -i "http://localhost:4000/api/v1/webhooks/providers/top1store/<SECRET>?order_id=ID_12345&status=accept"
```

---

## قاعدة Cloudflare WAF (مهم للإنتاج)
يجب استثناء مسار الويب هوك من Turnstile و Bot Fight Mode و Managed Challenges:
- **Rule:** `URI Path` `starts with` `/api/v1/webhooks/providers/`
- **Action:** `Skip` (تجاوز WAF Managed Rules / Super Bot Fight Mode / Turnstile / Browser Integrity Check).
- يظل المسار محمياً بسر المزود الفريد (`secret`) ومعدل الطلبات (`120/min`) وفحص التوقيع.
