import './globals.css';
import { AuthProvider } from '@/context/AuthContext';

export const metadata = {
  title: 'SheetPilot',
  description: 'Control tower for your Excel files',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}