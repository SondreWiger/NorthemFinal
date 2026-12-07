import { Inter, JetBrains_Mono } from 'next/font/google';

export const inter = Inter({ subsets: ['latin'], variable: '--f-inter', display: 'swap' });
export const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['500', '700', '800'], variable: '--f-srmono', display: 'swap' });
export const fontVars = `${inter.variable} ${mono.variable}`;
