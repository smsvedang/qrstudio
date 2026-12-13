# QR types

| Type | Tracked | Payload |
| --- | --- | --- |
| URL | Yes, if a Worker URL is set | `https://…` or Worker `/r/:id` |
| Text | No | Raw UTF-8 text |
| Wi‑Fi | No | `WIFI:T:WPA;S:ssid;P:pass;H:false;;` |
| Contact | No | vCard 3.0 |
| Email | No | `mailto:` with subject/body |
| SMS | No | `sms:` with optional body |
| Phone | No | `tel:` |
| WhatsApp | No | `https://wa.me/<ccnumber>` |
| UPI | No | `upi://pay?pa=…&cu=INR` |
| Location | No | Google Maps `q=lat,lon` |
| Event | No | `BEGIN:VEVENT` … `END:VEVENT` |
| Number | No | Digit string, optional label prefix |

Tracked URL codes store the **final** URL in your Sheet. The printed QR contains only the Worker link, so you can change the destination later.
