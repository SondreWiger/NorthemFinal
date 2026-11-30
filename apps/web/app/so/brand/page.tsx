import { BrandPage, brandTitle } from '@/brand';
import { siteMeta } from '@/routes';

export const metadata = siteMeta('so', brandTitle('so'));
export default function Page() { return <BrandPage site="so" />; }
