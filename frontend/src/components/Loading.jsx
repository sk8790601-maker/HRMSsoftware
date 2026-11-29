import { LoaderCircle } from 'lucide-react';

export default function Loading({ label = 'Loading...' }) {
  return <div role="status" className="flex min-h-[40vh] items-center justify-center gap-3 text-sm text-slate-500"><LoaderCircle className="h-5 w-5 animate-spin text-blue-600" />{label}</div>;
}
