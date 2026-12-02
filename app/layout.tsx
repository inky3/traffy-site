import Link from "next/link";
import "./globals.css";
import { getSections } from "@/lib/notion";
import Enhance from "@/components/Enhance";
import { PageLink } from "@/components/Notion";

export const metadata = {
  title: "Traffy Fondue – เจอปัญหาเมือง แจ้งง่าย ตามได้จริง",
  description: "แพลตฟอร์มรับแจ้งปัญหาเมือง พัฒนาโดย สวทช.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const links = (await getSections()).filter((s) => s.type === "Footer link");
  const groups = [...new Set(links.map((l) => l.footerGroup || "อื่น ๆ"))];

  return (
    <html lang="th">
      <body>
        {/* Notion-site style top bar */}
        <header className="n-topbar">
          <Link href="/" className="n-crumb">
            <img src="/brand/icon.png" alt="" width={20} height={20} />
            <span>Traffy Fondue</span>
          </Link>
          <a className="n-topbtn" href="https://lin.ee/pRPBNq2" target="_blank" rel="noreferrer">แจ้งปัญหา</a>
        </header>

        <main>{children}</main>

        {/* footer = a Notion columns block of page links */}
        <footer className="n-page n-footer">
          <hr className="n-divider" />
          <div className="n-columns">
            <div className="n-column n-footer-brand">
              <p><strong>Traffy Fondue</strong><br />เจอปัญหาเมือง แจ้งง่าย ตามได้จริง</p>
              <p className="n-muted">
                กลุ่มนวัตกรรมดิจิทัลสำหรับเมือง สำนักงานพัฒนาวิทยาศาสตร์และเทคโนโลยีแห่งชาติ (สวทช.)
                111 อุทยานวิทยาศาสตร์ประเทศไทย ถนนพหลโยธิน ตำบลคลองหนึ่ง อำเภอคลองหลวง จังหวัดปทุมธานี 12120
              </p>
              <p className="n-muted"><a href="mailto:traffyteam@gmail.com">traffyteam@gmail.com</a> · LINE <a href="https://lin.ee/pRPBNq2">@fonduehelp</a></p>
            </div>
            {groups.map((g) => (
              <div key={g} className="n-column">
                <p className="n-footer-h">{g}</p>
                {links.filter((l) => (l.footerGroup || "อื่น ๆ") === g).map((l) => <PageLink key={l.id} href={l.link}>{l.name}</PageLink>)}
              </div>
            ))}
          </div>
          <p className="n-muted n-copy">© {new Date().getFullYear()} Traffy Fondue · NSTDA</p>
        </footer>
        <Enhance />
      </body>
    </html>
  );
}
