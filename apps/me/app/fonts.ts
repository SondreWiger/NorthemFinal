import { Inter, JetBrains_Mono } from 'next/font/google';

export const inter = Inter({ subsets: ['latin'], variable: '--f-sans', display: 'swap' });
export const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['500', '700', '800'], variable: '--f-mono', display: 'swap' });
export const fontVars = `${inter.variable} ${mono.variable}`;
