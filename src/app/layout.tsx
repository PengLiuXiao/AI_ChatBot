import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'LLM 对话平台',
  description: '面向模型对比、分支实验与参数调优的中文智能对话工作台。'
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
