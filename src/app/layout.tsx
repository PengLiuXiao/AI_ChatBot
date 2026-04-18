import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'AI ChatBot | 分支工作区',
  description: '一个用于比较模型、分支与提示词调优状态的分支优先工作台。'
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
