import { GeistSans } from "geist/font/sans";
import "./globals.css";
export const metadata = {
  title: "OpenLearn | Online courses and certificates",
  description:
    "Explore practical, self-paced courses taught by OpenLearn lecturers.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={GeistSans.className}>{children}</body>
    </html>
  );
}
