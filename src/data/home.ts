// Text and links on the home page. Edit here; news and activities come live from Notion.
const SITE = "https://salt-beanie-d24.notion.site"; // Notion sub-pages until they move into this site

export const REPORT_URL = "https://lin.ee/nwxfnHw"; // "แจ้งปัญหา" → add LINE @traffyfondue (lin.ee/pRPBNq2 is @fonduehelp, the support account)

export const hero = {
  eyebrow: "ครม. มีมติเห็นชอบให้ขยายผลการใช้งาน · 22 ก.ย. 69",
  title: "เจอปัญหาเมือง\nแจ้งได้ ง่ายนิดเดียว",
  lead: "Traffy Fondue แพลตฟอร์มรับแจ้งและบริหารจัดการปัญหาเมือง ส่งเรื่องถึงหน่วยงานที่รับผิดชอบ และติดตามได้จนแก้เสร็จ พัฒนาโดย สวทช.",
  citizen: "/people",
  agency: `${SITE}/42b1ee1bcf1980ed9275e546ef19f90e`,
};

// the two "more info" paths under the hero: People (ประชาชน) and Public (หน่วยงาน)
export const doors = [
  { tone: "people", title: "สำหรับประชาชน", href: hero.citizen,
    points: ["แจ้งปัญหาผ่าน LINE ได้ทุกที่ ทุกเวลา", "ติดตามสถานะ และแชทกับเจ้าหน้าที่ได้", "แจ้งผ่าน QR Code ของหน่วยงานได้โดยตรง"] },
  { tone: "public", title: "สำหรับหน่วยงาน", href: hero.agency,
    points: ["รับเรื่องร้องเรียนตรงถึงหน่วยงาน", "ระบบจัดการเรื่องสำหรับเจ้าหน้าที่", "คู่มือการใช้งาน และ API เชื่อมระบบ"] },
];

// TODO: real numbers from the team. Shown as-is until replaced.
export const stats = [
  { value: "X,XXX,XXX", label: "เรื่องที่ได้รับแจ้ง" },
  { value: "X,XXX", label: "หน่วยงานที่ใช้งาน" },
  { value: "XX%", label: "เรื่องที่แก้ไขแล้ว" },
];

// follows the official LINE manual (Canva "How to Traffy Fondue")
export const steps = [
  { title: "แจ้งเรื่องใหม่ใน LINE", text: "เพิ่มเพื่อน @TraffyFondue กด “แจ้งเรื่องใหม่” แชร์ตำแหน่ง พิมพ์รายละเอียด และแนบรูป" },
  { title: "เลือกหน่วยงาน เรื่องถึงทันที", text: "ระบบแนะนำหน่วยงานใกล้พื้นที่ของคุณ เลือกแล้วเรื่องเข้าระบบของเจ้าหน้าที่ทันที" },
  { title: "ติดตามผลได้ในแชท", text: "กด “ดูเรื่องแจ้ง” เพื่อดูสถานะ ติดตามความคืบหน้า หรือแชทกับเจ้าหน้าที่ได้เลย" },
];

export const audiences = [
  { icon: "gov", title: "ภาครัฐ", text: "รับเรื่องตามพื้นที่และภารกิจ ส่งต่อถึงหน่วยที่ดูแลได้ทันที", examples: ["กรุงเทพมหานคร", "สำนักงานเขต", "กรมทางหลวง", "ปภ."] },
  { icon: "local", title: "ท้องถิ่น", text: "ดูแลปัญหาใกล้ตัวประชาชน ตั้งแต่ไฟทางถึงน้ำประปา", examples: ["เทศบาล", "อบต.", "การไฟฟ้า", "การประปา"] },
  { icon: "private", title: "เอกชน", text: "รับเรื่องภายในพื้นที่ของตัวเอง จัดการเป็นระบบเหมือนหน่วยงานรัฐ", examples: ["อาคารสำนักงาน", "หมู่บ้านจัดสรร", "คอนโด", "มหาวิทยาลัย"] },
];

