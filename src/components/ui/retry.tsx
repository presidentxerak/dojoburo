'use client'
import { useEffect } from 'react'
export function Retry({ label }: { label: string }) {
  useEffect(() => { const back = () => location.reload(); addEventListener('online', back); return () => removeEventListener('online', back) }, [])
  return <button type="button" className="btn btn-primary mt-6" onClick={() => location.reload()}>{label}</button>
}
