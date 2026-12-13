<div align="center">

# منظومة هويتي | Huwiyati Digital Identity & Portals

### الواجهة الأمامية للمنظومة الوطنية الموحدة لإدارة الهوية الرقمية والخدمات الحكومية
**Frontend for the National Digital Identity & E-Government Services Platform**

<br/>

[![Next.js](https://img.shields.io/badge/Next.js-15-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-blue?style=for-the-badge&logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)

</div>

---

## نبذة عن المشروع | Overview

### بالعربية
**منظومة "هويتي"** هي واجهة ويب موحدة للجهات الحكومية لإدارة الهوية الرقمية، السجل المدني، المرور، الهجرة والجوازات، والمنظومة الصحية (السجل الطبي الإلكتروني الموحد)، إضافة إلى التحقق من الوثائق عبر رمز الاستجابة السريعة (QR Code). تدعم الواجهة اللغة العربية (RTL) ونظام صلاحيات متعدد الأدوار (المشرف العام، مدراء الجهات والفروع، والموظفين).

### English
**Huwiyati** is a unified e-government web interface for managing digital identity and departmental workflows across Civil Registry, Traffic & Vehicle Licensing, Passports & Immigration, and Healthcare (Unified Electronic Health Records - EHR), along with QR-based document verification. It supports Arabic RTL and role-based access control (`SuperAdmin`, `Admin`, `Employee`).

---

## معاينة الواجهات | Screenshots & UI Preview

<div align="center">

### 1. بوابة تسجيل الدخول الموحدة | Single Sign-On (SSO) Portal
واجهة تسجيل دخول موحدة للجهات والموظفين مع التحقق من الصلاحية والجهة التابع لها المستخدم.

![SSO Login Portal](docs/screenshots/01-login.png)

<br/>

### 2. بوابة الرقابة المركزية (المشرف العام) | Central Oversight & Agency Management
لوحة تحكم للمشرف العام لإدارة الجهات الحكومية، الفروع في المحافظات، المدراء، وسجلات التدقيق.

![Super Admin Portal](docs/screenshots/02-super-admin-portal.png)

<br/>

### 3. بوابة الإدارة العامة للمرور | Traffic & Vehicle Registration Portal
إدارة المركبات والمخالفات، رخص القيادة، وعرض وطباعة بطاقات رخص السير والملكيات المزودة برمز QR للتحقق.

![Traffic Portal](docs/screenshots/03-traffic-portal.png)

<br/>

### 4. بوابة هيئة المستشفيات والمنظومة الصحية | Healthcare & Unified EHR Portal
إدارة السجل الطبي الإلكتروني الموحد للمواطنين (EHR)، فرز الطوارئ، فصائل الدم والحساسيات، ومعاينة التقارير الطبية.

![Hospital EHR Portal](docs/screenshots/04-hospital-ehr-portal.png)

</div>

---

## البوابات والأنظمة الفرعية | Integrated Portals

| البوابة / النظام | الوصف |
| :--- | :--- |
| **الرقابة المركزية (المشرف العام)** | إدارة الهيئات الحكومية والفروع، صلاحيات المدراء والمستخدمين، وسجلات التدقيق (Audit Logs). |
| **مصلحة الأحوال المدنية** | إدارة طلبات الهوية، إصدار وتجديد البطاقات الشخصية، تفعيل حسابات المواطنين، القيود العائلية، والوقائع الحيوية (المواليد والوفيات). |
| **الإدارة العامة للمرور** | إصدار وتجديد رخص السير والقيادة، تسجيل المركبات والمخالفات، وطباعة بطاقات الملكية. |
| **مصلحة الهجرة والجوازات** | معالجة طلبات الجوازات، إدارة الجوازات الصادرة، وتتبع حركة السفر والمنافذ الحدودية. |
| **هيئة المستشفيات والمنشآت الصحية** | السجل الطبي الإلكتروني الموحد (EHR)، قسم الطوارئ والفرز، وتسجيل الوقائع الحيوية. |
| **التحقق من الوثائق (`/verify`)** | التحقق الفوري من صحة الوثائق الرسمية الصادرة عبر مسح رمز QR. |

---

## التقنيات المستخدمة | Tech Stack

- **Framework:** [Next.js 15](https://nextjs.org/) (App Router)
- **Library:** [React 19](https://react.dev/)
- **Language:** [TypeScript 5](https://www.typescriptlang.org/)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Animations:** [Framer Motion](https://www.framer.com/motion/)
- **Icons:** [Lucide React](https://lucide.dev/)
- **QR Code:** `qrcode.react`
- **Utilities:** `clsx`, `tailwind-merge`

---

## تشغيل المشروع محلياً | Getting Started

### المتطلبات الأساسية
- تثبيت [Node.js](https://nodejs.org/) (الإصدار 18.18 أو أحدث، ويُفضل الإصدار 20+)
- مدير الحزم `npm` أو `yarn` أو `pnpm`

### متغيرات البيئة (اختياري)
يُعيد التطبيق توجيه طلبات `/api/*` و`/uploads/*` إلى الخادم الخلفي باستخدام المتغير `BACKEND_API_URL` (أو `NEXT_PUBLIC_API_BASE_URL`)، ويستخدم العنوان الافتراضي المهيأ في `next.config.ts` عند عدم تحديدهما.

### خطوات التثبيت والتشغيل

```bash
git clone https://github.com/Dhiaa-10/Huwiyati-Frontend.git
cd Huwiyati-Frontend
npm install
npm run dev
```

افتح المتصفح على الرابط [http://localhost:3000](http://localhost:3000).

---

## هيكل المجلدات | Project Structure

```
├── docs/
│   └── screenshots/              # صور ومعاينات واجهات النظام
├── public/
│   └── templates/                # قوالب الوثائق
├── scripts/
│   └── seed-demo-users.mjs       # أداة تهيئة حسابات تجريبية للخادم المحلي
├── src/
│   ├── app/
│   │   ├── (auth)/login/         # بوابة تسجيل الدخول
│   │   ├── (portals)/            # بوابات الجهات الحكومية
│   │   │   ├── admin/            # لوحة الرقابة المركزية
│   │   │   ├── civil-registry/   # بوابة الأحوال المدنية
│   │   │   ├── hospitals/        # بوابة المستشفيات والملف الطبي
│   │   │   ├── passports/        # بوابة الهجرة والجوازات
│   │   │   └── traffic/          # بوابة الإدارة العامة للمرور
│   │   └── verify/               # التحقق من الوثائق عبر رمز QR
│   ├── components/               # المكونات المشتركة
│   ├── context/                  # سياقات المصادقة والتفضيلات
│   ├── lib/                      # خدمات API ودوال المساعدة
│   └── types/                    # تعريفات TypeScript
├── next.config.ts
└── package.json
```

---

<div align="center">
  <sub>تم تطوير واجهة النظام كجزء من مشروع التخرج / المنظومة الوطنية الموحدة © 2026</sub>
</div>
