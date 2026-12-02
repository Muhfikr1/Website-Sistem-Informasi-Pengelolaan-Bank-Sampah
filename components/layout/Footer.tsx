import { siteConfig } from "@/lib/site-config";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200/90 bg-[#F6F8F7] py-8 text-center text-xs text-slate-500">
      &copy; {new Date().getFullYear()} {siteConfig.name}. Seluruh hak cipta dilindungi.
    </footer>
  );
}
