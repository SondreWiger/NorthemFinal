import { PersonRoute, personMetadata } from '@/routes';

export const revalidate = 60;
// Built on first visit, then served from the cache like the list pages.
export const generateStaticParams = async () => [];
export const generateMetadata = personMetadata;
export default function Page(props: PageProps<'/prod/people/[slug]'>) { return <PersonRoute site="prod" params={props.params} />; }
