import { BrandPage, brandTitle } from '@/brand';
import { siteMeta } from '@/routes';

export const metadata = siteMeta('dev', brandTitle('dev'));
export default function Page() { return <BrandPage site="dev" />; }
