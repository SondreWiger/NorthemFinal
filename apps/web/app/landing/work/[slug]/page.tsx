import { ProjectRoute, projectMetadata } from '@/routes';

export const revalidate = 60;
// Built on first visit, then served from the cache like the list pages.
export const generateStaticParams = async () => [];
export const generateMetadata = projectMetadata;
export default function Page(props: PageProps<'/landing/work/[slug]'>) { return <ProjectRoute site="landing" params={props.params} />; }
