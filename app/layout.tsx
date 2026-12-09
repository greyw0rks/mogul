import type { Metadata } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./styles.css";

export const metadata: Metadata = {
  title: "MOGUL — Build your empire",
  description: "A city strategy game of property, deals and power.",
  icons: { icon: "/mark.svg" }
};
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return <html lang="en"><body>{children}</body></html>;
}
