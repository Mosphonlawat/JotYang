// รับแจ้งเตือนตอนไม่ได้เปิดเว็บอยู่ (features/push) ไม่เก็บแคชหน้าเว็บไว้ จึงไม่ทำให้เห็นหน้าเก่า
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  const { title, body, url, tag } = event.data.json();
  // renotify = แทนที่ข้อความเก่าที่ยังไม่ได้อ่านแล้วต้องมีเสียงอีกครั้ง ไม่ใช่เปลี่ยนเงียบ ๆ
  event.waitUntil(self.registration.showNotification(title, { body, tag, renotify: Boolean(tag), lang: "th", icon: "/icon-192.png", badge: "/badge.png", data: { url } }));
});

// แตะแล้วไปหน้าของเรื่องนั้น ใช้หน้าต่างที่เปิดอยู่แล้วก่อน
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window" });
    try {
      if (open) return await (await open.focus()).navigate(url);
    } catch {
      // หน้าต่างนั้นย้ายหน้าให้ไม่ได้ เปิดใหม่แทน
    }
    return self.clients.openWindow(url);
  })());
});
