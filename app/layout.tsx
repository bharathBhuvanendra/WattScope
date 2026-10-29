import "./theme.css";
import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "WattScope",
  description:
    "A synthetic commercial-building electricity investigation dashboard.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem('wattscope-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}`,
          }}
        />
        {children}
      </body>
    </html>
  );
}
