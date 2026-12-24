import { notFound } from 'next/navigation'
import { View } from '@/components/app/view'
const NAMES = ['agents', 'dojo', 'guard', 'activity', 'alerts', 'settings']
export default async function Page({ params }: { params: Promise<{ view?: string[] }> }) {
  const { view = [] } = await params
  if (view.length > 2 || (view[0] && !NAMES.includes(view[0])) || (view.length === 2 && view[0] !== 'agents')) notFound()
  return <View path={view} />
}
