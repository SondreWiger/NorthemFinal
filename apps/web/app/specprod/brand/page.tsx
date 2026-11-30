import { BrandPage, brandTitle } from '@/brand';
import { siteMeta } from '@/routes';

export const metadata = siteMeta('specprod', brandTitle('specprod'));
export default function Page() { return <BrandPage site="specprod" />; }
