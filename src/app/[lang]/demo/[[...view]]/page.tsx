import { notFound } from 'next/navigation'
import { View } from '@/components/app/view'
import { DEMO_AGENTS } from '@/content/demo'

const NAMES = ['agents', 'dojo', 'guard', 'activity', 'alerts', 'settings']
export const generateStaticParams = () => [{ view: [] }, ...NAMES.map((n) => ({ view: [n] })), ...DEMO_AGENTS.map((a) => ({ view: ['agents', a.slug] }))]
export default async function Page({ params }: { params: Promise<{ view?: string[] }> }) {
  const { view = [] } = await params
  if (view.length > 2 || (view[0] && !NAMES.includes(view[0])) || (view.length === 2 && view[0] !== 'agents')) notFound()
  return <View path={view} />
}
