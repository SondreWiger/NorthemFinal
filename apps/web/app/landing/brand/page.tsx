import { BrandPage, brandTitle } from '@/brand';
import { siteMeta } from '@/routes';

export const metadata = siteMeta('landing', brandTitle('landing'));
export default function Page() { return <BrandPage site="landing" />; }