export const problemTypes = [
  "ถนน", "ไฟฟ้า", "ประปา", "ทางเท้า", "ความสะอาด", "น้ำท่วม", "เสียง", "ต้นไม้", "ความช่วยเหลือ", "อุปกรณ์ชำรุด",
  "จราจร", "ฝุ่นควัน & PM2.5", "สัตว์", "จุดเสี่ยง", "ผู้พิการ + ใช้ล้อ", "ควันดำ", "ยาเสพติด", "ไฟป่า", "อาคารชำรุด", "ขึ้นทะเบียน & สำรวจ",
  "สุขภาพ & บัตรทอง", "ทุจริต", "เสนอแนะ", "คนเร่ร่อน", "ภัยออนไลน์", "สายสื่อสาร", "เผาในที่โล่ง", "แท็กซี่ / รถเมล์", "โรงเรียน", "อื่น ๆ",
];

// open data, shown as its own banner (not a manual)
export const openData = { title: "Bangkok.traffy.in.th", text: "ดูเรื่องที่ประชาชนแจ้งในพื้นที่ กทม. และสถานะการแก้ไข แบบข้อมูลเปิด", href: "https://bangkok.traffy.in.th/" };

export const resources = [
  { title: "คู่มือการใช้งาน (สไลด์)", text: "แนะนำการใช้งาน Traffy Fondue", href: "https://canva.link/ptqte6elityukwe" },
  { title: "คู่มือสำหรับหน่วยงาน (สไลด์)", text: "เริ่มต้นใช้งานสำหรับเจ้าหน้าที่", href: "https://canva.link/9dmjuajhs1pjern" },
  { title: "Open Data API", text: "เอกสาร API ข้อมูลเปิด", href: `${SITE}/42b1ee1bcf19802fbc3af17c8b2e95c0` },
  { title: "Exchange API", text: "เชื่อมต่อระบบของหน่วยงาน", href: `${SITE}/42b1ee1bcf19801cb7cbe82d088e7359` },
];

export const footerLinks = [
  { tone: "people", title: "สำหรับประชาชน", href: hero.citizen },
  { tone: "public", title: "สำหรับหน่วยงาน", href: hero.agency },
  { title: "การต่อยอด", href: `${SITE}/42b1ee1bcf198033a275db4b294ec719` },
  { title: "ประกาศ", href: `${SITE}/42b1ee1bcf198024a55ffb224bbe23f2` },
  { title: "ศูนย์ข้อมูล", href: `${SITE}/42b1ee1bcf1980a0a549e9fcf2985541` },
  { title: "แจ้งปัญหาการใช้งาน / เสนอแนะ", href: `${SITE}/42b1ee1bcf1980dfab63dc74db5b6b99` },
  { title: "Term of Use", href: `${SITE}/42b1ee1bcf1980b7b97ecd8dab5144ef` },
  { title: "Privacy Policy", href: `${SITE}/42b1ee1bcf19809db95ec3028395ebca` },
];

// logos cut from the "Awards & Achievements" banner (public/awards/NN.webp); swap for original logo files later
export const awards = [
  { name: "Asia Pacific ICT Alliance Awards (APICTA)", year: 2019 },
  { name: "Thailand ICT Awards (TICTA)", year: 2019 },
  { name: "Galileo & Copernicus Innovation Challenge", year: 2019 },
  { name: "7 Innovation Awards", year: 2020 },
  { name: "National Innovation Awards", year: 2021 },
  { name: "Prime Minister Award: Innovation for Crisis", year: 2022 },
  { name: "Prime Minister's TRIUP Award for Research Utilization with High Impact", year: 2022 },
  { name: "รางวัลเลิศรัฐ ประเภทนวัตกรรมการบริการ", year: 2022 },
  { name: "Creative Excellence Awards (CE Awards)", year: 2023 },
  { name: "Thailand Green Design Awards", year: 2023 },
  { name: "Thailand Triple S Award", year: 2025 },
  { name: "รางวัลประกาศเกียรติคุณ “ค่าของแผ่นดิน”", year: 2026 },
  { name: "รางวัลเลิศรัฐ ประเภทขยายผลมาตรฐานการบริการ", year: 2026 },
].map((a, i) => ({ ...a, logo: `/awards/${String(i).padStart(2, "0")}.webp` }));

