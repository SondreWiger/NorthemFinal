import { OpeningRoute } from '@/routes';

export const revalidate = 60;
// Built on first visit, then served from the cache like the list pages.
export const generateStaticParams = async () => [];
export default function Page(props: PageProps<'/landing/join/[id]'>) { return <OpeningRoute site="landing" params={props.params} />; }
