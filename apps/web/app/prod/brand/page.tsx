import { BrandPage, brandTitle } from '@/brand';
import { siteMeta } from '@/routes';

export const metadata = siteMeta('prod', brandTitle('prod'));
export default function Page() { return <BrandPage site="prod" />; }
