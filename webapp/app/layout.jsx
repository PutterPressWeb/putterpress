import './globals.css';

export const metadata = {
  title: 'Putter Press | The Golf Business & GreenKeeping',
  description: 'Putter Press publishes The Golf Business and GreenKeeping — established specialist golf industry titles. Explore advertising, print, digital, email and LinkedIn campaign opportunities.',
  icons: { icon: '/assets/logo-original.svg' },
};
export const viewport = { themeColor: '#0a1118' };

export default function RootLayout({ children }) {
  return <html lang="en-GB"><body>{children}</body></html>;
}
